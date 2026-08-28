import React, { useState, useEffect } from 'react';
import { api } from '../api';
import { Sliders, RefreshCw, ArrowRight, TrendingUp, AlertTriangle, DollarSign } from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts';

export default function WhatIfSimulationView() {
  const [params, setParams] = useState({
    demand_growth_pct: 15,
    lead_time_change_days: 2,
    service_level: 0.95,
    promotion_impact_pct: 10,
    safety_stock_factor: 1.0,
    current_inventory_multiplier: 1.0,
    supplier_capacity_pct: 100
  });

  const [simResults, setSimResults] = useState(null);
  const [loading, setLoading] = useState(false);

  const runSim = async () => {
    try {
      setLoading(true);
      const res = await api.runSimulation(params);
      setSimResults(res);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runSim();
  }, []);

  const before = simResults?.before || {};
  const after = simResults?.after || {};

  const costComparisonData = [
    { name: 'Holding Cost', Baseline: before.total_holding_cost || 0, Scenario: after.total_holding_cost || 0 },
    { name: 'Ordering Cost', Baseline: before.total_ordering_cost || 0, Scenario: after.total_ordering_cost || 0 },
    { name: 'Stockout Cost', Baseline: before.total_stockout_cost || 0, Scenario: after.total_stockout_cost || 0 },
  ];

  const invComparisonData = [
    { name: 'Safety Stock', Baseline: before.total_safety_stock || 0, Scenario: after.total_safety_stock || 0 },
    { name: 'Orders Needed', Baseline: before.total_orders_needed || 0, Scenario: after.total_orders_needed || 0 },
    { name: 'High Risk SKUs', Baseline: before.high_risk_items || 0, Scenario: after.high_risk_items || 0 },
  ];

  const calcDelta = (b, a) => {
    if (!b) return '0%';
    const pct = (((a - b) / b) * 100).toFixed(1);
    return pct > 0 ? `+${pct}%` : `${pct}%`;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Interactive What-If Scenario Simulation</h1>
          <p className="text-sm text-slate-500 mt-1">
            Simulate shock scenarios: demand spikes, freight disruptions, service level adjustments, and inventory shifts.
          </p>
        </div>
        <button
          onClick={runSim}
          disabled={loading}
          className="flex items-center space-x-2 bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-xl text-xs font-semibold shadow-md shadow-blue-500/20 transition"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Execute Simulation</span>
        </button>
      </div>

      {/* Simulation Controls Grid */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <h2 className="text-sm font-bold text-slate-900 mb-4">Scenario Variable Adjusters</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 text-xs">
          {/* Slider 1: Demand Growth */}
          <div>
            <div className="flex justify-between font-semibold text-slate-700 mb-1">
              <span>Demand Growth</span>
              <span className="font-mono text-blue-600 font-bold">{params.demand_growth_pct > 0 ? `+${params.demand_growth_pct}%` : `${params.demand_growth_pct}%`}</span>
            </div>
            <input
              type="range"
              min="-40"
              max="50"
              value={params.demand_growth_pct}
              onChange={(e) => setParams({ ...params, demand_growth_pct: parseInt(e.target.value) })}
              className="w-full accent-blue-600 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-400 mt-1">
              <span>-40% Slump</span>
              <span>+50% Surge</span>
            </div>
          </div>

          {/* Slider 2: Lead Time Change */}
          <div>
            <div className="flex justify-between font-semibold text-slate-700 mb-1">
              <span>Lead Time Delta</span>
              <span className="font-mono text-blue-600 font-bold">{params.lead_time_change_days > 0 ? `+${params.lead_time_change_days} days` : `${params.lead_time_change_days} days`}</span>
            </div>
            <input
              type="range"
              min="-5"
              max="15"
              value={params.lead_time_change_days}
              onChange={(e) => setParams({ ...params, lead_time_change_days: parseInt(e.target.value) })}
              className="w-full accent-blue-600 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-400 mt-1">
              <span>-5d Faster</span>
              <span>+15d Port Delay</span>
            </div>
          </div>

          {/* Slider 3: Service Level */}
          <div>
            <div className="flex justify-between font-semibold text-slate-700 mb-1">
              <span>Target Service Level</span>
              <span className="font-mono text-blue-600 font-bold">{(params.service_level * 100).toFixed(0)}%</span>
            </div>
            <input
              type="range"
              min="0.90"
              max="0.99"
              step="0.01"
              value={params.service_level}
              onChange={(e) => setParams({ ...params, service_level: parseFloat(e.target.value) })}
              className="w-full accent-blue-600 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-400 mt-1">
              <span>90% (Z=1.28)</span>
              <span>99% (Z=2.33)</span>
            </div>
          </div>

          {/* Slider 4: Promotion Impact */}
          <div>
            <div className="flex justify-between font-semibold text-slate-700 mb-1">
              <span>Marketing Campaign Lift</span>
              <span className="font-mono text-blue-600 font-bold">+{params.promotion_impact_pct}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="40"
              value={params.promotion_impact_pct}
              onChange={(e) => setParams({ ...params, promotion_impact_pct: parseInt(e.target.value) })}
              className="w-full accent-blue-600 cursor-pointer"
            />
          </div>

          {/* Slider 5: Current Inventory Shift */}
          <div>
            <div className="flex justify-between font-semibold text-slate-700 mb-1">
              <span>Initial Inventory Buffer</span>
              <span className="font-mono text-blue-600 font-bold">{params.current_inventory_multiplier}x</span>
            </div>
            <input
              type="range"
              min="0.5"
              max="1.5"
              step="0.1"
              value={params.current_inventory_multiplier}
              onChange={(e) => setParams({ ...params, current_inventory_multiplier: parseFloat(e.target.value) })}
              className="w-full accent-blue-600 cursor-pointer"
            />
          </div>

          {/* Reset button */}
          <div className="flex items-end">
            <button
              onClick={() => {
                setParams({
                  demand_growth_pct: 0,
                  lead_time_change_days: 0,
                  service_level: 0.95,
                  promotion_impact_pct: 0,
                  safety_stock_factor: 1.0,
                  current_inventory_multiplier: 1.0,
                  supplier_capacity_pct: 100
                });
              }}
              className="w-full py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-600 font-semibold rounded-xl text-xs"
            >
              Reset to Actual Baseline
            </button>
          </div>
        </div>
      </div>

      {/* Before vs After KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-xs text-slate-500 font-semibold uppercase">Daily Forecasted Demand</div>
          <div className="flex items-baseline space-x-2 mt-1">
            <span className="text-xl font-bold text-slate-900">{after.total_demand} u</span>
            <span className="text-xs font-mono text-slate-400">vs {before.total_demand}</span>
          </div>
          <div className="text-xs font-bold text-blue-600 mt-1">{calcDelta(before.total_demand, after.total_demand)} delta</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-xs text-slate-500 font-semibold uppercase">Safety Stock Needed</div>
          <div className="flex items-baseline space-x-2 mt-1">
            <span className="text-xl font-bold text-slate-900">{after.total_safety_stock} u</span>
            <span className="text-xs font-mono text-slate-400">vs {before.total_safety_stock}</span>
          </div>
          <div className="text-xs font-bold text-indigo-600 mt-1">{calcDelta(before.total_safety_stock, after.total_safety_stock)} delta</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-xs text-slate-500 font-semibold uppercase">High Stockout Risk SKUs</div>
          <div className="flex items-baseline space-x-2 mt-1">
            <span className="text-xl font-bold text-rose-600">{after.high_risk_items}</span>
            <span className="text-xs font-mono text-slate-400">vs {before.high_risk_items}</span>
          </div>
          <div className="text-xs font-bold text-rose-600 mt-1">{calcDelta(before.high_risk_items, after.high_risk_items)} delta</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-xs text-slate-500 font-semibold uppercase">Total Supply Chain Cost</div>
          <div className="flex items-baseline space-x-2 mt-1">
            <span className="text-xl font-bold text-slate-900">${(after.total_inventory_cost || 0).toLocaleString()}</span>
          </div>
          <div className="text-xs font-bold text-blue-600 mt-1">{calcDelta(before.total_inventory_cost, after.total_inventory_cost)} delta</div>
        </div>
      </div>

      {/* Comparison Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <h2 className="text-base font-bold text-slate-900 mb-1">Financial Cost Impact ($)</h2>
          <p className="text-xs text-slate-500 mb-4">Baseline vs. Scenario expense divergence</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={costComparisonData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 10, fill: '#64748b' }} />
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', border: 'none', borderRadius: '8px', color: '#fff', fontSize: '12px' }} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="Baseline" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Scenario" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <h2 className="text-base font-bold text-slate-900 mb-1">Operational Risk & Inventory Impact (Units)</h2>
          <p className="text-xs text-slate-500 mb-4">Safety stock, risk SKUs, and ordering frequency</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={invComparisonData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 10, fill: '#64748b' }} />
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', border: 'none', borderRadius: '8px', color: '#fff', fontSize: '12px' }} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="Baseline" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Scenario" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
