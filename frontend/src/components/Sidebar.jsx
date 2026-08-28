import React from 'react';
import {
  LayoutDashboard,
  Database,
  FileSpreadsheet,
  Package,
  Network,
  TrendingUp,
  Boxes,
  Truck,
  Sliders,
  Cpu,
  FileText,
  Settings
} from 'lucide-react';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'data', label: 'Data Management', icon: Database },
  { id: 'analyzer', label: 'Document & Data Analyzer', icon: FileSpreadsheet },
  { id: 'products', label: 'Products', icon: Package },
  { id: 'network', label: 'Supply Chain Network', icon: Network },
  { id: 'forecasting', label: 'Demand Forecasting', icon: TrendingUp },
  { id: 'inventory', label: 'Inventory Optimization', icon: Boxes },
  { id: 'replenishment', label: 'Replenishment Planning', icon: Truck },
  { id: 'simulation', label: 'What-If Simulation', icon: Sliders },
  { id: 'model', label: 'Model Performance', icon: Cpu },
  { id: 'reports', label: 'Reports', icon: FileText },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function Sidebar({ activeTab, onSelectTab, currentUser }) {
  return (
    <aside className="w-64 bg-slate-900 border-r border-slate-800 flex flex-col justify-between shrink-0 shadow-lg min-h-[calc(100vh-61px)]">
      <div className="p-4 space-y-1">
        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 px-3 py-2">
          Operations & Intelligence
        </div>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 text-left ${
                isActive
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30 font-semibold translate-x-1'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/70'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Footer Info */}
      <div className="p-4 border-t border-slate-800/80 bg-slate-950/40 text-xs text-slate-400">
        <div className="flex items-center justify-between mb-1.5">
          <span className="font-semibold text-slate-300">Engine Status</span>
          <span className="text-[10px] bg-emerald-500/20 text-emerald-400 px-1.5 py-0.5 rounded font-mono">
            READY
          </span>
        </div>
        <p className="text-[11px] text-slate-500">
          Target: Sales Qty<br />
          Horizon: 7d – 90d<br />
          Role: <span className="capitalize font-medium text-slate-300">{currentUser?.role}</span>
        </p>
      </div>
    </aside>
  );
}
