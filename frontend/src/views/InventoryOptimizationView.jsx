import React, { useState, useEffect } from 'react';
import { api } from '../api';
import StatusBadge from '../components/StatusBadge';
import { Boxes, ShieldCheck, DollarSign, RefreshCw, BarChart2, AlertCircle } from 'lucide-react';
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

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await api.getInventoryOptimization();
      setData(res);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleRecalculate = async () => {
    try {
      setRecalculating(true);
      const res = await api.optimizeInventory({ serviceLevel, orderingCost, holdingRate });
      setData(res);
    } catch (err) {
      alert(err.message);
    } finally {
      setRecalculating(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-slate-500">Calculating multi-echelon safety stocks and reorder points...</div>;
  }

  const recs = data?.recommendations || [];
  const abc = data?.abc_analysis || [];

  // Pareto Chart Data (Top 12 items)
  const paretoChartData = abc.map(item => ({
    name: item.product_id,
    value: item.annual_value,
    cumulative: item.cumulative_percentage,
    class: item.classification
  }));

  const totalHolding = recs.reduce((acc, r) => acc + r.holding_cost, 0);
  const totalOrdering = recs.reduce((acc, r) => acc + r.ordering_cost, 0);
  const totalStockout = recs.reduce((acc, r) => acc + r.stockout_cost, 0);
  const totalCost = totalHolding + totalOrdering + totalStockout;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Inventory Optimization & Safety Stock Modeling</h1>
          <p className="text-sm text-slate-500 mt-1">
            Dynamic Safety Stock ($SS = Z \cdot \sigma_d \cdot \sqrt{L}$), Reorder Points (ROP), EOQ, and ABC Pareto Value Classification.
          </p>
        </div>
      </div>

      {/* Control Toolbar */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Target Service Level</label>
            <div className="flex items-center space-x-1 bg-slate-100 p-1 rounded-xl">
              {[0.90, 0.95, 0.97, 0.98, 0.99].map(sl => (
                <button
                  key={sl}
                  onClick={() => setServiceLevel(sl)}
                  className={`px-3 py-1 text-xs font-semibold rounded-lg transition ${
                    serviceLevel === sl ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {(sl * 100).toFixed(0)}%
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Ordering Cost ($/order)</label>
            <input
              type="number"
              value={orderingCost}
              onChange={(e) => setOrderingCost(parseFloat(e.target.value))}
              className="w-28 p-1.5 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 font-mono"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Holding Rate (%/year)</label>
            <input
              type="number"
              step="0.01"
              value={holdingRate}
              onChange={(e) => setHoldingRate(parseFloat(e.target.value))}
              className="w-28 p-1.5 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 font-mono"
            />
          </div>
        </div>

        <button
          onClick={handleRecalculate}
          disabled={recalculating}
          className="flex items-center space-x-2 bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-xl text-xs font-semibold shadow-md shadow-blue-500/20 transition"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${recalculating ? 'animate-spin' : ''}`} />
          <span>Apply Parameters</span>
        </button>
      </div>

      {/* Financial Cost Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-xs text-slate-500 font-semibold uppercase">Holding Cost</div>
          <div className="text-xl font-bold text-slate-900 mt-1">${totalHolding.toLocaleString(undefined, { maximumFractionDigits: 0 })}</div>
          <p className="text-[10px] text-slate-400 mt-1">H = Unit Cost × {holdingRate * 100}%</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-xs text-slate-500 font-semibold uppercase">Ordering Cost</div>
          <div className="text-xl font-bold text-slate-900 mt-1">${totalOrdering.toLocaleString(undefined, { maximumFractionDigits: 0 })}</div>
          <p className="text-[10px] text-slate-400 mt-1">S = ${orderingCost} per order event</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-xs text-slate-500 font-semibold uppercase">Stockout Risk Cost</div>
          <div className="text-xl font-bold text-rose-600 mt-1">${totalStockout.toLocaleString(undefined, { maximumFractionDigits: 0 })}</div>
          <p className="text-[10px] text-slate-400 mt-1">Probabilistic margin penalty</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-xs text-slate-500 font-semibold uppercase">Total Supply Chain Cost</div>
          <div className="text-xl font-bold text-blue-600 mt-1">${totalCost.toLocaleString(undefined, { maximumFractionDigits: 0 })}</div>
          <p className="text-[10px] text-slate-400 mt-1">Total inventory expense</p>
        </div>
      </div>

      {/* ABC Pareto Curve Chart */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">ABC Pareto Analysis (Consumption Value)</h2>
            <p className="text-xs text-slate-500">Annual Consumption Value (Bars, left axis) vs. Cumulative Percentage Curve (Line, right axis)</p>
          </div>
          <div className="flex items-center space-x-2 text-xs">
            <span className="bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded font-bold">Class A: 80%</span>
            <span className="bg-blue-100 text-blue-700 px-2 py-0.5 rounded font-bold">Class B: 15%</span>
            <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-bold">Class C: 5%</span>
          </div>
        </div>

        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={paretoChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#64748b' }} />
              <YAxis yAxisId="left" tick={{ fontSize: 10, fill: '#64748b' }} />
              <YAxis yAxisId="right" orientation="right" domain={[0, 100]} tick={{ fontSize: 10, fill: '#64748b' }} unit="%" />
              <Tooltip contentStyle={{ backgroundColor: '#0f172a', border: 'none', borderRadius: '8px', color: '#fff', fontSize: '12px' }} />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar yAxisId="left" dataKey="value" name="Annual Value ($)" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              <Line yAxisId="right" type="monotone" dataKey="cumulative" name="Cumulative %" stroke="#ef4444" strokeWidth={2.5} dot />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Recommendations Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">Inventory Parameters & Recommendations Matrix</h2>
          <span className="text-xs text-slate-500">{recs.length} Location-SKU pairs</span>
        </div>
        <div className="overflow-x-auto max-h-[500px]">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold sticky top-0 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-3">SKU</th>
                <th className="py-2.5 px-3">Facility</th>
                <th className="py-2.5 px-3 text-right">Current Stock</th>
                <th className="py-2.5 px-3 text-right">Forecast Dem.</th>
                <th className="py-2.5 px-3 text-right">Lead Time</th>
                <th className="py-2.5 px-3 text-right">Safety Stock</th>
                <th className="py-2.5 px-3 text-right">ROP</th>
                <th className="py-2.5 px-3 text-right">EOQ</th>
                <th className="py-2.5 px-3 text-right">Order Needed</th>
                <th className="py-2.5 px-3 text-center">Stockout Risk</th>
                <th className="py-2.5 px-3 text-right">Excess Qty</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recs.map((r, idx) => (
                <tr key={idx} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-3 font-mono font-bold text-blue-600">{r.product_id}</td>
                  <td className="py-2.5 px-3 font-medium text-slate-800">{r.warehouse_id}</td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">{r.current_inventory}</td>
                  <td className="py-2.5 px-3 text-right font-mono text-slate-600">{r.predicted_demand} u/d</td>
                  <td className="py-2.5 px-3 text-right font-mono text-slate-600">{r.lead_time}d</td>
                  <td className="py-2.5 px-3 text-right font-mono font-semibold text-indigo-600">{r.safety_stock}</td>
                  <td className="py-2.5 px-3 text-right font-mono font-semibold text-rose-600">{r.reorder_point}</td>
                  <td className="py-2.5 px-3 text-right font-mono text-slate-700">{r.eoq}</td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold text-blue-600">
                    {r.recommended_order_quantity > 0 ? `${r.recommended_order_quantity} u` : '—'}
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    <StatusBadge status={r.stockout_risk} />
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-amber-600 font-medium">
                    {r.excess_inventory > 0 ? `${r.excess_inventory} u` : '0'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
