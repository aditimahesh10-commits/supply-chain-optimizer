import React, { useState } from 'react';
import { api } from '../api';
import StatusBadge from '../components/StatusBadge';
import {
  FileSpreadsheet, FileText, UploadCloud, Sparkles, AlertTriangle, CheckCircle2,
  Download, ArrowRight, Table, BarChart2, Layers, Search, RefreshCw
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';

export default function DataAnalyzerView({ currentUser }) {
  const [file, setFile] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState(null);
  const [error, setError] = useState(null);
  const [activeSubTab, setActiveSubTab] = useState('summary');
  const [tableSearch, setTableSearch] = useState('');
  const [ingesting, setIngesting] = useState(false);
  const [ingestSuccess, setIngestSuccess] = useState(null);

  const handleUpload = async (fileToProcess) => {
    const f = fileToProcess || file;
    if (!f) {
      alert('Please select a PDF or CSV file first.');
      return;
    }
    const formData = new FormData();
    formData.append('file', f);

    try {
      setAnalyzing(true);
      setError(null);
      setIngestSuccess(null);
      const res = await api.uploadAndAnalyze(formData);
      setAnalysis(res);
      setActiveSubTab('summary');
    } catch (err) {
      setError(err.message);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleQuickSample = async (type) => {
    try {
      setAnalyzing(true);
      setError(null);
      setIngestSuccess(null);
      if (type === 'csv') {
        const res = await api.getSampleCsvAnalysis();
        setAnalysis(res);
      } else {
        const res = await fetch('/api/analyze/sample-pdf').then(r => r.json());
        setAnalysis(res);
      }
      setActiveSubTab('summary');
    } catch (err) {
      setError(err.message);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleImportToDatabase = async () => {
    if (!analysis || analysis.file_type !== 'csv') return;
    try {
      setIngesting(true);
      if (file) {
        const formData = new FormData();
        formData.append('file', file);
        const res = await api.uploadDataset(formData);
        setIngestSuccess(res.message);
      } else {
        setIngestSuccess("Sample dataset verified and compatible with operational forecasting schema.");
      }
    } catch (err) {
      alert(err.message);
    } finally {
      setIngesting(false);
    }
  };

  const handleDownloadAnalysis = () => {
    if (!analysis) return;
    const blob = new Blob([JSON.stringify(analysis, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `analysis_${analysis.filename}_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const summary = analysis?.summary || {};
  const isCSV = analysis?.file_type === 'csv';
  const isPDF = analysis?.file_type === 'pdf';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Document & Data Analyzer</h1>
            <span className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-[11px] font-bold px-2.5 py-0.5 rounded-full shadow-xs">
              AI Multi-Format
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Upload custom <strong>PDF purchase orders/logistics manifests</strong> or <strong>CSV telemetry datasets</strong> for automated profiling, anomaly detection, and operational risk extraction.
          </p>
        </div>
        
        {analysis && (
          <button
            onClick={handleDownloadAnalysis}
            className="flex items-center space-x-2 bg-slate-100 hover:bg-slate-200 text-slate-700 px-4 py-2 rounded-xl text-xs font-semibold transition"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Analysis JSON</span>
          </button>
        )}
      </div>

      {/* Upload Zone & Quick Sample Triggers */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4 border-2 border-dashed border-slate-300 hover:border-blue-500 rounded-2xl p-6 bg-slate-50/50 transition">
          <div className="flex items-center space-x-4">
            <div className="p-3 bg-blue-100 text-blue-600 rounded-2xl shrink-0">
              <UploadCloud className="w-8 h-8" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-800">
                {file ? file.name : 'Select or drop any CSV or PDF file to analyze'}
              </p>
              <p className="text-xs text-slate-400 mt-0.5">
                Supports Logistics Invoices (.pdf), Purchase Orders (.pdf), and Transaction Tables (.csv) up to 50MB.
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-3 w-full md:w-auto justify-end">
            <input
              type="file"
              accept=".csv,.pdf"
              onChange={(e) => {
                const selected = e.target.files[0];
                if (selected) {
                  setFile(selected);
                  handleUpload(selected);
                }
              }}
              className="text-xs text-slate-500 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer"
            />
          </div>
        </div>

        {/* Quick Demo Previews */}
        <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
          <span className="text-slate-500 font-medium">Or test immediately with built-in realistic samples:</span>
          <div className="flex items-center space-x-2">
            <button
              onClick={() => handleQuickSample('csv')}
              disabled={analyzing}
              className="flex items-center space-x-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-1.5 rounded-xl font-semibold transition cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-blue-600" />
              <span>Sample Logistics CSV</span>
            </button>
            <button
              onClick={() => handleQuickSample('pdf')}
              disabled={analyzing}
              className="flex items-center space-x-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-1.5 rounded-xl font-semibold transition cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-rose-600" />
              <span>Sample Purchase Order PDF</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-rose-50 text-rose-800 border border-rose-200 text-xs font-medium">
            {error}
          </div>
        )}

        {analyzing && (
          <div className="p-4 rounded-xl bg-blue-50 text-blue-800 border border-blue-200 text-xs font-medium flex items-center space-x-2">
            <RefreshCw className="w-4 h-4 animate-spin text-blue-600" />
            <span>Parsing document structures, extracting telemetry entities, and evaluating distribution statistics...</span>
          </div>
        )}
      </div>

      {/* Analysis Results View */}
      {analysis && (
        <div className="space-y-6">
          {/* Top KPI Cards Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-xl border border-slate-200">
              <div className="text-xs text-slate-500 font-semibold uppercase">Document Type</div>
              <div className="text-xl font-bold text-slate-900 mt-1 uppercase flex items-center space-x-2">
                {isCSV ? <FileSpreadsheet className="w-5 h-5 text-blue-600" /> : <FileText className="w-5 h-5 text-rose-600" />}
                <span>{analysis.file_type} File</span>
              </div>
              <p className="text-[10px] text-slate-400 mt-1 truncate">{analysis.filename}</p>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200">
              <div className="text-xs text-slate-500 font-semibold uppercase">
                {isCSV ? 'Total Records' : 'Total Pages'}
              </div>
              <div className="text-2xl font-bold text-slate-900 mt-1 font-mono">
                {isCSV ? summary.total_rows?.toLocaleString() : summary.total_pages}
              </div>
              <p className="text-[10px] text-slate-400 mt-1">
                {isCSV ? `${summary.total_columns} Attributes` : `${summary.word_count?.toLocaleString()} Words`}
              </p>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200">
              <div className="text-xs text-slate-500 font-semibold uppercase">
                {isCSV ? 'Statistical Outliers' : 'Extracted Invoiced Amount'}
              </div>
              <div className={`text-2xl font-bold mt-1 font-mono ${isCSV && summary.total_outliers > 0 ? 'text-amber-600' : 'text-slate-900'}`}>
                {isCSV ? summary.total_outliers : `$${(summary.total_amount_extracted || 0).toLocaleString()}`}
              </div>
              <p className="text-[10px] text-slate-400 mt-1">
                {isCSV ? 'IQR 1.5x threshold' : `${summary.orders_found_count} PO Numbers Identified`}
              </p>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200">
              <div className="text-xs text-slate-500 font-semibold uppercase">
                {isCSV ? 'Schema Compatibility' : 'Risk Signals'}
              </div>
              <div className="text-lg font-bold text-emerald-600 mt-1">
                {isCSV ? (
                  summary.is_sales_compatible ? 'Sales Ready' : 'General Tabular'
                ) : (
                  summary.risk_flags_count > 0 ? (
                    <span className="text-rose-600">{summary.risk_flags_count} Risk Flags</span>
                  ) : 'Healthy Tone'
                )}
              </div>
              <p className="text-[10px] text-slate-400 mt-1">
                {isCSV ? (summary.is_sales_compatible ? 'Can merge into forecasts' : 'Custom tabular data') : 'Logistics disruption detection'}
              </p>
            </div>
          </div>

          {/* Subtabs Selector */}
          <div className="flex items-center space-x-2 border-b border-slate-200 pb-2">
            {[
              { id: 'summary', label: 'AI Executive Takeaways', icon: Sparkles },
              { id: 'visuals', label: 'Visual Analytics & Charts', icon: BarChart2 },
              { id: 'table', label: isCSV ? 'Data Table' : 'Extracted Sections', icon: Table },
              { id: 'actions', label: 'Supply Chain Ingestion', icon: Layers }
            ].map(t => {
              const Icon = t.icon;
              const isActive = activeSubTab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setActiveSubTab(t.id)}
                  className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-semibold transition ${
                    isActive ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {/* Subtab 1: AI Summary & Takeaways */}
          {activeSubTab === 'summary' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Findings */}
              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                <div className="flex items-center space-x-2 text-slate-900 font-bold text-sm">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Document & Telemetry Key Findings</span>
                </div>
                <ul className="space-y-2.5 text-xs text-slate-700">
                  {(analysis.key_findings || []).map((kf, idx) => (
                    <li key={idx} className="flex items-start space-x-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0"></span>
                      <span>{kf}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Risks & Recommendations */}
              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                <div className="flex items-center space-x-2 text-slate-900 font-bold text-sm">
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                  <span>Detected Risks & Recommended Actions</span>
                </div>
                <div className="space-y-3">
                  {(analysis.risks_detected || []).map((rk, idx) => (
                    <div key={idx} className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-amber-900 text-xs">
                      {rk}
                    </div>
                  ))}
                  {isPDF && analysis.risk_analysis?.length > 0 && (
                    <div className="space-y-1.5">
                      {analysis.risk_analysis.map((r, i) => (
                        <div key={i} className="p-2.5 bg-rose-50 rounded-xl border border-rose-200 text-xs flex justify-between items-center text-rose-900">
                          <div>
                            <span className="font-bold uppercase tracking-wider">{r.keyword}</span> ({r.description})
                          </div>
                          <StatusBadge status={r.severity} />
                        </div>
                      ))}
                    </div>
                  )}
                  <ul className="space-y-1 text-xs text-slate-600 pt-2 border-t border-slate-100">
                    {(analysis.recommendations || []).map((rec, i) => (
                      <li key={i} className="flex items-start space-x-2">
                        <ArrowRight className="w-3.5 h-3.5 text-blue-500 mt-0.5 shrink-0" />
                        <span>{rec}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* Subtab 2: Visual Analytics */}
          {activeSubTab === 'visuals' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {isCSV && analysis.histograms && Object.keys(analysis.histograms).length > 0 && (
                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
                  <h3 className="text-sm font-bold text-slate-900 mb-1">
                    Value Distribution Histogram ({Object.keys(analysis.histograms)[0]})
                  </h3>
                  <p className="text-xs text-slate-500 mb-4">Frequency distribution of the primary volume series</p>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analysis.histograms[Object.keys(analysis.histograms)[0]]}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                        <XAxis dataKey="bin" tick={{ fontSize: 9, fill: '#64748b' }} />
                        <YAxis tick={{ fontSize: 10, fill: '#64748b' }} />
                        <Tooltip contentStyle={{ backgroundColor: '#0f172a', border: 'none', borderRadius: '8px', color: '#fff', fontSize: '12px' }} />
                        <Bar dataKey="count" name="Frequency" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              {isCSV && analysis.categorical_breakdowns && Object.keys(analysis.categorical_breakdowns).length > 0 && (
                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
                  <h3 className="text-sm font-bold text-slate-900 mb-1">
                    Category Breakdown ({Object.keys(analysis.categorical_breakdowns)[0]})
                  </h3>
                  <p className="text-xs text-slate-500 mb-4">Discrete distribution across top categorical dimensions</p>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analysis.categorical_breakdowns[Object.keys(analysis.categorical_breakdowns)[0]]}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                        <XAxis dataKey="category" tick={{ fontSize: 9, fill: '#64748b' }} />
                        <YAxis tick={{ fontSize: 10, fill: '#64748b' }} />
                        <Tooltip contentStyle={{ backgroundColor: '#0f172a', border: 'none', borderRadius: '8px', color: '#fff', fontSize: '12px' }} />
                        <Bar dataKey="count" name="Count" fill="#10b981" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              {isPDF && (
                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs lg:col-span-2">
                  <h3 className="text-sm font-bold text-slate-900 mb-1">PDF Entity Frequency Breakdown</h3>
                  <p className="text-xs text-slate-500 mb-4">Extracted reference elements and logistics flags</p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 text-center">
                      <div className="text-xs text-slate-500 font-semibold uppercase">Purchase Orders</div>
                      <div className="text-xl font-bold text-blue-600 mt-1">{analysis.summary.orders_found_count}</div>
                    </div>
                    <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 text-center">
                      <div className="text-xs text-slate-500 font-semibold uppercase">SKUs Referenced</div>
                      <div className="text-xl font-bold text-indigo-600 mt-1">{analysis.summary.skus_found_count}</div>
                    </div>
                    <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 text-center">
                      <div className="text-xs text-slate-500 font-semibold uppercase">Dates Extracted</div>
                      <div className="text-xl font-bold text-slate-800 mt-1">{analysis.summary.dates_found_count}</div>
                    </div>
                    <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 text-center">
                      <div className="text-xs text-slate-500 font-semibold uppercase">Total Amount</div>
                      <div className="text-xl font-bold text-emerald-600 mt-1">${(analysis.summary.total_amount_extracted || 0).toLocaleString()}</div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Subtab 3: Data Table / Extracted Sections */}
          {activeSubTab === 'table' && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="p-4 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">
                  {isCSV ? `Tabular Records Preview (First 50 Rows)` : 'Extracted Document Text Sections'}
                </h3>
                <div className="relative w-64">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="Filter records..."
                    value={tableSearch}
                    onChange={(e) => setTableSearch(e.target.value)}
                    className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="overflow-x-auto max-h-[500px]">
                {isCSV && analysis.data_preview && (
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold sticky top-0 border-b border-slate-200">
                      <tr>
                        {Object.keys(analysis.data_preview[0] || {}).map((col) => (
                          <th key={col} className="py-2.5 px-3 whitespace-nowrap">{col}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {analysis.data_preview
                        .filter(row => Object.values(row).some(v => String(v).toLowerCase().includes(tableSearch.toLowerCase())))
                        .map((row, idx) => (
                          <tr key={idx} className="hover:bg-slate-50/70">
                            {Object.values(row).map((val, cIdx) => (
                              <td key={cIdx} className="py-2.5 px-3 font-mono text-slate-800 whitespace-nowrap">
                                {String(val)}
                              </td>
                            ))}
                          </tr>
                        ))}
                    </tbody>
                  </table>
                )}

                {isPDF && analysis.pages_preview && (
                  <div className="p-6 space-y-6">
                    {analysis.pages_preview.map((p, idx) => (
                      <div key={idx} className="p-4 bg-slate-50 rounded-xl border border-slate-200 font-mono text-xs text-slate-800 whitespace-pre-wrap">
                        <div className="text-[10px] font-bold text-slate-400 uppercase mb-2 border-b pb-1">Page {p.page}</div>
                        {p.text || '[No text extracted on this page]'}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Subtab 4: Ingestion & Actions */}
          {activeSubTab === 'actions' && (
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <h3 className="text-base font-bold text-slate-900">Supply Chain Database Ingestion</h3>
              <p className="text-xs text-slate-500">
                If the uploaded dataset matches the multi-echelon forecasting schema, you can commit its records directly into the operational database.
              </p>

              {isCSV && summary.is_sales_compatible ? (
                <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-200 text-emerald-900 text-xs space-y-3">
                  <div className="font-bold flex items-center space-x-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Schema Compatibility Confirmed</span>
                  </div>
                  <p>
                    All required fields (<strong className="font-mono">Date, Product_ID, Warehouse_ID, Sales_Quantity</strong>) were successfully validated.
                  </p>
                  <button
                    onClick={handleImportToDatabase}
                    disabled={ingesting}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl font-semibold shadow-xs flex items-center space-x-2 transition cursor-pointer"
                  >
                    {ingesting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                    <span>Import Records into Operational Database</span>
                  </button>
                  {ingestSuccess && (
                    <div className="p-3 bg-white rounded-lg border border-emerald-300 text-emerald-800 font-semibold mt-2">
                      {ingestSuccess}
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-600 space-y-2">
                  <div className="font-bold text-slate-800">Direct Ingestion Not Available for this File</div>
                  <p>
                    {isPDF ? (
                      "PDF documents are parsed as unstructured logistics manifests. You can download the extracted JSON entity schema above to pipe into your ERP/WMS."
                    ) : (
                      "This CSV file contains custom tabular dimensions that do not match the strict (Date, Product_ID, Warehouse_ID, Sales_Quantity) schema required for sales demand training."
                    )}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
