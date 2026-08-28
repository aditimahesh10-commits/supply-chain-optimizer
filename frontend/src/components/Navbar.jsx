import React from 'react';
import { Network, Shield, User, ArrowRightLeft, Activity, Bell } from 'lucide-react';

export default function Navbar({ currentUser, onSwitchRole, onOpenAuth }) {
  return (
    <header className="bg-slate-900 border-b border-slate-800 text-white sticky top-0 z-40 px-6 py-3 shadow-md">
      <div className="flex items-center justify-between">
        {/* Brand */}
        <div className="flex items-center space-x-3">
          <div className="bg-gradient-to-tr from-blue-600 to-indigo-500 p-2.5 rounded-xl shadow-lg shadow-blue-500/20">
            <Network className="w-6 h-6 text-white" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-xl font-bold tracking-tight text-white">LogiPulse AI</span>
              <span className="bg-blue-500/20 text-blue-400 text-xs px-2 py-0.5 rounded-full border border-blue-500/30 font-medium">
                v2.4 Enterprise
              </span>
            </div>
            <p className="text-xs text-slate-400 font-medium">Multi-Echelon Supply Chain & Demand Optimization</p>
          </div>
        </div>

        {/* Center / System Status */}
        <div className="hidden md:flex items-center space-x-4 bg-slate-800/80 px-3.5 py-1.5 rounded-full border border-slate-700/60 text-xs text-slate-300">
          <div className="flex items-center space-x-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <span className="font-semibold text-emerald-400">XGBoost ML Active</span>
          </div>
          <span className="text-slate-600">|</span>
          <span>Echelons: 5 Active</span>
          <span className="text-slate-600">|</span>
          <span>Lead Time: Adaptive</span>
        </div>

        {/* Right Actions & User Profile */}
        <div className="flex items-center space-x-3">
          {/* Quick Role Switcher */}
          <button
            onClick={onSwitchRole}
            className="flex items-center space-x-2 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white px-3 py-1.5 rounded-lg border border-slate-700 text-xs font-medium transition-all shadow-sm active:scale-95"
            title="Toggle between Admin and Analyst roles"
          >
            <ArrowRightLeft className="w-3.5 h-3.5 text-blue-400" />
            <span>Switch to {currentUser?.role === 'admin' ? 'Analyst' : 'Admin'}</span>
          </button>

          {/* User Badge */}
          <div className="flex items-center space-x-2.5 bg-slate-800/60 px-3 py-1.5 rounded-lg border border-slate-700/60">
            <div className={`p-1.5 rounded-full ${currentUser?.role === 'admin' ? 'bg-indigo-500/20 text-indigo-400' : 'bg-teal-500/20 text-teal-400'}`}>
              <Shield className="w-4 h-4" />
            </div>
            <div className="text-left leading-none">
              <div className="text-xs font-semibold text-slate-200">{currentUser?.name || 'User'}</div>
              <div className="text-[10px] text-blue-400 uppercase tracking-wider font-semibold mt-0.5">
                {currentUser?.role === 'admin' ? 'System Administrator' : 'Supply Chain Analyst'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
