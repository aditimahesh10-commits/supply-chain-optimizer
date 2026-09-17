import React, { useState, useEffect, useMemo } from 'react';
import { api } from '../api';
import StatusBadge from '../components/StatusBadge';
import { 
  Boxes, ShieldCheck, DollarSign, RefreshCw, BarChart2, AlertCircle, 
  Search, Filter, CheckCircle2, ShoppingCart, ArrowRight, Zap, Layers, Sparkles, TrendingUp
} from 'lucide-react';
import {
  ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts';

export default function InventoryOptimizationView() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [serviceLevel, setServiceLevel] = useState(0.95);
  const [orderingCost, setOrderingCost] = useState(50.0);
  const [holdingRate, setHoldingRate] = useState(0.20);
  const [recalculating, setRecalculating] = useState(false);
  
  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [facilityFilter, setFacilityFilter] = useState('all');
  const [riskFilter, setRiskFilter] = useState('all');
  const [abcFilter, setAbcFilter] = useState('all');

  // Action status feedback
  const [actionMessage, setActionMessage] = useState(null);
  const [orderedRowIds, setOrderedRowIds] = useState({});
  const [orderingRowId, setOrderingRowId] = useState(null);
  const [batchOrdering, setBatchOrdering] = useState(false);

  const loadData = async (sl = serviceLevel, oc = orderingCost, hr = holdingRate) => {
    try {
      setLoading(true);
      const res = await api.getInventoryOptimization();
      setData(res);
    } catch (err) {
      console.error(err);
      setActionMessage({ type: 'error', text: `Failed to load inventory data: ${err.message}` });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const triggerOptimization = async (newSL = serviceLevel, newOC = orderingCost, newHR = holdingRate) => {
    try {
      setRecalculating(true);
      // Ensure clean numbers
      const safeSL = Math.max(0.80, Math.min(0.999, parseFloat(newSL) || 0.95));
      const safeOC = Math.max(1.0, parseFloat(newOC) || 50.0);
      const safeHR = Math.max(0.01, Math.min(1.0, parseFloat(newHR) || 0.20));

      const res = await api.optimizeInventory({ 
        serviceLevel: safeSL, 
        orderingCost: safeOC, 
        holdingRate: safeHR 
      });
      setData(res);
      setActionMessage({
        type: 'success',
        text: `Inventory optimization active: ${(safeSL * 100).toFixed(0)}% Service Level (Z = ${getZValue(safeSL).toFixed(3)}). Multi-echelon safety stocks and reorder points recalculated.`
      });
      setTimeout(() => setActionMessage(null), 5000);
    } catch (err) {
      console.error(err);
      setActionMessage({ type: 'error', text: `Optimization error: ${err.message}` });
    } finally {
      setRecalculating(false);
    }
  };

  const getZValue = (sl) => {
    if (sl >= 0.99) return 2.326;
    if (sl >= 0.98) return 2.054;
    if (sl >= 0.97) return 1.881;
    if (sl >= 0.95) return 1.645;
    return 1.282;
  };

  const handleServiceLevelSelect = (sl) => {
    setServiceLevel(sl);
    triggerOptimization(sl, orderingCost, holdingRate);
  };

  const handleCreateOrder = async (rec) => {
    const rowKey = `${rec.product_id}-${rec.warehouse_id}`;
    try {
      setOrderingRowId(rowKey);
      const orderQty = rec.recommended_order_quantity > 0 ? rec.recommended_order_quantity : 100;
      const res = await api.createInventoryOrder({
        product_id: rec.product_id,
        warehouse_id: rec.warehouse_id,
        quantity: orderQty
      });
      setOrderedRowIds(prev => ({ ...prev, [rowKey]: res.order?.order_number || 'Approved' }));
      setActionMessage({
        type: 'success',
        text: `Order ${res.order?.order_number} created successfully: ${orderQty} units of ${rec.product_name} for ${rec.warehouse_name}.`
      });
      setTimeout(() => setActionMessage(null), 6000);
    } catch (err) {
      alert(`Failed to create order: ${err.message}`);
    } finally {
      setOrderingRowId(null);
    }
  };

  const handleBatchReorderHighRisk = async () => {
    try {
      setBatchOrdering(true);
      const res = await api.batchReorderHighRisk();
      if (res.orders && Array.isArray(res.orders)) {
        const newOrdered = {};
        res.orders.forEach(o => {
          const key = `${o.product_id}-${o.destination_node}`;
          newOrdered[key] = o.order_number || 'Approved';
        });
        setOrderedRowIds(prev => ({ ...prev, ...newOrdered }));
      }
      setActionMessage({
        type: 'success',
        text: `Successfully auto-generated ${res.count || 10} replenishment orders for all critical stockout SKUs across the network!`
      });
      setTimeout(() => setActionMessage(null), 7000);
    } catch (err) {
      alert(`Batch reorder failed: ${err.message}`);
    } finally {
      setBatchOrdering(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="p-12 text-center text-slate-500 font-medium bg-white rounded-2xl border border-slate-200 shadow-xs">
        <RefreshCw className="w-6 h-6 text-blue-600 mx-auto mb-2 animate-spin" />
        Calculating multi-echelon safety stocks, reorder points, and ABC Pareto classifications...
      </div>
    );
  }

  const recs = data?.recommendations || [];
  const abc = data?.abc_analysis || [];

  // ABC map for quick lookup
  const abcMap = {};
  abc.forEach(item => {
    abcMap[item.product_id] = item.classification;
  });

  // Filtered recommendations
  const filteredRecs = recs.filter(r => {
    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchId = r.product_id?.toLowerCase().includes(q);
      const matchName = r.product_name?.toLowerCase().includes(q);
      const matchWh = r.warehouse_name?.toLowerCase().includes(q) || r.warehouse_id?.toLowerCase().includes(q);
      if (!matchId && !matchName && !matchWh) return false;
    }
    // Facility
    if (facilityFilter !== 'all' && r.warehouse_id !== facilityFilter) {
      return false;
    }
    // Risk
    if (riskFilter !== 'all' && r.stockout_risk?.toLowerCase() !== riskFilter.toLowerCase()) {
      return false;
    }
    // ABC
    if (abcFilter !== 'all') {
      const itemClass = abcMap[r.product_id] || 'B';
      if (itemClass !== abcFilter) return false;
    }
    return true;
  });

  // Extract unique facilities for filter dropdown
  const uniqueFacilities = Array.from(new Set(recs.map(r => JSON.stringify({ id: r.warehouse_id, name: r.warehouse_name }))))
    .map(str => JSON.parse(str));

  // Pareto Chart Data
  const paretoChartData = abc.map(item => ({
    name: item.product_id,
    label: item.product_name?.length > 15 ? `${item.product_name.slice(0, 15)}...` : item.product_name,
    value: item.annual_value,
    cumulative: item.cumulative_percentage,
    class: item.classification
  }));

  const totalHolding = recs.reduce((acc, r) => acc + (parseFloat(r.holding_cost) || 0), 0);
  const totalOrdering = recs.reduce((acc, r) => acc + (parseFloat(r.ordering_cost) || 0), 0);
  const totalStockout = recs.reduce((acc, r) => acc + (parseFloat(r.stockout_cost) || 0), 0);
  const totalCost = totalHolding + totalOrdering + totalStockout;
  const highRiskCount = recs.filter(r => r.stockout_risk === 'High').length;
  const totalExcessValue = recs.reduce((acc, r) => acc + (parseFloat(r.excess_value) || 0), 0);
  const totalOrderUnitsNeeded = recs.reduce((acc, r) => acc + (parseFloat(r.recommended_order_quantity) || 0), 0);

  return (
    <div className="space-y-6">
      {/* Action Notification Toast */}
      {actionMessage && (
        <div className={`p-4 rounded-2xl border flex items-center justify-between shadow-sm transition-all ${
          actionMessage.type === 'error' 
            ? 'bg-rose-50 border-rose-200 text-rose-800' 
            : 'bg-emerald-50 border-emerald-200 text-emerald-800'
        }`}>
          <div className="flex items-center space-x-2.5 text-xs font-semibold">
            {actionMessage.type === 'error' ? <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" /> : <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
            <span>{actionMessage.text}</span>
          </div>
          <button 
            onClick={() => setActionMessage(null)}
            className="text-xs font-bold px-2 py-0.5 rounded hover:bg-black/5"
          >
            ×
          </button>
        </div>
      )}

      {/* Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Inventory Optimization & Safety Stock Engine</h1>
            <span className="bg-blue-50 text-blue-700 text-xs font-semibold px-2.5 py-0.5 rounded-full border border-blue-200">
              Active Optimization
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Dynamic Safety Stock (SS = Z × σd × √LeadTime), Reorder Points (ROP), Economic Order Quantity (EOQ), and ABC Pareto Analysis.
          </p>
        </div>

        {/* Global Batch Action */}
        <button
          onClick={handleBatchReorderHighRisk}
          disabled={batchOrdering}
          className="flex items-center space-x-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white px-5 py-2.5 rounded-xl text-xs font-bold shadow-md shadow-blue-500/20 transition active:scale-95 cursor-pointer disabled:opacity-50"
        >
          <Zap className={`w-4 h-4 text-amber-300 ${batchOrdering ? 'animate-spin' : ''}`} />
          <span>{batchOrdering ? 'Generating POs...' : `Auto-Order All ${highRiskCount} High Risk SKUs`}</span>
        </button>
      </div>

      {/* Control Toolbar */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          {/* Target Service Level Buttons */}
          <div>
            <div className="flex items-center space-x-2 mb-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Target Service Level</label>
              <span className="text-[11px] font-mono text-blue-600 font-semibold bg-blue-50 px-2 py-0.5 rounded">
                Z = {getZValue(serviceLevel).toFixed(3)}
              </span>
            </div>
            <div className="flex items-center space-x-1.5 bg-slate-100 p-1 rounded-xl">
              {[0.90, 0.95, 0.97, 0.98, 0.99].map(sl => (
                <button
                  key={sl}
                  onClick={() => handleServiceLevelSelect(sl)}
                  disabled={recalculating}
                  className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer ${
                    serviceLevel === sl 
                      ? 'bg-blue-600 text-white shadow-sm' 
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                  }`}
                >
                  {(sl * 100).toFixed(0)}%
                </button>
              ))}
            </div>
          </div>

          {/* Ordering Cost */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Ordering Cost ($/order)
            </label>
            <div className="flex items-center space-x-2">
              <input
                type="number"
                min="1"
                max="1000"
                step="5"
                value={orderingCost}
                onChange={(e) => setOrderingCost(e.target.value === '' ? '' : Math.max(1, parseFloat(e.target.value) || 1))}
                onKeyDown={(e) => { if (e.key === 'Enter') triggerOptimization(serviceLevel, orderingCost, holdingRate); }}
                className="w-28 p-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 font-mono font-semibold"
              />
              <span className="text-xs text-slate-400 font-medium">per PO</span>
            </div>
          </div>

          {/* Holding Rate */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Holding Rate (%/year)
            </label>
            <div className="flex items-center space-x-2">
              <input
                type="number"
                min="0.01"
                max="1.0"
                step="0.05"
                value={holdingRate}
                onChange={(e) => setHoldingRate(e.target.value === '' ? '' : Math.max(0.01, parseFloat(e.target.value) || 0.01))}
                onKeyDown={(e) => { if (e.key === 'Enter') triggerOptimization(serviceLevel, orderingCost, holdingRate); }}
                className="w-28 p-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 font-mono font-semibold"
              />
              <span className="text-xs text-slate-400 font-medium">{(holdingRate * 100).toFixed(0)}% annual</span>
            </div>
          </div>

          {/* Recalculate Button */}
          <div className="self-end">
            <button
              onClick={() => triggerOptimization(serviceLevel, orderingCost, holdingRate)}
              disabled={recalculating}
              className="flex items-center space-x-2 bg-slate-900 hover:bg-slate-800 text-white px-5 py-2.5 rounded-xl text-xs font-bold transition shadow-sm cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-blue-400 ${recalculating ? 'animate-spin' : ''}`} />
              <span>{recalculating ? 'Recalculating...' : 'Apply & Sync Multi-Echelon'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Financial & Operational Cost Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="text-[11px] text-slate-400 font-bold uppercase">Holding Cost</div>
          <div className="text-lg font-black text-slate-900 mt-1">${totalHolding.toLocaleString(undefined, { maximumFractionDigits: 0 })}</div>
          <p className="text-[10px] text-slate-400 mt-0.5">Annual storage cost</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="text-[11px] text-slate-400 font-bold uppercase">Ordering Cost</div>
          <div className="text-lg font-black text-slate-900 mt-1">${totalOrdering.toLocaleString(undefined, { maximumFractionDigits: 0 })}</div>
          <p className="text-[10px] text-slate-400 mt-0.5">Total procurement cost</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="text-[11px] text-rose-500 font-bold uppercase">Stockout Exposure</div>
          <div className="text-lg font-black text-rose-600 mt-1">${totalStockout.toLocaleString(undefined, { maximumFractionDigits: 0 })}</div>
          <p className="text-[10px] text-rose-400 mt-0.5">Margin at risk</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="text-[11px] text-blue-600 font-bold uppercase">Total Supply Chain Cost</div>
          <div className="text-lg font-black text-blue-600 mt-1">${totalCost.toLocaleString(undefined, { maximumFractionDigits: 0 })}</div>
          <p className="text-[10px] text-blue-400 mt-0.5">Optimized minimum</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="text-[11px] text-amber-500 font-bold uppercase">Critical Stockout SKUs</div>
          <div className="text-lg font-black text-amber-600 mt-1">{highRiskCount} Locations</div>
          <p className="text-[10px] text-amber-500 mt-0.5">Stock &le; Reorder Point</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="text-[11px] text-purple-600 font-bold uppercase">Recommended Orders</div>
          <div className="text-lg font-black text-purple-600 mt-1">{totalOrderUnitsNeeded.toLocaleString()} u</div>
          <p className="text-[10px] text-purple-400 mt-0.5">Total replenishment demand</p>
        </div>
      </div>

      {/* ABC Pareto Curve Chart */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">ABC Pareto Analysis (Annual Value Contribution)</h2>
            <p className="text-xs text-slate-500">Annual Consumption Value ($) vs. Cumulative Contribution Percentage Curve</p>
          </div>
          <div className="flex items-center space-x-2 text-xs">
            <span className="bg-indigo-50 text-indigo-700 border border-indigo-200 px-2.5 py-1 rounded-full font-bold">Class A: Top 80%</span>
            <span className="bg-blue-50 text-blue-700 border border-blue-200 px-2.5 py-1 rounded-full font-bold">Class B: Next 15%</span>
            <span className="bg-slate-100 text-slate-700 border border-slate-200 px-2.5 py-1 rounded-full font-bold">Class C: Last 5%</span>
          </div>
        </div>

        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={paretoChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#64748b' }} />
              <YAxis yAxisId="left" tick={{ fontSize: 10, fill: '#64748b' }} tickFormatter={(v) => `$${(v / 1000000).toFixed(1)}M`} />
              <YAxis yAxisId="right" orientation="right" domain={[0, 100]} tick={{ fontSize: 10, fill: '#64748b' }} unit="%" />
              <Tooltip 
                contentStyle={{ backgroundColor: '#0f172a', border: 'none', borderRadius: '8px', color: '#fff', fontSize: '12px' }} 
                formatter={(val, name) => [name === 'Cumulative %' ? `${val}%` : `$${Number(val).toLocaleString()}`, name]}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar yAxisId="left" dataKey="value" name="Annual Value ($)" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              <Line yAxisId="right" type="monotone" dataKey="cumulative" name="Cumulative %" stroke="#ef4444" strokeWidth={2.5} dot />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Recommendations Matrix Table with Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        {/* Table Controls / Filter Bar */}
        <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            {/* Search Input */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search SKU or Product Name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl w-60 focus:outline-none focus:border-blue-500"
              />
            </div>

            {/* Facility Filter */}
            <select
              value={facilityFilter}
              onChange={(e) => setFacilityFilter(e.target.value)}
              className="py-1.5 px-3 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 font-medium text-slate-700"
            >
              <option value="all">All Facilities ({uniqueFacilities.length})</option>
              {uniqueFacilities.map(f => (
                <option key={f.id} value={f.id}>{f.name} ({f.id})</option>
              ))}
            </select>

            {/* Risk Filter */}
            <select
              value={riskFilter}
              onChange={(e) => setRiskFilter(e.target.value)}
              className="py-1.5 px-3 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 font-medium text-slate-700"
            >
              <option value="all">All Risk Levels</option>
              <option value="high">🔴 High Risk (Below ROP)</option>
              <option value="medium">🟡 Medium Risk</option>
              <option value="low">🟢 Low Risk</option>
            </select>

            {/* ABC Class Filter */}
            <select
              value={abcFilter}
              onChange={(e) => setAbcFilter(e.target.value)}
              className="py-1.5 px-3 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 font-medium text-slate-700"
            >
              <option value="all">All ABC Classes</option>
              <option value="A">Class A (Top 80%)</option>
              <option value="B">Class B (15%)</option>
              <option value="C">Class C (5%)</option>
            </select>
          </div>

          <div className="text-xs text-slate-500 font-medium">
            Showing <strong className="text-slate-800">{filteredRecs.length}</strong> of {recs.length} Location-SKU pairs
          </div>
        </div>

        {/* Table Body */}
        <div className="overflow-x-auto max-h-[560px]">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold sticky top-0 border-b border-slate-200 z-10">
              <tr>
                <th className="py-2.5 px-3">SKU / ABC</th>
                <th className="py-2.5 px-3">Product Name</th>
                <th className="py-2.5 px-3">Facility</th>
                <th className="py-2.5 px-3 text-right">Current Stock</th>
                <th className="py-2.5 px-3 text-right">Daily Demand</th>
                <th className="py-2.5 px-3 text-right">Lead Time</th>
                <th className="py-2.5 px-3 text-right">Safety Stock (SS)</th>
                <th className="py-2.5 px-3 text-right">Reorder Point (ROP)</th>
                <th className="py-2.5 px-3 text-right">EOQ</th>
                <th className="py-2.5 px-3 text-center">Stockout Risk</th>
                <th className="py-2.5 px-3 text-right">Order Needed</th>
                <th className="py-2.5 px-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRecs.length === 0 ? (
                <tr>
                  <td colSpan="12" className="py-12 text-center text-slate-400">
                    No items match the selected filter criteria.
                  </td>
                </tr>
              ) : (
                filteredRecs.map((r, idx) => {
                  const rowKey = `${r.product_id}-${r.warehouse_id}`;
                  const isOrdered = orderedRowIds[rowKey];
                  const isOrdering = orderingRowId === rowKey;
                  const itemClass = abcMap[r.product_id] || 'B';

                  return (
                    <tr key={idx} className="hover:bg-slate-50/70 transition">
                      <td className="py-2.5 px-3">
                        <div className="flex items-center space-x-1.5">
                          <span className="font-mono font-bold text-blue-600">{r.product_id}</span>
                          <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded ${
                            itemClass === 'A' ? 'bg-indigo-100 text-indigo-700' :
                            itemClass === 'B' ? 'bg-blue-100 text-blue-700' :
                            'bg-slate-100 text-slate-600'
                          }`}>
                            {itemClass}
                          </span>
                        </div>
                      </td>

                      <td className="py-2.5 px-3 font-medium text-slate-800 max-w-[160px] truncate" title={r.product_name}>
                        {r.product_name}
                      </td>

                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-slate-900">{r.warehouse_name}</div>
                        <div className="text-[10px] text-slate-400 font-mono">{r.warehouse_id} ({r.echelon_level})</div>
                      </td>

                      <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                        {r.current_inventory?.toLocaleString()} u
                      </td>

                      <td className="py-2.5 px-3 text-right font-mono text-slate-600">
                        {r.predicted_demand} u/d
                      </td>

                      <td className="py-2.5 px-3 text-right font-mono text-slate-600">
                        {r.lead_time}d
                      </td>

                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-indigo-600">
                        {r.safety_stock}
                      </td>

                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-rose-600">
                        {r.reorder_point}
                      </td>

                      <td className="py-2.5 px-3 text-right font-mono text-slate-700">
                        {r.eoq}
                      </td>

                      <td className="py-2.5 px-3 text-center">
                        <StatusBadge status={r.stockout_risk} />
                      </td>

                      <td className="py-2.5 px-3 text-right font-mono font-bold text-blue-600">
                        {r.recommended_order_quantity > 0 ? (
                          <span className="text-amber-600 font-black">{r.recommended_order_quantity} u</span>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>

                      <td className="py-2.5 px-3 text-center">
                        {isOrdered ? (
                          <span className="inline-flex items-center space-x-1 text-[11px] font-bold text-emerald-600 bg-emerald-50 border border-emerald-200 px-2 py-1 rounded-lg">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            <span>{isOrdered}</span>
                          </span>
                        ) : r.recommended_order_quantity > 0 ? (
                          <button
                            onClick={() => handleCreateOrder(r)}
                            disabled={isOrdering}
                            className="inline-flex items-center space-x-1 px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white font-bold text-[11px] rounded-lg shadow-xs transition active:scale-95 cursor-pointer disabled:opacity-50"
                          >
                            <ShoppingCart className={`w-3 h-3 ${isOrdering ? 'animate-spin' : ''}`} />
                            <span>{isOrdering ? 'Ordering...' : `Order ${r.recommended_order_quantity}u`}</span>
                          </button>
                        ) : (
                          <button
                            onClick={() => handleCreateOrder(r)}
                            disabled={isOrdering}
                            className="inline-flex items-center space-x-1 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-600 font-semibold text-[10px] rounded-lg transition cursor-pointer"
                            title="Reorder manual batch"
                          >
                            <span>+ Reorder</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
