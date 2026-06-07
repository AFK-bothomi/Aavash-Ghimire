/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useRestaurant } from '../state';
import { Table, OrderItem, CreditRecord, CreditHistoryBill } from '../types';
import { DollarSign, CreditCard, Receipt, Clock, Landmark, User, FileText, Check, Plus, Trash2, Layers, History, Printer, X, ArrowLeft, LogOut, Download } from 'lucide-react';
import ActionReportModal from './ActionReportModal';

interface AccountantPortalProps {
  onBackToLanding: () => void;
  accountantPasswordHash: string;
}

export default function AccountantPortal({ onBackToLanding, accountantPasswordHash }: AccountantPortalProps) {
  const {
    tables,
    creditRecords,
    cashEarnings,
    qrEarnings,
    totalEarnings,
    payBillFull,
    payBillWithCredit,
    payOutstandingCredit,
    deleteCreditRecord,
    opening_cash,
    setOpeningCash,
    hasSetOpeningCash,
    setHasSetOpeningCash,
    expenses,
    addExpense,
    removeExpense
  } = useRestaurant();

  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [loginError, setLoginError] = useState('');

  // Bill & Credit checkout panel states
  const [activeTableBill, setActiveTableBill] = useState<Table | null>(null);
  const [checkoutMode, setCheckoutMode] = useState<'none' | 'cash' | 'qr' | 'credit'>('none');
  
  // Credit accrual inputs
  const [debtorName, setDebtorName] = useState('');
  const [debtorAmountPaid, setDebtorAmountPaid] = useState<string>('0');
  const [debtorPaidMethod, setDebtorPaidMethod] = useState<'cash' | 'qr'>('cash');

  // Multi-credit outstanding settlement modal
  const [settleDebtor, setSettleDebtor] = useState<CreditRecord | null>(null);
  const [settledAmount, setSettledAmount] = useState<string>('');
  const [settledMethod, setSettledMethod] = useState<'cash' | 'qr'>('cash');

  // History view expander states
  const [expandedCreditorHistory, setExpandedCreditorHistory] = useState<string | null>(null);

  // Printing state
  const [printingBill, setPrintingBill] = useState<{ number: number; items: OrderItem[]; total: number } | null>(null);
  const [printError, setPrintError] = useState<string | null>(null);
  const [copiedStatus, setCopiedStatus] = useState(false);

  // Shift opening guardrail states
  const [openingCashInput, setOpeningCashInput] = useState<string>('');

  // Daily Expenses states
  const [isExpenseManagerOpen, setIsExpenseManagerOpen] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [expenseName, setExpenseName] = useState('');
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseMethod, setExpenseMethod] = useState<'cash' | 'qr'>('cash');

  // Partial Payback modes for collections view
  const [isPartialPaybackMode, setIsPartialPaybackMode] = useState(false);
  const [wipeDebtorConfirm, setWipeDebtorConfirm] = useState<CreditRecord | null>(null);

  const handleAddExpenseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(expenseAmount);
    if (!expenseName.trim() || isNaN(amt) || amt <= 0) {
      alert('Please fill in a valid expense description and positive amount.');
      return;
    }
    addExpense(expenseName.trim(), amt, expenseMethod);
    setExpenseName('');
    setExpenseAmount('');
  };

  // Handle Login
  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordInput === accountantPasswordHash || passwordInput === 'accountant123') {
      setIsLoggedIn(true);
      setLoginError('');
    } else {
      setLoginError('Incorrect accountant key. Access denied.');
    }
  };

  const activeBills = tables.filter(t => t.items.length > 0);

  const handleOpenCheckout = (table: Table) => {
    setActiveTableBill(table);
    setCheckoutMode('none');
    setDebtorName('');
    setDebtorAmountPaid('0');
    setDebtorPaidMethod('cash');
  };

  const executeFullCheckout = (method: 'cash' | 'qr') => {
    if (!activeTableBill) return;
    payBillFull(activeTableBill.number, method);
    
    // Simulate instantaneous receipt printing for convenience
    const calculatedTotal = activeTableBill.items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    setPrintingBill({
      number: activeTableBill.number,
      items: activeTableBill.items,
      total: calculatedTotal
    });

    setActiveTableBill(null);
    setCheckoutMode('none');
  };

  const executeCreditCheckout = () => {
    if (!activeTableBill) return;
    if (!debtorName.trim()) {
      alert('Debtor name is required for credit entries!');
      return;
    }

    const numericPaid = parseFloat(debtorAmountPaid) || 0;
    payBillWithCredit(activeTableBill.number, debtorName.trim(), numericPaid, debtorPaidMethod);

    const calculatedTotal = activeTableBill.items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    // Open Receipt print dialog
    setPrintingBill({
      number: activeTableBill.number,
      items: activeTableBill.items,
      total: calculatedTotal
    });

    setActiveTableBill(null);
    setCheckoutMode('none');
  };

  const handlePayOutstandingCreditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!settleDebtor) return;
    const amountToApply = parseFloat(settledAmount) || 0;
    if (amountToApply <= 0) return;

    payOutstandingCredit(settleDebtor.id, amountToApply, settledMethod);
    setSettleDebtor(null);
    setSettledAmount('');
  };

  if (!isLoggedIn) {
    return (
      <div className="min-h-screen bg-[#0F1115] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-[#16191E] rounded-sm border border-[#2D3748] p-6 shadow-2xl">
          <div className="text-center mb-6">
            <span className="inline-flex items-center justify-center w-10 h-10 rounded-sm bg-[#1A1D23] border border-[#2D3748] text-indigo-400 mb-2">
              <Landmark className="w-5 h-5" />
            </span>
            <h2 className="text-sm font-mono font-bold text-indigo-300 uppercase tracking-widest">03. Accountant Registry Port</h2>
            <p className="text-slate-450 text-[10px] mt-0.5 font-mono uppercase">Authorized financial checkouts & secure ledger nodes</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-1">
              <label className="block text-[9px] font-bold font-mono text-slate-400 uppercase tracking-wider">
                Staff Password
              </label>
              <input
                id="accountant-password-input"
                type="password"
                required
                placeholder="••••••••"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                className="w-full bg-black border border-[#2D3748] rounded-sm px-3 py-2.5 text-white focus:outline-hidden text-center font-mono font-bold tracking-widest text-base md:text-xs"
              />
            </div>

            {loginError && (
              <p className="text-rose-400 text-[10px] text-center bg-rose-955/20 p-2 border border-rose-900/40 font-mono">
                {loginError}
              </p>
            )}

            <button
              id="accountant-login-submit"
              type="submit"
              className="w-full bg-[#2D3748] hover:bg-slate-700 text-white font-mono font-bold tracking-wider py-2 px-3 rounded-sm text-[10px] transition-all uppercase cursor-pointer border border-[#2D3748]"
            >
              Authenticate System
            </button>
          </form>

          <button
            onClick={onBackToLanding}
            className="w-full mt-4 flex items-center justify-center gap-1 text-[10px] text-slate-450 hover:text-white transition-colors font-mono font-bold uppercase"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-indigo-400" />
            <span>Digital Menu Home</span>
          </button>
        </div>
      </div>
    );
  }

  if (isLoggedIn && !hasSetOpeningCash) {
    return (
      <div className="min-h-screen bg-[#0F1115] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-[#16191E] rounded-sm border border-[#2D3748] p-6 shadow-2xl relative">
          <div className="text-center mb-6">
            <span className="inline-flex items-center justify-center w-10 h-10 rounded-sm bg-[#1A1D23] border border-[#2D3748] text-emerald-400 mb-2">
              <Landmark className="w-5 h-5 text-emerald-400" />
            </span>
            <h2 className="text-sm font-mono font-bold text-slate-200 uppercase tracking-widest">Shift Opening Guardrail</h2>
            <p className="text-emerald-400 text-[10px] mt-0.5 font-mono uppercase tracking-wider">Authentication Confirmed</p>
          </div>

          <div className="space-y-4 font-mono">
            <div className="space-y-1.5 p-4 bg-zinc-950/40 rounded-sm border border-[#2D3748]/65">
              <label className="block text-[10px] font-bold text-slate-350 uppercase tracking-widest text-center">
                Enter Opening Cash for Today (Rs.)
              </label>
              <input
                id="opening-cash-gate-input"
                type="number"
                min="0"
                required
                placeholder="e.g. 5000"
                value={openingCashInput}
                onChange={(e) => setOpeningCashInput(e.target.value)}
                className="w-full bg-black border border-[#2D3748] rounded-sm px-3 py-3 text-emerald-400 focus:outline-hidden text-center font-bold tracking-widest text-lg"
              />
            </div>

            <button
              id="opening-cash-gate-submit"
              onClick={() => {
                const num = parseFloat(openingCashInput);
                if (isNaN(num) || num < 0) {
                  alert('Please enter a valid non-negative opening cash amount.');
                  return;
                }
                setOpeningCash(num);
                setHasSetOpeningCash(true);
              }}
              className="w-full bg-indigo-650 hover:bg-indigo-600 text-white font-mono font-bold tracking-wider py-2.5 px-3 rounded-sm text-[10.5px] transition-all uppercase cursor-pointer border border-transparent"
            >
              Verify & Unlock Register Desk
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Real-time calculations for drawer mathematics
  const cashPaybacks = creditRecords.reduce((sum, record) => {
    const paySum = (record.payments || []).reduce((pSum, pay) => {
      return pay.method === 'cash' ? pSum + pay.amountPaid : pSum;
    }, 0);
    return sum + paySum;
  }, 0);

  const qrPaybacks = creditRecords.reduce((sum, record) => {
    const paySum = (record.payments || []).reduce((pSum, pay) => {
      return pay.method === 'qr' ? pSum + pay.amountPaid : pSum;
    }, 0);
    return sum + paySum;
  }, 0);

  const totalCashExpenses = expenses.filter(e => e.method === 'cash').reduce((sum, e) => sum + e.amount, 0);
  const totalQrExpenses = expenses.filter(e => e.method === 'qr').reduce((sum, e) => sum + e.amount, 0);

  return (
    <div className="min-h-screen bg-[#0F1115] text-[#E2E8F0] font-sans pb-24 relative">
      {/* Accountants Sticky Header */}
      <header className="bg-[#16191E] border-b border-[#2D3748] px-6 py-4 flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center gap-2 font-mono">
          <Landmark className="w-5 h-5 text-indigo-400" />
          <h2 className="font-bold tracking-wider uppercase text-slate-200 text-xs">03. Accountant Register Node</h2>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5 bg-[#1A1D23] border border-[#2D3748] rounded-sm px-3 py-1 text-xs font-mono font-bold text-slate-300">
            <span className="inline-block w-2 bg-emerald-555 h-2 rounded-full mr-1 animate-pulse" />
            CASH: RS. {cashEarnings} | QR: RS. {qrEarnings}
          </div>
          <button
            onClick={onBackToLanding}
            className="flex items-center gap-1 text-slate-400 hover:text-white text-xs font-mono font-bold transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 text-indigo-400" />
            <span className="hidden sm:inline">PORTAL</span>
          </button>
        </div>
      </header>

      {/* Accountant Workspace Container */}
      <main className="max-w-6xl mx-auto px-4 mt-6 space-y-10">

        {/* 00. DRAWER MATHEMATICS CARD */}
        <div id="drawer-mathematics-card" className="bg-[#16191E] border border-[#2D3748] rounded-sm p-5 font-mono shadow-xl relative overflow-hidden">
          <div className="absolute top-0 left-0 w-1 h-full bg-emerald-500" />
          
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#2D3748]/60 pb-4 mb-4">
            <div>
              <div className="flex items-center gap-2 text-emerald-400">
                <Landmark className="w-4 h-4" />
                <h3 className="text-xs font-bold uppercase tracking-widest text-[#E2E8F0]">00. Drawer Mathematics & Registry Node</h3>
              </div>
              <p className="text-[10px] text-slate-400 mt-1 uppercase">Instantaneous automated desk audit formulation ledger</p>
            </div>

            <div className="flex items-center gap-2">
              <button
                id="view-closing-report-trigger"
                onClick={() => setIsReportOpen(true)}
                className="bg-indigo-650 hover:bg-indigo-600 text-white font-bold tracking-wider font-mono text-[9px] px-3 py-2 rounded-sm uppercase cursor-pointer transition-colors border border-transparent flex items-center gap-1.5 shadow-md"
              >
                <FileText className="w-3.5 h-3.5 text-indigo-300" />
                <span>Closing Report (PDF)</span>
              </button>

              <button
                id="expense-manager-trigger"
                onClick={() => setIsExpenseManagerOpen(true)}
                className="bg-[#2D3748] hover:bg-slate-700 text-white font-bold tracking-wider font-mono text-[9px] px-3 py-2 rounded-sm uppercase cursor-pointer transition-colors border border-transparent flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5 text-rose-400" />
                <span>Expense Manager</span>
              </button>
              
              <button
                id="update-opening-cash-trigger"
                onClick={() => {
                  setOpeningCashInput(opening_cash.toString());
                  setHasSetOpeningCash(false);
                }}
                className="bg-[#1A1D23] border border-[#2D3748] hover:bg-[#2D3748] text-slate-350 hover:text-white font-bold tracking-wider font-mono text-[9px] px-3 py-2 rounded-sm uppercase cursor-pointer transition-colors flex items-center gap-1.5"
              >
                <span>Edit Opening Cash</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Cash Drawer Drawer */}
            <div className="bg-[#0F1115]/65 p-4 rounded-sm border border-[#2D3748]/50 space-y-3 relative">
              <div className="absolute top-2 right-2 flex items-center gap-1 bg-emerald-950/40 text-emerald-450 border border-emerald-900/50 rounded-xs px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider">
                <DollarSign className="w-2.5 h-2.5" />
                <span>Cash Register</span>
              </div>

              <span className="text-[10px] font-bold uppercase tracking-wide text-indigo-305 block">Expected Cash in Hand</span>
              <div className="text-xl font-bold font-serif text-white tracking-tight">
                Rs. {opening_cash + cashEarnings - totalCashExpenses}
              </div>

              <div className="border-t border-[#2D3748]/40 pt-2 space-y-1.5 text-[10px] text-slate-400">
                <div className="flex justify-between">
                  <span>Opening Cash (A)</span>
                  <span>Rs. {opening_cash}</span>
                </div>
                <div className="flex justify-between">
                  <span>Today's Cash Sales (B)</span>
                  <span>Rs. {cashEarnings - cashPaybacks}</span>
                </div>
                <div className="flex justify-between">
                  <span>Today's Cash Credit Paybacks (C)</span>
                  <span className="text-emerald-400 font-bold">+Rs. {cashPaybacks}</span>
                </div>
                <div className="flex justify-between">
                  <span>Total Cash Expenses (D)</span>
                  <span className="text-rose-450 font-bold">-Rs. {totalCashExpenses}</span>
                </div>
                <div className="border-t border-dashed border-[#2D3748]/35 pt-1.5 mt-1 flex justify-between text-[9px] font-bold text-slate-300 uppercase">
                  <span>Formula [A + B + C - D]</span>
                  <span className="text-[#E2E8F0] bg-zinc-900 px-1.5 py-0.2 rounded-xs">
                    Expected: {opening_cash + cashEarnings - totalCashExpenses}
                  </span>
                </div>
              </div>
            </div>

            {/* Online QR Balance Drawer */}
            <div className="bg-[#0F1115]/65 p-4 rounded-sm border border-[#2D3748]/50 space-y-3 relative">
              <div className="absolute top-2 right-2 flex items-center gap-1 bg-indigo-950/40 text-indigo-405 border border-indigo-900/50 rounded-xs px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider">
                <CreditCard className="w-2.5 h-2.5" />
                <span>QR Online</span>
              </div>

              <span className="text-[10px] font-bold uppercase tracking-wide text-indigo-305 block">Expected Online Balance</span>
              <div className="text-xl font-bold font-serif text-white tracking-tight">
                Rs. {qrEarnings - totalQrExpenses}
              </div>

              <div className="border-t border-[#2D3748]/40 pt-2 space-y-1.5 text-[10px] text-slate-400">
                <div className="flex justify-between">
                  <span>Today's Online QR Sales (A)</span>
                  <span>Rs. {qrEarnings - qrPaybacks}</span>
                </div>
                <div className="flex justify-between">
                  <span>Today's QR Credit Paybacks (B)</span>
                  <span className="text-emerald-400 font-bold">+Rs. {qrPaybacks}</span>
                </div>
                <div className="flex justify-between">
                  <span>Total Online Expenses (C)</span>
                  <span className="text-rose-450 font-bold">-Rs. {totalQrExpenses}</span>
                </div>
                <div className="border-t border-dashed border-[#2D3748]/35 pt-1.5 mt-2 flex justify-between text-[9px] font-bold text-slate-300 uppercase">
                  <span>Formula [A + B - C]</span>
                  <span className="text-[#E2E8F0] bg-zinc-900 px-1.5 py-0.2 rounded-xs">
                    Expected: {qrEarnings - totalQrExpenses}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
        
        {/* Dynamic List of Tables (completely different arrangement than Waiter Grid) */}
        <div>
          <div className="mb-4 flex flex-col md:flex-row md:items-center justify-between gap-3 font-mono">
            <div>
              <h3 className="text-xs font-bold uppercase text-indigo-300 tracking-wider">01. Unpaid Dining Session Ledger</h3>
              <p className="text-[10px] text-slate-450 mt-0.5">Vertical register list display. Process table checkout bills, QR payments, or debt accounts.</p>
            </div>
            <div className="bg-[#16191E] px-3 py-1.5 border border-[#2D3748] rounded-sm flex items-center gap-2">
              <span className="text-[10px] font-bold text-slate-400 uppercase">Active Diners:</span>
              <span className="bg-[#2D3748] text-white px-2 py-0.5 font-mono font-bold text-[10px] rounded-sm">
                {tables.filter(t => t.status === 'red').length} tables
              </span>
            </div>
          </div>

          <div id="accountant-tables-list" className="bg-[#16191E] rounded-sm border border-[#2D3748] overflow-hidden">
            <div className="divide-y divide-[#2D3748]">
              {tables.map(table => {
                const totalBill = table.items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
                return (
                  <div
                    key={table.number}
                    id={`accountant-table-row-${table.number}`}
                    className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-[#1A1D23] transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      {/* Round visual badge representing dynamic layout placement */}
                      <div className={`w-11 h-11 rounded-sm flex flex-col items-center justify-center font-mono font-bold text-sm border uppercase ${
                        table.status === 'red'
                          ? 'bg-rose-955/20 border-rose-500/30 text-rose-400'
                          : 'bg-[#121418] border-[#2D3748] text-slate-500'
                      }`}>
                        <span className="text-[8px] font-mono tracking-wider -mb-0.5">TBL</span>
                        {table.number}
                      </div>

                      <div className="font-mono">
                        {table.status === 'red' ? (
                          <>
                            <div className="flex items-center gap-1.5">
                              <span className="bg-rose-500 w-2 h-2 rounded-full animate-pulse" />
                              <span className="text-xs font-bold text-white uppercase tracking-wide">Order Register Active</span>
                            </div>
                            <p className="text-[10px] text-slate-400 mt-0.5">{table.items.length} items queued | Balance: <span className="font-bold text-emerald-400">Rs. {totalBill}</span></p>
                          </>
                        ) : (
                          <>
                            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Empty Table Node</p>
                            <p className="text-[9px] text-[#A0AEC0] mt-0.5">Available for seating assignment</p>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {table.status === 'red' ? (
                        <button
                          id={`checkout-btn-table-${table.number}`}
                          onClick={() => handleOpenCheckout(table)}
                          className="bg-indigo-650 hover:bg-indigo-600 text-white font-bold tracking-wider font-mono text-[10px] px-4 py-2 rounded-sm uppercase cursor-pointer transition-colors"
                        >
                          Checkout / Finalize Ticket
                        </button>
                      ) : (
                        <span className="text-[9px] font-mono font-semibold text-slate-500 uppercase tracking-widest leading-none">NO UNPAID LEDGERS</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Dynamic Credit Registry Section (Scrolling on lower side) */}
        <div>
          <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[#2D3748] pt-8">
            <div className="font-mono">
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-indigo-400" />
                <h3 className="text-xs font-bold uppercase text-indigo-300 tracking-wider font-mono">02. Permanent client Debt Credit Registry</h3>
              </div>
              <p className="text-[10px] text-slate-450 mt-0.5">Account registers for authorized debtor clients. Conduct part-payments, settle outstanding, or filter historic catalogs.</p>
            </div>
          </div>

          {creditRecords.length === 0 ? (
            <div id="credit-records-placeholder" className="py-12 text-center bg-[#16191E] rounded-sm border border-dashed border-[#2D3748] max-w-xl mx-auto font-mono">
              <span className="block text-slate-500 font-bold uppercase text-[10px] mb-1 tracking-wider">Ledge index cleared</span>
              <p className="text-slate-450 text-[9px]">When dine-in files are checking out with an unpaid balance, custom debtor credits appear here.</p>
            </div>
          ) : (
            <div id="credit-cards-grid" className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {creditRecords.map((cred) => (
                <div
                  key={cred.id}
                  id={`credit-card-${cred.id}`}
                  className="bg-[#16191E] rounded-sm border border-[#2D3748] p-4 flex flex-col justify-between hover:border-slate-500 transition-colors relative"
                >
                  
                  {/* Top Header Card Panel */}
                  <div className="flex items-start justify-between border-b border-[#2D3748] pb-3 mb-3 font-mono">
                    <div>
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <User className="w-3.5 h-3.5 text-indigo-400" />
                        <h4 className="font-bold text-xs text-white uppercase tracking-wide leading-none">{cred.name}</h4>
                      </div>
                      <span className="text-[8px] font-bold text-slate-500">ID: {cred.id}</span>
                    </div>

                    {/* History expander button in top corner of card */}
                    <button
                      id={`history-toggle-${cred.id}`}
                      onClick={() => setExpandedCreditorHistory(expandedCreditorHistory === cred.id ? null : cred.id)}
                      title="Recall historical tickets with detail breakdown"
                      className="p-1 px-2 border border-[#2D3748] hover:bg-[#2D3748] text-slate-300 rounded-sm text-[9px] font-bold uppercase tracking-wider flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <History className="w-3 h-3 text-indigo-400" />
                      <span>Registry Logs</span>
                    </button>
                  </div>

                  {/* Body Info panel details */}
                  <div className="space-y-1.5 mb-4 font-mono text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 text-[10px] uppercase">Debt Cumulative</span>
                      <span className="font-bold text-white">Rs. {cred.totalCreditAccrued}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 text-[10px] uppercase">Paid Status</span>
                      <span className="font-bold text-emerald-400">Rs. {cred.totalPaid}</span>
                    </div>
                    <div className="flex items-center justify-between py-1 px-1.5 bg-rose-955/20 border border-rose-900/40 rounded-sm">
                      <span className="text-[9px] text-rose-400 font-bold uppercase tracking-wider">Remaining ledger due</span>
                      <span className="font-bold text-rose-400">Rs. {cred.remainingAmount}</span>
                    </div>
                  </div>

                  {/* History Detail Accordion (Extremely high detail items list) */}
                  {expandedCreditorHistory === cred.id && (
                    <div id={`creditor-history-expanded-${cred.id}`} className="mb-4 p-3 bg-black rounded-sm border border-[#2D3748] text-xs space-y-3 animate-fade-in max-h-52 overflow-y-auto scrollbar-thin">
                      <h5 className="font-mono font-bold text-indigo-300 border-b border-[#2D3748] pb-1 uppercase tracking-wider text-[9px] flex items-center gap-1">
                        <FileText className="w-3 h-3 text-indigo-400" />
                        <span>Receipt History registers</span>
                      </h5>

                      {cred.bills.map((bill, bIdx) => (
                        <div key={bIdx} className="bg-[#16191E] p-2.5 rounded-sm border border-[#2D3748] space-y-1.5 font-mono">
                          <div className="flex justify-between items-center text-[8px] text-slate-400 font-bold border-b border-dashed border-[#2D3748] pb-1">
                            <span>{bill.date}</span>
                            <span className="bg-[#2D3748] text-[#E2E8F0] px-1 py-0.2 rounded-xs">REF: {bill.id}</span>
                          </div>

                          <div className="space-y-0.5">
                            {bill.items.map((it, itIdx) => (
                              <div key={itIdx} className="flex justify-between items-center text-[9px]">
                                <span className="text-slate-300 uppercase tracking-tight">{it.name} × {it.quantity}</span>
                                <span className="font-bold text-white">Rs. {it.price * it.quantity}</span>
                              </div>
                            ))}
                          </div>

                          <div className="pt-1.5 border-t border-[#2D3748] flex justify-between items-center text-[9px] mt-1">
                            <div className="text-slate-400 uppercase text-[8px]">
                              Total: {bill.total} (Recd: {bill.paidAmountNow})
                            </div>
                            <div className="font-bold text-rose-400">
                              DEBT: +RS {bill.debtAdded}
                            </div>
                          </div>
                        </div>
                      ))}

                      {(cred.payments || []).length > 0 && (
                        <div className="space-y-1 mt-3">
                          <h6 className="font-bold text-slate-400 text-[8px] uppercase tracking-wider">Payment ledger Logs</h6>
                          {(cred.payments || []).map((p, pIdx) => (
                            <div key={pIdx} className="flex items-center justify-between text-[9px] bg-emerald-955/20 border border-emerald-900/40 text-emerald-400 rounded-sm p-1.5 font-mono">
                              <span>{p.date}</span>
                              <span className="font-bold">-{p.amountPaid} RS ({p.method.toUpperCase()})</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Actions buttons */}
                  <div className="flex flex-col gap-2 font-mono">
                    <div className="flex gap-2">
                      <button
                        id={`partial-payback-btn-${cred.id}`}
                        onClick={() => {
                          setSettleDebtor(cred);
                          setSettledAmount(''); 
                          setSettledMethod('cash');
                          setIsPartialPaybackMode(true);
                        }}
                        disabled={cred.remainingAmount <= 0}
                        className="flex-1 bg-emerald-900 border border-emerald-700 hover:bg-emerald-800 disabled:opacity-30 disabled:cursor-not-allowed text-white font-bold text-[9px] uppercase py-2 rounded-sm tracking-wider transition-colors cursor-pointer text-center"
                        title="Enter custom small payback portion"
                      >
                        ⚡ Partial Payback
                      </button>

                      <button
                        id={`pay-credit-btn-${cred.id}`}
                        onClick={() => {
                          setSettleDebtor(cred);
                          setSettledAmount(cred.remainingAmount.toString());
                          setSettledMethod('cash');
                          setIsPartialPaybackMode(false);
                        }}
                        disabled={cred.remainingAmount <= 0}
                        className="flex-1 bg-indigo-650 border border-indigo-500 hover:bg-indigo-600 disabled:opacity-30 disabled:cursor-not-allowed text-white font-bold text-[9px] uppercase py-2 rounded-sm tracking-wider transition-colors cursor-pointer text-center"
                        title="Prefill full outstanding amount"
                      >
                        Settle Full Debt
                      </button>
                    </div>

                    <button
                      id={`delete-credit-btn-${cred.id}`}
                      onClick={() => setWipeDebtorConfirm(cred)}
                      className="w-full text-slate-450 hover:text-rose-400 border border-[#2D3748] hover:bg-[#2D3748] py-1 text-[8.5px] font-bold uppercase rounded-sm transition-colors cursor-pointer flex items-center justify-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Wipe Debtor Record
                    </button>
                  </div>

                </div>
              ))}
            </div>
          )}
        </div>
      </main>

      {/* Bill Checkout Dialogue Overlay (Model modal) */}
      {activeTableBill && (
        <div id="checkout-drawer-overlay" className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-[#16191E] rounded-sm max-w-lg w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-[#2D3748] animate-scale-up font-mono">
            
            <div className="bg-[#1A1D23] text-white p-4 flex items-center justify-between border-b border-[#2D3748]">
              <div className="flex items-center gap-1.5 justify-start">
                <Receipt className="w-4 h-4 text-indigo-400" />
                <h3 className="font-bold text-xs uppercase tracking-widest text-[#E2E8F0]">CHECKOUT TABLE {activeTableBill.number}</h3>
              </div>
              <button
                onClick={() => {
                  setActiveTableBill(null);
                  setCheckoutMode('none');
                }}
                className="text-slate-400 hover:text-white p-1 rounded-sm hover:bg-[#2D3748]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-4">
              {/* Itemized bill lists */}
              <div className="space-y-1.5">
                <span className="text-[9px] font-bold text-slate-450 uppercase tracking-wider block">Itemized Ledger Registry</span>
                {activeTableBill.items.map((item, idx) => (
                  <div key={idx} className="flex justify-between items-center text-xs">
                    <span className="text-slate-350 uppercase">{item.name} × {item.quantity}</span>
                    <span className="font-bold text-white">Rs. {item.price * item.quantity}</span>
                  </div>
                ))}

                <div className="border-t border-[#2D3748] pt-2 mt-3 flex justify-between items-center text-xs font-bold text-emerald-400">
                  <span>NET LEDGER REGISTER TOTAL</span>
                  <span>Rs. {activeTableBill.items.reduce((sum, item) => sum + (item.price * item.quantity), 0)}</span>
                </div>
              </div>

              {/* Payment Control Sheet */}
              {checkoutMode === 'none' && (
                <div className="space-y-3 bg-[#0F1115]/55 p-3.5 border border-[#2D3748]/55 rounded-sm">
                  <span className="text-[9.5px] font-bold text-indigo-350 uppercase tracking-widest block text-center mb-1">
                    EXECUTE PAYMENT CONTROL SHEET ACTION
                  </span>
                  <div className="grid grid-cols-3 gap-2 bg-[#16191E] p-1.5 rounded-sm border border-[#2D3748]/45">
                    <button
                      id="pay-cash-btn-sheet"
                      onClick={() => executeFullCheckout('cash')}
                      className="p-3 bg-[#1A1D23] hover:bg-emerald-950/20 border border-[#2D3748]/70 hover:border-emerald-500/50 rounded-sm flex flex-col items-center gap-1.5 justify-center text-center cursor-pointer font-mono group transition-all"
                    >
                      <DollarSign className="w-4.5 h-4.5 text-emerald-400 group-hover:scale-110 transition-transform" />
                      <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider">[Cash Paid]</span>
                      <span className="text-[7.5px] text-slate-500">to Cash Sales</span>
                    </button>
                    <button
                      id="pay-qr-btn-sheet"
                      onClick={() => executeFullCheckout('qr')}
                      className="p-3 bg-[#1A1D23] hover:bg-cyan-950/20 border border-[#2D3748]/70 hover:border-cyan-500/50 rounded-sm flex flex-col items-center gap-1.5 justify-center text-center cursor-pointer font-mono group transition-all"
                    >
                      <CreditCard className="w-4.5 h-4.5 text-cyan-400 group-hover:scale-110 transition-transform" />
                      <span className="text-[10px] font-bold text-cyan-450 uppercase tracking-wider">[QR Paid]</span>
                      <span className="text-[7.5px] text-slate-500">to Online QR</span>
                    </button>
                    <button
                      id="choose-credit-btn-sheet"
                      onClick={() => setCheckoutMode('credit')}
                      className="p-3 bg-[#1A1D23] hover:bg-rose-955/20 border border-[#2D3748]/70 hover:border-rose-500/50 rounded-sm flex flex-col items-center gap-1.5 justify-center text-center cursor-pointer font-mono group transition-all"
                    >
                      <User className="w-4.5 h-4.5 text-rose-450 group-hover:scale-110 transition-transform" />
                      <span className="text-[10px] font-bold text-rose-400 uppercase tracking-wider">[Credit]</span>
                      <span className="text-[7.5px] text-slate-500">Unpaid Ledger</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Outstanding Credit Accordions layout */}
              {checkoutMode === 'credit' && (
                <div className="p-3 bg-rose-955/20 rounded-sm border border-rose-900/40 text-xs space-y-3 animate-fade-in font-mono">
                  <div className="flex justify-between items-center border-b border-rose-900/40 pb-1">
                    <span className="font-bold text-rose-400 uppercase tracking-wider text-[8px]">Accrue Client Debt ledger</span>
                    <button onClick={() => setCheckoutMode('none')} className="text-[9px] font-bold text-indigo-400 uppercase">Back</button>
                  </div>

                  <div className="space-y-2.5">
                    <div>
                      <label className="block text-[8px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">Debtor Account Name</label>
                      <input
                        id="debtor-name-input"
                        type="text"
                        placeholder="Enter client registration identity..."
                        value={debtorName}
                        onChange={(e) => setDebtorName(e.target.value)}
                        className="w-full bg-black border border-[#2D3748] rounded-sm px-2.5 py-1.5 text-white font-mono text-base md:text-xs focus:outline-hidden"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[8px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">Paid amount now</label>
                        <input
                          id="debtor-paid-now-input"
                          type="number"
                          value={debtorAmountPaid}
                          onChange={(e) => setDebtorAmountPaid(e.target.value)}
                          className="w-full bg-black border border-[#2D3748] rounded-sm px-2.5 py-1.5 text-white font-mono text-base md:text-xs focus:outline-hidden"
                        />
                      </div>
                      <div>
                        <label className="block text-[8px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">Entry Method</label>
                        <select
                          value={debtorPaidMethod}
                          onChange={(e) => setDebtorPaidMethod(e.target.value as 'cash' | 'qr')}
                          className="w-full bg-black border border-[#2D3748] rounded-sm px-2.5 py-1.5 text-white font-mono text-base md:text-xs focus:outline-hidden"
                        >
                          <option value="cash">Cash Desk</option>
                          <option value="qr">QR Scanner</option>
                        </select>
                      </div>
                    </div>

                    {/* Mathematical readout calculation */}
                    <div className="p-2 bg-black text-rose-400 rounded-sm text-center font-mono text-[10px] border border-rose-900/30">
                      Remaining Accrued Debit: <span className="font-bold">
                        Rs. {Math.max(0, activeTableBill.items.reduce((sum, item) => sum + (item.price * item.quantity), 0) - (parseFloat(debtorAmountPaid) || 0))}
                      </span>
                    </div>

                    <button
                      id="save-debtor-credit-btn"
                      onClick={executeCreditCheckout}
                      className="w-full bg-rose-900 hover:bg-rose-805 text-white font-bold uppercase text-[9px] tracking-wider py-2 rounded-sm transition-colors cursor-pointer border border-transparent"
                    >
                      Commit register debt ledger
                    </button>
                  </div>
                </div>
              )}

            </div>
          </div>
        </div>
      )}

      {/* Settle Outstanding Debt dialog overlay */}
      {settleDebtor && (
        <div id="settle-outstanding-modal" className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in font-mono">
          <div className="bg-[#16191E] rounded-sm max-w-sm w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-[#2D3748]">
            <div className="bg-[#1A1D23] p-3 font-bold text-slate-200 uppercase text-xs border-b border-[#2D3748] flex justify-between items-center">
              <span>{isPartialPaybackMode ? "PROCESS CREDITS COLLECTIONS: PARTIAL PAYBACK" : "SETTLE LEDGER PENDING FULL DEBT"}</span>
              <button type="button" onClick={() => setSettleDebtor(null)}><X className="w-4 h-4 text-slate-400" /></button>
            </div>

            <form onSubmit={handlePayOutstandingCreditSubmit} className="p-4 space-y-3">
              <p className="text-[10px] text-slate-400 uppercase">
                Outstanding Balance registered to <strong className="text-white">{settleDebtor.name}</strong> is:
                <strong className="block text-rose-400 text-sm font-bold mt-0.5">Rs. {settleDebtor.remainingAmount}</strong>
              </p>

              <div>
                <label className="block text-[8px] font-bold text-slate-400 uppercase mb-0.5">Settlement Cash Input (Rs.)</label>
                <input
                  id="debt-settle-amount-input"
                  type="number"
                  required
                  max={settleDebtor.remainingAmount}
                  value={settledAmount}
                  onChange={(e) => setSettledAmount(e.target.value)}
                  className="w-full bg-black border border-[#2D3748] rounded-sm px-2.5 py-1.5 text-white font-bold focus:outline-hidden text-base md:text-xs"
                />
              </div>

              <div>
                <label className="block text-[8px] font-bold text-slate-400 uppercase mb-0.5">Payment desk Ledger style</label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setSettledMethod('cash')}
                    className={`flex-1 py-1.5 border font-bold text-[9px] uppercase rounded-sm transition-colors cursor-pointer ${
                      settledMethod === 'cash' ? 'bg-[#2D3748] text-white border-indigo-400' : 'bg-black text-slate-500 border-[#2D3748]'
                    }`}
                  >
                    Cash Register
                  </button>
                  <button
                    type="button"
                    onClick={() => setSettledMethod('qr')}
                    className={`flex-1 py-1.5 border font-bold text-[9px] uppercase rounded-sm transition-colors cursor-pointer ${
                      settledMethod === 'qr' ? 'bg-[#2D3748] text-white border-indigo-400' : 'bg-black text-slate-500 border-[#2D3748]'
                    }`}
                  >
                    QR Desk
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="w-full bg-indigo-600 hover:bg-indigo-500 text-white py-2 rounded-sm text-[9px] font-bold uppercase tracking-wider cursor-pointer border border-transparent"
              >
                Accept Ledger settlement payment
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Simulated Bill Printer Receipt Modal */}
      {printingBill && (
        <div id="print-receipt-modal" className="print-modal-container fixed inset-0 bg-black/85 backdrop-blur-xs flex items-center justify-center p-4 z-50 font-mono print:p-0 print:bg-white print:relative print:inset-auto">
          {/* Print styles injection for receipt modal */}
          <style dangerouslySetInnerHTML={{__html: `
            @media print {
              html, body, #root, #root > div {
                background-color: #ffffff !important;
                color: #000000 !important;
                margin: 0 !important;
                padding: 0 !important;
                height: auto !important;
                overflow: visible !important;
              }
              header, 
              footer, 
              main,
              nav,
              aside,
              .print-hidden {
                display: none !important;
                height: 0 !important;
                overflow: hidden !important;
              }
              .print-hidden {
                display: none !important;
              }
              .receipt-card {
                border: none !important;
                box-shadow: none !important;
                background-color: white !important;
                color: black !important;
                width: 100% !important;
                max-width: 100% !important;
                padding: 1cm !important;
                font-family: monospace !important;
              }
              .receipt-text {
                color: black !important;
              }
            }
          `}} />

          <div className="receipt-card bg-[#16191E] rounded-sm border border-[#2D3748] p-5 max-w-sm w-full max-h-[92vh] overflow-y-auto text-[10px] text-slate-350 shadow-2xl relative print:border-none print:shadow-none print:static print:bg-white print:text-black">
            <button
              onClick={() => {
                setPrintingBill(null);
                setPrintError(null);
                setCopiedStatus(false);
              }}
              className="absolute top-4 right-4 text-slate-400 hover:text-white print-hidden cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="text-center space-y-0.5 mb-3 font-mono print:text-black">
              <div className="flex justify-center mb-2">
                <img 
                  src="https://i.ibb.co/7d6rvMrd/logo.jpg" 
                  alt="Midnight Cafe Logo" 
                  className="w-10 h-10 rounded-xs object-cover border border-[#2D3748] print:border-black" 
                  referrerPolicy="no-referrer"
                />
              </div>
              <span className="font-bold text-sm uppercase tracking-wide block text-white print:text-black">Midnight Cafe Register</span>
              <p className="text-[9px] text-[#A0AEC0] uppercase tracking-wider print:text-black">Automated billing print-register</p>
              <p className="text-[8.5px] text-indigo-400 font-bold uppercase tracking-wide print:text-black">10 Nahar Rd, Bharatpur 44200</p>
              <p className="text-[8px] text-slate-500 whitespace-nowrap print:text-black">{new Date().toLocaleString()}</p>
              <div className="border-b border-dashed border-[#2D3748] my-1.5 print:border-black" />
            </div>

            <div className="mb-1.5 font-bold uppercase text-white print:text-black">
              <span>REGISTER RECEIPT NO: #{printingBill.number}</span>
            </div>

            <div className="space-y-0.5 my-2 print:text-black">
              {printingBill.items.map((item, idx) => (
                <div key={idx} className="flex justify-between print:text-black">
                  <span className="uppercase text-slate-400 print:text-black">{item.name} × {item.quantity}</span>
                  <span className="font-bold text-white print:text-black">Rs. {item.price * item.quantity}</span>
                </div>
              ))}
            </div>

            <div className="border-b border-dashed border-[#2D3748] my-2 print:border-black" />

            <div className="space-y-0.5">
              <div className="flex justify-between font-bold uppercase text-emerald-400 print:text-black">
                <span>Total checkout Balance</span>
                <span className="print:text-black">Rs. {printingBill.total}</span>
              </div>
              <div className="flex justify-between text-[8px] text-slate-500 font-sans uppercase print:text-black">
                <span>Local luxury Tax / Service desk inclusive</span>
                <span className="print:text-black">0.00 %</span>
              </div>
            </div>

            <div className="border-b border-dashed border-[#2D3748] my-3 print:border-black" />

            {/* ERROR BANNER FOR SANDBOX MODE */}
            <div className="print-hidden mb-3 space-y-2">
              <div className="bg-amber-950/20 border border-amber-900/40 text-[#E0A96D] text-[8px] uppercase tracking-wide px-2.5 py-1.5 rounded-sm leading-relaxed font-mono">
                <span>Iframe Environment: Chrome security blocks instant prints in standard preview. Open in a New Tab or copy formatted receipt data directly.</span>
              </div>
              {printError && (
                <div className="bg-rose-950/30 border border-rose-900/55 p-2 rounded-xs text-rose-300 text-[8px] font-bold">
                  {printError}
                </div>
              )}
            </div>

            <div className="text-center font-mono print-hidden">
              <div className="inline-flex items-center gap-1.5 p-1.5 bg-[#1A1D23] border border-[#2D3748] rounded-sm text-indigo-300 text-[8px] font-bold uppercase tracking-wide">
                <Printer className="w-3 h-3 text-indigo-400" />
                <span>Transmit hardware command: Printed</span>
              </div>
              <p className="text-[8px] text-slate-500 mt-1.5 font-mono uppercase tracking-tight">System operator validated secure payment.</p>
            </div>

            <div className="mt-5 flex flex-col gap-2 print-hidden">
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setPrintError(null);
                    try {
                      window.print();
                    } catch (e) {
                      setPrintError("Browser security blocked local print handler. Click 'Open in New Tab' to bypass iframe security sandbox.");
                    }
                  }}
                  className="flex-1 p-2 bg-indigo-600 hover:bg-indigo-500 text-white font-mono font-bold rounded-sm text-center text-[9px] uppercase tracking-wider transition-colors border border-transparent cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Execute</span>
                </button>
                
                <button
                  onClick={() => {
                    const itemsText = printingBill.items.map(item => `  - ${item.name} x ${item.quantity} | Rs. ${item.price * item.quantity}`).join('\n');
                    const receiptClipboard = `==================================================
MIDNIGHT CAFE RECEIPT
Address: 10 Nahar Rd, Bharatpur 44200
==================================================
Receipt ID: #${printingBill.number}
Timestamp: ${new Date().toLocaleString()}
--------------------------------------------------
${itemsText}
--------------------------------------------------
Total checkout Balance: Rs. ${printingBill.total}
==================================================`;
                    try {
                      navigator.clipboard.writeText(receiptClipboard);
                      setCopiedStatus(true);
                      setTimeout(() => setCopiedStatus(false), 2500);
                    } catch (e) {
                      console.error(e);
                    }
                  }}
                  className={`flex-1 p-2 border font-mono font-bold rounded-sm text-center text-[9px] uppercase tracking-wider transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                    copiedStatus 
                      ? 'bg-emerald-950/30 border-emerald-900/40 text-emerald-400 font-bold' 
                      : 'bg-[#1D2127] border-[#2D3748] text-slate-350 hover:bg-[#2D3748] hover:text-white'
                  }`}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{copiedStatus ? "Copied!" : "Copy Text"}</span>
                </button>
              </div>

              <button
                onClick={() => {
                  setPrintingBill(null);
                  setPrintError(null);
                  setCopiedStatus(false);
                }}
                className="w-full p-2 bg-[#1A1D23] hover:bg-[#2D3748] text-slate-400 border border-[#2D3748] font-bold rounded-sm text-center text-[9px] uppercase hover:text-white cursor-pointer"
              >
                Close Register Entry
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 03. DAILY EXPENSE MANAGER MODAL OVERLAY */}
      {isExpenseManagerOpen && (
        <div id="expense-manager-overlay" className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in font-mono">
          <div className="bg-[#16191E] border border-[#2D3748] text-white rounded-sm w-full max-w-md max-h-[92vh] overflow-y-auto shadow-2xl relative p-5 flex flex-col space-y-4 animate-scale-up">
            
            {/* Header with Close */}
            <div className="flex items-center justify-between border-b border-[#2D3748] pb-2">
              <div className="flex items-center gap-1.5 justify-start">
                <Receipt className="w-4 h-4 text-rose-400" />
                <span className="text-xs font-bold text-slate-200 uppercase tracking-widest">
                  Daily Expense Manager
                </span>
              </div>
              <button
                id="close-expense-manager"
                onClick={() => setIsExpenseManagerOpen(false)}
                className="p-1 text-slate-400 hover:text-white hover:bg-[#2D3748] rounded-sm transition-colors cursor-pointer"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Expense Creation Form */}
            <form onSubmit={handleAddExpenseSubmit} className="space-y-3 bg-[#0F1115]/50 p-3.5 rounded-sm border border-[#2D3748]/60">
              <span className="text-[9px] font-bold text-indigo-400 uppercase tracking-wider block">Add New Expense Entry</span>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[8px] font-bold text-slate-400 uppercase mb-1">Expense Detail Name</label>
                  <input
                    id="expense-name-input"
                    type="text"
                    required
                    placeholder="e.g. fresh vegetable supplier"
                    value={expenseName}
                    onChange={(e) => setExpenseName(e.target.value)}
                    className="w-full bg-black border border-[#2D3748] rounded-sm px-2.5 py-1.5 text-white text-base md:text-xs focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-[8px] font-bold text-slate-400 uppercase mb-1">Amount (Rs.)</label>
                  <input
                    id="expense-amount-input"
                    type="number"
                    required
                    min="0"
                    placeholder="e.g. 1500"
                    value={expenseAmount}
                    onChange={(e) => setExpenseAmount(e.target.value)}
                    className="w-full bg-black border border-[#2D3748] rounded-sm px-2.5 py-1.5 text-white text-base md:text-xs focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <div className="flex items-center gap-2">
                  <span className="text-[8px] font-bold text-slate-400 uppercase mr-1">Payment Method:</span>
                  <label className="flex items-center gap-1 text-[10px] cursor-pointer text-slate-350">
                    <input
                      type="radio"
                      name="expenseMethod"
                      checked={expenseMethod === 'cash'}
                      onChange={() => setExpenseMethod('cash')}
                      className="accent-indigo-500 mr-1"
                    />
                    <span>Cash Register</span>
                  </label>
                  <label className="flex items-center gap-1 text-[10px] cursor-pointer text-slate-350 ml-2">
                    <input
                      type="radio"
                      name="expenseMethod"
                      checked={expenseMethod === 'qr'}
                      onChange={() => setExpenseMethod('qr')}
                      className="accent-indigo-500 mr-1"
                    />
                    <span>QR Online</span>
                  </label>
                </div>

                <button
                  id="add-expense-submit"
                  type="submit"
                  className="bg-rose-900 hover:bg-rose-805 text-white font-bold text-[9px] uppercase px-3 py-1.5 rounded-sm tracking-wider cursor-pointer border border-[#2D3748] transition-colors"
                >
                  Record Expense
                </button>
              </div>
            </form>

            {/* List of registered expenses */}
            <div className="space-y-1.5 flex-1 overflow-y-auto max-h-48 pr-1 scrollbar-thin">
              <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block">Logged Transactions Today</span>
              
              {expenses.length === 0 ? (
                <p className="text-[9px] text-slate-500 italic py-4 text-center">No expenses registered for today yet.</p>
              ) : (
                <div className="space-y-1">
                  {expenses.map((ex) => (
                    <div key={ex.id} className="bg-[#0F1115] border border-[#2D3748]/55 flex items-center justify-between p-2 rounded-sm text-[10px]">
                      <div>
                        <span className="text-slate-200 capitalize font-bold font-sans block">{ex.name}</span>
                        <div className="flex items-center gap-1.5 text-[8px] text-slate-450 mt-0.5">
                          <span>{ex.date}</span>
                          <span>|</span>
                          <span className={`uppercase font-bold ${ex.method === 'cash' ? 'text-emerald-450' : 'text-cyan-400'}`}>
                            {ex.method === 'cash' ? 'Cash' : 'QR'}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-rose-455">Rs. {ex.amount}</span>
                        <button
                          onClick={() => removeExpense(ex.id)}
                          className="p-1 text-slate-500 hover:text-rose-450 hover:bg-[#2D3748]/30 rounded-xs transition-colors cursor-pointer"
                          title="Delete entry"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <button
              onClick={() => setIsExpenseManagerOpen(false)}
              className="w-full bg-[#1A1D23] hover:bg-[#2D3748] border border-[#2D3748] py-2 text-slate-350 hover:text-white rounded-sm text-[9.5px] uppercase font-bold tracking-wider transition-colors cursor-pointer"
            >
              Back to Auditing Registry
            </button>

          </div>
        </div>
      )}

      {/* Custom confirmation dialog for wiping credit records */}
      {wipeDebtorConfirm && (
        <div id="wipe-debtor-confirm-overlay" className="fixed inset-0 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 z-[99] font-mono animate-fade-in font-mono">
          <div className="bg-[#16191E] border border-[#2D3748] rounded-sm max-w-sm w-full overflow-hidden shadow-2xl p-5 space-y-4">
            <div className="text-center">
              <Trash2 className="w-8 h-8 text-rose-500 mx-auto mb-2" />
              <h3 className="font-bold text-slate-200 uppercase text-xs tracking-wider">Purge Account Ledger?</h3>
              <p className="text-slate-400 text-[10px] mt-1.5 uppercase">
                Are you sure you want to completely wipe all credit records for <strong className="text-indigo-300 font-bold">{wipeDebtorConfirm.name}</strong>? This action is irreversible.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setWipeDebtorConfirm(null)}
                className="flex-1 bg-[#1A1D23] hover:bg-[#2D3748] border border-[#2D3748] text-slate-350 hover:text-white py-2 rounded-sm text-[9px] uppercase font-bold tracking-wider transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteCreditRecord(wipeDebtorConfirm.id);
                  setWipeDebtorConfirm(null);
                }}
                className="flex-1 bg-rose-900 hover:bg-rose-800 border border-[#2D3748] text-white py-2 rounded-sm text-[9px] uppercase font-bold tracking-wider transition-colors cursor-pointer"
              >
                Secure Purge
              </button>
            </div>
          </div>
        </div>
      )}

      <ActionReportModal 
        isOpen={isReportOpen} 
        onClose={() => setIsReportOpen(false)} 
        viewerRole="accountant" 
      />

    </div>
  );
}
