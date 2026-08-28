import React, { useState, useEffect } from 'react';
import { api } from '../api';
import { TrendingUp, Download, Calendar, Layers, Info, Sparkles, Filter } from 'lucide-react';
import {
  ComposedChart, Line, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts';

export default function DemandForecastingView() {
  const [products, setProducts] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState('all');
  const [selectedWarehouse, setSelectedWarehouse] = useState('all');
  const [horizon, setHorizon] = useState(30);
  const [forecastData, setForecastData] = useState(null);
  const [explainData, setExplainData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadFilters() {
      try {
        const [prods, whs] = await Promise.all([api.getProducts(), api.getWarehouses()]);
        setProducts(prods);
        setWarehouses(whs);
      } catch (err) {
        console.error(err);
      }
    }
    loadFilters();
  }, []);

  const loadForecast = async () => {
    try {
      setLoading(true);
      const res = await api.getForecast(selectedProduct, selectedWarehouse, horizon);
      setForecastData(res);

      const pid = selectedProduct !== 'all' ? selectedProduct : 'P101';
      const wid = selectedWarehouse !== 'all' ? selectedWarehouse : 'RW-EAST';
      const exp = await api.getExplainability(pid, wid);
      setExplainData(exp);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadForecast();
  }, [selectedProduct, selectedWarehouse, horizon]);

  const handleExportCSV = () => {
    if (!forecastData?.timeseries) return;
    const headers = ['Date', 'Historical_Demand', 'Predicted_Demand', 'Lower_Bound_95', 'Upper_Bound_95'];
    const rows = forecastData.timeseries.map(r => [
      r.date,
      r.historical_demand ?? '',
      r.predicted_demand ?? '',
      r.lower_bound ?? '',
      r.upper_bound ?? ''
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `demand_forecast_${selectedProduct}_${selectedWarehouse}_${horizon}d.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const summary = forecastData?.summary || {};
  const timeseries = forecastData?.timeseries || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">AI Demand Forecasting (XGBoost)</h1>
          <p className="text-sm text-slate-500 mt-1">
            Autoregressive time-series inference with lag, rolling, calendar, and promotional features with 95% confidence intervals.
          </p>
        </div>
        <button
          onClick={handleExportCSV}
          className="flex items-center space-x-2 bg-slate-100 hover:bg-slate-200 text-slate-700 px-4 py-2 rounded-xl text-xs font-semibold transition"
        >
          <Download className="w-4 h-4" />
          <span>Export Forecast CSV</span>
        </button>
      </div>

      {/* Control Strip */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Product SKU</label>
            <select
              value={selectedProduct}
              onChange={(e) => setSelectedProduct(e.target.value)}
              className="text-xs border border-slate-200 rounded-xl px-3 py-2 bg-white text-slate-700 focus:ring-2 focus:ring-blue-500 font-medium"
            >
              <option value="all">All Products (Network Aggregate)</option>
              {products.map(p => (
                <option key={p.product_id} value={p.product_id}>{p.product_id} - {p.product_name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Facility / Echelon</label>
            <select
              value={selectedWarehouse}
              onChange={(e) => setSelectedWarehouse(e.target.value)}
              className="text-xs border border-slate-200 rounded-xl px-3 py-2 bg-white text-slate-700 focus:ring-2 focus:ring-blue-500 font-medium"
            >
              <option value="all">All Facilities</option>
              {warehouses.map(w => (
                <option key={w.warehouse_id} value={w.warehouse_id}>{w.warehouse_id} ({w.echelon_level})</option>
              ))}
            </select>
          </div>
        </div>

        {/* Horizon Buttons */}
        <div>
          <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Forecast Horizon</label>
          <div className="flex items-center space-x-1.5 bg-slate-100 p-1 rounded-xl">
            {[7, 14, 30, 60, 90].map((h) => (
              <button
                key={h}
                onClick={() => setHorizon(h)}
                className={`px-3 py-1 text-xs font-semibold rounded-lg transition ${
                  horizon === h ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {h} Days
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-xs text-slate-500 font-semibold uppercase">Avg Daily Forecast</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">{summary.average_predicted_demand || 0} <span className="text-xs text-slate-400 font-normal">units/day</span></div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-xs text-slate-500 font-semibold uppercase">Peak Expected Demand</div>
          <div className="text-2xl font-bold text-emerald-600 mt-1">{summary.maximum_predicted_demand || 0} <span className="text-xs text-slate-400 font-normal">units</span></div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-xs text-slate-500 font-semibold uppercase">Minimum Projected</div>
          <div className="text-2xl font-bold text-slate-800 mt-1">{summary.minimum_predicted_demand || 0} <span className="text-xs text-slate-400 font-normal">units</span></div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-xs text-slate-500 font-semibold uppercase">Total Horizon Units</div>
          <div className="text-2xl font-bold text-blue-600 mt-1">{(summary.total_predicted_units || 0).toLocaleString()} <span className="text-xs text-slate-400 font-normal">units</span></div>
        </div>
      </div>

      {/* Main Forecast Chart with Confidence Intervals */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">Forward Demand Forecast with 95% Confidence Band</h2>
            <p className="text-xs text-slate-500">Historical observations (blue) transitioning into forward predictions (green) with residual variance intervals</p>
          </div>
          <span className="text-xs bg-emerald-50 text-emerald-700 px-3 py-1 rounded-full font-medium">
            XGBoost Horizon: {horizon} Days
          </span>
        </div>

        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={timeseries}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#64748b' }} tickFormatter={(d) => d.slice(5)} />
              <YAxis tick={{ fontSize: 10, fill: '#64748b' }} />
              <Tooltip contentStyle={{ backgroundColor: '#0f172a', border: 'none', borderRadius: '8px', color: '#fff', fontSize: '12px' }} />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              
              {/* Confidence Band: Upper bound down to lower bound */}
              <Area dataKey="upper_bound" name="95% Upper Bound" fill="#a7f3d0" stroke="none" fillOpacity={0.4} />
              <Area dataKey="lower_bound" name="95% Lower Bound" fill="#ffffff" stroke="none" fillOpacity={1} />
              
              <Line type="monotone" dataKey="historical_demand" name="Actual Historical Sales" stroke="#3b82f6" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="predicted_demand" name="XGBoost Predicted Demand" stroke="#10b981" strokeWidth={2.5} dot={false} strokeDasharray="3 3" />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Explainability Breakdown */}
      {explainData && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center space-x-2 mb-2">
            <Sparkles className="w-5 h-5 text-indigo-600" />
            <h2 className="text-base font-bold text-slate-900">AI Model Explainability Drivers</h2>
          </div>
          <p className="text-xs text-slate-500 mb-4">
            Component decomposition of factors influencing current predictions for SKU <span className="font-mono font-bold text-slate-700">{explainData.product_id}</span> at <span className="font-mono font-bold text-slate-700">{explainData.warehouse_id}</span>.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {(explainData.factors || []).map((f, i) => (
              <div key={i} className="p-4 rounded-xl border border-slate-100 bg-slate-50/60">
                <div className="flex justify-between items-center mb-1">
                  <span className="text-xs font-bold text-slate-800">{f.factor}</span>
                  <span className={`text-xs font-mono font-bold px-2 py-0.5 rounded ${
                    f.contribution >= 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                  }`}>
                    {f.contribution >= 0 ? `+${f.contribution}` : f.contribution} u
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 mt-1">{f.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
