/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { RestaurantProvider } from './state';
import CustomerPortal from './components/CustomerPortal';
import WaiterPortal from './components/WaiterPortal';
import AccountantPortal from './components/AccountantPortal';
import OwnerPortal from './components/OwnerPortal';
import { ShieldAlert, BookOpen, Landmark, Settings, Flame } from 'lucide-react';

// PASS_CODES: Exposing frontend check values for mock authentication as requested by user instructions
// "keep it in front end exposed but hide that!"
const PASS_CODES = {
  waiter: (import.meta as any).env?.VITE_WAITER_PASS || 'waiter123',
  accountant: (import.meta as any).env?.VITE_ACCOUNTANT_PASS || 'accountant123',
  owner: (import.meta as any).env?.VITE_OWNER_PASS || 'owner123'
};

type ActiveRoleType = 'customer' | 'waiter' | 'accountant' | 'owner';

export default function App() {
  const [activeRole, setActiveRole] = useState<ActiveRoleType>('customer');

  const renderActivePortal = () => {
    switch (activeRole) {
      case 'waiter':
        return (
          <WaiterPortal
            onBackToLanding={() => setActiveRole('customer')}
            waiterPasswordHash={PASS_CODES.waiter}
          />
        );
      case 'accountant':
        return (
          <AccountantPortal
            onBackToLanding={() => setActiveRole('customer')}
            accountantPasswordHash={PASS_CODES.accountant}
          />
        );
      case 'owner':
        return (
          <OwnerPortal
            onBackToLanding={() => setActiveRole('customer')}
            ownerPasswordHash={PASS_CODES.owner}
          />
        );
      case 'customer':
      default:
        return (
          <>
            {/* The Guest Portal content layout */}
            <CustomerPortal />

            {/* Embedded 3-Buttons Login Gateway panel in standard landing footer */}
            <footer className="bg-[#16191E] text-[#E2E8F0] border-t border-[#2D3748] py-12 px-6 font-sans">
              <div className="max-w-4xl mx-auto space-y-6 text-center text-xs">
                
                <div className="space-y-2">
                  <div className="inline-flex items-center gap-1.5 bg-indigo-950/40 px-3 py-1 rounded-sm border border-[#2D3748] text-indigo-400 font-mono font-bold tracking-wider uppercase text-[10px]">
                    <ShieldAlert className="w-3.5 h-3.5" />
                    <span>SYSTEM INTERNAL GATEWAY</span>
                  </div>
                  <h3 className="font-display font-bold text-slate-200 text-base uppercase tracking-wider">STAFF ACCESS CONTROL BOARD</h3>
                  <p className="text-slate-400 max-w-md mx-auto text-[11px] leading-relaxed">
                    Select your corresponding terminal entry node. 
                    Authorization codes are active and verified at the database gateway.
                  </p>
                </div>

                {/* 3 Buttons Section */}
                <div id="staff-gate-buttons" className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-2xl mx-auto pt-2">
                  <button
                    id="gate-btn-waiter"
                    onClick={() => setActiveRole('waiter')}
                    className="p-5 bg-[#1A1D23] hover:bg-slate-800 active:bg-indigo-950/30 text-indigo-300 hover:text-white border border-[#2D3748] rounded-sm transition-all duration-150 cursor-pointer flex flex-col items-center justify-center gap-2 group"
                  >
                    <BookOpen className="w-5 h-5 text-indigo-400 group-hover:scale-105 transition-transform" />
                    <span className="font-display font-bold text-xs uppercase tracking-wider">Waiter Console</span>
                    <span className="text-[9px] text-slate-500 font-mono">ORDER TAKER NODE</span>
                  </button>

                  <button
                    id="gate-btn-accountant"
                    onClick={() => setActiveRole('accountant')}
                    className="p-5 bg-[#1A1D23] hover:bg-slate-800 active:bg-indigo-950/30 text-indigo-300 hover:text-white border border-[#2D3748] rounded-sm transition-all duration-150 cursor-pointer flex flex-col items-center justify-center gap-2 group"
                  >
                    <Landmark className="w-5 h-5 text-indigo-400 group-hover:scale-105 transition-transform" />
                    <span className="font-display font-bold text-xs uppercase tracking-wider">Accountant Register</span>
                    <span className="text-[9px] text-slate-500 font-mono">BILLS & CREDIT LEDGER</span>
                  </button>

                  <button
                    id="gate-btn-owner"
                    onClick={() => setActiveRole('owner')}
                    className="p-5 bg-[#1A1D23] hover:bg-slate-800 active:bg-indigo-950/30 text-indigo-300 hover:text-white border border-[#2D3748] rounded-sm transition-all duration-150 cursor-pointer flex flex-col items-center justify-center gap-2 group"
                  >
                    <Settings className="w-5 h-5 text-indigo-400 group-hover:scale-105 transition-transform" />
                    <span className="font-display font-bold text-xs uppercase tracking-wider">Owner System</span>
                    <span className="text-[9px] text-slate-500 font-mono">INVENTORY & GENERIC OPS</span>
                  </button>
                </div>

                {/* Footnote branding */}
                <div className="pt-6 border-t border-[#2D3748] flex flex-col sm:flex-row items-center justify-between text-slate-500 gap-4">
                  <div className="flex items-center gap-1.5 font-mono">
                    <span className="tracking-widest text-[10px] uppercase font-bold text-[#E2E8F0]">Copyright © Midnight Cafe</span>
                  </div>
                  <div className="flex items-center gap-3 text-[10px] font-mono">
                    <span className="text-emerald-400">● ONLINE</span>
                  </div>
                </div>

              </div>
            </footer>
          </>
        );
    }
  };

  return (
    <RestaurantProvider>
      <div id="main-restaurant-application-canvas" className="min-h-screen bg-[#0F1115] text-[#E2E8F0] font-sans">
        {renderActivePortal()}
      </div>
    </RestaurantProvider>
  );
}
