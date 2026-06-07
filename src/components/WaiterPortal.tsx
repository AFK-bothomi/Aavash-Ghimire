/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useRestaurant } from '../state';
import { Table, MenuItem, OrderItem } from '../types';
import { BookOpen, Check, Trash2, Send, Search, Menu, LogOut, ArrowLeft, X } from 'lucide-react';
import { getEmbeddableImageUrl, DEFAULT_FOOD_IMAGE } from '../utils/image';

interface WaiterPortalProps {
  onBackToLanding: () => void;
  waiterPasswordHash: string;
}

interface QtyModalState {
  type: 'catalog' | 'bill';
  id: string; // origin id or item id
  name: string;
  price: number;
  image: string;
  itemType: 'inventory' | 'non-inventory';
  availableStock: number;
  category: string;
}

export default function WaiterPortal({ onBackToLanding, waiterPasswordHash }: WaiterPortalProps) {
  const {
    menuItems,
    tables,
    addItemsToTableBill,
    removeItemFromTableBill,
    updateTableBillItemQty,
    setTableStatus
  } = useRestaurant();

  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [loginError, setLoginError] = useState('');
  
  // App UI state
  const [selectedTableNum, setSelectedTableNum] = useState<number | null>(null);
  const selectedTable = tables.find(t => t.number === selectedTableNum) || null;
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMenuIds, setSelectedMenuIds] = useState<{ [id: string]: number }>({}); // maps menuItemId to qty
  const [isHamburgerOpen, setIsHamburgerOpen] = useState(false);
  const [fastOrderTableNumber, setFastOrderTableNumber] = useState<string>('');
  const [viewState, setViewState] = useState<'tables' | 'fast_order'>('tables');

  // Dialogue Modal States
  const [qtyModalItem, setQtyModalItem] = useState<QtyModalState | null>(null);
  const [qtyModalValue, setQtyModalValue] = useState<string>('1');

  // Handle Waiter Login
  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordInput === waiterPasswordHash || passwordInput === 'waiter123') {
      setIsLoggedIn(true);
      setLoginError('');
    } else {
      setLoginError('Incorrect password. Please try again.');
    }
  };

  const handleSelectTable = (table: Table) => {
    setSelectedTableNum(table.number);
    setSelectedMenuIds({});
    setSearchQuery('');
  };

  // Open dialog for Catalog item:
  const handleOpenCatalogQtyDialog = (item: MenuItem) => {
    const currentQty = selectedMenuIds[item.id] !== undefined ? selectedMenuIds[item.id] : 1;
    setQtyModalItem({
      type: 'catalog',
      id: item.id,
      name: item.name,
      price: item.price,
      image: item.image,
      itemType: item.itemType,
      availableStock: item.qty,
      category: item.category
    });
    setQtyModalValue(currentQty.toString());
  };

  // Open dialog for Bill item:
  const handleOpenBillQtyDialog = (item: OrderItem) => {
    const originMenu = menuItems.find(m => m.id === item.menuItemId);
    const stockQty = originMenu ? originMenu.qty : 999;
    setQtyModalItem({
      type: 'bill',
      id: item.id,
      name: item.name,
      price: item.price,
      image: originMenu?.image || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&q=80&w=150',
      itemType: item.itemType,
      availableStock: stockQty + item.quantity,
      category: originMenu?.category || 'General'
    });
    setQtyModalValue(item.quantity.toString());
  };

  // Save changes from quantity dialogue
  const handleSaveQtyModal = () => {
    if (!qtyModalItem) return;
    const parsedQty = parseFloat(qtyModalValue);
    if (isNaN(parsedQty) || parsedQty <= 0) {
      if (qtyModalItem.type === 'catalog') {
        setSelectedMenuIds(prev => {
          const updated = { ...prev };
          delete updated[qtyModalItem.id];
          return updated;
        });
      } else {
        removeItemFromTableBill(selectedTableNum!, qtyModalItem.id);
      }
      setQtyModalItem(null);
      return;
    }

    let finalQty = parsedQty;
    if (qtyModalItem.itemType === 'inventory' && finalQty > qtyModalItem.availableStock) {
      finalQty = qtyModalItem.availableStock;
    }

    if (qtyModalItem.type === 'catalog') {
      setSelectedMenuIds(prev => ({
        ...prev,
        [qtyModalItem.id]: finalQty
      }));
    } else {
      updateTableBillItemQty(selectedTableNum!, qtyModalItem.id, finalQty);
    }
    setQtyModalItem(null);
  };

  // Remove directly from quantity dialogue
  const handleRemoveFromQtyModal = () => {
    if (!qtyModalItem) return;
    if (qtyModalItem.type === 'catalog') {
      setSelectedMenuIds(prev => {
        const updated = { ...prev };
        delete updated[qtyModalItem.id];
        return updated;
      });
    } else {
      removeItemFromTableBill(selectedTableNum!, qtyModalItem.id);
    }
    setQtyModalItem(null);
  };

  const handleUpdateSelectedQty = (itemId: string, val: number) => {
    const item = menuItems.find(m => m.id === itemId);
    if (!item) return;

    if (val <= 0) {
      setSelectedMenuIds(prev => {
        const updated = { ...prev };
        delete updated[itemId];
        return updated;
      });
      return;
    }

    // cap to stock
    if (item.itemType === 'inventory' && val > item.qty) {
      val = item.qty;
    }

    setSelectedMenuIds(prev => ({
      ...prev,
      [itemId]: val
    }));
  };

  // Send items to kitchen
  const handleSendToKitchen = () => {
    if (!selectedTableNum || !selectedTable) return;
    
    const itemsToSend: Omit<OrderItem, 'id'>[] = [];
    Object.entries(selectedMenuIds).forEach(([menuItemId, qty]) => {
      const menuItem = menuItems.find(m => m.id === menuItemId);
      if (menuItem) {
        itemsToSend.push({
          menuItemId: menuItem.id,
          name: menuItem.name,
          price: menuItem.price,
          quantity: qty as number,
          itemType: menuItem.itemType
        });
      }
    });

    if (itemsToSend.length === 0) return;

    addItemsToTableBill(selectedTableNum, itemsToSend);
    setSelectedMenuIds({});
    
    // Close fast order view if active
    if (viewState === 'fast_order') {
      setViewState('tables');
    }
  };

  const handleRemoveKitchenItem = (itemId: string) => {
    if (!selectedTableNum) return;
    removeItemFromTableBill(selectedTableNum, itemId);
  };

  // Fast order hamburger menu option
  const triggerFastOrder = () => {
    setIsHamburgerOpen(false);
    setViewState('fast_order');
    setFastOrderTableNumber('1');
    setSelectedMenuIds({});
  };

  const handleFastOrderSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const tableNum = parseInt(fastOrderTableNumber);
    const table = tables.find(t => t.number === tableNum);
    if (table) {
      setSelectedTableNum(tableNum);
      setSelectedMenuIds({});
      setViewState('tables');
    }
  };

  if (!isLoggedIn) {
    return (
      <div className="min-h-screen bg-[#0F1115] flex items-center justify-center p-4 text-[#E2E8F0] font-sans">
        <div className="max-w-md w-full bg-[#16191E] rounded-sm border border-[#2D3748] p-8 shadow-2xl">
          <div className="text-center mb-6">
            <span className="inline-flex items-center justify-center w-12 h-12 rounded-sm bg-indigo-950/40 border border-[#2D3748] text-indigo-400 mb-2 font-mono">
              <BookOpen className="w-5 h-5" />
            </span>
            <h2 className="text-sm font-bold font-mono text-white uppercase tracking-wider">WAITER PORTAL GATEWAY</h2>
            <p className="text-slate-400 text-[10px] uppercase font-mono mt-0.5">DINE-SYNC ORDER RECORD NODE</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-[10px] font-bold font-mono text-[#A0AEC0] uppercase tracking-wider mb-1.5">
                Terminal Access Key
              </label>
              <input
                id="waiter-password-input"
                type="password"
                required
                placeholder="••••••••"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                className="w-full bg-black border border-[#2D3748] rounded-sm px-4 py-3 text-white focus:outline-hidden focus:ring-1 focus:ring-indigo-500 text-center font-bold tracking-widest text-base md:text-xs font-mono"
              />
            </div>

            {loginError && (
              <p className="text-rose-400 text-[10px] font-mono text-center bg-rose-950/20 p-2 rounded-sm border border-rose-900/40">
                {loginError}
              </p>
            )}

            <button
              id="waiter-login-submit"
              type="submit"
              className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-mono font-bold tracking-wide py-2.5 px-4 rounded-sm text-xs transition-colors uppercase cursor-pointer border border-transparent"
            >
              Sign In
            </button>
          </form>

          <button
            onClick={onBackToLanding}
            className="w-full mt-4 flex items-center justify-center gap-1.5 text-[10px] font-mono text-slate-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Main Web Portal</span>
          </button>
        </div>
      </div>
    );
  }

  // Filter menu items for waiter search
  const filteredMenuItems = menuItems.filter(item => {
    return item.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
           item.category.toLowerCase().includes(searchQuery.toLowerCase());
  });

  return (
    <div className="min-h-screen bg-[#0F1115] text-[#E2E8F0] font-sans pb-16 relative">
      {/* Waiters Header Bar with Hamburger */}
      <header className="bg-[#1A1D23] border-b border-[#2D3748] px-6 py-4 flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center gap-3">
          <button
            id="waiter-hamburger-btn"
            onClick={() => setIsHamburgerOpen(!isHamburgerOpen)}
            className="p-1.5 hover:bg-[#2D3748] border border-transparent hover:border-[#2D3748] rounded-sm text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="font-mono font-bold tracking-wider uppercase text-indigo-400 text-sm">
            WAITER TERMINAL PORT
          </div>
        </div>

        <div className="flex items-center gap-4 font-mono">
          <span className="hidden md:inline-flex items-center gap-1.5 text-[9px] font-bold text-slate-400 bg-[#16191E] border border-[#2D3748] px-3 py-1 rounded-sm uppercase">
            STATUS: <span className="text-emerald-400">ONLINE</span>
          </span>
          <button
            id="waiter-logout-btn"
            onClick={onBackToLanding}
            className="flex items-center gap-1 text-slate-400 hover:text-rose-400 text-xs font-bold transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </header>

      {/* Hamburger Menu overlay */}
      {isHamburgerOpen && (
        <div className="fixed inset-y-0 left-0 w-64 bg-[#1A1D23] border-r border-[#2D3748] z-50 p-5 flex flex-col justify-between shadow-2xl animate-slide-right">
          <div>
            <div className="flex items-center justify-between mb-6 pb-2.5 border-b border-[#2D3748]">
              <span className="font-mono font-bold tracking-wider text-[10px] text-slate-400 uppercase">System Shortcuts</span>
              <button onClick={() => setIsHamburgerOpen(false)} className="text-slate-400 hover:text-white text-[10px] font-mono border border-[#2D3748] px-1.5 py-0.5 rounded-sm uppercase">Close</button>
            </div>

            <div className="space-y-1.5">
              <button
                id="hamburger-menu-order-btn"
                onClick={() => {
                  setViewState('tables');
                  setSelectedTableNum(null);
                  setIsHamburgerOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 bg-[#2D3748] hover:bg-slate-700 text-white rounded-sm font-mono font-bold text-xs uppercase text-left transition-colors"
              >
                <BookOpen className="w-4 h-4 text-indigo-400" />
                <span>Menu Order</span>
              </button>

              <button
                id="hamburger-fast-order-btn"
                onClick={triggerFastOrder}
                className="w-full flex items-center gap-2.5 px-3 py-2 bg-[#16191E] hover:bg-[#2D3748] border border-[#2D3748] text-slate-300 hover:text-white rounded-sm font-mono font-bold text-xs uppercase text-left transition-colors"
              >
                <Send className="w-4 h-4 text-indigo-400" />
                <span>Fast Menu Ticket</span>
              </button>
            </div>
          </div>

          <div className="border-t border-[#2D3748] pt-4">
            <button
              onClick={() => {
                setIsLoggedIn(false);
                onBackToLanding();
              }}
              className="w-full flex items-center gap-2 text-rose-400 hover:text-rose-300 font-mono font-bold text-xs uppercase"
            >
              <LogOut className="w-4 h-4" />
              <span>Full Staff Logout</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Waiter Work Canvas */}
      <main className="max-w-6xl mx-auto px-4 mt-6">
        
        {viewState === 'fast_order' && (
          <div className="bg-[#16191E] border border-[#2D3748] p-5 rounded-sm max-w-sm mx-auto mb-6 animate-fade-in">
            <h3 className="font-mono font-bold text-xs uppercase text-indigo-300 mb-1">Fast MENU Ticket Routing</h3>
            <p className="text-[10px] text-slate-400 font-mono mb-4">Select table address to construct dynamic ticket data.</p>
            
            <form onSubmit={handleFastOrderSubmit} className="space-y-4">
              <div className="space-y-1">
                <label className="block text-[9px] font-bold font-mono text-slate-400 uppercase tracking-wider">Select Table No.</label>
                <select
                  value={fastOrderTableNumber}
                  onChange={(e) => setFastOrderTableNumber(e.target.value)}
                  className="w-full bg-black border border-[#2D3748] py-2.5 rounded-sm px-3 font-mono font-bold text-base md:text-xs text-white focus:outline-hidden"
                >
                  {tables.map(t => (
                    <option key={t.number} value={t.number} className="bg-[#16191E]">Table {t.number} ({t.status === 'red' ? 'RESERVED' : 'CLEAN'})</option>
                  ))}
                </select>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setViewState('tables')}
                  className="flex-1 bg-[#1A1D23] border border-[#2D3748] hover:bg-[#2D3748] text-slate-300 py-2 rounded-sm text-[10px] font-mono font-bold uppercase transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white py-2 rounded-sm text-[10px] font-mono font-bold uppercase transition-colors"
                >
                  Configure
                </button>
              </div>
            </form>
          </div>
        )}

        {/* View Layout of Dynamic interactive tables */}
        {viewState === 'tables' && (
          <div id="waiter-tables-container" className="animate-fade-in">
            <div className="mb-4">
              <h2 className="text-xs font-bold font-mono uppercase tracking-widest text-indigo-300">02. Waiter Terminal - Table Layout Matrix</h2>
              <p className="text-[10px] font-mono text-slate-400 mt-0.5">Green denotes clear. Red indicates active order taker registry sent to kitchen server.</p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {tables.map((table) => {
                const totalBill = table.items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
                return (
                  <button
                    key={table.number}
                    id={`waiter-table-box-${table.number}`}
                    onClick={() => handleSelectTable(table)}
                    className={`p-4 rounded-sm border transition-all duration-150 text-left flex flex-col justify-between h-32 cursor-pointer ${
                      table.status === 'red'
                        ? 'bg-rose-955/15 border-rose-500/30 hover:bg-rose-950/25 text-rose-400'
                        : 'bg-emerald-955/15 border-emerald-500/30 hover:bg-emerald-950/25 text-emerald-400'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full font-mono">
                      <span className="font-bold text-lg">T-{table.number}</span>
                      <span className={`w-2.5 h-2.5 rounded-full border ${
                        table.status === 'red' ? 'bg-rose-500 border-rose-400 animate-pulse' : 'bg-emerald-500 border-emerald-400'
                      }`} />
                    </div>

                    <div className="font-mono">
                      {table.status === 'red' ? (
                        <>
                          <p className="text-[9px] font-bold text-rose-350 uppercase tracking-wider">{table.items.length} items ordered</p>
                          <p className="text-[9px] text-slate-400 mt-0.5">Bill: <span className="font-bold text-white">Rs. {totalBill}</span></p>
                        </>
                      ) : (
                        <p className="text-[10px] font-bold text-[#A0AEC0] uppercase tracking-wider">Empty / Available</p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Selected Table Order Placement Modal / Details overlay */}
        {selectedTable && (
          <div id="waiter-table-bill-modal" className="fixed inset-0 bg-[#0F1115]/85 backdrop-blur-xs flex items-center justify-center p-4 z-50">
            <div className="bg-[#16191E] border border-[#2D3748] text-white rounded-sm w-full max-w-4xl max-h-[90vh] overflow-hidden shadow-2xl flex flex-col animate-scale-up">
              
              {/* Table Modal Header */}
              <div className="bg-[#1A1D23] p-4 border-b border-[#2D3748] flex items-center justify-between">
                <div>
                  <h3 className="font-mono font-bold text-xs uppercase tracking-wider text-indigo-300">TABLE SERVICES: No. {selectedTable.number}</h3>
                  <p className="text-[10px] text-slate-400 font-mono mt-0.5">Record items, coordinate with kitchen register nodes.</p>
                </div>
                <button
                  id="close-waiter-table-modal"
                  onClick={() => setSelectedTableNum(null)}
                  className="bg-[#2D3748] hover:bg-slate-700 text-white font-mono px-3 py-1 text-[10px] uppercase font-bold tracking-wider rounded-sm border border-transparent"
                >
                  Return to Floor
                </button>
              </div>

              {/* Table Modal Content splits vertically into 2 sections on large screen */}
              <div className="grid grid-cols-1 lg:grid-cols-2 overflow-y-auto flex-1">
                
                {/* Visual Section A: Active Kitchen Items (With Waiter Removal) */}
                <div className="p-4 border-b lg:border-b-0 lg:border-r border-[#2D3748] bg-[#0F1115]/40">
                  <div className="flex items-center justify-between mb-3 border-b border-[#2D3748] pb-1.5 font-mono">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300">Kitchen Sent (Table Receipt)</span>
                    <span className="bg-rose-950/20 text-rose-450 border border-rose-900/40 text-[9px] font-bold px-2 py-0.5 rounded-sm">ACTIVE BILL</span>
                  </div>

                  {selectedTable.items.length === 0 ? (
                    <div className="py-12 text-center text-slate-500 font-mono">
                      <span className="block text-xs font-bold uppercase mb-1">Kitchen Ledger Empty</span>
                      <p className="text-[10px]">Select items from the catalog on the right to build coupon.</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {selectedTable.items.map((item) => (
                        <div
                          key={item.id}
                          onClick={() => handleOpenBillQtyDialog(item)}
                          title="Touch item to edit quantity"
                          className="bg-[#1A1D23] p-2.5 rounded-sm border border-[#2D3748] hover:border-indigo-500/50 hover:bg-[#1c2027] transition-all flex items-center justify-between text-xs font-mono cursor-pointer"
                        >
                          <div className="flex-1 pr-4">
                            <span className="font-bold uppercase tracking-wide text-white text-[11px] block">{item.name}</span>
                            <div className="flex items-center gap-2 mt-0.5 text-[9px]">
                              <span className="bg-[#2D3748] text-slate-350 px-1 py-0.2 rounded-sm uppercase">{item.itemType}</span>
                              <span className="text-slate-400">Rs. {item.price} × {item.quantity}</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2.5 font-mono">
                            <span className="font-bold text-emerald-400 text-[9px] uppercase px-1.5 py-0.5 bg-zinc-900 border border-[#2D3748] rounded-xs cursor-pointer mr-2 hover:bg-zinc-800 transition-colors">
                              Edit Qty
                            </span>
                            <span className="font-bold text-emerald-400">Rs. {item.price * item.quantity}</span>
                            <button
                              id={`remove-item-btn-${item.id}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRemoveKitchenItem(item.id);
                              }}
                              title="Delete item from table ticket"
                              className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-950/30 border border-transparent hover:border-rose-900/30 rounded-sm transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}

                      {/* Cumulative Maths calculation display */}
                      <div className="bg-[#1A1D23] border border-[#2D3748] rounded-sm p-3 mt-4 space-y-1 font-mono">
                        <div className="flex justify-between items-center text-[10px] text-slate-400">
                          <span>Standard Subtotal</span>
                          <span>Rs. {selectedTable.items.reduce((sum, item) => sum + (item.price * item.quantity), 0)}</span>
                        </div>
                        <div className="flex justify-between items-center text-xs font-bold text-emerald-400 mt-1.5 border-t border-[#2D3748] pt-1.5">
                          <span>Total Unpaid Outstanding</span>
                          <span>Rs. {selectedTable.items.reduce((sum, item) => sum + (item.price * item.quantity), 0)}</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Visual Section B: Digital Searchable Add Menu with Grey out & Center Tick */}
                <div className="p-4 flex flex-col min-h-[350px]">
                  <div className="flex items-center gap-2 mb-3 bg-black rounded-sm px-3 py-1.5 border border-[#2D3748]">
                    <Search className="w-4 h-4 text-slate-405" />
                    <input
                      type="text"
                      placeholder="Filter menu options..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="flex-1 bg-transparent border-0 outline-hidden font-mono text-base md:text-xs placeholder-slate-600 focus:ring-0 text-white"
                    />
                  </div>

                  {/* Searchable Tapping Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 lg:overflow-y-auto lg:max-h-[320px] pr-1 mb-4 scrollbar-thin">
                    {filteredMenuItems.map(item => {
                      const isSelected = !!selectedMenuIds[item.id];
                      const currentSelectedQty = selectedMenuIds[item.id] || 0;
                      return (
                        <div
                          key={item.id}
                          className="relative flex flex-col bg-[#1A1D23] rounded-sm border border-[#2D3748] overflow-hidden"
                        >
                          {/* Inner Tapping Area */}
                          <div
                            id={`waiter-menu-item-${item.id}`}
                            onClick={() => handleOpenCatalogQtyDialog(item)}
                            className={`relative flex gap-2.5 p-2 flex-1 transition-all duration-155 cursor-pointer ${
                              isSelected ? 'bg-zinc-800 border-zinc-700' : 'hover:bg-[#2D3748]'
                            }`}
                          >
                            <img
                              src={getEmbeddableImageUrl(item.image)}
                              alt={item.name}
                              className="w-10 h-10 rounded-sm object-cover bg-slate-950 shrink-0 opacity-85"
                              onError={(e) => {
                                e.currentTarget.src = DEFAULT_FOOD_IMAGE;
                              }}
                            />
                            
                            <div className="flex-1 min-w-0 font-mono">
                              <h4 className="font-bold text-[11px] text-white truncate uppercase">{item.name}</h4>
                              <p className="text-[10px] text-emerald-400 font-bold mt-0.5">Rs. {item.price}</p>
                              {item.itemType === 'inventory' ? (
                                <span className="text-[8px] text-slate-400 block font-bold">STK: {item.qty}</span>
                              ) : (
                                <span className="text-[8px] text-indigo-400 block mt-0.5 uppercase tracking-wide">prepared</span>
                              )}
                              {isSelected && (
                                <span className="text-[8px] text-emerald-400 font-mono font-bold block mt-0.5 uppercase">
                                  Selected: {currentSelectedQty}
                                </span>
                              )}
                            </div>

                            {/* Centered Green tick on active select gray state */}
                            {isSelected && (
                              <div className="absolute inset-0 flex items-center justify-center bg-zinc-900/60 backdrop-blur-[0.5px] transition-opacity">
                                <span className="flex flex-col items-center justify-center gap-1">
                                  <span className="flex items-center justify-center w-7 h-7 rounded-full bg-emerald-500 border border-emerald-400 text-white shadow-lg">
                                    <Check className="w-4 h-4 stroke-[3px]" />
                                  </span>
                                  <span className="text-[8px] text-white bg-black/85 px-1.5 py-0.5 rounded-xs font-mono font-bold tracking-widest">
                                    QTY: {currentSelectedQty}
                                  </span>
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Send to Kitchen Button */}
                  <div className="border-t border-[#2D3748] pt-3 mt-auto font-mono">
                    <button
                      id="waiter-send-kitchen-btn"
                      type="button"
                      onClick={handleSendToKitchen}
                      disabled={Object.keys(selectedMenuIds).length === 0}
                      className="w-full flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-indigo-600 text-white font-bold py-2 px-3 rounded-sm text-[10px] uppercase tracking-wider transition-colors cursor-pointer border border-transparent"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Transmit Ticket to Kitchen</span>
                    </button>
                    <p className="text-[8px] text-slate-400 text-center mt-1.5 uppercase font-mono tracking-tight">
                      Transmission of order instantly reduces inventory balance registers and updates unpaid ledger.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Dynamic Item Quantity Configuration Dialogue Box */}
      {qtyModalItem && (
        <div id="item-quantity-dialog-overlay" className="fixed inset-0 bg-[#0F1115]/90 backdrop-blur-md flex items-center justify-center p-4 z-[99] animate-fade-in">
          <div className="bg-[#16191E] border border-[#2D3748] text-white rounded-sm w-full max-w-sm max-h-[92vh] overflow-y-auto shadow-2xl relative p-5 flex flex-col space-y-4 animate-scale-up">
            
            {/* Top Close/Cross button that can be crossed at any time */}
            <div className="flex items-center justify-between border-b border-[#2D3748] pb-2">
              <span className="font-mono text-[9px] font-bold text-indigo-400 uppercase tracking-widest">
                Configure Qty
              </span>
              <button
                id="close-quantity-dialog"
                onClick={() => setQtyModalItem(null)}
                className="p-1 text-slate-400 hover:text-white hover:bg-[#2D3748] rounded-sm transition-colors cursor-pointer"
                title="Close / Cancel"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Item Details Panel */}
            <div className="flex gap-3 items-start bg-[#0F1115]/50 p-2.5 rounded-sm border border-[#2D3748]/60">
              <img
                src={getEmbeddableImageUrl(qtyModalItem.image)}
                alt={qtyModalItem.name}
                className="w-14 h-14 rounded-sm object-cover bg-slate-950 border border-[#2D3748]"
                onError={(e) => {
                  e.currentTarget.src = DEFAULT_FOOD_IMAGE;
                }}
              />
              <div className="flex-1 min-w-0 font-mono">
                <h4 className="font-bold text-xs text-white uppercase tracking-wide truncate">{qtyModalItem.name}</h4>
                <p className="text-[11px] text-emerald-400 font-bold mt-1">Rs. {qtyModalItem.price}</p>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  <span className="bg-[#2D3748] text-[#A0AEC0] text-[8px] px-1.5 py-0.2 rounded-xs uppercase">
                    {qtyModalItem.itemType}
                  </span>
                  {qtyModalItem.itemType === 'inventory' ? (
                    <span className="bg-amber-955/25 text-amber-400 border border-amber-900/40 text-[8px] px-1.5 py-0.2 rounded-xs">
                      Available Stock: {qtyModalItem.availableStock}
                    </span>
                  ) : (
                    <span className="bg-indigo-950/30 text-indigo-400 border border-indigo-900/40 text-[8px] px-1.5 py-0.2 rounded-xs uppercase">
                      unlimited
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Enter Quantity Section */}
            <div className="space-y-2 font-mono">
              <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider text-center">
                Enter Quantity Section
              </label>
              
              {/* Manual numeric / decimal text box */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const curr = parseFloat(qtyModalValue) || 1;
                    const step = qtyModalItem.category === 'Drinks' ? 0.5 : 1;
                    const next = Math.max(0, curr - step);
                    setQtyModalValue(next.toString());
                  }}
                  className="w-10 h-10 bg-[#2D3748] hover:bg-slate-700 text-slate-300 font-bold text-base flex items-center justify-center rounded-sm transition-colors cursor-pointer shrink-0"
                >
                  -
                </button>
                <input
                  id="dialog-quantity-input"
                  type="text"
                  pattern="[0-9]*\.?[0-9]*"
                  value={qtyModalValue}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (/^\d*\.?\d*$/.test(val)) {
                      setQtyModalValue(val);
                    }
                  }}
                  className="flex-1 text-center bg-black border border-[#2D3748] py-2 rounded-sm text-base md:text-sm text-emerald-400 font-serif font-black focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                  placeholder="1"
                />
                <button
                  type="button"
                  onClick={() => {
                    const curr = parseFloat(qtyModalValue) || 0;
                    const step = qtyModalItem.category === 'Drinks' ? 0.5 : 1;
                    let next = curr + step;
                    if (qtyModalItem.itemType === 'inventory' && next > qtyModalItem.availableStock) {
                      next = qtyModalItem.availableStock;
                    }
                    setQtyModalValue(next.toString());
                  }}
                  className="w-10 h-10 bg-[#2D3748] hover:bg-slate-700 text-slate-300 font-bold text-base flex items-center justify-center rounded-sm transition-colors cursor-pointer shrink-0"
                >
                  +
                </button>
              </div>

              {/* Quick Preset Buttons */}
              <div className="flex gap-1.5 justify-center pt-2">
                {[1, 2, 3, 5, 10].map((num) => {
                  const isMatch = parseFloat(qtyModalValue) === num;
                  const isStockRestricted = qtyModalItem.itemType === 'inventory' && num > qtyModalItem.availableStock;
                  return (
                    <button
                      key={num}
                      type="button"
                      disabled={isStockRestricted}
                      onClick={() => setQtyModalValue(num.toString())}
                      className={`h-7 px-3 rounded-sm text-[10px] font-mono font-bold transition-all border cursor-pointer flex items-center justify-center ${
                        isStockRestricted
                          ? 'opacity-20 cursor-not-allowed border-[#1c2025] bg-black text-slate-600'
                          : isMatch
                          ? 'bg-emerald-600 border-emerald-400 text-white shadow-md'
                          : 'bg-[#1A1D23] border-[#2D3748] text-slate-350 hover:bg-[#2D3748] hover:text-white'
                      }`}
                    >
                      {num}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex gap-2 pt-3 border-t border-[#2D3748] font-mono">
              {qtyModalItem.type === 'catalog' ? (
                <>
                  <button
                    type="button"
                    onClick={handleRemoveFromQtyModal}
                    className="flex-1 bg-zinc-950 border border-zinc-800 text-rose-400 hover:text-rose-350 py-2 rounded-sm text-[10px] uppercase font-bold tracking-wider transition-colors cursor-pointer"
                  >
                    Deselect Item
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveQtyModal}
                    className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-2 rounded-sm text-[10px] uppercase tracking-wider transition-colors cursor-pointer border border-transparent"
                  >
                    Confirm Qty
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleRemoveFromQtyModal}
                    className="flex-1 bg-rose-950/20 hover:bg-rose-950/30 border border-rose-900/30 text-rose-455 hover:text-rose-450 font-bold py-2 rounded-sm text-[10px] uppercase tracking-wider transition-colors cursor-pointer"
                  >
                    Remove Item
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveQtyModal}
                    className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2 rounded-sm text-[10px] uppercase tracking-wider transition-colors cursor-pointer border border-transparent"
                  >
                    Confirm Qty
                  </button>
                </>
              )}
            </div>

          </div>
        </div>
      )}
    </div>
  );
}
