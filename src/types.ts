/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface MenuItem {
  id: string;
  name: string;
  image: string; // url or data-uri
  price: number; // rate (selling price)
  costPrice?: number; // base ingredient cost price
  itemType: 'inventory' | 'non-inventory';
  qty: number; // current inventory balance: can be fractional (e.g. 0.5 for half plate, 15 for vodka)
  category: string; // e.g. Starter, Dessert, Vodka, Chowmein
}

export interface OrderItem {
  id: string; // unique for this order item instance
  menuItemId: string;
  name: string;
  price: number; // rate at time of order
  costPrice?: number; // cost price at time of order
  quantity: number; // qty ordered (could be decimal)
  itemType: 'inventory' | 'non-inventory';
}

export interface Bill {
  tableNumber: number;
  items: OrderItem[];
  subtotal: number;
  discount?: number;
  total: number;
  status: 'unpaid' | 'paid' | 'credit';
  paymentMethod?: 'qr' | 'cash' | 'credit';
  paidAmount?: number;
  debtAmount?: number;
  timestamp: string;
}

export interface Table {
  number: number; // table number: 1 to N
  status: 'green' | 'red'; // green: empty/no order, red: active order/taken
  items: OrderItem[]; // current active unbilled/unpaid order items
}

export interface CreditHistoryBill {
  id: string;
  date: string;
  items: { name: string; quantity: number; price: number; costPrice?: number }[];
  total: number;
  paidAmountNow: number;
  debtAdded: number;
}

export interface CreditPayment {
  date: string;
  amountPaid: number;
  method: 'cash' | 'qr';
}

export interface CreditRecord {
  id: string;
  name: string;
  totalCreditAccrued: number; // sum of all debts
  totalPaid: number; // sum of payments toward credit
  remainingAmount: number; // totalCreditAccrued - totalPaid
  bills: CreditHistoryBill[]; // what they bought
  payments: CreditPayment[]; // payments list
}

export interface CompletedTransaction {
  id: string;
  timestamp: string; // ISO or human readable locale string
  tableNumber: number;
  items: OrderItem[];
  subtotal: number;
  total: number;
  paymentMethod: 'cash' | 'qr' | 'credit';
  paidAmountNow: number;
  debtAmount: number;
  debtorName?: string;
}

export interface WastageRecord {
  id: string;
  name: string;
  quantity: number;
  price: number;
  costPrice?: number;
  tableNumber: number;
  timestamp: string;
}

export interface MutationLog {
  id: string;
  tableNumber: number;
  fromStatus: 'green' | 'red';
  toStatus: 'green' | 'red';
  timestamp: string; // ISO string
}
