/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useState, useEffect } from 'react';
import { MenuItem, Table, CreditRecord, OrderItem, CompletedTransaction, WastageRecord, MutationLog, CreditHistoryBill } from './types';
import { initializeApp } from 'firebase/app';
import { getDatabase, ref, onValue, set as firebaseSet } from 'firebase/database';

interface RestaurantContextType {
  menuItems: MenuItem[];
  tables: Table[];
  creditRecords: CreditRecord[];
  completedTransactions: CompletedTransaction[];
  wastageHistory: WastageRecord[];
  mutationLogs: MutationLog[];
  
  totalEarnings: number;
  cashEarnings: number;
  qrEarnings: number;
  unpaidBills: { [key: number]: MenuItem[] }; 
  
  addMenuItem: (item: Omit<MenuItem, 'id'>) => void;
  updateMenuItem: (item: MenuItem) => void;
  deleteMenuItem: (id: string) => void;
  updateInventoryQty: (id: string, qty: number) => void;
  addTable: () => void;
  removeTable: () => void;
  setTableStatus: (tableNum: number, status: 'green' | 'red') => void;
  addItemsToTableBill: (tableNum: number, items: Omit<OrderItem, 'id' | 'costPrice'>[]) => void;
  removeItemFromTableBill: (tableNum: number, itemId: string) => void;
  updateTableBillItemQty: (tableNum: number, itemId: string, newQty: number) => void;
  clearTableOrder: (tableNum: number) => void;
  payBillFull: (tableNum: number, method: 'cash' | 'qr') => void;
  payBillWithCredit: (tableNum: number, debtorName: string, amountPaidNow: number, paymentMethod: 'cash' | 'qr') => void;
  payOutstandingCredit: (creditId: string, amountToPay: number, method: 'cash' | 'qr') => void;
  deleteCreditRecord: (creditId: string) => void;

  // Elevated accountant states
  opening_cash: number;
  setOpeningCash: (val: number) => void;
  hasSetOpeningCash: boolean;
  setHasSetOpeningCash: (val: boolean) => void;
  expenses: Array<{ id: string; name: string; amount: number; method: 'cash' | 'qr'; date: string }>;
  addExpense: (name: string, amount: number, method: 'cash' | 'qr') => void;
  removeExpense: (id: string) => void;
  lastActiveDate: string;
  setLastActiveDate: (val: string) => void;
  factoryResetSystem: () => void;
}

const RestaurantContext = createContext<RestaurantContextType | undefined>(undefined);

const ensureArray = <T,>(val: any): T[] => {
  if (!val) return [];
  if (Array.isArray(val)) return val.filter((item: any) => item !== null && item !== undefined) as T[];
  if (typeof val === 'object') return Object.values(val).filter((item: any) => item !== null && item !== undefined) as T[];
  return [];
};

const safeLocalStorage = {
  getItem: (key: string): string | null => {
    try {
      return localStorage.getItem(key);
    } catch (e) {
      console.warn(`[Storage API Sandbox Blocked] Failed to read "${key}":`, e);
      return null;
    }
  },
  setItem: (key: string, value: string): void => {
    try {
      localStorage.setItem(key, value);
    } catch (e) {
      console.warn(`[Storage API Sandbox Blocked] Failed to write "${key}":`, e);
    }
  },
  removeItem: (key: string): void => {
    try {
      localStorage.removeItem(key);
    } catch (e) {
      console.warn(`[Storage API Sandbox Blocked] Failed to remove "${key}":`, e);
    }
  }
};

const safeJsonParse = <T,>(str: string | null, fallback: T): T => {
  if (!str) return fallback;
  try {
    return JSON.parse(str) as T;
  } catch (e) {
    console.error("JSON parse failure in safeJsonParse for string:", str, e);
    return fallback;
  }
};

const getLocalDateString = (): string => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const deDuplicateList = <T extends { id?: string | number; number?: number }>(arr: T[] | null | undefined): T[] => {
  const list = ensureArray<T>(arr);
  const seen = new Set<string | number>();
  return list.filter(item => {
    if (!item) return false;
    const identifier = item.id !== undefined ? item.id : item.number;
    if (identifier === undefined) return true;
    if (seen.has(identifier)) return false;
    seen.add(identifier);
    return true;
  });
};

const sanitizeCreditRecords = (records: any[]): CreditRecord[] => {
  return ensureArray<any>(records).map(c => ({
    id: c.id || '',
    name: c.name || '',
    totalCreditAccrued: Number(c.totalCreditAccrued || 0),
    totalPaid: Number(c.totalPaid || 0),
    remainingAmount: Number(c.remainingAmount || 0),
    bills: ensureArray<any>(c.bills).map((b: any) => ({
      id: b.id || '',
      date: b.date || '',
      items: ensureArray<any>(b.items).map((it: any) => ({
        name: it.name || '',
        quantity: Number(it.quantity || 0),
        price: Number(it.price || 0),
        costPrice: Number(it.costPrice || 0)
      })),
      total: Number(b.total || 0),
      paidAmountNow: Number(b.paidAmountNow || 0),
      debtAdded: Number(b.debtAdded || 0)
    })),
    payments: ensureArray<any>(c.payments).map((p: any) => ({
      date: p.date || '',
      amountPaid: Number(p.amountPaid || 0),
      method: p.method || 'cash'
    }))
  }));
};

const safeJsonClean = (val: any): any => {
  if (val === undefined) return null;
  if (val === null) return null;
  if (typeof val !== 'object') return val;
  if (Array.isArray(val)) {
    return val.map(item => safeJsonClean(item));
  }
  const result: any = {};
  for (const key of Object.keys(val)) {
    if (val[key] !== undefined) {
      result[key] = safeJsonClean(val[key]);
    }
  }
  return result;
};

const set = (reference: any, value: any) => {
  return firebaseSet(reference, safeJsonClean(value));
};

const PRESET_MENU_ITEMS: MenuItem[] = [
  {
    id: 'm1',
    name: 'Steamed Chicken MoMo',
    image: 'https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&q=80&w=400',
    price: 250,
    costPrice: 0,
    itemType: 'inventory',
    qty: 45,
    category: 'Starters'
  },
  {
    id: 'm2',
    name: 'Half Plate Chowmein',
    image: 'https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&q=80&w=400',
    price: 120,
    costPrice: 0,
    itemType: 'inventory',
    qty: 15,
    category: 'Noodles'
  },
  {
    id: 'm3',
    name: 'Vodka Shot (30ml)',
    image: 'https://images.unsplash.com/photo-1514362545857-3bc16c4c7d1b?auto=format&fit=crop&q=80&w=400',
    price: 350,
    costPrice: 0,
    itemType: 'inventory',
    qty: 60,
    category: 'Drinks'
  },
  {
    id: 'm4',
    name: 'Gastro Special Double Burger',
    image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&q=80&w=400',
    price: 380,
    costPrice: 0,
    itemType: 'non-inventory',
    qty: 999,
    category: 'Fast Food'
  },
  {
    id: 'm5',
    name: 'Crispy French Fries',
    image: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&q=80&w=400',
    price: 150,
    costPrice: 0,
    itemType: 'non-inventory',
    qty: 999,
    category: 'Starters'
  },
  {
    id: 'm6',
    name: 'Chocolate Lava Cake',
    image: 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&q=80&w=400',
    price: 200,
    costPrice: 0,
    itemType: 'inventory',
    qty: 20,
    category: 'Desserts'
  }
];

// Initialize Firebase App & Realtime Database using credentials from environmental config
const firebaseConfig = {
  apiKey: (import.meta as any).env?.VITE_FIREBASE_API_KEY || "AIzaSyAX1jXYSrsiWxatveA643rLQBU1dtPrpjU",
  authDomain: (import.meta as any).env?.VITE_FIREBASE_AUTH_DOMAIN || "nightfinal.firebaseapp.com",
  projectId: (import.meta as any).env?.VITE_FIREBASE_PROJECT_ID || "nightfinal",
  databaseURL: (import.meta as any).env?.VITE_FIREBASE_DATABASE_URL || "https://nightfinal-default-rtdb.firebaseio.com",
  storageBucket: (import.meta as any).env?.VITE_FIREBASE_STORAGE_BUCKET || "nightfinal.firebasestorage.app",
  messagingSenderId: (import.meta as any).env?.VITE_FIREBASE_MESSAGING_SENDER_ID || "268756004389",
  appId: (import.meta as any).env?.VITE_FIREBASE_APP_ID || "1:268756004389:web:e5966086a1dbe434e759cc"
};

let app;
let databaseInstance: any = null;

try {
  app = initializeApp(firebaseConfig);
  databaseInstance = getDatabase(app);
} catch (e) {
  console.warn("Failed to initialize Firebase app or databaseInstance connection:", e);
}

export const db = databaseInstance;

export const RestaurantProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // 1. Initial State Definitions
  const [menuItems, setMenuItems] = useState<MenuItem[]>(() => {
    const saved = safeLocalStorage.getItem('gastro_menu');
    return saved ? safeJsonParse(saved, PRESET_MENU_ITEMS) : PRESET_MENU_ITEMS;
  });

  const [tables, setTables] = useState<Table[]>(() => {
    const saved = safeLocalStorage.getItem('gastro_tables');
    if (saved) {
      const parsed = safeJsonParse<Table[] | null>(saved, null);
      if (parsed) return parsed;
    }
    const initial: Table[] = [];
    for (let i = 1; i <= 9; i++) {
      initial.push({ number: i, status: 'green', items: [] });
    }
    return initial;
  });

  const [creditRecords, setCreditRecords] = useState<CreditRecord[]>(() => {
    const saved = safeLocalStorage.getItem('gastro_credits');
    return saved ? sanitizeCreditRecords(safeJsonParse(saved, [])) : [];
  });

  const [completedTransactions, setCompletedTransactions] = useState<CompletedTransaction[]>(() => {
    const saved = safeLocalStorage.getItem('gastro_completed_transactions');
    return saved ? safeJsonParse(saved, []) : [];
  });

  const [wastageHistory, setWastageHistory] = useState<WastageRecord[]>(() => {
    const saved = safeLocalStorage.getItem('gastro_wastage_history');
    return saved ? safeJsonParse(saved, []) : [];
  });

  const [mutationLogs, setMutationLogs] = useState<MutationLog[]>(() => {
    const saved = safeLocalStorage.getItem('gastro_mutation_logs');
    return saved ? safeJsonParse(saved, []) : [];
  });

  const [cashEarnings, setCashEarnings] = useState<number>(() => {
    const saved = safeLocalStorage.getItem('gastro_cash_earnings');
    return saved ? Number(saved) : 0;
  });

  const [qrEarnings, setQrEarnings] = useState<number>(() => {
    const saved = safeLocalStorage.getItem('gastro_qr_earnings');
    return saved ? Number(saved) : 0;
  });

  // Accountant States
  const [opening_cash, setOpeningCash] = useState<number>(() => {
    const saved = safeLocalStorage.getItem('gastro_opening_cash');
    return saved ? parseFloat(saved) : 0;
  });

  const [hasSetOpeningCash, setHasSetOpeningCash] = useState<boolean>(() => {
    return safeLocalStorage.getItem('gastro_has_set_opening_cash') === 'true';
  });

  const [expenses, setExpenses] = useState<Array<{ id: string; name: string; amount: number; method: 'cash' | 'qr'; date: string }>>(() => {
    const saved = safeLocalStorage.getItem('gastro_expenses');
    return saved ? safeJsonParse(saved, []) : [];
  });

  const [lastActiveDate, setLastActiveDate] = useState<string>(() => {
    return safeLocalStorage.getItem('gastro_last_active_date') || '';
  });

  useEffect(() => {
    safeLocalStorage.setItem('gastro_last_active_date', lastActiveDate);
  }, [lastActiveDate]);

  // Keep localStorage updated as part of local persistence fallback
  useEffect(() => {
    safeLocalStorage.setItem('gastro_menu', JSON.stringify(menuItems));
  }, [menuItems]);

  useEffect(() => {
    safeLocalStorage.setItem('gastro_tables', JSON.stringify(tables));
  }, [tables]);

  useEffect(() => {
    safeLocalStorage.setItem('gastro_credits', JSON.stringify(creditRecords));
  }, [creditRecords]);

  useEffect(() => {
    safeLocalStorage.setItem('gastro_completed_transactions', JSON.stringify(completedTransactions));
  }, [completedTransactions]);

  useEffect(() => {
    safeLocalStorage.setItem('gastro_wastage_history', JSON.stringify(wastageHistory));
  }, [wastageHistory]);

  useEffect(() => {
    safeLocalStorage.setItem('gastro_mutation_logs', JSON.stringify(mutationLogs));
  }, [mutationLogs]);

  useEffect(() => {
    safeLocalStorage.setItem('gastro_cash_earnings', cashEarnings.toString());
  }, [cashEarnings]);

  useEffect(() => {
    safeLocalStorage.setItem('gastro_qr_earnings', qrEarnings.toString());
  }, [qrEarnings]);

  useEffect(() => {
    safeLocalStorage.setItem('gastro_opening_cash', opening_cash.toString());
  }, [opening_cash]);

  useEffect(() => {
    safeLocalStorage.setItem('gastro_has_set_opening_cash', hasSetOpeningCash.toString());
  }, [hasSetOpeningCash]);

  useEffect(() => {
    safeLocalStorage.setItem('gastro_expenses', JSON.stringify(expenses));
  }, [expenses]);


  // 2. Real-time Firebase Database Connection Synchronizer
  useEffect(() => {
    if (!db) {
      console.log("Firebase not configured. Operating in Offline LocalStorage Fallback.");
      return;
    }

    const rootRef = ref(db, '/');
    const unsubscribe = onValue(rootRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        if (data.menuItems !== undefined) {
          setMenuItems(deDuplicateList(ensureArray(data.menuItems)));
        } else {
          setMenuItems(PRESET_MENU_ITEMS);
        }

        if (data.tables !== undefined) {
          const sanitizedTables = ensureArray<any>(data.tables)
            .map((t: any) => ({
              ...t,
              items: deDuplicateList(ensureArray(t.items))
            }))
            .sort((a, b) => (a.number || 0) - (b.number || 0));
          setTables(deDuplicateList(sanitizedTables));
        } else {
          setTables(Array.from({ length: 9 }, (_, i) => ({ number: i + 1, status: 'green' as const, items: [] })));
        }

        if (data.creditRecords !== undefined) {
          setCreditRecords(deDuplicateList(sanitizeCreditRecords(ensureArray(data.creditRecords))));
        } else {
          setCreditRecords([]);
        }

        if (data.completedTransactions !== undefined) {
          setCompletedTransactions(deDuplicateList(ensureArray(data.completedTransactions)));
        } else {
          setCompletedTransactions([]);
        }

        if (data.wastageHistory !== undefined) {
          setWastageHistory(deDuplicateList(ensureArray(data.wastageHistory)));
        } else {
          setWastageHistory([]);
        }

        if (data.mutationLogs !== undefined) {
          setMutationLogs(deDuplicateList(ensureArray(data.mutationLogs)));
        } else {
          setMutationLogs([]);
        }
        
        setCashEarnings(data.cashEarnings !== undefined ? data.cashEarnings : 0);
        setQrEarnings(data.qrEarnings !== undefined ? data.qrEarnings : 0);
        setOpeningCash(data.opening_cash !== undefined ? data.opening_cash : 0);
        setHasSetOpeningCash(data.hasSetOpeningCash !== undefined ? data.hasSetOpeningCash : false);
        setLastActiveDate(data.lastActiveDate !== undefined ? data.lastActiveDate : '');

        if (data.expenses !== undefined) {
          setExpenses(deDuplicateList(ensureArray(data.expenses)));
        } else {
          setExpenses([]);
        }
      } else {
        // Bootstrap fresh Firebase database with existing local data
        const savedMenu = safeLocalStorage.getItem('gastro_menu');
        const savedTables = safeLocalStorage.getItem('gastro_tables');
        const savedCredits = safeLocalStorage.getItem('gastro_credits');
        const savedCompleted = safeLocalStorage.getItem('gastro_completed_transactions');
        const savedWastage = safeLocalStorage.getItem('gastro_wastage_history');
        const savedMutations = safeLocalStorage.getItem('gastro_mutation_logs');
        
        const savedCashEarnings = safeLocalStorage.getItem('gastro_cash_earnings');
        const savedQrEarnings = safeLocalStorage.getItem('gastro_qr_earnings');
        const savedOpeningCash = safeLocalStorage.getItem('gastro_opening_cash');
        const savedHasSetOpeningCash = safeLocalStorage.getItem('gastro_has_set_opening_cash');
        const savedExpenses = safeLocalStorage.getItem('gastro_expenses');
        const savedLastActiveDate = safeLocalStorage.getItem('gastro_last_active_date') || '';

        const initialDefaultDb = {
          menuItems: deDuplicateList(savedMenu ? safeJsonParse(savedMenu, PRESET_MENU_ITEMS) : PRESET_MENU_ITEMS),
          tables: deDuplicateList((savedTables ? safeJsonParse<Table[]>(savedTables, []) : Array.from({ length: 9 }, (_, i) => ({ number: i + 1, status: 'green' as const, items: [] }))).map((t: any) => ({
            ...t,
            items: deDuplicateList(t.items || [])
          }))),
          creditRecords: deDuplicateList(savedCredits ? sanitizeCreditRecords(safeJsonParse(savedCredits, [])) : []),
          completedTransactions: deDuplicateList(savedCompleted ? safeJsonParse(savedCompleted, []) : []),
          wastageHistory: deDuplicateList(savedWastage ? safeJsonParse(savedWastage, []) : []),
          mutationLogs: deDuplicateList(savedMutations ? safeJsonParse(savedMutations, []) : []),
          
          cashEarnings: savedCashEarnings ? Number(savedCashEarnings) : 0,
          qrEarnings: savedQrEarnings ? Number(savedQrEarnings) : 0,
          opening_cash: savedOpeningCash ? parseFloat(savedOpeningCash) : 0,
          hasSetOpeningCash: savedHasSetOpeningCash === 'true',
          lastActiveDate: savedLastActiveDate,
          expenses: deDuplicateList(savedExpenses ? safeJsonParse(savedExpenses, []) : [])
        };
        set(rootRef, initialDefaultDb);
      }
    }, (error) => {
      console.error("Firebase RTDB synchronization failed, using localStorage:", error);
    });

    return () => unsubscribe();
  }, []);


  // --- MUTATIVE ACTIONS ---

  const addMenuItem = (item: Omit<MenuItem, 'id'>) => {
    const newItem: MenuItem = {
      ...item,
      id: 'm_' + Date.now() + Math.random().toString(36).substr(2, 4)
    };
    const next = deDuplicateList([...menuItems, newItem]);
    setMenuItems(next);
    if (db) set(ref(db, 'menuItems'), next);
  };

  const updateMenuItem = (item: MenuItem) => {
    const next = deDuplicateList(menuItems.map(m => m.id === item.id ? item : m));
    setMenuItems(next);
    if (db) set(ref(db, 'menuItems'), next);
  };

  const deleteMenuItem = (id: string) => {
    const next = deDuplicateList(menuItems.filter(m => m.id !== id));
    setMenuItems(next);
    if (db) set(ref(db, 'menuItems'), next);
  };

  const updateInventoryQty = (id: string, qty: number) => {
    const next = deDuplicateList(menuItems.map(m => m.id === id ? { ...m, qty: Math.max(0, qty) } : m));
    setMenuItems(next);
    if (db) set(ref(db, 'menuItems'), next);
  };

  const addTable = () => {
    const nextNum = tables.length > 0 ? Math.max(...tables.map(t => t.number)) + 1 : 1;
    const newTable = { number: nextNum, status: 'green' as const, items: [] };
    const next = deDuplicateList([...tables, newTable]);
    setTables(next);
    if (db) set(ref(db, 'tables'), next);
  };

  const removeTable = () => {
    if (tables.length <= 1) return;
    const maxNum = Math.max(...tables.map(t => t.number));
    const next = deDuplicateList(tables.filter(t => t.number !== maxNum));
    setTables(next);
    if (db) set(ref(db, 'tables'), next);
  };

  const addMutationLog = (tableNumber: number, fromStatus: 'green' | 'red', toStatus: 'green' | 'red') => {
    const log: MutationLog = {
      id: 'mut_' + Date.now() + Math.random().toString(36).substring(2, 4),
      tableNumber,
      fromStatus,
      toStatus,
      timestamp: new Date().toISOString()
    };
    const next = deDuplicateList([...mutationLogs, log]);
    setMutationLogs(next);
    if (db) set(ref(db, 'mutationLogs'), next);
  };

  const setTableStatus = (tableNum: number, status: 'green' | 'red') => {
    const table = tables.find(t => t.number === tableNum);
    if (table && table.status !== status) {
      addMutationLog(tableNum, table.status, status);
    }
    const next = deDuplicateList(tables.map(t => t.number === tableNum ? { ...t, status } : t));
    setTables(next);
    if (db) set(ref(db, 'tables'), next);
  };

  const addItemsToTableBill = (tableNum: number, itemsToAdd: Omit<OrderItem, 'id' | 'costPrice'>[]) => {
    // Audit Green -> Red mutation if matching
    const targetTable = tables.find(t => t.number === tableNum);
    if (targetTable && targetTable.status === 'green') {
      addMutationLog(tableNum, 'green', 'red');
    }

    const nextTables = deDuplicateList(tables.map(t => {
      if (t.number === tableNum) {
        const updatedItems = [...t.items];
        
        itemsToAdd.forEach(item => {
          const existingIdx = updatedItems.findIndex(ui => ui.menuItemId === item.menuItemId);
          
          const masterMenu = menuItems.find(mi => mi.id === item.menuItemId);
          // Standard costPrice fallback logic
          const actualCost = 0;

          if (existingIdx > -1) {
            updatedItems[existingIdx].quantity += item.quantity;
          } else {
            updatedItems.push({
              ...item,
              costPrice: actualCost,
              id: 'oi_' + Date.now() + Math.random().toString(36).substr(2, 4)
            } as OrderItem);
          }
        });

        return {
          ...t,
          status: 'red' as const,
          items: deDuplicateList(updatedItems)
        };
      }
      return t;
    }));

    setTables(nextTables);
    if (db) set(ref(db, 'tables'), nextTables);

    // Reduce from inventory
    const nextMenu = deDuplicateList(menuItems.map(mi => {
      const matchingItem = itemsToAdd.find(item => item.menuItemId === mi.id && item.itemType === 'inventory');
      if (matchingItem) {
        return { ...mi, qty: Math.max(0, mi.qty - matchingItem.quantity) };
      }
      return mi;
    }));

    setMenuItems(nextMenu);
    if (db) set(ref(db, 'menuItems'), nextMenu);
  };

  // Add kitchen deletion/wastage log
  const addWastageRecord = (name: string, quantity: number, price: number, costPrice: number, tableNumber: number) => {
    const record: WastageRecord = {
      id: 'waste_' + Date.now() + Math.random().toString(36).substring(2, 4),
      name,
      quantity,
      price,
      costPrice: 0,
      tableNumber,
      timestamp: new Date().toISOString()
    };
    const next = deDuplicateList([...wastageHistory, record]);
    setWastageHistory(next);
    if (db) set(ref(db, 'wastageHistory'), next);
  };

  const removeItemFromTableBill = (tableNum: number, itemId: string) => {
    const table = tables.find(t => t.number === tableNum);
    if (!table) return;

    const itemToRemove = table.items.find(item => item.id === itemId);

    // If table was RED, this item was already logged/sent.
    // Deleting it constitutes kitchen wastage
    if (table.status === 'red' && itemToRemove) {
      addWastageRecord(
        itemToRemove.name,
        itemToRemove.quantity,
        itemToRemove.price,
        0,
        tableNum
      );
    }

    const nextTables = tables.map(t => {
      if (t.number === tableNum) {
        const remainingItems = t.items.filter(item => item.id !== itemId);
        const newStatus = remainingItems.length === 0 ? 'green' : 'red';
        if (t.status === 'red' && newStatus === 'green') {
          addMutationLog(tableNum, 'red', 'green');
        }
        return {
          ...t,
          status: newStatus as 'green' | 'red',
          items: remainingItems
        };
      }
      return t;
    });

    setTables(nextTables);
    if (db) set(ref(db, 'tables'), nextTables);

    if (itemToRemove && itemToRemove.itemType === 'inventory') {
      const nextMenu = menuItems.map(mi => {
        if (mi.id === itemToRemove.menuItemId) {
          return { ...mi, qty: mi.qty + itemToRemove.quantity };
        }
        return mi;
      });
      setMenuItems(nextMenu);
      if (db) set(ref(db, 'menuItems'), nextMenu);
    }
  };

  const updateTableBillItemQty = (tableNum: number, itemId: string, newQty: number) => {
    const table = tables.find(t => t.number === tableNum);
    const existingItem = table?.items.find(item => item.id === itemId);
    if (!existingItem || !table) return;

    if (newQty <= 0) {
      removeItemFromTableBill(tableNum, itemId);
      return;
    }

    const diff = newQty - existingItem.quantity;
    
    // If quantity is reduced, log the difference as kitchen wastage
    if (table.status === 'red' && diff < 0) {
      addWastageRecord(
        existingItem.name,
        Math.abs(diff),
        existingItem.price,
        0,
        tableNum
      );
    }

    let finalNewQty = newQty;
    if (existingItem.itemType === 'inventory' && diff > 0) {
      const menuItem = menuItems.find(mi => mi.id === existingItem.menuItemId);
      if (menuItem) {
        if (menuItem.qty < diff) {
          finalNewQty = existingItem.quantity + menuItem.qty;
        }
      }
    }

    const finalDiff = finalNewQty - existingItem.quantity;

    const nextTables = tables.map(t => {
      if (t.number === tableNum) {
        const updatedItems = t.items.map(item => {
          if (item.id === itemId) return { ...item, quantity: finalNewQty };
          return item;
         });
        return { ...t, items: updatedItems };
      }
      return t;
    });

    setTables(nextTables);
    if (db) set(ref(db, 'tables'), nextTables);

    if (existingItem.itemType === 'inventory' && finalDiff !== 0) {
      const nextMenu = menuItems.map(mi => {
        if (mi.id === existingItem.menuItemId) {
          return { ...mi, qty: Math.max(0, mi.qty - finalDiff) };
        }
        return mi;
      });
      setMenuItems(nextMenu);
      if (db) set(ref(db, 'menuItems'), nextMenu);
    }
  };

  const clearTableOrder = (tableNum: number) => {
    const targetTable = tables.find(t => t.number === tableNum);
    if (targetTable && targetTable.status === 'red') {
      addMutationLog(tableNum, 'red', 'green');
    }
    const nextTables = tables.map(t => t.number === tableNum ? { ...t, status: 'green' as const, items: [] } : t);
    setTables(nextTables);
    if (db) set(ref(db, 'tables'), nextTables);
  };

  // Add historical transaction to Firebase
  const addCompletedTransaction = (tx: CompletedTransaction) => {
    const next = deDuplicateList([...completedTransactions, tx]);
    setCompletedTransactions(next);
    if (db) set(ref(db, 'completedTransactions'), next);
  };

  const payBillFull = (tableNum: number, method: 'cash' | 'qr') => {
    const table = tables.find(t => t.number === tableNum);
    if (!table || table.items.length === 0) return;

    const totalBill = table.items.reduce((sum, item) => sum + (item.price * item.quantity), 0);

    // Save transaction histories before clearing out table active order nodes
    const tx: CompletedTransaction = {
      id: 'tx_' + Date.now() + Math.random().toString(36).substr(2, 4),
      timestamp: new Date().toISOString(),
      tableNumber: tableNum,
      items: table.items,
      subtotal: totalBill,
      total: totalBill,
      paymentMethod: method,
      paidAmountNow: totalBill,
      debtAmount: 0
    };
    addCompletedTransaction(tx);

    if (method === 'cash') {
      const nextVal = cashEarnings + totalBill;
      setCashEarnings(nextVal);
      if (db) set(ref(db, 'cashEarnings'), nextVal);
    } else {
      const nextVal = qrEarnings + totalBill;
      setQrEarnings(nextVal);
      if (db) set(ref(db, 'qrEarnings'), nextVal);
    }

    clearTableOrder(tableNum);
  };

  const payBillWithCredit = (
    tableNum: number,
    debtorName: string,
    amountPaidNow: number,
    paymentMethod: 'cash' | 'qr'
  ) => {
    const table = tables.find(t => t.number === tableNum);
    if (!table || table.items.length === 0) return;

    const totalBill = table.items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const debtAmount = Math.max(0, totalBill - amountPaidNow);

    // Log the completed transaction
    const tx: CompletedTransaction = {
      id: 'tx_cred_' + Date.now() + Math.random().toString(36).substr(2, 4),
      timestamp: new Date().toISOString(),
      tableNumber: tableNum,
      items: table.items,
      subtotal: totalBill,
      total: totalBill,
      paymentMethod: debtAmount > 0 ? 'credit' : paymentMethod,
      paidAmountNow: amountPaidNow,
      debtAmount,
      debtorName: debtorName.trim()
    };
    addCompletedTransaction(tx);

    // 1. Add amountPaidNow to total earnings
    if (amountPaidNow > 0) {
      if (paymentMethod === 'cash') {
        const nextVal = cashEarnings + amountPaidNow;
        setCashEarnings(nextVal);
        if (db) set(ref(db, 'cashEarnings'), nextVal);
      } else {
        const nextVal = qrEarnings + amountPaidNow;
        setQrEarnings(nextVal);
        if (db) set(ref(db, 'qrEarnings'), nextVal);
      }
    }

    // 2. Add or aggregate Credit Record
    const existingRecordIndex = creditRecords.findIndex(
      c => c.name.trim().toLowerCase() === debtorName.trim().toLowerCase()
    );

    const billDetail: CreditHistoryBill = {
      id: 'cb_' + Date.now(),
      date: new Date().toLocaleString(),
      items: table.items.map(item => ({
        name: item.name,
        quantity: item.quantity,
        price: item.price,
        costPrice: 0
      })),
      total: totalBill,
      paidAmountNow: amountPaidNow,
      debtAdded: debtAmount
    };

    let nextCredits: CreditRecord[] = [];
    if (existingRecordIndex > -1) {
      nextCredits = creditRecords.map((c, idx) => {
        if (idx === existingRecordIndex) {
          const updatedAccrued = c.totalCreditAccrued + debtAmount;
          const updatedPaid = c.totalPaid;
          return {
            ...c,
            totalCreditAccrued: updatedAccrued,
            remainingAmount: updatedAccrued - updatedPaid,
            bills: [billDetail, ...(c.bills || [])]
          };
        }
        return c;
      });
    } else {
      const newRecord: CreditRecord = {
        id: 'cred_' + Date.now(),
        name: debtorName.trim(),
        totalCreditAccrued: debtAmount,
        totalPaid: 0,
        remainingAmount: debtAmount,
        bills: [billDetail],
        payments: []
      };
      nextCredits = [newRecord, ...creditRecords];
    }

    setCreditRecords(nextCredits);
    if (db) set(ref(db, 'creditRecords'), nextCredits);

    clearTableOrder(tableNum);
  };

  const payOutstandingCredit = (creditId: string, amountToPay: number, method: 'cash' | 'qr') => {
    const debtor = creditRecords.find(c => c.id === creditId);
    if (!debtor) return;

    const nextCredits = creditRecords.map(c => {
      if (c.id === creditId) {
        const updatedPaid = c.totalPaid + amountToPay;
        const updatedRemaining = Math.max(0, c.remainingAmount - amountToPay);
        return {
          ...c,
          totalPaid: updatedPaid,
          remainingAmount: updatedRemaining,
          payments: [
            {
              date: new Date().toLocaleString(),
              amountPaid: amountToPay,
              method
            },
            ...(c.payments || [])
          ]
        };
      }
      return c;
    });

    setCreditRecords(nextCredits);
    if (db) set(ref(db, 'creditRecords'), nextCredits);

    // Also write a completed transaction to track credit recoveries!
    const tx: CompletedTransaction = {
      id: 'tx_payback_' + Date.now() + Math.random().toString(36).substr(2, 4),
      timestamp: new Date().toISOString(),
      tableNumber: 0,
      items: [],
      subtotal: amountToPay,
      total: amountToPay,
      paymentMethod: method,
      paidAmountNow: amountToPay,
      debtAmount: 0,
      debtorName: debtor.name
    };
    addCompletedTransaction(tx);

    if (method === 'cash') {
      const nextVal = cashEarnings + amountToPay;
      setCashEarnings(nextVal);
      if (db) set(ref(db, 'cashEarnings'), nextVal);
    } else {
      const nextVal = qrEarnings + amountToPay;
      setQrEarnings(nextVal);
      if (db) set(ref(db, 'qrEarnings'), nextVal);
    }
  };

  const deleteCreditRecord = (creditId: string) => {
    const next = creditRecords.filter(c => c.id !== creditId);
    setCreditRecords(next);
    if (db) set(ref(db, 'creditRecords'), next);
  };

  // Automated Midnight Rollover Tracker
  useEffect(() => {
    if (!lastActiveDate || !hasSetOpeningCash) return;

    const checkMidnightRollover = () => {
      const todayStr = getLocalDateString();
      if (lastActiveDate !== todayStr) {
        const totalCashExpenses = expenses.filter(e => e.method === 'cash').reduce((sum, e) => sum + e.amount, 0);
        const closingCash = opening_cash + cashEarnings - totalCashExpenses;
        const newOpeningCash = Math.max(0, closingCash);

        // 1. Local state updates
        setOpeningCash(newOpeningCash);
        setCashEarnings(0);
        setQrEarnings(0);
        setExpenses([]);
        setHasSetOpeningCash(true);
        setLastActiveDate(todayStr);

        // 2. Synchronize to localStorage
        safeLocalStorage.setItem('gastro_opening_cash', newOpeningCash.toString());
        safeLocalStorage.setItem('gastro_cash_earnings', '0');
        safeLocalStorage.setItem('gastro_qr_earnings', '0');
        safeLocalStorage.setItem('gastro_expenses', '[]');
        safeLocalStorage.setItem('gastro_has_set_opening_cash', 'true');
        safeLocalStorage.setItem('gastro_last_active_date', todayStr);

        // 3. Synchronize to Firebase DB
        if (db) {
          set(ref(db, 'opening_cash'), newOpeningCash);
          set(ref(db, 'cashEarnings'), 0);
          set(ref(db, 'qrEarnings'), 0);
          set(ref(db, 'expenses'), []);
          set(ref(db, 'hasSetOpeningCash'), true);
          set(ref(db, 'lastActiveDate'), todayStr);
        }

        console.log(`[MIDNIGHT ROLLOVER] Automated midnight transition completed. Previous Date: ${lastActiveDate} -> Today: ${todayStr}. Rolled closing balance Rs. ${closingCash} to Opening Cash.`);
      }
    };

    checkMidnightRollover();
    const interval = setInterval(checkMidnightRollover, 60000); // Check once per minute
    return () => clearInterval(interval);
  }, [lastActiveDate, hasSetOpeningCash, opening_cash, cashEarnings, expenses]);

  // Elevated accountant modifiers
  const handleSetOpeningCash = (val: number) => {
    setOpeningCash(val);
    if (db) set(ref(db, 'opening_cash'), val);
  };

  const handleSetHasSetOpeningCash = (val: boolean) => {
    setHasSetOpeningCash(val);
    if (db) set(ref(db, 'hasSetOpeningCash'), val);

    if (val) {
      const todayStr = getLocalDateString();
      setLastActiveDate(todayStr);
      if (db) set(ref(db, 'lastActiveDate'), todayStr);
      safeLocalStorage.setItem('gastro_last_active_date', todayStr);
    }
  };

  const addExpense = (name: string, amount: number, method: 'cash' | 'qr') => {
    const newExp = {
      id: 'exp_' + Date.now() + Math.random().toString(36).substr(2, 4),
      name: name.trim(),
      amount,
      method,
      date: new Date().toISOString()
    };
    const next = [...expenses, newExp];
    setExpenses(next);
    if (db) set(ref(db, 'expenses'), next);
  };

  const removeExpense = (id: string) => {
    const next = expenses.filter(ex => ex.id !== id);
    setExpenses(next);
    if (db) set(ref(db, 'expenses'), next);
  };

  const factoryResetSystem = () => {
    // 1. Generate clean initial tables
    const initialTables: Table[] = [];
    for (let i = 1; i <= 9; i++) {
      initialTables.push({ number: i, status: 'green', items: [] });
    }
    const initialMenu = PRESET_MENU_ITEMS;

    // 2. Erase from localStorage
    const keysToRemove = [
      'gastro_menu', 'gastro_tables', 'gastro_credits', 'gastro_completed_transactions',
      'gastro_wastage_history', 'gastro_mutation_logs', 'gastro_cash_earnings',
      'gastro_qr_earnings', 'gastro_opening_cash', 'gastro_has_set_opening_cash',
      'gastro_expenses', 'gastro_last_active_date'
    ];
    keysToRemove.forEach(key => safeLocalStorage.removeItem(key));

    // 3. Reset React contexts instantly 
    setMenuItems(initialMenu);
    setTables(initialTables);
    setCreditRecords([]);
    setCompletedTransactions([]);
    setWastageHistory([]);
    setMutationLogs([]);
    setCashEarnings(0);
    setQrEarnings(0);
    setOpeningCash(0);
    setHasSetOpeningCash(false);
    setExpenses([]);
    setLastActiveDate('');

    // 4. Update the core Firebase DB root record
    if (db) {
      const rootRef = ref(db, '/');
      const initialDb = {
        menuItems: initialMenu,
        tables: initialTables,
        creditRecords: [],
        completedTransactions: [],
        wastageHistory: [],
        mutationLogs: [],
        cashEarnings: 0,
        qrEarnings: 0,
        opening_cash: 0,
        hasSetOpeningCash: false,
        expenses: [],
        lastActiveDate: ''
      };
      set(rootRef, initialDb);
    }
  };


  const totalEarnings = cashEarnings + qrEarnings;

  const unpaidBills = tables.reduce((acc, table) => {
    return acc;
  }, {});

  return (
    <RestaurantContext.Provider
      value={{
        menuItems,
        tables,
        creditRecords,
        completedTransactions,
        wastageHistory,
        mutationLogs,
        
        totalEarnings,
        cashEarnings,
        qrEarnings,
        unpaidBills,
        addMenuItem,
        updateMenuItem,
        deleteMenuItem,
        updateInventoryQty,
        addTable,
        removeTable,
        setTableStatus,
        addItemsToTableBill,
        removeItemFromTableBill,
        updateTableBillItemQty,
        clearTableOrder,
        payBillFull,
        payBillWithCredit,
        payOutstandingCredit,
        deleteCreditRecord,

        // Accountant state exports
        opening_cash,
        setOpeningCash: handleSetOpeningCash,
        hasSetOpeningCash,
        setHasSetOpeningCash: handleSetHasSetOpeningCash,
        expenses,
        addExpense,
        removeExpense,
        lastActiveDate,
        setLastActiveDate,
        factoryResetSystem
      }}
    >
      {children}
    </RestaurantContext.Provider>
  );
};

export const useRestaurant = () => {
  const context = useContext(RestaurantContext);
  if (context === undefined) {
    throw new Error('useRestaurant must be used within a RestaurantProvider');
  }
  return context;
};
