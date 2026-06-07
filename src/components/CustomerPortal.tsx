/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { useRestaurant } from '../state';
import { Search, CheckCircle2, Clock, Smartphone, MapPin, Receipt, X } from 'lucide-react';
import { z } from 'zod';
import DOMPurify from 'dompurify';
import { getEmbeddableImageUrl, DEFAULT_FOOD_IMAGE } from '../utils/image';
// @ts-ignore
import paymentQr from '../assets/images/payment_qr_v2_1780742445132.png';

const tableInputSchema = z.string().regex(/^\d+$/);

export default function CustomerPortal() {
  const { menuItems, tables } = useRestaurant();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [showQrModal, setShowQrModal] = useState(false);
  const [tableNumberInput, setTableNumberInput] = useState('');
  const [fetchedBill, setFetchedBill] = useState<{ items: any[]; total: number; number: number } | null>(null);
  const [billError, setBillError] = useState('');
  const [logoLoaded, setLogoLoaded] = useState(false);
  
  // Client-side IP rate limiter simulation for bill updates (60/minute)
  const [rateLimitTimestamps, setRateLimitTimestamps] = useState<number[]>([]);

  // Logo animation on component mounts
  useEffect(() => {
    setLogoLoaded(true);
  }, []);

  // Parse table parameter routing e.g. "?table=7"
  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const tableParam = searchParams.get('table');
    if (tableParam && /^\d+$/.test(tableParam)) {
      setTableNumberInput(tableParam);
      setShowQrModal(true);

      const tableNum = parseInt(tableParam);
      const matchedTable = tables.find(tbl => tbl.number === tableNum);
      if (matchedTable) {
        if (matchedTable.items.length > 0) {
          const totalBill = matchedTable.items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
          setFetchedBill({
            number: tableNum,
            items: matchedTable.items,
            total: totalBill
          });
          setBillError('');
        } else {
          setBillError(`Table ${tableNum} is currently empty with no active items sent to kitchen.`);
        }
      } else if (tables.length > 0) {
        setBillError(`Table ${tableNum} does not exist. Check with our waiter!`);
      }
    }
  }, [tables]);

  // Extract unique categories from actual menuItems
  const categories: string[] = ['All', ...Array.from(new Set(menuItems.map(item => item.category)))] as string[];

  const filteredItems = menuItems.filter(item => {
    const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          item.category.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === 'All' || item.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const handleFetchBill = (e: React.FormEvent) => {
    e.preventDefault();
    
    // 1. Client-Side Sliding Rate Limit Validation: max 60 requests per minute
    const now = Date.now();
    const oneMinuteAgo = now - 60 * 1000;
    const windowRequests = rateLimitTimestamps.filter(t => t > oneMinuteAgo);
    
    if (windowRequests.length >= 60) {
      setBillError("Too many requests. Please wait a moment before updating your bill again.");
      setFetchedBill(null);
      return;
    }
    
    // Save state update
    setRateLimitTimestamps([...windowRequests, now]);

    // 2. Strict Zod & DOMPurify input validations
    const sanitizedInput = DOMPurify.sanitize(tableNumberInput.trim());
    const zodResult = tableInputSchema.safeParse(sanitizedInput);
    if (!zodResult.success) {
      setBillError('Invalid table address code. Table numbers must be strictly digits.');
      setFetchedBill(null);
      return;
    }

    const tableNum = parseInt(zodResult.data);
    const t = tables.find(tbl => tbl.number === tableNum);
    
    if (!t) {
      setBillError(`Table ${tableNum} does not exist. Check with our waiter!`);
      setFetchedBill(null);
      return;
    }

    if (t.items.length === 0) {
      setBillError(`Table ${tableNum} is currently empty with no active items sent to kitchen.`);
      setFetchedBill(null);
      return;
    }

    const totalBill = t.items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    setFetchedBill({
      number: tableNum,
      items: t.items,
      total: totalBill
    });
    setBillError('');
  };

  return (
    <div className="min-h-screen bg-[#0F1115] text-[#E2E8F0] font-sans pb-16">
      {/* Top System Bar */}
      <header className="flex items-center justify-between px-6 py-4 border-b border-[#2D3748] bg-[#1A1D23]">
        <div className="flex items-center gap-4">
          <img 
            src="https://i.ibb.co/7d6rvMrd/logo.jpg" 
            alt="Midnight Cafe Logo" 
            className="w-10 h-10 rounded-sm object-cover border border-[#2D3748] shadow-sm" 
            referrerPolicy="no-referrer" 
          />
          <div>
            <h1 className="text-sm font-bold leading-tight font-display text-white tracking-wide">MIDNIGHT CAFE CORE <span className="text-[10px] text-indigo-400 ml-1.5 uppercase tracking-widest font-bold">CUSTOMER APP</span></h1>
            <p className="text-[9px] text-[#A0AEC0] uppercase tracking-wider">REAL-TIME GUEST SERVICES</p>
          </div>
        </div>
        <div className="hidden sm:flex gap-6 items-center text-xs font-mono">
          <div className="flex flex-col items-end">
            <span className="text-emerald-400 font-bold">● SYSTEM ONLINE</span>
            <span className="text-slate-500 text-[10px]">SYNC ACTIVE</span>
          </div>
          <div className="h-8 w-px bg-[#2D3748]"></div>
          <div className="text-right text-[#A0AEC0] font-medium italic text-[11px]">
            "Premium flavors, synced live."
          </div>
        </div>
      </header>

      {/* Tech Hero Banner */}
      <section className="relative bg-[#16191E] overflow-hidden py-10 px-6 text-center border-b border-[#2D3748]">
        <div className="absolute inset-0 bg-cover bg-center opacity-15" style={{ backgroundImage: "url('https://lh3.googleusercontent.com/gps-cs-s/APNQkAGMSPVGdjwiP3QHZXMFG52adPx7NKYlyGnRUyzu_jKlM5WVJDwWMoCEjK8drD18_JQYHT2sQw4BSW7BSxMr4OLB_W2_8EMo0roRj-9q_qMeiffVgfCSO9Rpo_JO5ScCzS1SuIE=s1200')" }} />
        <div className="absolute inset-0 bg-[#0F1115]/65" /> {/* Extra dark overlay layer to keep the blackish background constant and premium */}
        
        <div className={`relative z-10 transform transition-all duration-1000 ease-out ${logoLoaded ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-75 translate-y-4'} mb-2`}>
          <div className="flex justify-center mb-3">
            <img 
              src="https://i.ibb.co/7d6rvMrd/logo.jpg" 
              alt="Midnight Cafe Logo Logo" 
              className="w-16 h-16 rounded-full border-2 border-indigo-505 shadow-md object-cover animate-pulse" 
              referrerPolicy="no-referrer" 
            />
          </div>
          <h2 className="text-2xl md:text-4xl font-serif font-bold tracking-tight text-white uppercase col-span-12">Digital Dining Experience</h2>
          <p className="text-[#A0AEC0] font-display text-xs mt-1 block uppercase tracking-wider">Real-Time Mobile-Scannable Culinary Catalog</p>
        </div>

        <div className="relative z-10 flex flex-wrap items-center justify-center gap-4 mt-4 text-[10px] font-mono text-slate-400">
          <div className="flex items-center gap-1.5 bg-[#1A1D23] px-3 py-1 rounded-sm border border-[#2D3748]">
            <Clock className="w-3.5 h-3.5 text-indigo-400" />
            <span>OPEN ALL NIGHT: 6:00 PM - 6:00 AM</span>
          </div>
          <div className="flex items-center gap-1.5 bg-[#1A1D23] px-3 py-1 rounded-sm border border-[#2D3748]">
            <MapPin className="w-3.5 h-3.5 text-indigo-400" />
            <span>10 NAHAR RD, BHARATPUR 44200</span>
          </div>
        </div>
      </section>

      {/* Main Sections */}
      <main className="max-w-6xl mx-auto px-4 mt-6">
        
        {/* Customer Portal Navigation Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-6 bg-[#16191E] p-4 rounded-sm border border-[#2D3748]">
          <div className="text-left">
            <h2 id="guest-menu-heading" className="text-sm font-bold uppercase tracking-widest text-indigo-300 font-display">01. Culinary Selection</h2>
            <p className="text-[10px] text-slate-400 font-sans mt-0.5">Filter the dynamic menu cards, or verify your current running tab status below</p>
          </div>
          
          <button
            id="open-qr-pay-btn"
            onClick={() => {
              setShowQrModal(true);
              setFetchedBill(null);
              setBillError('');
            }}
            className="w-full sm:w-auto flex items-center justify-center gap-2 bg-[#2D3748] hover:bg-indigo-600 text-white font-mono font-bold px-4 py-2.5 rounded-sm border border-transparent hover:border-[#2D3748] transition-colors text-xs uppercase cursor-pointer"
          >
            <Smartphone className="w-4 h-4 text-indigo-300" />
            <span>CHECK TABLE BILL / PAY QR</span>
          </button>
        </div>

        {/* Search & Category Filter Section */}
        <div className="bg-[#16191E] rounded-sm border border-[#2D3748] p-4 mb-6">
          <div className="relative">
            <input
              id="menu-search-input"
              type="text"
              placeholder="Filter dishes or search categories..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(DOMPurify.sanitize(e.target.value))}
              className="w-full pl-10 pr-4 py-2 bg-[#1A1D23] border border-[#2D3748] rounded-sm text-[#E2E8F0] placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-base md:text-xs font-mono"
            />
            <Search className="absolute left-3.5 top-2.5 w-4 h-4 text-slate-500" />
            {searchQuery && (
              <button 
                id="clear-menu-search-btn"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-2 text-slate-400 hover:text-white text-[10px] font-mono border border-[#2D3748] bg-[#16191E] px-2 py-0.5 rounded-sm"
              >
                CLEAR
              </button>
            )}
          </div>

          {/* Categories Selector Carousel style */}
          <div className="flex items-center gap-1.5 overflow-x-auto pt-3.5 pb-0.5 scrollbar-thin">
            {categories.map(cat => (
              <button
                key={cat}
                id={`cat-filter-${cat.replace(/\s+/g, '-').toLowerCase()}`}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1 border rounded-sm text-[10px] font-mono uppercase tracking-wider transition-all duration-150 cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-indigo-600 text-white border-transparent'
                    : 'bg-[#1A1D23] text-slate-400 border-[#2D3748] hover:bg-[#2D3748] hover:text-[#E2E8F0]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Dynamic Digital Menu Grid */}
        <div id="digital-menu-grid" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredItems.length === 0 ? (
            <div className="col-span-full py-12 text-center bg-[#16191E] rounded-sm border border-dashed border-[#2D3748]">
              <span className="block text-slate-500 text-xs font-mono uppercase mb-1">No items match your filters</span>
              <p className="text-slate-500 text-[10px] font-mono">Verify query string or try another category matrix</p>
            </div>
          ) : (
            filteredItems.map(item => {
              const isSoldOut = item.itemType === 'inventory' && item.qty <= 0;
              return (
                <div
                  key={item.id}
                  id={`menu-item-${item.id}`}
                  className={`bg-[#16191E] rounded-sm border overflow-hidden flex flex-col group transition-all duration-200 ${
                    isSoldOut 
                      ? 'border-[#2D3748] opacity-40' 
                      : 'border-[#2D3748] hover:border-indigo-500/50'
                  }`}
                >
                  <div className="relative h-44 overflow-hidden bg-slate-950/60">
                    <img
                      src={getEmbeddableImageUrl(item.image)}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity duration-300"
                      onError={(e) => {
                        e.currentTarget.src = DEFAULT_FOOD_IMAGE;
                      }}
                    />
                    
                    {/* SOLD OUT Badge Overlay */}
                    {isSoldOut && (
                      <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                        <span className="bg-red-650 text-white px-4 py-1.5 border border-red-500 rounded-sm font-mono font-bold text-xs uppercase tracking-widest shadow-2xl animate-pulse">
                          SOLD OUT
                        </span>
                      </div>
                    )}

                    <div className="absolute top-2 left-2 bg-[#1A1D23]/95 border border-[#2D3748] text-indigo-400 text-[8px] font-mono font-bold px-2 py-0.5 rounded-sm uppercase tracking-wider">
                      {item.category}
                    </div>
                  </div>

                  <div className="p-3 flex-1 flex flex-col justify-between">
                    <div>
                      <h3 className="font-serif font-bold text-sm text-white leading-tight uppercase mb-0.5 tracking-wide">
                        {item.name}
                      </h3>
                    </div>

                    <div className="flex items-center justify-between border-t border-[#2D3748] pt-2 mt-2">
                      <span className="text-[9px] font-mono text-slate-500 uppercase">Rate (Selling)</span>
                      <span className="font-mono font-bold text-xs text-emerald-400">
                        Rs. {item.price}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </main>

      {/* QR Code and Check Table Bill Modal */}
      {showQrModal && (
        <div id="qr-pay-modal" className="fixed inset-0 bg-[#0F1115]/85 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-[#16191E] rounded-sm max-w-sm w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-[#2D3748]">
            <div className="bg-[#1A1D23] border-b border-[#2D3748] p-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Receipt className="w-4 h-4 text-indigo-400" />
                <h3 className="font-mono font-bold text-xs uppercase tracking-wider text-indigo-300">Dine-in Instant Bill Checker</h3>
              </div>
              <button
                id="close-qr-modal-btn"
                onClick={() => {
                  setShowQrModal(false);
                  setFetchedBill(null);
                  setBillError('');
                }}
                className="text-slate-400 hover:text-white p-1 rounded-sm hover:bg-[#2D3748]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-4 overflow-y-auto flex-1 scrollbar-thin">
              {/* Restaurant Stationary Payment QR Box */}
              <div className="flex flex-col items-center justify-center p-3 bg-[#1A1D23] rounded-sm border border-[#2D3748] text-center">
                <div className="bg-white p-2.5 rounded-sm">
                  <img 
                    id="restaurant-qr-code-img"
                    src={paymentQr}
                    alt="M-Cafe UPI Scan Gateway"
                    className="w-32 h-32 object-contain"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <p className="text-[10px] font-mono text-slate-400 mt-2.5 uppercase tracking-wider">M-Cafe UPI Scan Gateway</p>
                <p className="text-[9px] text-slate-500 font-mono mt-0.5">VA_ROUTE: Midnight Cafe Account #3000</p>
              </div>

              {/* Enter Table Number Form */}
              <form id="fetch-bill-form" onSubmit={handleFetchBill} className="space-y-3">
                <div className="space-y-1">
                  <label htmlFor="table-num-field" className="block text-[10px] font-mono text-slate-400 uppercase tracking-wider">
                    Select Table Number
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      id="table-num-field"
                      type="text"
                      required
                      placeholder="e.g. 7"
                      value={tableNumberInput}
                      onChange={(e) => setTableNumberInput(e.target.value)}
                      className="flex-1 px-3 py-1.5 bg-black border border-[#2D3748] text-white rounded-sm font-mono text-center text-base md:text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                    />
                    <button
                      id="fetch-bill-btn"
                      type="submit"
                      className="bg-indigo-600 hover:bg-indigo-500 text-white font-mono font-bold px-3 py-1.5 rounded-sm border border-transparent text-[11px] uppercase cursor-pointer transition-colors"
                    >
                      Fetch Tab
                    </button>
                  </div>
                </div>
              </form>

              {/* Error messages if any */}
              {billError && (
                <div id="bill-fetch-error" className="p-3 bg-red-950/20 border border-red-900/40 text-red-400 text-[11px] font-mono rounded-sm leading-relaxed text-center">
                  {billError}
                </div>
              )}

              {/* Bill display if fetched successfully */}
              {fetchedBill && (
                <div id="fetched-bill-box" className="border-t border-[#2D3748] pt-3.5 mt-3.5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-xs uppercase tracking-wider text-slate-350">Table {fetchedBill.number} Invoice</span>
                    <span className="bg-emerald-950/40 border border-emerald-900/40 text-emerald-450 text-[9px] font-mono px-2 py-0.5 rounded-sm uppercase tracking-wider animate-pulse">
                      Live Order
                    </span>
                  </div>

                  <div className="space-y-2 max-h-40 overflow-y-auto pr-1 scrollbar-thin font-mono text-[11px]">
                    {fetchedBill.items.map((item, idx) => (
                      <div key={idx} className="flex justify-between items-center bg-[#1A1D23] p-2 border border-[#2D3748] rounded-sm">
                        <div>
                          <p className="font-bold text-slate-300 font-mono text-[10px] uppercase">{item.name}</p>
                          <p className="text-[9px] text-slate-550">Rs. {item.price} × {item.quantity}</p>
                        </div>
                        <span className="font-bold text-emerald-400">Rs. {item.price * item.quantity}</span>
                      </div>
                    ))}
                  </div>

                  <div className="border-t border-[#2D3748] pt-2 flex items-center justify-between font-mono">
                    <span className="text-[10px] text-slate-400 uppercase">Gross Outstanding</span>
                    <span className="font-bold text-emerald-400 text-sm">Rs. {fetchedBill.total}</span>
                  </div>

                  <div className="text-[9px] text-[#A0AEC0] text-center mt-3 font-mono leading-relaxed bg-[#1A1D23] p-2 border border-dashed border-[#2D3748]">
                    Show this itemized transaction to your waiter. Table registers sync immediately on QR payment confirmation.
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
