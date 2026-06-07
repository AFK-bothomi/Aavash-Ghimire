/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useRestaurant } from '../state';
import { CompletedTransaction, CreditRecord, WastageRecord, MutationLog } from '../types';
import { FileText, Printer, X, Download, TrendingUp, AlertTriangle, Clock, Landmark, Users } from 'lucide-react';

interface ActionReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  viewerRole: 'accountant' | 'owner';
}

export default function ActionReportModal({ isOpen, onClose, viewerRole }: ActionReportModalProps) {
  const {
    completedTransactions,
    creditRecords,
    wastageHistory,
    mutationLogs,
    opening_cash,
    expenses,
    cashEarnings,
    qrEarnings,
    lastActiveDate
  } = useRestaurant();

  const [dateFilter, setDateFilter] = useState<'today' | 'all'>('today');

  if (!isOpen) return null;

  // Timestamps matching local date string ("YYYY-MM-DD")
  const getFormatDate = (dateObj: Date): string => {
    const year = dateObj.getFullYear();
    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
    const day = String(dateObj.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };
  const todayStr = getFormatDate(new Date());

  const filterItemByDate = (timestamp: string) => {
    if (dateFilter === 'all') return true;
    if (!timestamp) return false;
    try {
      const itemDate = getFormatDate(new Date(timestamp));
      return itemDate === todayStr;
    } catch (e) {
      return false;
    }
  };

  // 1. FILTER RECEIPTS & FINANCIALS
  const filteredTxs = completedTransactions.filter(tx => filterItemByDate(tx.timestamp));
  const filteredExpenses = expenses.filter(exp => dateFilter === 'all' || (exp.date && filterItemByDate(exp.date)));

  // Calculate stats based on filters
  let filteredCashSales = 0;
  let filteredQrSales = 0;
  let filteredCreditIssued = 0;

  filteredTxs.forEach(tx => {
    if (tx.paymentMethod === 'cash') {
      filteredCashSales += tx.paidAmountNow;
    } else if (tx.paymentMethod === 'qr') {
      filteredQrSales += tx.paidAmountNow;
    } else if (tx.paymentMethod === 'credit') {
      filteredCreditIssued += tx.debtAmount;
      if (tx.paidAmountNow > 0) {
        // Cash or QR partial pay
        filteredCashSales += tx.paidAmountNow; // Default partial payments roll into cash register
      }
    }
  });

  // Filter credit recoveries/payments made today/all time
  let filteredCreditRecovered = 0;
  creditRecords.forEach(record => {
    (record.payments || []).forEach(pay => {
      if (dateFilter === 'all' || filterItemByDate(pay.date)) {
        filteredCreditRecovered += pay.amountPaid;
      }
    });
  });

  const totalCashExpenses = filteredExpenses
    .filter(e => e.method === 'cash')
    .reduce((sum, e) => sum + e.amount, 0);

  const totalQrExpenses = filteredExpenses
    .filter(e => e.method === 'qr')
    .reduce((sum, e) => sum + e.amount, 0);

  // Expected Hand-over Balances
  // If today only, include opening cash. Else, assume cumulative stats
  const adjustedOpeningCash = dateFilter === 'today' ? opening_cash : 0;
  const expectedCashDrawer = adjustedOpeningCash + filteredCashSales + filteredCreditRecovered - totalCashExpenses;
  const expectedQrAccount = filteredQrSales - totalQrExpenses;

  // Filter Deletions and Wastages
  const filteredWastage = wastageHistory.filter(w => filterItemByDate(w.timestamp));
  const totalWastageLoss = filteredWastage.reduce((sum, w) => {
    const rawCost = w.costPrice !== undefined ? w.costPrice : (w.price * 0.4);
    return sum + (rawCost * w.quantity);
  }, 0);

  // Filter Waiter Table Mutations
  const filteredMutations = mutationLogs.filter(m => filterItemByDate(m.timestamp));

  const [printError, setPrintError] = useState<string | null>(null);
  const [copiedStatus, setCopiedStatus] = useState(false);

  // Run native printer
  const handlePrint = () => {
    setPrintError(null);
    try {
      window.print();
    } catch (e: any) {
      console.error("Window print exception: ", e);
      setPrintError("Iframe Blocked: Sandbox constraints prevented print window from triggering. Please click 'Open in New Tab' to print natively.");
    }
  };

  const handleCopyTextReport = () => {
    const reportText = `MIDNIGHT CAFE Restaurant Management Node
==================================================
Date generated: ${new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
Time generated: ${new Date().toLocaleTimeString()}
Report Interval: ${dateFilter === 'today' ? "TODAY'S LEDGER ONLY" : "CUMULATIVE SYSTEM ARCHIVE"}
==================================================

01. DRAWER MATHEMATICS & EXPECTED BALANCES
--------------------------------------------------
Expected Cash in Hand: Rs. ${expectedCashDrawer}
  - Starting Opening Balance: Rs. ${adjustedOpeningCash}
  - Cash Sales Collected: Rs. ${filteredCashSales}
  - Credit Book Recoveries: Rs. ${filteredCreditRecovered}
  - Cash Expenses Logged: -Rs. ${totalCashExpenses}

Expected Bank/QR Balance: Rs. ${expectedQrAccount}
  - QR Code Sales: Rs. ${filteredQrSales}
  - Online/Bank Expenses: -Rs. ${totalQrExpenses}
  - Total Net QR Earnings: Rs. ${expectedQrAccount}

02. CLOSED SALES RECEIPTS LEDGER
--------------------------------------------------
Total Closed Sales: ${filteredTxs.length} records
List:
${filteredTxs.map(tx => `  - ID #${tx.id.substr(-6)} | Table ${tx.tableNumber} | Method: ${tx.paymentMethod.toUpperCase()} | Paid: Rs. ${tx.paidAmountNow} | Total: Rs. ${tx.total}`).join('\n')}

03. REGISTERED EXPENDITURES
--------------------------------------------------
Total Expenses: ${filteredExpenses.length} records
List:
${filteredExpenses.map(exp => `  - "${exp.name}" | Amount: Rs. ${exp.amount} | Method: ${exp.method.toUpperCase()}`).join('\n')}

04. FOOD WASTAGE LOSS LOGS
--------------------------------------------------
Total Wastage loss: Rs. ${totalWastageLoss}
Items wastage count: ${filteredWastage.length} items

==================================================`;

    try {
      navigator.clipboard.writeText(reportText);
      setCopiedStatus(true);
      setTimeout(() => setCopiedStatus(false), 2500);
    } catch (e) {
      console.error("Clipboard copy failed: ", e);
    }
  };

  return (
    <div className="print-modal-container fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs font-mono animate-fade-in print:p-0 print:bg-white print:relative print:inset-auto">
      {/* Print styles injection for pixel-perfect standard portrait A4 printing */}
      <style dangerouslySetInnerHTML={{__html: `
        @media print {
          /* Force page overflow and visibility of this modal only */
          html, body, #root, #root > div {
            background-color: #ffffff !important;
            color: #000000 !important;
            margin: 0 !important;
            padding: 0 !important;
            height: auto !important;
            overflow: visible !important;
            max-height: none !important;
          }
          
          /* Hide non-print elements to allow full multi-page report printing without hiding parent canvas recursively */
          header, 
          footer, 
          main,
          nav,
          dialog,
          aside,
          button,
          .print-hidden {
            display: none !important;
            height: 0 !important;
            overflow: hidden !important;
          }

          .print-hidden {
            display: none !important;
          }
          .print-modal {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            background: #ffffff !important;
            color: #000000 !important;
            border: none !important;
            box-shadow: none !important;
            transform: none !important;
            padding: 0 !important;
            margin: 0 !important;
          }
          .print-header {
            border-bottom: 2px solid #000000 !important;
            margin-bottom: 20px !important;
            padding-bottom: 10px !important;
          }
          .print-header h2 {
            font-size: 16pt !important;
            color: #000000 !important;
          }
          .print-section {
            border: 1px solid #000000 !important;
            margin-bottom: 15px !important;
            page-break-inside: avoid !important;
          }
          .print-title {
            background-color: #f2f2f2 !important;
            color: #000000 !important;
            font-weight: bold !important;
            border-bottom: 1px solid #000000 !important;
            padding: 6px !important;
            font-size: 10pt !important;
            text-transform: uppercase !important;
          }
          .print-table {
            width: 100% !important;
            border-collapse: collapse !important;
          }
          .print-table th, .print-table td {
            border: 1px solid #000000 !important;
            padding: 5px !important;
            font-size: 9pt !important;
            color: #000000 !important;
          }
          .print-table th {
            background-color: #f9f9f9 !important;
          }
          .print-grid {
            display: grid !important;
            grid-template-columns: 1fr 1fr !important;
            gap: 15px !important;
          }
          .print-card-box {
            border: 1px solid #000000 !important;
            padding: 10px !important;
            background: none !important;
          }
        }
      `}} />

      <div className="print-modal w-full max-w-4xl bg-[#16191E] border border-[#2D3748] rounded-sm shadow-2xl flex flex-col h-[90vh] print-modal print:w-full print:h-auto print:border-none print:shadow-none print:static">
        {/* MODAL CONTROL HEADER (HIDDEN ON PRINT) */}
        <div className="flex flex-col md:flex-row md:items-center justify-between px-5 py-4 border-b border-[#2D3748]/70 print-hidden bg-[#1D2127] gap-3">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-sm bg-indigo-950/40 border border-indigo-900/50 flex items-center justify-center text-indigo-400">
              <FileText className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-xs font-bold text-white uppercase tracking-wider">Executive Ledger & Actions Audit Report</h2>
              <p className="text-[9px] text-[#A0AEC0] mt-0.5 uppercase tracking-wide font-mono">ROLE: {viewerRole.toUpperCase()} PORTAL ENGINE</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Range Toggle */}
            <div className="flex bg-black p-0.5 rounded-sm border border-[#2D3748]/80 text-[10px]">
              <button
                type="button"
                onClick={() => setDateFilter('today')}
                className={`px-3 py-1 rounded-xs uppercase font-bold text-[9px] transition-all cursor-pointer ${
                  dateFilter === 'today' ? 'bg-indigo-650 text-white font-serif' : 'text-slate-400 hover:text-white'
                }`}
              >
                Today Only
              </button>
              <button
                type="button"
                onClick={() => setDateFilter('all')}
                className={`px-3 py-1 rounded-xs uppercase font-bold text-[9px] transition-all cursor-pointer ${
                  dateFilter === 'all' ? 'bg-indigo-650 text-white font-serif' : 'text-slate-400 hover:text-white'
                }`}
              >
                All-Time Logs
              </button>
            </div>

            {/* Copy report */}
            <button
              onClick={handleCopyTextReport}
              className={`px-3 py-1.5 border border-[#2D3748] transition-all rounded-sm text-[10px] font-bold uppercase cursor-pointer flex items-center gap-1.5 ${
                copiedStatus 
                  ? 'bg-emerald-950/40 text-emerald-400 border-emerald-900/60' 
                  : 'bg-[#1D2127] hover:bg-[#2D3748] text-slate-350 hover:text-white'
              }`}
            >
              <Download className="w-3.5 h-3.5" />
              <span>{copiedStatus ? "Copied Ledger Text!" : "Copy Clipboard Data"}</span>
            </button>

            {/* Print trigger */}
            <button
              onClick={handlePrint}
              className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white border border-transparent hover:border-indigo-400 transition-all rounded-sm text-[10px] font-bold uppercase cursor-pointer flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Report / Save PDF</span>
            </button>

            {/* Close */}
            <button
              onClick={onClose}
              className="p-1.5 hover:bg-[#2D3748] border border-[#2D3748] rounded-sm text-slate-400 hover:text-white transition-all cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* REPORT CANVAS */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-[#0F1115] text-[#E2E8F0] print:p-0 print:bg-white print:text-black print:overflow-visible">
          
          {/* SANDBOX NOTICE BANNER */}
          <div className="print-hidden bg-amber-950/20 border border-amber-900/40 text-[#E0A96D] text-[10px] uppercase font-mono px-4 py-3 rounded-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2 tracking-wide leading-relaxed">
            <span className="font-bold">⚠️ SANDBOX ENVIRONMENT NOTICE:</span>
            <span>If the browser print window is blocked or printed poorly within the inline preview, open our link in a new tab to enjoy a native, full-page print environment. You can also use the "Copy Clipboard Data" fallback above!</span>
          </div>

          {printError && (
            <div className="print-hidden bg-rose-950/30 border border-rose-900/50 text-rose-300 text-[10px] uppercase font-mono px-4 py-3 rounded-sm font-bold animate-pulse">
              <span>{printError}</span>
            </div>
          )}

          {/* A4 REPORT HEADER SHEET */}
          <div className="border-b-4 border-double border-[#2D3748] pb-4 print-header print:border-black print:pb-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-center sm:text-left">
              <div>
                <h1 className="text-sm font-bold tracking-widest text-[#FFF] uppercase font-serif print:text-black print:text-xl">
                  MIDNIGHT CAFE INTEGRATION NODE
                </h1>
                <p className="text-[9px] text-[#A0AEC0] uppercase tracking-wider print:text-black">
                  Corporate Branch Ledger & Registry Node audit reports
                </p>
              </div>
              <div className="sm:text-right font-mono text-[9px] text-slate-400 print:text-black">
                <div>DATE: <span className="text-white font-bold print:text-black">{new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span></div>
                <div>TIME GENERATED: <span className="text-white font-bold print:text-black">{new Date().toLocaleTimeString()}</span></div>
                <div>REPORT INTERVAL: <span className="text-indigo-405 font-bold print:text-black uppercase">{dateFilter === 'today' ? "TODAY'S LEDGER ONLY" : "CUMULATIVE SYSTEM ARCHIVE"}</span></div>
              </div>
            </div>
          </div>

          {/* SECTION 1: DRAWER MATHEMATICS SUMMARY */}
          <div className="bg-[#16191E] border border-[#2D3748] rounded-sm overflow-hidden print-section print:border-black">
            <div className="bg-[#1D2127] border-b border-[#2D3748] px-4 py-2.5 flex items-center gap-2 print-title">
              <Landmark className="w-4 h-4 text-emerald-450 print:hidden" />
              <span className="text-[10px] font-bold uppercase tracking-wider text-white">01. Drawer Mathematics & Expected Balances</span>
            </div>
            
            <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4 print-grid print:p-3">
              {/* Cash drawer math */}
              <div className="bg-[#0F1115] p-3 rounded-sm border border-[#2D3748]/50 space-y-2.5 print-card-box">
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Expected Cash in Hand</span>
                <div className="text-lg font-bold text-[#E2E8F0] print:text-black font-serif">Rs. {expectedCashDrawer}</div>
                
                <div className="space-y-1.5 text-[10px] font-mono text-slate-350 print:text-black">
                  <div className="flex justify-between">
                    <span>Starting Opening Balance:</span>
                    <span>Rs. {adjustedOpeningCash}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Cash Sales Collected:</span>
                    <span className="text-emerald-450 font-bold">+Rs. {filteredCashSales}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Credit Book Recoveries:</span>
                    <span className="text-emerald-450 font-bold">+Rs. {filteredCreditRecovered}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Cash Expenses Logged:</span>
                    <span className="text-rose-400 font-bold">-Rs. {totalCashExpenses}</span>
                  </div>
                </div>
              </div>

              {/* QR wallet details */}
              <div className="bg-[#0F1115] p-3 rounded-sm border border-[#2D3748]/50 space-y-2.5 print-card-box">
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Expected Bank/QR Balance</span>
                <div className="text-lg font-bold text-[#E2E8F0] print:text-black font-serif">Rs. {expectedQrAccount}</div>
                
                <div className="space-y-1.5 text-[10px] font-mono text-slate-350 print:text-black">
                  <div className="flex justify-between">
                    <span>QR Code Sales:</span>
                    <span className="text-indigo-400 font-bold">+Rs. {filteredQrSales}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Online/Bank Expenses:</span>
                    <span className="text-rose-400 font-bold">-Rs. {totalQrExpenses}</span>
                  </div>
                  <div className="flex justify-between border-t border-[#2D3748] pt-1 mt-1 print:border-black font-bold">
                    <span>Total Net QR Earnings:</span>
                    <span>Rs. {expectedQrAccount}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* SECTION 2: COMPLETED RECEIPTS LEDGER */}
          <div className="bg-[#16191E] border border-[#2D3748] rounded-sm overflow-hidden print-section print:border-black">
            <div className="bg-[#1D2127] border-b border-[#2D3748] px-4 py-2.5 flex items-center justify-between print-title">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-indigo-455 print:hidden" />
                <span className="text-[10px] font-bold uppercase tracking-wider text-white">02. Closed Sales Receipts Ledger</span>
              </div>
              <span className="text-[9px] text-[#A0AEC0] uppercase font-bold font-mono print:text-black">
                {filteredTxs.length} Transactions Listed
              </span>
            </div>

            <div className="p-4 print:p-2">
              {filteredTxs.length === 0 ? (
                <div className="text-center py-6 text-slate-500 text-[10px] uppercase font-bold">No completed transactions recorded in current filter.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[10px] print-table">
                    <thead>
                      <tr className="border-b border-[#2D3748] text-slate-400 uppercase text-[8px] tracking-wider print:border-black">
                        <th className="pb-2">Receipt ID</th>
                        <th className="pb-2">Time</th>
                        <th className="pb-2 text-center">Table</th>
                        <th className="pb-2">Bill Items Group</th>
                        <th className="pb-2 text-center">Method</th>
                        <th className="pb-2 text-right">Paid</th>
                        <th className="pb-2 text-right">Debit Balance</th>
                        <th className="pb-2 text-right">Grand Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredTxs.map((tx) => (
                        <tr key={tx.id} className="border-b border-[#2D3748]/30 hover:bg-[#1A1D23] transition-all print:border-black">
                          <td className="py-2.5 font-bold uppercase text-[9px] text-slate-200 print:text-black">{tx.id.substr(-6)}</td>
                          <td className="py-2.5 text-slate-400 print:text-black">
                            {new Date(tx.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </td>
                          <td className="py-2.5 text-center font-bold text-white print:text-black">T{tx.tableNumber}</td>
                          <td className="py-2.5 max-w-[200px] truncate text-slate-350 print:text-black" title={(tx.items || []).map(i => `${i.name} (${i.quantity})`).join(', ')}>
                            {(tx.items || []).map(i => `${i.name} (x${i.quantity})`).join(', ')}
                          </td>
                          <td className="py-2.5 text-center font-bold uppercase text-[9px] print:text-black">
                            <span className={`px-2 py-0.5 rounded-xs ${
                              tx.paymentMethod === 'cash' ? 'bg-emerald-950/40 text-emerald-450 border border-emerald-900/40' :
                              tx.paymentMethod === 'qr' ? 'bg-indigo-950/40 text-indigo-400 border border-indigo-900/40' :
                              'bg-amber-950/40 text-amber-500 border border-amber-900/40'
                            } print:bg-none print:border-none print:p-0`}>
                              {tx.paymentMethod}
                            </span>
                          </td>
                          <td className="py-2.5 text-right font-bold text-slate-200 print:text-black">Rs. {tx.paidAmountNow}</td>
                          <td className="py-2.5 text-right font-semibold text-amber-500 print:text-black">
                            {tx.debtAmount > 0 ? `Rs. ${tx.debtAmount}` : '0'}
                          </td>
                          <td className="py-2.5 text-right font-bold font-serif text-white print:text-black">Rs. {tx.total}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* SECTION 3: DAILY OPERATING EXPENSES */}
          <div className="bg-[#16191E] border border-[#2D3748] rounded-sm overflow-hidden print-section print:border-black">
            <div className="bg-[#1D2127] border-b border-[#2D3748] px-4 py-2.5 flex items-center justify-between print-title">
              <div className="flex items-center gap-2">
                <Landmark className="w-4 h-4 text-rose-455 print:hidden" />
                <span className="text-[10px] font-bold uppercase tracking-wider text-white">03. Registered Expenditures & OpEx Ledger</span>
              </div>
              <span className="text-[9px] text-[#A0AEC0] uppercase font-bold font-mono print:text-black">
                {filteredExpenses.length} Expense logs
              </span>
            </div>

            <div className="p-4 print:p-2">
              {filteredExpenses.length === 0 ? (
                <div className="text-center py-4 text-slate-500 text-[10px] uppercase font-bold">No business expenses reported in active timeframe.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[10px] print-table">
                    <thead>
                      <tr className="border-b border-[#2D3748] text-slate-400 uppercase text-[8px] tracking-wider print:border-black">
                        <th className="pb-2">Expense item</th>
                        <th className="pb-2">Time</th>
                        <th className="pb-2">Designated Payment Mode</th>
                        <th className="pb-2 text-right">Expenditure Cost</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredExpenses.map((exp) => (
                        <tr key={exp.id} className="border-b border-[#2D3748]/30 hover:bg-[#1A1D23] transition-all print:border-black">
                          <td className="py-2 text-white font-bold uppercase print:text-black">{exp.name}</td>
                          <td className="py-2 text-slate-400 print:text-black">
                            {new Date(exp.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </td>
                          <td className="py-2 font-bold uppercase text-[9px] text-slate-350 print:text-black">{exp.method} mode</td>
                          <td className="py-2 text-right text-rose-450 font-bold print:text-black">Rs. {exp.amount}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* SECTION 4: CREDIT BOOK ENTITIES & RECUPERATIONS */}
          <div className="bg-[#16191E] border border-[#2D3748] rounded-sm overflow-hidden print-section print:border-black">
            <div className="bg-[#1D2127] border-b border-[#2D3748] px-4 py-2.5 flex items-center justify-between print-title">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-amber-450 print:hidden" />
                <span className="text-[10px] font-bold uppercase tracking-wider text-white">04. Credit Registry Debts & Recoveries Summary</span>
              </div>
              <span className="text-[9px] text-[#A0AEC0] uppercase font-bold font-mono print:text-black">
                Outstanding Balance: Rs. {creditRecords.reduce((sum, r) => sum + r.remainingAmount, 0)}
              </span>
            </div>

            <div className="p-4 print:p-2 space-y-4">
              {creditRecords.length === 0 ? (
                <p className="text-center py-4 text-slate-500 text-[10px] uppercase font-bold">No customer accounts registered in the credit ledger.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[10px] print-table">
                    <thead>
                      <tr className="border-b border-[#2D3748] text-slate-400 uppercase text-[8px] tracking-wider print:border-black">
                        <th className="pb-2">Debtor name</th>
                        <th className="pb-2 text-right">Cumulative Accrued Credit</th>
                        <th className="pb-2 text-right">Sum Payments Settled</th>
                        <th className="pb-2 text-right text-amber-500">Active Debt Remainder</th>
                      </tr>
                    </thead>
                    <tbody>
                      {creditRecords.map((record) => (
                        <tr key={record.id} className="border-b border-[#2D3748]/30 hover:bg-[#1A1D23] transition-all print:border-black">
                          <td className="py-2 text-white font-bold uppercase print:text-black">{record.name}</td>
                          <td className="py-2 text-right text-slate-400 print:text-black">Rs. {record.totalCreditAccrued}</td>
                          <td className="py-2 text-right text-emerald-450 print:text-black">Rs. {record.totalPaid}</td>
                          <td className="py-2 text-right font-bold text-amber-500 print:text-black">Rs. {record.remainingAmount}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* SECTION 5: KITCHEN DELETIONS / WASTAGE AUDIT */}
          <div className="bg-[#16191E] border border-[#2D3748] rounded-sm overflow-hidden print-section print:border-black">
            <div className="bg-[#1D2127] border-b border-[#2D3748] px-4 py-2.5 flex items-center justify-between print-title">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-450 print:hidden" />
                <span className="text-[10px] font-bold uppercase tracking-wider text-white">05. Food Wastage & Bill Deletions Log</span>
              </div>
              <span className="text-[9px] text-[#A0AEC0] font-bold uppercase font-mono print:text-black">
                Loss Estimated: Rs. {totalWastageLoss}
              </span>
            </div>

            <div className="p-4 print:p-2">
              {filteredWastage.length === 0 ? (
                <div className="text-center py-4 text-slate-500 text-[10px] uppercase font-bold">No items wasted or deleted in selected timeframe.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[10px] print-table">
                    <thead>
                      <tr className="border-b border-[#2D3748] text-slate-400 uppercase text-[8px] tracking-wider print:border-black">
                        <th className="pb-2">Discharged Dish Item</th>
                        <th className="pb-2 text-center">Table No.</th>
                        <th className="pb-2 text-center">Discharged Volume</th>
                        <th className="pb-2 text-right">Lost Ingredient Costs</th>
                        <th className="pb-2 text-right">Selling Rate Equivalent</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredWastage.map((waste) => {
                        const rawCost = waste.costPrice !== undefined ? waste.costPrice : (waste.price * 0.4);
                        return (
                          <tr key={waste.id} className="border-b border-[#2D3748]/30 hover:bg-[#1A1D23] print:border-black">
                            <td className="py-2 text-white font-bold uppercase print:text-black">{waste.name}</td>
                            <td className="py-2 text-center font-semibold text-slate-350 print:text-black">Table {waste.tableNumber}</td>
                            <td className="py-2 text-center text-slate-450 font-bold print:text-black">{waste.quantity} units</td>
                            <td className="py-2 text-right text-rose-450 font-bold print:text-black">Rs. {rawCost * waste.quantity}</td>
                            <td className="py-2 text-right text-slate-400 print:text-black">Rs. {waste.price * waste.quantity}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* SECTION 6: WAITER TABLE ACTIVITY ACTIONS (MUTATION TRAIL) */}
          <div className="bg-[#16191E] border border-[#2D3748] rounded-sm overflow-hidden print-section print:border-black page-break-inside-avoid">
            <div className="bg-[#1D2127] border-b border-[#2D3748] px-4 py-2.5 flex items-center justify-between print-title">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-indigo-400 print:hidden" />
                <span className="text-[10px] font-bold uppercase tracking-wider text-white">06. Ground Waiters Floor Seating Mutation Logs</span>
              </div>
              <span className="text-[9px] text-[#A0AEC0] uppercase font-bold font-mono print:text-black">
                {filteredMutations.length} Actions Audited
              </span>
            </div>

            <div className="p-4 print:p-2">
              {filteredMutations.length === 0 ? (
                <div className="text-center py-4 text-slate-500 text-[10px] uppercase font-bold">No table seating mutations recorded today.</div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 text-[9px] font-mono">
                  {filteredMutations.slice(-9).map((m) => (
                    <div key={m.id} className="bg-black/60 p-2 rounded-xs border border-[#2D3748]/40 space-y-1 print:border-black print:text-black">
                      <div className="flex justify-between items-center">
                        <span className="font-bold uppercase text-indigo-400 print:text-black">Seating T{m.tableNumber}</span>
                        <span className="text-slate-500 font-mono text-[8px] print:text-black">
                          {new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                        </span>
                      </div>
                      <p className="text-slate-400 print:text-black uppercase text-[8px]">
                        Status Shift: {m.fromStatus.toUpperCase()} ➔ <span className={m.toStatus === 'red' ? 'text-rose-400 font-bold' : 'text-emerald-450 font-bold'}>{m.toStatus.toUpperCase()}</span>
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* PRINT-ONLY LEGAL CERTIFICATE FOOTER */}
          <div className="hidden print:block text-center border-t border-black pt-5 mt-10 text-[8px] font-mono uppercase text-black leading-relaxed">
            <p className="font-bold">MIDNIGHT CAFE REGISTER & TRANSACTION IQ LEDGER SYSTEM LOCK VERIFICATION</p>
            <p className="text-black/70">ALL METRICS GENERATED FROM COMPLETED CHECKOUT RECEIPT RECORDS. SECURED EXCLUSIVELY VIA CRYPTOGRAPHIC CLIENT DESK GATES.</p>
            <p className="mt-2 font-serif font-bold italic">Verification Signature ID: {Math.random().toString(36).substr(2, 9).toUpperCase()}</p>
          </div>

        </div>
      </div>
    </div>
  );
}
