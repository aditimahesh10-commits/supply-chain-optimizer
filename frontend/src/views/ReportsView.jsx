import React, { useState, useEffect } from 'react';
import { api } from '../api';
import { FileText, Download, Printer, CheckCircle } from 'lucide-react';

export default function ReportsView() {
  const [reportType, setReportType] = useState('executive');
  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadReport = async () => {
    try {
      setLoading(true);
      const res = await api.getReports(reportType);
      setReportData(res);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport();
  }, [reportType]);

  const handlePrint = () => {
    window.print();
  };

  const handleExportCSV = () => {
    if (!reportData?.recommendations_sample) return;
    const headers = ['Product_ID', 'Warehouse_ID', 'Current_Stock', 'Forecast_Demand', 'Safety_Stock', 'ROP', 'Recommended_Order', 'Stockout_Risk', 'Total_Cost'];
    const rows = reportData.recommendations_sample.map(r => [
      r.product_id,
      r.warehouse_id,
      r.current_inventory,
      r.predicted_demand,
      r.safety_stock,
      r.reorder_point,
      r.recommended_order_quantity,
      r.stockout_risk,
      r.total_cost
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `supply_chain_report_${reportType}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const kpis = reportData?.kpis || {};
  const recs = reportData?.recommendations_sample || [];

  return (
    <div className="space-y-6">
      {/* Controls Bar */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Enterprise Analytics Reports</h1>
          <p className="text-sm text-slate-500 mt-1">
            Generate printable operational audits and download structured CSV records.
          </p>
        </div>
        <div className="flex items-center space-x-3">
          <select
            value={reportType}
            onChange={(e) => setReportType(e.target.value)}
            className="text-xs border border-slate-200 rounded-xl px-3 py-2 bg-white text-slate-700 font-semibold"
          >
            <option value="executive">Executive Summary Report</option>
            <option value="demand">Demand Forecast Report</option>
            <option value="inventory">Inventory Optimization Report</option>
            <option value="stockout">Stockout Risk Report</option>
            <option value="replenishment">Multi-Echelon Replenishment Report</option>
            <option value="model">Model Performance Report</option>
          </select>
          <button
            onClick={handleExportCSV}
            className="flex items-center space-x-2 bg-slate-100 hover:bg-slate-200 text-slate-700 px-3.5 py-2 rounded-xl text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            onClick={handlePrint}
            className="flex items-center space-x-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-xl text-xs font-semibold shadow-md shadow-blue-500/20"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print / PDF</span>
          </button>
        </div>
      </div>

      {/* Rendered Printable Report Container */}
      <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-xs space-y-6">
        {/* Report Header */}
        <div className="border-b border-slate-200 pb-5 flex justify-between items-start">
          <div>
            <div className="text-xs uppercase font-bold tracking-wider text-blue-600">LogiPulse AI Supply Chain Analytics</div>
            <h2 className="text-2xl font-bold text-slate-900 mt-1 capitalize">{reportType.replace('_', ' ')} Report</h2>
            <p className="text-xs text-slate-500 mt-0.5">Report Date: {reportData?.generated_at}</p>
          </div>
          <div className="text-right text-xs text-slate-500">
            <div className="font-semibold text-slate-700">Project: Final-Year Major Academic Project</div>
            <div>Model: XGBoost Regression v3.4</div>
          </div>
        </div>

        {/* Executive Summary Metrics Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100">
            <div className="text-[11px] text-slate-500 font-semibold uppercase">Total Catalog SKUs</div>
            <div className="text-lg font-bold text-slate-900 mt-1">{kpis.total_products} Products</div>
          </div>
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100">
            <div className="text-[11px] text-slate-500 font-semibold uppercase">Total Stock On-Hand</div>
            <div className="text-lg font-bold text-slate-900 mt-1">{(kpis.total_inventory || 0).toLocaleString()} Units</div>
          </div>
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100">
            <div className="text-[11px] text-slate-500 font-semibold uppercase">Daily Forecast Demand</div>
            <div className="text-lg font-bold text-blue-600 mt-1">{kpis.forecasted_daily_demand} u/d</div>
          </div>
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100">
            <div className="text-[11px] text-slate-500 font-semibold uppercase">Total Supply Chain Cost</div>
            <div className="text-lg font-bold text-slate-900 mt-1">${(kpis.total_supply_chain_cost || 0).toLocaleString()}</div>
          </div>
        </div>

        {/* Analytical Recommendations Summary */}
        <div className="p-4 bg-blue-50/60 border border-blue-100 rounded-xl text-xs text-blue-900 space-y-1.5">
          <div className="font-bold flex items-center space-x-1.5">
            <CheckCircle className="w-4 h-4 text-blue-600" />
            <span>Key Executive Optimization Findings</span>
          </div>
          <p>
            • {kpis.high_stockout_risk_items} product-location pairs exhibit immediate stockout vulnerability and require prioritized upstream fulfillment.<br />
            • A cumulative recommended replenishment volume of <strong>{(kpis.recommended_order_units || 0).toLocaleString()} units</strong> is scheduled across echelons.<br />
            • Excess inventory of ${kpis.excess_inventory_value?.toLocaleString()} has been isolated at secondary depots, enabling cross-dock rebalancing without additional procurement cost.
          </p>
        </div>

        {/* Detailed Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-3">SKU</th>
                <th className="py-2.5 px-3">Facility</th>
                <th className="py-2.5 px-3 text-right">Stock</th>
                <th className="py-2.5 px-3 text-right">Daily Demand</th>
                <th className="py-2.5 px-3 text-right">Safety Stock</th>
                <th className="py-2.5 px-3 text-right">ROP</th>
                <th className="py-2.5 px-3 text-right">Order Needed</th>
                <th className="py-2.5 px-3 text-center">Risk</th>
                <th className="py-2.5 px-3 text-right">Total Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recs.slice(0, 20).map((r, i) => (
                <tr key={i} className="hover:bg-slate-50/60">
                  <td className="py-2.5 px-3 font-mono font-bold text-blue-600">{r.product_id}</td>
                  <td className="py-2.5 px-3 text-slate-800">{r.warehouse_id}</td>
                  <td className="py-2.5 px-3 text-right font-mono font-semibold">{r.current_inventory}</td>
                  <td className="py-2.5 px-3 text-right font-mono text-slate-600">{r.predicted_demand} u/d</td>
                  <td className="py-2.5 px-3 text-right font-mono text-indigo-600">{r.safety_stock}</td>
                  <td className="py-2.5 px-3 text-right font-mono text-rose-600">{r.reorder_point}</td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">{r.recommended_order_quantity}</td>
                  <td className="py-2.5 px-3 text-center font-semibold">
                    <span className={`px-2 py-0.5 rounded text-[10px] ${
                      r.stockout_risk === 'High' ? 'bg-rose-100 text-rose-700' :
                      r.stockout_risk === 'Medium' ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'
                    }`}>
                      {r.stockout_risk}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-800">${r.total_cost}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
