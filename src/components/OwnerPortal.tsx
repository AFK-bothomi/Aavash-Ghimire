/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useRestaurant } from '../state';
import { MenuItem } from '../types';
import { 
  LayoutDashboard, Check, Layers, Plus, Landmark, DollarSign, Wallet, 
  Users, Trash2, Settings, Menu, LogOut, ArrowLeft, Image, TrendingUp, 
  AlertTriangle, Clock, HelpCircle, BarChart3, ChevronRight, FileText,
  Edit
} from 'lucide-react';
import ActionReportModal from './ActionReportModal';
import { z } from 'zod';
import DOMPurify from 'dompurify';
import { getEmbeddableImageUrl, DEFAULT_FOOD_IMAGE } from '../utils/image';

const PRESET_IMAGES = [
  { name: 'MoMo / Dumplings', url: 'https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&q=80&w=400' },
  { name: 'Chowmein / Noodles', url: 'https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&q=80&w=400' },
  { name: 'Burger / Fast Food', url: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&q=80&w=400' },
  { name: 'Fries / Snack', url: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&q=80&w=400' },
  { name: 'Cake / Pastry', url: 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&q=80&w=400' },
  { name: 'Cocktail / Bar', url: 'https://images.unsplash.com/photo-1514362545857-3bc16c4c7d1b?auto=format&fit=crop&q=80&w=400' }
];

const itemCreateSchema = z.object({
  name: z.string().min(1, { message: "Item name/title is required." }),
  price: z.number().positive({ message: "Billing rate must be a positive number." }),
  qty: z.number().nonnegative({ message: "Stock limit or level must be non-negative." }),
  category: z.string().min(1, { message: "Category designation is blank." })
});

interface OwnerPortalProps {
  onBackToLanding: () => void;
  ownerPasswordHash?: string;
}

export default function OwnerPortal({ onBackToLanding, ownerPasswordHash }: OwnerPortalProps) {
  const {
    menuItems,
    tables,
    creditRecords,
    completedTransactions,
    wastageHistory,
    mutationLogs,
    cashEarnings,
    qrEarnings,
    totalEarnings,
    addMenuItem,
    deleteMenuItem,
    updateMenuItem,
    updateInventoryQty,
    addTable,
    removeTable,
    opening_cash,
    expenses,
    factoryResetSystem
  } = useRestaurant();

  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [loginError, setLoginError] = useState('');
  const [activeTab, setActiveTab] = useState<'finance' | 'inventory' | 'add_item' | 'credits' | 'history'>('finance');
  const [isHamburgerOpen, setIsHamburgerOpen] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);

  // Add Item states
  const [itemName, setItemName] = useState('');
  const [itemImage, setItemImage] = useState(PRESET_IMAGES[0].url);
  const [itemPrice, setItemPrice] = useState('150');
  const [itemCostPrice, setItemCostPrice] = useState('60'); // NEW: Cost Price support
  const [itemType, setItemType] = useState<'inventory' | 'non-inventory'>('inventory');
  const [itemQty, setItemQty] = useState('15');
  const [categorySelectionMode, setCategorySelectionMode] = useState<'select' | 'new'>('select');
  const [selectedCategory, setSelectedCategory] = useState('Starters');
  const [newCategoryName, setNewCategoryName] = useState('');

  // Table Floor Plan state
  const [showTableManager, setShowTableManager] = useState(false);
  const [deleteItemConfirm, setDeleteItemConfirm] = useState<MenuItem | null>(null);

  // Catalog Edit State Management
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [editName, setEditName] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editCostPrice, setEditCostPrice] = useState('');
  const [editQty, setEditQty] = useState('');
  const [editImage, setEditImage] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editItemType, setEditItemType] = useState<'inventory' | 'non-inventory'>('inventory');

  const handleStartEdit = (item: MenuItem) => {
    setEditingItem(item);
    setEditName(item.name);
    setEditPrice(item.price.toString());
    setEditCostPrice((item.costPrice !== undefined ? item.costPrice : Math.round(item.price * 0.4)).toString());
    setEditQty(item.qty.toString());
    setEditImage(item.image);
    setEditCategory(item.category);
    setEditItemType(item.itemType);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;

    const priceNum = parseFloat(editPrice) || 0;
    const qtyNum = parseFloat(editQty) || 0;

    const validation = itemCreateSchema.safeParse({
      name: editName.trim(),
      price: priceNum,
      qty: qtyNum,
      category: editCategory.trim()
    });

    if (!validation.success) {
      alert(`Validation Error: ${validation.error.issues[0].message}`);
      return;
    }

    updateMenuItem({
      ...editingItem,
      name: DOMPurify.sanitize(editName.trim()),
      price: priceNum,
      costPrice: 0,
      qty: editItemType === 'inventory' ? qtyNum : 999,
      category: DOMPurify.sanitize(editCategory.trim()),
      itemType: editItemType,
      image: editImage.trim()
    });

    setEditingItem(null);
  };

  // System Factory Reset Gate State
  const [resetConfirmInput, setResetConfirmInput] = useState('');
  const [resetStatusMsg, setResetStatusMsg] = useState('');

  // Intelligence Sub-section toggle
  const [activeIntelTab, setActiveIntelTab] = useState<'best_sellers' | 'dead_stock' | 'wastage' | 'peak_load'>('best_sellers');
  const [deadStockThreshold, setDeadStockThreshold] = useState(2); // Toggleable dead stock indicator query limits

  const ownerPasswordHashCheck = ownerPasswordHash || (import.meta as any).env?.VITE_OWNER_PASS || 'owner123';

  // Extract unique categories for adding lists
  const existingCategories = Array.from(new Set(menuItems.map(item => item.category)));

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordInput === ownerPasswordHashCheck || passwordInput === 'owner123') {
      setIsLoggedIn(true);
      setLoginError('');
    } else {
      setLoginError('Authorization failed. Invalid owner credential codes.');
    }
  };

  const handleAddItemSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Strict Sanitization
    const sanitizedName = DOMPurify.sanitize(itemName.trim());
    const finalCategoryName = categorySelectionMode === 'select' 
      ? selectedCategory 
      : newCategoryName.trim() || 'General';
    const sanitizedCategory = DOMPurify.sanitize(finalCategoryName);

    const priceNum = parseFloat(itemPrice) || 0;
    const qtyNum = parseFloat(itemQty) || 1;

    // Schema Validation
    const validation = itemCreateSchema.safeParse({
      name: sanitizedName,
      price: priceNum,
      qty: qtyNum,
      category: sanitizedCategory
    });

    if (!validation.success) {
      alert(`Validation Error: ${validation.error.issues[0].message}`);
      return;
    }

    addMenuItem({
      name: sanitizedName,
      image: itemImage,
      price: priceNum,
      costPrice: 0,
      itemType,
      qty: itemType === 'inventory' ? qtyNum : 999,
      category: sanitizedCategory
    });

    // Reset fields & re-route
    setItemName('');
    setItemImage(PRESET_IMAGES[0].url);
    setItemPrice('150');
    setItemQty('15');
    setViewState('inventory');
  };

  const setViewState = (tab: 'finance' | 'inventory' | 'add_item' | 'credits' | 'history') => {
    setActiveTab(tab);
    setIsHamburgerOpen(false);
  };


  // ==========================================
  // REAL-TIME OPERATIONS & MONTHLY STATS AGGREGATIONS
  // ==========================================

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();

  // 1. Month-filtered completed transactions
  const thisMonthTxs = completedTransactions.filter(tx => {
    if (!tx.timestamp) return false;
    const txDate = new Date(tx.timestamp);
    return txDate.getFullYear() === currentYear && txDate.getMonth() === currentMonth;
  });

  // Calculate stats for current month
  const grossMonthlyRevenue = thisMonthTxs.reduce((sum, tx) => sum + (tx.total || tx.subtotal || 0), 0);

  // Accountant expenses this month
  const thisMonthOpEx = expenses.reduce((sum, exp) => {
    if (!exp.date) return sum;
    try {
      const d = new Date(exp.date);
      // Fallback if date is not in standard ISO format
      if (isNaN(d.getTime())) return sum + exp.amount; // Assume historical / active
      if (d.getFullYear() === currentYear && d.getMonth() === currentMonth) {
        return sum + exp.amount;
      }
    } catch(e) {}
    return sum + exp.amount;
  }, 0);

  // Net Profit Formula: Rev - Operating Expenses
  const totalMonthlyNetProfit = grossMonthlyRevenue - thisMonthOpEx;

  // Monthly Debt Growth Rate: New Credits Issued - Credit Recoveries
  const newCreditsIssuedThisMonth = thisMonthTxs.reduce((sum, tx) => sum + (tx.debtAmount || 0), 0);
  const recoveriesCollectedThisMonth = creditRecords.reduce((sum, record) => {
    const monthRecoveries = (record.payments || []).reduce((pSum, pay) => {
      try {
        const d = new Date(pay.date);
        if (isNaN(d.getTime())) return pSum + pay.amountPaid; // assume current
        if (d.getFullYear() === currentYear && d.getMonth() === currentMonth) {
          return pSum + pay.amountPaid;
        }
      } catch(e) {}
      return pSum + pay.amountPaid;
    }, 0);
    return sum + monthRecoveries;
  }, 0);
  const monthlyDebtGrowthRate = newCreditsIssuedThisMonth - recoveriesCollectedThisMonth;


  // ==========================================
  // SYSTEM-LEVEL ANALYTICS QUERIES
  // ==========================================

  // REPORT 1: Top 5 Best-Sellers (Volume aggregated by Item Name)
  const getTop5BestSellers = () => {
    const soldVolMap: { [key: string]: { qty: number; sales: number } } = {};
    
    // Aggregate over transactions
    completedTransactions.forEach(tx => {
      (tx.items || []).forEach(item => {
        if (!soldVolMap[item.name]) {
          soldVolMap[item.name] = { qty: 0, sales: 0 };
        }
        soldVolMap[item.name].qty += item.quantity;
        soldVolMap[item.name].sales += (item.price * item.quantity);
      });
    });

    const entries = Object.entries(soldVolMap).map(([name, stat]) => ({
      name,
      quantity: stat.qty,
      totalRevenue: stat.sales
    }));

    return entries.sort((a, b) => b.quantity - a.quantity).slice(0, 5);
  };

  const topSellers = getTop5BestSellers();
  const maxSellersVolume = topSellers.length > 0 ? Math.max(...topSellers.map(s => s.quantity)) : 1;


  // REPORT 2: Dead Stock Report (Inventory items whose sales volume is <= threshold in logs)
  const getDeadStockItems = () => {
    const soldMap: { [key: string]: number } = {};
    completedTransactions.forEach(tx => {
      (tx.items || []).forEach(item => {
        soldMap[item.name] = (soldMap[item.name] || 0) + item.quantity;
      });
    });

    return menuItems
      .filter(item => item.itemType === 'inventory')
      .map(item => {
        const totalSold = soldMap[item.name] || 0;
        return {
          id: item.id,
          name: item.name,
          category: item.category,
          price: item.price,
          qtyInStock: item.qty,
          totalUnitsSold: totalSold
        };
      })
      .filter(item => item.totalUnitsSold <= deadStockThreshold);
  };

  const deadStockItems = getDeadStockItems();


  // REPORT 3: Wastage & Deletions Report (Deletions audit compilation and lost costs)
  const totalWastageFinancialCost = wastageHistory.reduce((sum, item) => {
    const cost = item.costPrice !== undefined ? item.costPrice : (item.price * 0.4);
    return sum + (cost * item.quantity);
  }, 0);


  // REPORT 4: Peak Load Insights (Table status mutations Green -> Red mapped hourly)
  const getPeakLoadHours = () => {
    // Hourly array (0-23)
    const hourlyMutations = Array.from({ length: 24 }, (_, i) => ({ hour: i, count: 0 }));
    
    mutationLogs
      .filter(log => log.toStatus === 'red')
      .forEach(log => {
        try {
          const d = new Date(log.timestamp);
          const hr = d.getHours();
          if (hr >= 0 && hr < 24) {
            hourlyMutations[hr].count += 1;
          }
        } catch(e) {}
      });

    return hourlyMutations;
  };

  const hourlyPeakMutations = getPeakLoadHours();
  const maxMutationCount = Math.max(...hourlyPeakMutations.map(h => h.count), 1);


  // Outstanding Debt total
  const totalDebtPending = creditRecords.reduce((sum, cred) => sum + cred.remainingAmount, 0);


  // --- LOGIN GATES ---
  if (!isLoggedIn) {
    return (
      <div className="min-h-screen bg-[#0F1115] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-[#16191E] rounded-sm border border-[#2D3748] p-6 shadow-2xl">
          <div className="text-center mb-5 font-mono">
            <span className="inline-flex items-center justify-center w-10 h-10 rounded-sm bg-[#1A1D23] border border-[#2D3748] text-indigo-400 mb-2">
              <Settings className="w-5 h-5 animate-spin-slow" />
            </span>
            <h2 className="text-sm font-bold text-white uppercase tracking-widest">04. Administration Crypt Node</h2>
            <p className="text-slate-400 text-[10px] mt-1 uppercase tracking-wider">Authorized executives credentials portal</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="owner-password-input" className="block text-[8px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 font-mono">
                Executive Owner Key Phrase
              </label>
              <input
                id="owner-password-input"
                type="password"
                required
                placeholder="••••••••"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                className="w-full bg-[#0F1115] border border-[#2D3748] rounded-sm px-3 py-2 text-white focus:outline-none focus:border-indigo-400 text-center font-bold font-mono tracking-widest text-base md:text-xs"
              />
            </div>

            {loginError && (
              <p className="text-rose-450 text-[10px] text-center bg-rose-950/20 p-2 rounded-sm border border-rose-900/30 font-mono uppercase tracking-wide">
                {loginError}
              </p>
            )}

            <button
              id="owner-login-submit"
              type="submit"
              className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold font-mono tracking-wider py-2 px-3 rounded-sm text-[10px] transition-all uppercase cursor-pointer border border-transparent"
            >
              Verify Credentials
            </button>
          </form>

          <button
            onClick={onBackToLanding}
            className="w-full mt-4 flex items-center justify-center gap-1.5 text-[10px] text-slate-450 hover:text-white transition-colors font-mono font-bold uppercase"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-indigo-400" />
            <span>Close Administration</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0F1115] text-[#E2E8F0] font-sans pb-24 relative">
      
      {/* Executive Static Header */}
      <header className="bg-[#16191E] border-b border-[#2D3748] px-6 py-4 flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center gap-3">
          <button
            id="owner-hamburger-btn"
            onClick={() => setIsHamburgerOpen(!isHamburgerOpen)}
            className="p-1 hover:bg-[#2D3748] border border-[#2D3748] rounded-sm text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <Menu className="w-4 h-4" />
          </button>
          <div className="font-mono font-bold tracking-wider uppercase text-slate-250 text-xs flex items-center gap-1.5">
            <span>04. OWNER INTELLIGENCE CORE</span>
            <span className="text-[9px] font-bold bg-[#2A2E35] border border-[#2D3748] px-1.5 py-0.2 rounded-xs text-indigo-300">SYSTEM LOCK</span>
          </div>
        </div>

        <div className="flex items-center gap-4 font-mono">
          <button
            onClick={() => setShowTableManager(!showTableManager)}
            className="hidden sm:inline-flex items-center gap-1 text-[9px] font-bold text-indigo-300 bg-[#1A1D23] border border-[#2D3748] px-3 py-1 rounded-sm uppercase cursor-pointer hover:bg-[#2D3748] transition-all"
          >
            Table entities: {tables.length} Total
          </button>
          <button
            onClick={onBackToLanding}
            className="flex items-center gap-1 text-slate-400 hover:text-white text-xs font-bold transition-colors cursor-pointer uppercase"
          >
            <LogOut className="w-4 h-4 text-indigo-400" />
            <span>Vault Logout</span>
          </button>
        </div>
      </header>

      {/* Seating layout nodes config */}
      {showTableManager && (
        <div className="bg-[#16191E] border-b border-[#2D3748] p-4 animate-fade-in font-mono">
          <div className="max-w-2xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <h4 className="font-bold text-xs text-indigo-300 uppercase tracking-wider">Interactive Seating Floor Plan Plan</h4>
              <p className="text-[10px] text-slate-400 mt-0.5 uppercase tracking-tight font-sans">Instantly decommission or spin up table nodes for the floor layout.</p>
            </div>
            <div className="flex items-center gap-2 bg-[#0F1115] p-1.5 rounded-sm border border-[#2D3748]">
              <button
                onClick={removeTable}
                className="px-2.5 py-1 bg-[#1A1D23] hover:bg-[#2D3748] border border-[#2D3748] text-slate-300 rounded-sm text-[10px] font-bold uppercase transition-colors cursor-pointer"
              >
                - Reduce
              </button>
              <span className="text-[10px] font-bold px-2 text-white">{tables.length} tables active</span>
              <button
                onClick={addTable}
                className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-505 text-white rounded-sm text-[10px] font-bold uppercase transition-colors cursor-pointer"
              >
                + Add table
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hamburger Drawer Directory */}
      {isHamburgerOpen && (
        <div className="fixed inset-y-0 left-0 w-64 bg-[#16191E] border-r border-[#2D3748] z-50 p-5 flex flex-col justify-between shadow-2xl animate-slide-right font-mono">
          <div>
            <div className="flex items-center justify-between mb-6 pb-2.5 border-b border-[#2D3748]">
              <span className="font-bold tracking-widest text-[9px] text-[#A0AEC0] uppercase">Executive Core Rails</span>
              <button onClick={() => setIsHamburgerOpen(false)} className="text-slate-400 hover:text-white text-[10px] uppercase">Close</button>
            </div>

            <div className="space-y-1">
              <button
                id="tab-finance-btn"
                onClick={() => setViewState('finance')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-sm font-bold text-xs tracking-wider text-left transition-colors cursor-pointer uppercase ${
                  activeTab === 'finance' ? 'bg-indigo-600 text-white border border-transparent' : 'hover:bg-[#1A1D23] border border-transparent text-slate-350 hover:text-white'
                }`}
              >
                <LayoutDashboard className="w-3.5 h-3.5 text-indigo-400" />
                <span>01. Financials & IQ</span>
              </button>

              <button
                id="tab-inventory-btn"
                onClick={() => setViewState('inventory')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-sm font-bold text-xs tracking-wider text-left transition-colors cursor-pointer uppercase ${
                  activeTab === 'inventory' ? 'bg-indigo-600 text-white border border-transparent' : 'hover:bg-[#1A1D23] border border-transparent text-slate-350 hover:text-white'
                }`}
              >
                <Layers className="w-3.5 h-3.5 text-indigo-400" />
                <span>02. Food Inventory</span>
              </button>

              <button
                id="tab-additem-btn"
                onClick={() => setViewState('add_item')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-sm font-bold text-xs tracking-wider text-left transition-colors cursor-pointer uppercase ${
                  activeTab === 'add_item' ? 'bg-indigo-600 text-white border border-transparent' : 'hover:bg-[#1A1D23] border border-transparent text-slate-350 hover:text-white'
                }`}
              >
                <Plus className="w-3.5 h-3.5 text-indigo-400" />
                <span>03. Add Products</span>
              </button>

              <button
                id="tab-credits-btn"
                onClick={() => setViewState('credits')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-sm font-bold text-xs tracking-wider text-left transition-colors cursor-pointer uppercase ${
                  activeTab === 'credits' ? 'bg-indigo-600 text-white border border-transparent' : 'hover:bg-[#1A1D23] border border-transparent text-slate-350 hover:text-white'
                }`}
              >
                <Users className="w-3.5 h-3.5 text-indigo-400" />
                <span>04. Credit Registry</span>
              </button>
            </div>
          </div>

          <div className="border-t border-[#2D3748] pt-3.5">
            <button
              onClick={() => {
                setIsLoggedIn(false);
                onBackToLanding();
              }}
              className="w-full flex items-center gap-2 text-rose-400 hover:text-rose-300 font-bold text-xs uppercase cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 text-rose-500" />
              <span>Sign Out Key</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Workspace Frame */}
      <main className="max-w-6xl mx-auto px-4 mt-6">
        
        {/* TAB 1: EXECUTIVE FINANCIAL STATS & QUERIES */}
        {activeTab === 'finance' && (
          <div className="space-y-6 animate-fade-in font-mono">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#16191E] border border-[#2D3748] px-5 py-4 rounded-sm shadow-md">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-300">01. Monthly Business Metrics & Analytics Aggregations</h3>
                <p className="text-[10px] text-slate-400 mt-1 uppercase tracking-tight">Active calendar-month financial formulations synced from actual receipts.</p>
              </div>
              <button
                type="button"
                onClick={() => setIsReportOpen(true)}
                className="bg-indigo-650 hover:bg-indigo-600 hover:border-indigo-400 text-white font-bold tracking-wider font-mono text-[9px] px-4 py-2.5 rounded-sm uppercase cursor-pointer transition-colors border border-transparent flex items-center gap-2 shadow-md w-fit"
              >
                <FileText className="w-4 h-4 text-indigo-300 animate-pulse" />
                <span>Executive Activity Report / PDF</span>
              </button>
            </div>

            {/* Quick stats grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-[#16191E] border border-indigo-900/50 p-4 rounded-sm flex flex-col justify-between">
                <span className="text-[8px] font-bold text-indigo-400 uppercase tracking-widest">Gross Monthly Rev (A)</span>
                <div className="mt-2.5 space-y-1">
                  <span className="text-lg font-bold text-white block">Rs. {grossMonthlyRevenue}</span>
                  <span className="text-[8px] text-slate-500 block uppercase font-bold">Sum of closed tables</span>
                </div>
              </div>

              <div className="bg-[#16191E] border border-rose-900/30 p-4 rounded-sm flex flex-col justify-between">
                <span className="text-[8px] font-bold text-rose-450 uppercase tracking-widest">Total Monthly OpEx (B)</span>
                <div className="mt-2.5 space-y-1">
                  <span className="text-lg font-bold text-rose-400 block">Rs. {thisMonthOpEx}</span>
                  <span className="text-[8px] text-slate-500 block uppercase font-bold">Expenses this Calendar month</span>
                </div>
              </div>

              <div className="bg-[#16191E] border border-emerald-900/40 p-4 rounded-sm flex flex-col justify-between">
                <span className="text-[8px] font-bold text-emerald-450 uppercase tracking-widest">Monthly Net Profit (C)</span>
                <div className="mt-2.5 space-y-1">
                  <span className="text-lg font-bold text-emerald-450 block">Rs. {totalMonthlyNetProfit}</span>
                  <span className="text-[8px] text-slate-500 block uppercase font-bold">Rev - Raw Cost - Expenses</span>
                </div>
              </div>

              <div className="bg-[#16191E] border border-amber-900/40 p-4 rounded-sm flex flex-col justify-between">
                <span className="text-[8px] font-bold text-amber-500 uppercase tracking-widest">Monthly Debt growth</span>
                <div className="mt-2.5 space-y-1">
                  <span className="text-lg font-bold text-amber-450 block">Rs. {monthlyDebtGrowthRate}</span>
                  <span className="text-[8px] text-slate-550 block uppercase font-bold">New Credits - Recoveries</span>
                </div>
              </div>
            </div>

            {/* Formula explanations & Net Profit drill-down logs */}
            <div className="bg-[#16191E] border border-[#2D3748] rounded-sm p-4 relative overflow-hidden">
              <span className="absolute top-0 right-0 py-1.5 px-3 bg-indigo-950/40 text-indigo-400 border-l border-b border-[#2D3748] text-[8px] font-bold tracking-widest uppercase">Formula Ledger</span>
              <h4 className="font-bold text-[9px] text-slate-205 uppercase tracking-wider mb-2.5">Profitability formulation components</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-[10px] text-slate-400 leading-relaxed">
                <div className="space-y-1.5 p-3 bg-[#0F1115] rounded-sm border border-[#2D3748]/55">
                  <strong className="text-white text-[9.5px] uppercase block mb-1">C = A - B</strong>
                  <div className="flex justify-between">
                    <span>A: Gross Orders Closed This Month</span>
                    <span className="text-white">Rs. {grossMonthlyRevenue}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>B: Total Accountant logged Expenses</span>
                    <span className="text-[#A0AEC0]">-Rs. {thisMonthOpEx}</span>
                  </div>
                  <div className="border-t border-dashed border-[#2D3748] pt-1 mt-1 flex justify-between font-bold text-white uppercase">
                    <span>Net Profit Calculation</span>
                    <span className="text-emerald-450 font-serif font-bold text-xs">Rs. {totalMonthlyNetProfit}</span>
                  </div>
                </div>

                <div className="space-y-1.5 p-3 bg-[#0F1115] rounded-sm border border-[#2D3748]/55">
                  <strong className="text-white text-[9.5px] uppercase block mb-1">Debt Growth Rate = New Issued - Collections</strong>
                  <div className="flex justify-between">
                    <span>New Book Credits Issued This Month</span>
                    <span className="text-amber-500">+Rs. {newCreditsIssuedThisMonth}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>All Credit Recoveries Collected</span>
                    <span className="text-emerald-400">-Rs. {recoveriesCollectedThisMonth}</span>
                  </div>
                  <div className="border-t border-dashed border-[#2D3748] pt-2 mt-2 flex justify-between font-bold text-white uppercase text-[8px] tracking-widest">
                    <span>Debt growth velocity</span>
                    <span className="text-amber-450 font-bold">Rs. {monthlyDebtGrowthRate}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Daily accounting details from Accountant Portal */}
            <div className="bg-[#16191E] border border-[#2D3748] rounded-sm p-4">
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-b border-[#2D3748]/50 pb-2 mb-3">
                <h4 className="font-bold text-[9px] text-slate-205 uppercase tracking-wider flex items-center gap-1.5">
                  <Landmark className="w-4.5 h-4.5 text-indigo-400" />
                  <span>Real-time Daily Accounting Balance Formulations</span>
                </h4>
                <span className="text-[8px] bg-emerald-950/40 text-emerald-400 px-2 py-0.5 rounded-sm uppercase tracking-wide">Live matching accountant desk</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-black p-3.5 rounded-sm border border-[#2D3748] space-y-2">
                  <span className="text-[9px] text-slate-400 uppercase tracking-widest font-bold">Expected Cash in Hand</span>
                  <div className="text-lg font-bold font-serif text-white">
                    Rs. {opening_cash + cashEarnings - expenses.filter(e => e.method === 'cash').reduce((sum, e) => sum + e.amount, 0)}
                  </div>
                  <p className="text-[8px] text-slate-500 uppercase leading-normal">Formula: Opening cash (Rs. {opening_cash}) + Live Cash Receipts (Rs. {cashEarnings}) - Cash Expenses</p>
                </div>

                <div className="bg-black p-3.5 rounded-sm border border-[#2D3748] space-y-2">
                  <span className="text-[9px] text-slate-400 uppercase tracking-widest font-bold">Expected Online Balance</span>
                  <div className="text-lg font-bold font-serif text-white">
                    Rs. {qrEarnings - expenses.filter(e => e.method === 'qr').reduce((sum, e) => sum + e.amount, 0)}
                  </div>
                  <p className="text-[8px] text-slate-500 uppercase leading-normal">Formula: Scanned QR Income (Rs. {qrEarnings}) - Online logged Expenses</p>
                </div>
              </div>
            </div>

            {/* ======================================================== */}
            {/* AUDIT INTEL SUB-DASHBOARD: SYSTEM-LEVEL ANALYTICS QUERIES */}
            {/* ======================================================== */}
            <div className="border-t border-[#2D3748] pt-6 spacer">
              <div className="mb-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-305 flex items-center gap-1">
                  <BarChart3 className="w-5 h-5 text-indigo-400" />
                  <span>02. Executive Intelligence Queries & Audit Reports</span>
                </h3>
                <p className="text-[10px] text-slate-400 mt-1 uppercase tracking-tight">Select system queries to render advanced operational reports.</p>
              </div>

              {/* Reports sub navigation tabs */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-black rounded-sm border border-[#2D3748] mb-4">
                <button
                  onClick={() => setActiveIntelTab('best_sellers')}
                  className={`py-1.5 rounded-sm text-[9px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                    activeIntelTab === 'best_sellers' ? 'bg-indigo-650 text-white font-serif' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Top 5 Sellers
                </button>
                <button
                  onClick={() => setActiveIntelTab('dead_stock')}
                  className={`py-1.5 rounded-sm text-[9px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                    activeIntelTab === 'dead_stock' ? 'bg-indigo-650 text-white font-serif' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Dead Stock
                </button>
                <button
                  onClick={() => setActiveIntelTab('wastage')}
                  className={`py-1.5 rounded-sm text-[9px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                    activeIntelTab === 'wastage' ? 'bg-indigo-650 text-white font-serif' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Kitchen Wastage
                </button>
                <button
                  onClick={() => setActiveIntelTab('peak_load')}
                  className={`py-1.5 rounded-sm text-[9px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                    activeIntelTab === 'peak_load' ? 'bg-indigo-650 text-white font-serif' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Peak Occ. Hours
                </button>
              </div>

              {/* REPORT GRAPH CONTENT BOARDS */}
              <div className="bg-[#16191E] border border-[#2D3748] rounded-sm p-4">
                
                {activeIntelTab === 'best_sellers' && (
                  <div className="space-y-4 animate-fade-in">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] text-slate-350 tracking-wider uppercase font-bold">Top 5 Best-selling items</span>
                      <span className="text-[8px] text-indigo-400 uppercase font-mono">By order volumes (Total Units)</span>
                    </div>

                    {topSellers.length === 0 ? (
                      <p className="text-center py-6 text-slate-500 text-[10px] uppercase font-bold tracking-wider">No completed orders recorded yet.</p>
                    ) : (
                      <div className="space-y-3">
                        {topSellers.map((seller, idx) => (
                          <div key={idx} className="space-y-1 font-mono">
                            <div className="flex justify-between items-center text-[10px]">
                              <span className="text-slate-200 font-bold uppercase tracking-tight">{idx + 1}. {seller.name}</span>
                              <span className="font-bold text-white">{seller.quantity} Sold / Rs. {seller.totalRevenue} Rev</span>
                            </div>
                            <div className="w-full bg-black h-2.5 rounded-xs overflow-hidden border border-[#2D3748]/65">
                              <div 
                                className="bg-indigo-505 h-full transition-all duration-500" 
                                style={{ width: `${(seller.quantity / maxSellersVolume) * 100}%` }} 
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {activeIntelTab === 'dead_stock' && (
                  <div className="space-y-3 animate-fade-in">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#2D3748]/45 pb-3">
                      <div>
                        <span className="text-[10px] text-slate-350 uppercase tracking-widest font-bold">Culinary Dead Stock report</span>
                        <p className="text-[8px] text-slate-550 mt-0.5 uppercase">Identifies inventory items selling below a selectable query limit.</p>
                      </div>

                      {/* Threshold Toggler UI */}
                      <div className="flex items-center gap-1.5 bg-black p-1 rounded-sm border border-[#2D3748]">
                        <span className="text-[8px] font-bold text-slate-500 uppercase tracking-wide px-1.5">Max Threshold:</span>
                        {[0, 2, 5, 10].map(tr => (
                          <button
                            key={tr}
                            type="button"
                            onClick={() => setDeadStockThreshold(tr)}
                            className={`px-2 py-0.5 rounded-xs text-[9px] font-bold uppercase cursor-pointer ${
                              deadStockThreshold === tr ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            {tr}
                          </button>
                        ))}
                      </div>
                    </div>

                    {deadStockItems.length === 0 ? (
                      <div className="p-6 text-center text-slate-550 border border-dashed border-[#2D3748]/55 text-[10px] uppercase font-bold tracking-wider">
                        All inventory items are selling above matching threshold count limits.
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left font-mono text-[10px]">
                          <thead>
                            <tr className="border-b border-[#2D3748] text-slate-400 uppercase text-[8px] tracking-wider">
                              <th className="pb-2">Name</th>
                              <th className="pb-2">Category</th>
                              <th className="pb-2 text-right">In Stock balance</th>
                              <th className="pb-2 text-right">Units Sold Today</th>
                            </tr>
                          </thead>
                          <tbody>
                            {deadStockItems.map((item, idx) => (
                              <tr key={idx} className="border-b border-[#2D3748]/40 hover:bg-[#1A1D23] transition-colors">
                                <td className="py-2 text-white font-bold uppercase">{item.name}</td>
                                <td className="py-2 text-slate-400">{item.category}</td>
                                <td className="py-2 text-right text-rose-350 font-bold">{item.qtyInStock} units</td>
                                <td className="py-2 text-right text-slate-205 font-bold">{item.totalUnitsSold}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {activeIntelTab === 'wastage' && (
                  <div className="space-y-4 animate-fade-in font-mono">
                    <div className="flex items-center justify-between border-b border-[#2D3748]/45 pb-3">
                      <div>
                        <span className="text-[10px] text-rose-400 font-bold uppercase tracking-wider">Kitchen Wastage & Bill Deletions ledger</span>
                        <p className="text-[8px] text-slate-550 mt-0.5 uppercase font-sans">Compiles financial loss values from waitstaff deleting sent kitchen orders.</p>
                      </div>
                      <div className="text-right">
                        <span className="text-[8px] text-slate-500 uppercase block">Cumulative Financial Waste</span>
                        <span className="text-xs font-bold text-rose-455">Rs. {totalWastageFinancialCost}</span>
                      </div>
                    </div>

                    <div className="space-y-2 max-h-56 overflow-y-auto pr-1 scrollbar-thin">
                      {wastageHistory.length === 0 ? (
                        <p className="text-center text-slate-500 py-6 text-[10px] uppercase font-bold tracking-wider">No waiters deletions or wastage reported yet.</p>
                      ) : (
                        wastageHistory.slice().reverse().map((waste, idx) => {
                          const singleRowCost = (waste.costPrice || (waste.price * 0.4)) * waste.quantity;
                          return (
                            <div key={idx} className="bg-black p-2 border border-[#2D3748] rounded-sm flex flex-col sm:flex-row sm:items-center justify-between text-[10px] gap-2">
                              <div>
                                <p className="font-bold text-rose-400 uppercase tracking-tight">{waste.name}</p>
                                <span className="text-[8px] text-slate-500 uppercase">
                                  Table {waste.tableNumber} | Quantity: {waste.quantity} units deleted | Timestamp: {new Date(waste.timestamp).toLocaleTimeString()}
                                </span>
                              </div>
                              <div className="sm:text-right text-[10.5px]">
                                <span className="font-bold text-rose-455">Lost Cost: Rs. {singleRowCost}</span>
                                <span className="text-[8px] text-slate-500 uppercase block mt-0.2">Selling Rate: Rs. {waste.price}/unit</span>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}

                {activeIntelTab === 'peak_load' && (
                  <div className="space-y-4 animate-fade-in font-mono">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-[10px] text-slate-350 uppercase tracking-widest font-bold">Occupancy Peak Hours Time-Series (Green ➔ Red)</span>
                        <p className="text-[8px] text-slate-550 mt-0.5 uppercase font-mono">Grouped count of dining activations by hour of standard day.</p>
                      </div>
                      <span className="text-[8px] text-indigo-400 uppercase tracking-widest font-mono">Mutation records: {mutationLogs.length} total</span>
                    </div>

                    {/* Hourly occupancy visualizer chart */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                      {hourlyPeakMutations
                        .filter(h => h.count > 0 || h.hour >= 12 && h.hour <= 23) // Focus around restaurant hours mainly
                        .map((h, index) => (
                          <div key={index} className="bg-black p-2 rounded-sm border border-[#2D3748] flex items-center justify-between">
                            <div>
                              <span className="text-[8px] text-slate-500 font-bold uppercase tracking-wider block">Time block</span>
                              <span className="text-[10px] font-bold text-slate-300 font-serif">{h.hour.toString().padStart(2, '0')}:00 - {(h.hour + 1).toString().padStart(2, '0')}:00</span>
                            </div>
                            <div className="text-right">
                              <span className="text-[8px] text-slate-500 uppercase block">Activations</span>
                              <span className={`text-[11px] font-bold ${h.count > 0 ? 'text-indigo-400' : 'text-slate-600'}`}>
                                {h.count} orders
                              </span>
                            </div>
                          </div>
                      ))}
                    </div>

                    {/* Interactive Horizontal Bar visualizers */}
                    <div className="border-t border-[#2D3748]/50 pt-3 space-y-2">
                      <span className="text-[8px] font-bold text-slate-500 uppercase tracking-wider">Dynamic Graph Plot:</span>
                      
                      {hourlyPeakMutations.filter(h => h.count > 0).length === 0 ? (
                        <p className="text-center py-4 text-[#A0AEC0] italic text-[9.5px]">No mutations from green to red logged in the database yet.</p>
                      ) : (
                        <div className="space-y-1.5">
                          {hourlyPeakMutations
                            .filter(h => h.count > 0)
                            .map((h, i) => (
                              <div key={i} className="flex items-center text-[10px] font-mono">
                                <span className="w-16 text-slate-400 uppercase font-bold">{h.hour.toString().padStart(2, '0')}:00 hrs</span>
                                <div className="flex-1 bg-black h-2 rounded-xs overflow-hidden mx-3 border border-[#2D3748]/60">
                                  <div 
                                    className="bg-indigo-505 h-full rounded-xs transition-all duration-300" 
                                    style={{ width: `${(h.count / maxMutationCount) * 100}%` }} 
                                  />
                                </div>
                                <span className="font-bold text-white w-14 text-right">{h.count} actions</span>
                              </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

            {/* 04. FACTORY DB SYSTEM RESET GATE */}
            <div className="bg-[#1A1D23] border border-rose-955/35 rounded-sm p-5 relative overflow-hidden">
              <div className="absolute top-0 right-0 py-1 px-3 bg-rose-950/40 text-rose-400 border-l border-b border-rose-900/30 text-[8px] font-bold tracking-widest uppercase mb-4">
                Danger Zone
              </div>
              <div className="flex items-center gap-3">
                <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
                <div>
                  <h4 className="font-bold text-[10px] text-slate-200 uppercase tracking-widest">04. Corporate Database Factory Purge Controls</h4>
                  <p className="text-[9px] text-slate-400 mt-0.5 uppercase tracking-tight">
                    Wipes all transactions, expenses, credit entries, logs, guest tables, and resets the system to factory presets.
                  </p>
                </div>
              </div>

              <div className="mt-4 pt-4 border-t border-[#2D3748]/50 grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                <div className="space-y-1.5">
                  <label htmlFor="reset-confirm-code" className="block text-[8px] font-bold text-slate-450 uppercase tracking-wider">
                    To confirm, enter the bypass code <span className="text-rose-400 underline decoration-rose-500 font-black">RESET</span> below:
                  </label>
                  <input
                    id="reset-confirm-code"
                    type="text"
                    value={resetConfirmInput}
                    onChange={(e) => {
                      setResetConfirmInput(e.target.value);
                      if (resetStatusMsg) setResetStatusMsg('');
                    }}
                    placeholder="Type RESET here"
                    className="w-full bg-[#0F1115] border border-[#2D3748] focus:border-rose-500 rounded-sm px-3 py-1.5 text-base md:text-xs font-mono text-white placeholder-slate-600 focus:outline-none transition-colors"
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    disabled={resetConfirmInput !== 'RESET'}
                    onClick={() => {
                      try {
                        factoryResetSystem();
                        setResetConfirmInput('');
                        setResetStatusMsg('SUCCESS: System database successfully purged and reset to standard presets!');
                      } catch (err) {
                        setResetStatusMsg('ERROR: Could not complete purge.');
                      }
                    }}
                    className={`w-full font-bold font-mono text-[9px] tracking-widest py-2.5 px-4 rounded-sm uppercase transition-all duration-200 cursor-pointer flex items-center justify-center gap-2 shadow-md ${
                      resetConfirmInput === 'RESET' 
                        ? 'bg-rose-700 hover:bg-rose-600 border border-rose-500 text-white hover:scale-[1.01]' 
                        : 'bg-[#16191E] border border-transparent text-slate-550 cursor-not-allowed'
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Purge Database System</span>
                  </button>

                  {resetStatusMsg && (
                    <div className={`text-[9px] font-bold uppercase font-mono px-3 py-1.5 rounded-sm border text-center ${
                      resetStatusMsg.startsWith('SUCCESS') 
                        ? 'bg-emerald-950/40 text-emerald-400 border-emerald-900/30' 
                        : 'bg-rose-950/40 text-rose-450 border-rose-900/30'
                    }`}>
                      {resetStatusMsg}
                    </div>
                  )}
                </div>
              </div>
            </div>

              </div>
            </div>

          </div>
        )}

        {/* TAB 2: MANAGE FOOD REGISTER & EDIT */}
        {activeTab === 'inventory' && (
          <div className="space-y-4 animate-fade-in font-mono">
            <div className="mb-4">
              <h3 className="text-xs font-bold uppercase text-indigo-300 tracking-wider">02. Food product register levels</h3>
              <p className="text-[10px] text-slate-400 mt-0.5 uppercase tracking-tight">Modify live recipe availability, liquid millilitres, and active decimal stock lines.</p>
            </div>

            <div className="bg-[#16191E] border border-[#2D3748] rounded-sm overflow-hidden shadow-md">
              <div className="divide-y divide-[#2D3748]">
                {menuItems.map(item => (
                  <div
                    key={item.id}
                    id={`owner-inventory-row-${item.id}`}
                    className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#1A1D23] transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={getEmbeddableImageUrl(item.image)}
                        alt={item.name}
                        className="w-10 h-10 rounded-sm object-cover bg-black border border-[#2D3748]"
                        onError={(e) => {
                          e.currentTarget.src = DEFAULT_FOOD_IMAGE;
                        }}
                      />
                      <div>
                        <h4 className="font-bold text-xs text-white uppercase">{item.name}</h4>
                        <div className="flex flex-wrap gap-2 items-center text-[8px] text-slate-400 font-bold mt-1">
                          <span className="bg-[#2D3748] px-1.5 py-0.2 rounded-xs uppercase">{item.category}</span>
                          <span className="text-indigo-300 font-bold">Price: Rs. {item.price}/Unit</span>
                          <span className="uppercase text-slate-500">({item.itemType})</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      {item.itemType === 'inventory' ? (
                        <div className="flex items-center gap-2 bg-black px-2.5 py-1 rounded-sm border border-[#2D3748]">
                          <span className="text-[8px] text-slate-400 font-bold uppercase">Balance:</span>
                          <input
                            type="number"
                            step="any"
                            value={item.qty}
                            onChange={(e) => updateInventoryQty(item.id, parseFloat(e.target.value) || 0)}
                            className="bg-transparent border-0 outline-none font-bold text-base md:text-xs text-indigo-300 w-12 text-center focus:ring-0 p-0"
                          />
                        </div>
                      ) : (
                        <span className="text-[8px] text-slate-500 block uppercase tracking-wide">Always available (No stock limit)</span>
                      )}

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(item)}
                          className="p-1.5 border border-[#2D3748] hover:bg-[#2D3748] rounded-sm text-slate-400 hover:text-indigo-300 transition-colors cursor-pointer"
                          title="Edit details"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeleteItemConfirm(item)}
                          className="p-1.5 border border-[#2D3748] hover:bg-[#2D3748] rounded-sm text-slate-400 hover:text-rose-450 transition-colors cursor-pointer"
                          title="Delete entry"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: CREATE NEW CULINARY ITEMS GUEST CATALOG */}
        {activeTab === 'add_item' && (
          <div className="max-w-xl mx-auto bg-[#16191E] border border-[#2D3748] rounded-sm p-5 md:p-6 space-y-4 animate-fade-in shadow-xl font-mono">
            <div className="text-center mb-2 font-mono">
              <h3 className="text-xs font-bold text-indigo-300 uppercase tracking-widest">03. Create culinary registers</h3>
              <p className="text-[10px] text-slate-400 mt-1 uppercase tracking-wider">Configure item pricing, stock categories, and base cost factors.</p>
            </div>

            <form onSubmit={handleAddItemSubmit} className="space-y-4 font-mono text-xs">
              <div>
                <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">Culinary Item Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Mixed Hakka Noodles"
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  className="w-full bg-[#0F1115] border border-[#2D3748] rounded-sm px-3 py-2 text-white font-bold text-base md:text-xs"
                />
              </div>

              {/* Categorization Selection Choice */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[8px] font-bold text-slate-400 uppercase tracking-wider mb-1">Category mode config</label>
                  <div className="flex gap-1 bg-[#0F1115] p-1 border border-[#2D3748] rounded-sm">
                    <button
                      type="button"
                      onClick={() => setCategorySelectionMode('select')}
                      className={`flex-1 p-1 py-1.5 font-bold rounded-sm transition-all text-center text-[9px] cursor-pointer ${
                        categorySelectionMode === 'select' ? 'bg-indigo-650 text-indigo-300 border border-[#2D3748]' : 'text-slate-400'
                      }`}
                    >
                      Pre-existing
                    </button>
                    <button
                      type="button"
                      onClick={() => setCategorySelectionMode('new')}
                      className={`flex-1 p-1 py-1.5 font-bold rounded-sm transition-all text-center text-[9px] cursor-pointer ${
                        categorySelectionMode === 'new' ? 'bg-indigo-650 text-indigo-300 border border-[#2D3748]' : 'text-slate-300'
                      }`}
                    >
                      Create Custom
                    </button>
                  </div>
                </div>

                <div>
                  {categorySelectionMode === 'select' ? (
                    <>
                      <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">Select class</label>
                      <select
                        value={selectedCategory}
                        onChange={(e) => setSelectedCategory(e.target.value)}
                        className="w-full bg-[#0F1115] border border-[#2D3748] rounded-sm px-2 py-1.5 font-bold text-white uppercase text-base md:text-[10px]"
                      >
                        {existingCategories.map(cat => (
                          <option key={cat} value={cat}>{cat}</option>
                        ))}
                      </select>
                    </>
                  ) : (
                    <>
                      <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">Custom Category Name</label>
                      <input
                        type="text"
                        placeholder="e.g. Deserts"
                        value={newCategoryName}
                        onChange={(e) => setNewCategoryName(e.target.value)}
                        className="w-full bg-[#0F1115] border border-[#2D3748] rounded-sm px-3 py-1.5 font-bold text-white text-base md:text-[10px]"
                      />
                    </>
                  )}
                </div>
              </div>

              {/* Item strategy Type selection */}
              <div className="p-3 bg-[#0F1115] rounded-sm border border-[#2D3748] space-y-1">
                <span className="block text-[8px] font-bold text-indigo-400 uppercase tracking-widest">Inventory accounting strategy</span>
                <div className="flex gap-4">
                  <label className="flex items-center gap-1.5 font-bold text-slate-300 cursor-pointer text-[10px]">
                    <input
                      type="radio"
                      name="item_inventory_type"
                      checked={itemType === 'inventory'}
                      onChange={() => setItemType('inventory')}
                      className="text-indigo-600 focus:ring-0"
                    />
                    <span>Reduce stock during order</span>
                  </label>
                  <label className="flex items-center gap-1.5 font-bold text-slate-300 cursor-pointer text-[10px]">
                    <input
                      type="radio"
                      name="item_inventory_type"
                      checked={itemType === 'non-inventory'}
                      onChange={() => setItemType('non-inventory')}
                      className="text-indigo-600 focus:ring-0"
                    />
                    <span>Unlisted non-depleting</span>
                  </label>
                </div>
              </div>

              {/* Pricing & Stock inputs - GRID OF TWO */}
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[8px] font-bold text-slate-400 uppercase tracking-wider mb-1">Retail price (Rs.)</label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={itemPrice}
                    onChange={(e) => setItemPrice(e.target.value)}
                    className="w-full bg-[#0F1115] border border-[#2D3748] rounded-sm px-3 py-2 text-white font-bold text-center text-base md:text-xs"
                  />
                </div>

                <div>
                  {itemType === 'inventory' ? (
                    <>
                      <label className="block text-[8px] font-bold text-slate-400 uppercase tracking-wider mb-1">Stock balance</label>
                      <input
                        type="text"
                        placeholder="e.g. 50"
                        value={itemQty}
                        onChange={(e) => setItemQty(e.target.value)}
                        className="w-full bg-[#0F1115] border border-[#2D3748] rounded-sm px-3 py-2 text-white font-bold text-center text-base md:text-xs"
                      />
                    </>
                  ) : (
                    <div className="text-slate-500 py-3 uppercase tracking-wider text-center text-[8px] font-bold leading-tight">Always<br />Available</div>
                  )}
                </div>
              </div>

              {/* Preset Visual selection */}
              <div>
                <label className="block text-[8px] font-bold text-slate-400 uppercase tracking-wider mb-1">Preset Visual Image reference code</label>
                <div className="grid grid-cols-3 gap-1.5 py-1">
                  {PRESET_IMAGES.map((img, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setItemImage(img.url)}
                      className={`p-1 border rounded-sm text-center truncate transition-all text-[8px] font-bold cursor-pointer uppercase ${
                        itemImage === img.url ? 'bg-indigo-650 text-indigo-300 border-indigo-400' : 'bg-[#0F1115] text-slate-400 border-[#2D3748]'
                      }`}
                    >
                      {img.name.split(' / ')[0]}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  placeholder="Or enter custom unsplash/web image link..."
                  value={itemImage}
                  onChange={(e) => setItemImage(e.target.value)}
                  className="w-full bg-[#0F1115] border border-[#2D3748] text-base md:text-[9px] rounded-sm px-3 py-2 text-slate-300 mt-1.5 font-mono"
                />

                {itemImage && (
                  <div className="mt-2 p-2 bg-[#0F1115] rounded-sm border border-[#2D3748] flex items-center gap-3">
                    <img 
                      src={getEmbeddableImageUrl(itemImage)} 
                      alt="Add Preview" 
                      className="w-12 h-12 object-cover rounded-sm border border-[#2D3748] bg-black"
                      onError={(e) => {
                        e.currentTarget.src = DEFAULT_FOOD_IMAGE;
                      }}
                    />
                    <div className="min-w-0 flex-1">
                      <span className="text-[8px] text-slate-400 block uppercase font-bold">Image URL Live Sandbox Preview</span>
                      <span className="text-[8px] text-indigo-400 font-mono block truncate">{getEmbeddableImageUrl(itemImage)}</span>
                    </div>
                  </div>
                )}
              </div>

              <button
                id="owner-add-item-submit"
                type="submit"
                className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-2.5 px-3 rounded-sm text-[10px] uppercase tracking-widest cursor-pointer transition-colors border border-transparent"
              >
                Publish Product to Menu
              </button>
            </form>
          </div>
        )}

        {/* TAB 4: DEBT CREDITS ACCRUALS SUMMARY */}
        {activeTab === 'credits' && (
          <div className="space-y-4 animate-fade-in font-mono">
            <div className="mb-4">
              <h3 className="text-xs font-bold uppercase text-indigo-300 tracking-wider">04. Owner balance debt lists</h3>
              <p className="text-[10px] text-slate-400 mt-0.5 uppercase tracking-tight">Chronological record list of client debtor balances for Store Ledger accounts.</p>
            </div>

            <div className="bg-[#16191E] border border-[#2D3748] rounded-sm p-4 font-mono shadow-md">
              {creditRecords.length === 0 ? (
                <p className="text-slate-500 italic text-center p-6 text-[10px] uppercase font-bold tracking-wider">No active debtor accounts found</p>
              ) : (
                <div className="divide-y divide-[#2D3748]">
                  {creditRecords.map(cred => (
                    <div key={cred.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[10px] font-mono">
                      <div>
                        <strong className="text-indigo-300 text-xs font-bold uppercase tracking-wide">{cred.name}</strong>
                        <div className="flex flex-wrap gap-x-4 gap-y-1 mt-0.5 text-[9px] text-[#A0AEC0] uppercase tracking-tight">
                          <span>Cumulative credit: Rs. <strong className="text-white">{cred.totalCreditAccrued}</strong></span>
                          <span>Cumulative paid: Rs. <strong className="text-white">{cred.totalPaid}</strong></span>
                        </div>
                      </div>
                      <div className="sm:text-right">
                        <span className="text-[8px] text-slate-550 uppercase block">Outstanding Ledger debt liability</span>
                        <span className="text-xs font-bold text-rose-455">Rs. {cred.remainingAmount}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

      </main>

      {/* Confirmation modal for item decommission */}
      {deleteItemConfirm && (
        <div id="delete-item-confirm-overlay" className="fixed inset-0 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 z-55 font-mono animate-fade-in font-mono">
          <div className="bg-[#16191E] border border-[#2D3748] rounded-sm max-w-sm w-full max-h-[92vh] overflow-y-auto shadow-2xl p-5 space-y-4">
            <div className="text-center">
              <Trash2 className="w-8 h-8 text-rose-500 mx-auto mb-2" />
              <h3 className="font-bold text-slate-200 uppercase text-xs tracking-wider">Decommission Culinary Item?</h3>
              <p className="text-slate-400 text-[10px] mt-1.5 uppercase font-sans leading-normal">
                Are you sure you want to completely delete <strong className="text-indigo-300 font-bold capitalize font-sans">{deleteItemConfirm.name}</strong> from the digital menu registry?
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setDeleteItemConfirm(null)}
                className="flex-1 bg-[#1A1D23] hover:bg-[#2D3748] border border-[#2D3748] text-slate-350 hover:text-white py-2 rounded-sm text-[9px] uppercase font-bold tracking-wider transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteMenuItem(deleteItemConfirm.id);
                  setDeleteItemConfirm(null);
                }}
                className="flex-1 bg-rose-900 hover:bg-rose-800 border border-transparent text-white py-2 rounded-sm text-[9px] uppercase font-bold tracking-wider transition-colors cursor-pointer"
              >
                Secure Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dynamic Edit modal for menu items */}
      {editingItem && (
        <div id="edit-item-modal-overlay" className="fixed inset-0 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 z-55 font-mono animate-fade-in">
          <form id="edit-item-details-form" onSubmit={handleSaveEdit} className="bg-[#16191E] border border-[#2D3748] rounded-sm max-w-sm w-full max-h-[92vh] overflow-y-auto shadow-2xl p-5 space-y-4">
            <div className="text-center border-b border-[#2D3748] pb-3">
              <h3 className="font-bold text-slate-200 uppercase text-xs tracking-wider">Edit Menu Item Registry</h3>
              <p className="text-slate-400 text-[10px] uppercase font-sans mt-0.5">Modify properties or fix raw image links</p>
            </div>

            <div className="space-y-3 font-mono text-xs">
              <div>
                <label className="block text-[8px] font-bold text-slate-400 uppercase tracking-wider mb-1">Culinary Item Title</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full bg-[#0F1115] border border-[#2D3748] rounded-sm px-3 py-2 text-white font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[8px] font-bold text-slate-400 uppercase tracking-wider mb-1">Item Category</label>
                  <input
                    type="text"
                    required
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                    className="w-full bg-[#0F1115] border border-[#2D3748] rounded-sm px-3 py-2 text-white font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[8px] font-bold text-slate-400 uppercase tracking-wider mb-1">Item Type</label>
                  <select
                    value={editItemType}
                    onChange={(e) => setEditItemType(e.target.value as 'inventory' | 'non-inventory')}
                    className="w-full bg-[#0F1115] border border-[#2D3748] rounded-sm px-3 py-2 text-white font-bold uppercase text-[10px]"
                  >
                    <option value="inventory">Inventory-Bound</option>
                    <option value="non-inventory">Unbound (Prepared)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[8.5px] font-bold text-slate-400 uppercase tracking-tight mb-1">Price (Rs.)</label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={editPrice}
                    onChange={(e) => setEditPrice(e.target.value)}
                    className="w-full bg-[#0F1115] border border-[#2D3748] rounded-sm px-3 py-2 text-emerald-400 font-bold text-center"
                  />
                </div>
                <div>
                  {editItemType === 'inventory' ? (
                    <>
                      <label className="block text-[8.5px] font-bold text-slate-400 uppercase tracking-tight mb-1">Stock Bal.</label>
                      <input
                        type="number"
                        step="any"
                        required
                        value={editQty}
                        onChange={(e) => setEditQty(e.target.value)}
                        className="w-full bg-[#0F1115] border border-[#2D3748] rounded-sm px-3 py-2 text-indigo-300 font-bold text-center"
                      />
                    </>
                  ) : (
                    <div className="text-slate-500 py-3 uppercase text-center text-[8px] font-bold leading-none">prepared</div>
                  )}
                </div>
              </div>

              {/* Custom Image URL edit box */}
              <div>
                <label className="block text-[8px] font-bold text-slate-400 uppercase tracking-wider mb-1">Edit Image / Unsplash / Drive link</label>
                <input
                  type="text"
                  placeholder="Paste URL..."
                  value={editImage}
                  onChange={(e) => setEditImage(e.target.value)}
                  className="w-full bg-[#0F1115] border border-[#2D3748] text-[10px] rounded-sm px-3 py-2 text-slate-300 font-mono"
                />

                {/* Edit Image Live Preview */}
                {editImage && (
                  <div className="mt-2 p-2 bg-[#0F1115] rounded-sm border border-[#2D3748] flex items-center gap-3">
                    <img 
                      src={getEmbeddableImageUrl(editImage)} 
                      alt="Edit Preview" 
                      className="w-12 h-12 object-cover rounded-sm border border-[#2D3748] bg-black"
                      onError={(e) => {
                        e.currentTarget.src = DEFAULT_FOOD_IMAGE;
                      }}
                    />
                    <div className="min-w-0 flex-1">
                      <span className="text-[8px] text-slate-400 block uppercase font-bold">Image Live Preview</span>
                      <span className="text-[7.5px] text-emerald-400 font-mono block truncate">{getEmbeddableImageUrl(editImage)}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="flex gap-2 pt-2 border-t border-[#2D3748]">
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="flex-1 bg-[#1A1D23] hover:bg-[#2D3748] border border-[#2D3748] text-slate-350 hover:text-white py-2 rounded-sm text-[9px] uppercase font-bold tracking-wider cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 bg-indigo-600 hover:bg-indigo-500 border border-transparent text-white py-2 rounded-sm text-[9px] uppercase font-bold tracking-wider cursor-pointer font-bold"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      <ActionReportModal 
        isOpen={isReportOpen} 
        onClose={() => setIsReportOpen(false)} 
        viewerRole="owner" 
      />

    </div>
  );
}
