import React, { useState, useEffect } from 'react';
import { api } from '../api';
import StatusBadge from '../components/StatusBadge';
import {
  FileSpreadsheet, FileText, UploadCloud, Sparkles, AlertTriangle, CheckCircle2,
  Download, ArrowRight, Table, BarChart2, Layers, Search, RefreshCw, HardDrive, Trash2, Check, Eye,
  Bot, Send, MessageSquare, Key
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';

export default function DataAnalyzerView({ currentUser }) {
  const [mainView, setMainView] = useState('analyzer'); // 'analyzer' | 'copilot' | 'storage'
  const [file, setFile] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState(null);
  const [error, setError] = useState(null);
  const [activeSubTab, setActiveSubTab] = useState('summary');
  const [tableSearch, setTableSearch] = useState('');
  const [ingesting, setIngesting] = useState(false);
  const [ingestSuccess, setIngestSuccess] = useState(null);
  const [autoRetrain, setAutoRetrain] = useState(true);

  // AI Copilot State
  const [copilotQuery, setCopilotQuery] = useState('');
  const [copilotLoading, setCopilotLoading] = useState(false);
  const [copilotResult, setCopilotResult] = useState(null);

  const handleAskCopilot = async (overridePrompt) => {
    const q = overridePrompt || copilotQuery;
    if (!q || !q.trim()) return;
    try {
      setCopilotLoading(true);
      const res = await api.askAiCopilot(q);
      setCopilotResult(res);
      if (!overridePrompt) setCopilotQuery('');
    } catch (err) {
      alert(err.message || 'Failed to query AI Copilot');
    } finally {
      setCopilotLoading(false);
    }
  };

  // Storage Repository State
  const [storageFiles, setStorageFiles] = useState([]);
  const [loadingStorage, setLoadingStorage] = useState(false);
  const [storageSearch, setStorageSearch] = useState('');

  const loadStorage = async () => {
    try {
      setLoadingStorage(true);
      const files = await api.getStorageFiles();
      setStorageFiles(files || []);
    } catch (err) {
      console.error("Failed to load storage files:", err);
    } finally {
      setLoadingStorage(false);
    }
  };

  useEffect(() => {
    loadStorage();
  }, []);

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
      await loadStorage(); // Refresh storage files list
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
        const res = await api.getSamplePdfAnalysis();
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
        const res = await api.uploadDataset(formData, autoRetrain);
        const retrainMsg = res.pipeline_retrained
          ? " XGBoost demand forecasts, safety stocks, and cascading replenishment were automatically synchronized."
          : "";
        setIngestSuccess(res.message + retrainMsg);
        await loadStorage();
      } else {
        setIngestSuccess("Sample dataset verified and compatible with operational forecasting schema.");
      }
    } catch (err) {
      alert(err.message);
    } finally {
      setIngesting(false);
    }
  };

  const handleDeleteStorage = async (fileId, name) => {
    if (!confirm(`Are you sure you want to delete '${name}' from persistent storage?`)) return;
    try {
      await api.deleteStorageFile(fileId);
      await loadStorage();
    } catch (err) {
      alert(`Delete failed: ${err.message}`);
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

  const filteredStorageFiles = storageFiles.filter(f =>
    f.filename.toLowerCase().includes(storageSearch.toLowerCase()) ||
    (f.file_type && f.file_type.toLowerCase().includes(storageSearch.toLowerCase()))
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Document & Data Analyzer</h1>
            <span className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-[11px] font-bold px-2.5 py-0.5 rounded-full shadow-xs">
              AI Multi-Format & Storage
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Parse unstructured <strong>PDF purchase orders/bills of lading</strong> or custom <strong>CSV telemetry datasets</strong> with automated profiling, anomaly detection, and persistent cloud/local storage.
          </p>
        </div>
        
        <div className="flex items-center space-x-2">
          {analysis && mainView === 'analyzer' && (
            <button
              onClick={handleDownloadAnalysis}
              className="flex items-center space-x-2 bg-slate-100 hover:bg-slate-200 text-slate-700 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Analysis JSON</span>
            </button>
          )}
        </div>
      </div>

      {/* Main View Switcher */}
      <div className="flex items-center space-x-2 border-b border-slate-200 pb-2">
        <button
          onClick={() => setMainView('analyzer')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
            mainView === 'analyzer'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          <span>Document & Data Profiler</span>
        </button>

        <button
          onClick={() => setMainView('copilot')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
            mainView === 'copilot'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Bot className="w-4 h-4 text-indigo-200" />
          <span>AI Supply Chain Copilot</span>
        </button>

        <button
          onClick={() => { setMainView('storage'); loadStorage(); }}
          className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
            mainView === 'storage'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <HardDrive className="w-4 h-4" />
          <span>Storage Repository & Manifests</span>
          {storageFiles.length > 0 && (
            <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono ${
              mainView === 'storage' ? 'bg-blue-500 text-white' : 'bg-slate-200 text-slate-700'
            }`}>
              {storageFiles.length}
            </span>
          )}
        </button>
      </div>

      {/* VIEW 1: DOCUMENT & DATA PROFILER */}
      {mainView === 'analyzer' && (
        <div className="space-y-6">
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
                    Supports Logistics Invoices (.pdf), Purchase Orders (.pdf), and Transaction Tables (.csv) up to 50MB. Automatically archived into persistent storage.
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
                  className="hidden"
                  id="file-upload"
                />
                <label
                  htmlFor="file-upload"
                  className="bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer shadow-xs transition"
                >
                  Browse Files
                </label>
                <button
                  onClick={() => handleUpload()}
                  disabled={!file || analyzing}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-xl text-xs font-semibold shadow-xs flex items-center space-x-2 transition disabled:opacity-50 cursor-pointer"
                >
                  {analyzing && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  <span>{analyzing ? 'Analyzing...' : 'Analyze Document'}</span>
                </button>
              </div>
            </div>

            {/* Quick Demo Previews */}
            <div className="flex flex-wrap items-center justify-between pt-2 text-xs text-slate-500 border-t border-slate-100">
              <span className="font-semibold text-slate-600">No custom file on hand? Try pre-loaded demo telemetry:</span>
              <div className="flex items-center space-x-2 mt-2 sm:mt-0">
                <button
                  onClick={() => handleQuickSample('csv')}
                  disabled={analyzing}
                  className="flex items-center space-x-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-medium transition cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-blue-600" />
                  <span>Sample Logistics CSV</span>
                </button>
                <button
                  onClick={() => handleQuickSample('pdf')}
                  disabled={analyzing}
                  className="flex items-center space-x-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-medium transition cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-rose-600" />
                  <span>Sample Purchase Order PDF</span>
                </button>
              </div>
            </div>

            {error && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center space-x-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {analyzing && (
              <div className="p-4 bg-blue-50/70 rounded-xl border border-blue-100 text-blue-800 text-xs flex items-center space-x-3 animate-pulse">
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

              {/* Intelligence Engine Banner */}
              {analysis.powered_by && (
                <div className="p-3.5 bg-gradient-to-r from-indigo-50/80 via-blue-50/80 to-slate-50 border border-indigo-200/80 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-xs">
                  <div className="flex items-center space-x-2.5">
                    <div className="p-1.5 bg-indigo-600 text-white rounded-lg">
                      <Sparkles className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900 flex items-center space-x-2">
                        <span>Intelligence Engine:</span>
                        <span className="font-mono text-indigo-700 bg-white px-2 py-0.5 rounded-md border border-indigo-200 text-[11px]">
                          {analysis.powered_by}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {analysis.gemini_intelligence 
                          ? "Generative LLM extracted purchase orders, quantities, risks, and strategic actions."
                          : "Extracting entities with localized pattern heuristics. Add GEMINI_API_KEY in Settings to unlock deep LLM reasoning."}
                      </div>
                    </div>
                  </div>
                  {analysis.gemini_intelligence && (
                    <span className="self-start sm:self-center px-2.5 py-1 bg-emerald-100 text-emerald-800 text-[11px] font-bold rounded-full border border-emerald-200">
                      Gemini Multimodal Verified
                    </span>
                  )}
                </div>
              )}

              {/* Subtabs Selector */}
              <div className="flex items-center space-x-2 border-b border-slate-200 pb-2">
                {[
                  { id: 'summary', label: 'AI Executive Takeaways', icon: Sparkles },
                  { id: 'visuals', label: 'Visual Analytics & Charts', icon: BarChart2 },
                  { id: 'table', label: isCSV ? 'Data Table' : 'Extracted Sections', icon: Table },
                  { id: 'actions', label: 'Supply Chain Ingestion', icon: Layers }
                ].map(t => {
                  const Icon = t.icon;
                  return (
                    <button
                      key={t.id}
                      onClick={() => setActiveSubTab(t.id)}
                      className={`flex items-center space-x-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                        activeSubTab === t.id ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Subtab 1: AI Executive Takeaways */}
              {activeSubTab === 'summary' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                    <h3 className="text-base font-bold text-slate-900 flex items-center space-x-2">
                      <Sparkles className="w-4 h-4 text-blue-600" />
                      <span>Key Extraction Findings</span>
                    </h3>
                    <div className="space-y-2.5">
                      {(analysis.key_findings || []).map((f, idx) => (
                        <div key={idx} className="p-3 bg-slate-50 rounded-xl text-xs text-slate-700 flex items-start space-x-2 border border-slate-100">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{f}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                    <h3 className="text-base font-bold text-slate-900 flex items-center space-x-2">
                      <AlertTriangle className="w-4 h-4 text-amber-500" />
                      <span>Operational Recommendations</span>
                    </h3>
                    <div className="space-y-2.5">
                      {(analysis.recommendations || []).map((r, idx) => (
                        <div key={idx} className="p-3 bg-blue-50/50 rounded-xl text-xs text-slate-700 flex items-start space-x-2 border border-blue-100">
                          <ArrowRight className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                          <span>{r}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Subtab 2: Visual Analytics */}
              {activeSubTab === 'visuals' && (
                <div className="space-y-6">
                  {isCSV && analysis.charts?.volume_by_category && (
                    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
                      <h3 className="text-sm font-bold text-slate-900 mb-1">Volume Distribution Across Series</h3>
                      <p className="text-xs text-slate-500 mb-4">Aggregated volume metrics detected in the uploaded file</p>
                      <div className="h-64">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={analysis.charts.volume_by_category}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                            <XAxis dataKey="category" tick={{ fontSize: 10, fill: '#64748b' }} />
                            <YAxis tick={{ fontSize: 10, fill: '#64748b' }} />
                            <Tooltip contentStyle={{ backgroundColor: '#0f172a', border: 'none', borderRadius: '8px', color: '#fff', fontSize: '12px' }} />
                            <Bar dataKey="volume" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  )}

                  {isPDF && analysis.extracted_entities && (
                    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                      <h3 className="text-sm font-bold text-slate-900">Extracted Logistics Manifest Entities</h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                          <div className="text-slate-500 font-semibold mb-1">Purchase Orders</div>
                          <div className="space-y-1">
                            {analysis.extracted_entities.purchase_orders?.map((po, i) => (
                              <span key={i} className="inline-block bg-blue-100 text-blue-800 font-mono text-[11px] px-2 py-0.5 rounded mr-1 mb-1">
                                {po}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                          <div className="text-slate-500 font-semibold mb-1">Referenced SKUs</div>
                          <div className="space-y-1">
                            {analysis.extracted_entities.skus?.map((sku, i) => (
                              <span key={i} className="inline-block bg-emerald-100 text-emerald-800 font-mono text-[11px] px-2 py-0.5 rounded mr-1 mb-1">
                                {sku}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                          <div className="text-slate-500 font-semibold mb-1">Facilities / Hubs</div>
                          <div className="space-y-1">
                            {analysis.extracted_entities.facilities?.map((f, i) => (
                              <span key={i} className="inline-block bg-purple-100 text-purple-800 font-mono text-[11px] px-2 py-0.5 rounded mr-1 mb-1">
                                {f}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                          <div className="text-slate-500 font-semibold mb-1">Monetary Line Items</div>
                          <div className="space-y-1">
                            {analysis.extracted_entities.currency_amounts?.map((c, i) => (
                              <span key={i} className="inline-block bg-slate-200 text-slate-800 font-mono text-[11px] px-2 py-0.5 rounded mr-1 mb-1">
                                ${c.toLocaleString()}
                              </span>
                            ))}
                          </div>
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
                    Commit custom CSV records directly into the operational database with smart column mapping and optional pipeline retraining.
                  </p>

                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-3">
                    <label className="flex items-center space-x-2 cursor-pointer font-semibold text-slate-800">
                      <input
                        type="checkbox"
                        checked={autoRetrain}
                        onChange={(e) => setAutoRetrain(e.target.checked)}
                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4"
                      />
                      <span>Automatically Retrain XGBoost Model & Cascade Inventory Pipeline Upon Ingestion</span>
                    </label>
                    <p className="text-slate-500 text-[11px] pl-6">
                      When checked, newly ingested transactions immediately update the 90-day demand forecast, recalculate safety stock thresholds (SS = Z × σd × √LeadTime), and regenerate multi-echelon replenishment orders.
                    </p>
                  </div>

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
                          "This CSV file contains custom tabular dimensions that do not match the strict schema required for sales demand training."
                        )}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: AI SUPPLY CHAIN COPILOT */}
      {mainView === 'copilot' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div className="flex items-center space-x-3">
                <div className="p-2.5 bg-gradient-to-br from-indigo-600 to-blue-600 text-white rounded-2xl shadow-sm">
                  <Bot className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900">AI Multi-Echelon Supply Chain Copilot</h2>
                  <p className="text-xs text-slate-500">
                    Real-time generative reasoning over live database telemetry, 90-day demand forecasts, and network bottlenecks.
                  </p>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <span className="flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Gemini 2.5 Flash Connected</span>
                </span>
              </div>
            </div>

            {/* Quick Prompt Starters */}
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-2">Recommended Operational Prompts:</label>
              <div className="flex flex-wrap gap-2">
                {[
                  { label: "🔥 Critical Stockout Risks", prompt: "Identify the top stockout risks across retail outlets and recommend emergency replenishment actions." },
                  { label: "💰 Holding Cost Optimization", prompt: "Evaluate current holding costs and provide an EOQ rebalancing plan to reduce tied-up working capital." },
                  { label: "🚚 Lead Time Shock Simulation", prompt: "What happens to safety stocks and ROP if supplier lead times increase by 3 business days?" },
                  { label: "🔄 Inter-Depot Transshipment", prompt: "Which regional warehouses have excess inventory available for lateral transshipment to struggling retail stores?" }
                ].map((item, i) => (
                  <button
                    key={i}
                    onClick={() => handleAskCopilot(item.prompt)}
                    disabled={copilotLoading}
                    className="px-3 py-1.5 bg-slate-50 hover:bg-indigo-50 hover:text-indigo-700 hover:border-indigo-200 border border-slate-200 rounded-xl text-xs font-medium transition cursor-pointer text-slate-700"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Prompt Input Form */}
            <form onSubmit={(e) => { e.preventDefault(); handleAskCopilot(); }} className="space-y-3">
              <div className="relative">
                <textarea
                  rows="3"
                  placeholder="Ask the AI Copilot: e.g. 'Analyze our high-risk SKUs and suggest a multi-echelon replenishment strategy for CW-01 and RW-EAST...'"
                  value={copilotQuery}
                  onChange={(e) => setCopilotQuery(e.target.value)}
                  className="w-full p-3.5 pr-24 border border-slate-200 rounded-2xl text-xs focus:ring-2 focus:ring-blue-500 font-medium placeholder:text-slate-400"
                />
                <button
                  type="submit"
                  disabled={copilotLoading || !copilotQuery.trim()}
                  className="absolute right-3 bottom-3.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white px-4 py-2 rounded-xl text-xs font-semibold shadow-sm flex items-center space-x-1.5 transition disabled:opacity-50 cursor-pointer"
                >
                  {copilotLoading ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  <span>{copilotLoading ? 'Analyzing...' : 'Ask AI'}</span>
                </button>
              </div>
            </form>

            {/* Copilot Result Card */}
            {copilotResult && (
              <div className="p-5 bg-gradient-to-br from-slate-50 to-indigo-50/40 rounded-2xl border border-indigo-100 space-y-3 animate-fade-in">
                <div className="flex items-center justify-between border-b border-indigo-100/80 pb-2.5">
                  <div className="flex items-center space-x-2">
                    <Sparkles className="w-4 h-4 text-indigo-600" />
                    <span className="font-bold text-slate-900 text-xs">AI Operational Strategy Report</span>
                  </div>
                  <span className="text-[11px] font-mono text-indigo-700 bg-white px-2 py-0.5 rounded-md border border-indigo-200">
                    {copilotResult.powered_by || 'Google Gemini'}
                  </span>
                </div>

                <div className="text-xs text-slate-800 leading-relaxed whitespace-pre-line font-sans">
                  {copilotResult.response}
                </div>

                {copilotResult.note && (
                  <div className="text-[11px] text-slate-400 italic pt-2 border-t border-slate-200/50">
                    Note: {copilotResult.note}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* VIEW 3: STORAGE REPOSITORY & MANIFESTS */}
      {mainView === 'storage' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center space-x-2">
                  <HardDrive className="w-5 h-5 text-blue-600" />
                  <span>Persistent Document & Manifest Storage Repository</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Archived purchase orders, bills of lading, and ingested datasets stored with metadata on local disk and cloud mirror.
                </p>
              </div>

              <div className="flex items-center space-x-2">
                <div className="relative w-64">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="Search stored files..."
                    value={storageSearch}
                    onChange={(e) => setStorageSearch(e.target.value)}
                    className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <button
                  onClick={loadStorage}
                  disabled={loadingStorage}
                  className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition cursor-pointer"
                  title="Refresh storage"
                >
                  <RefreshCw className={`w-4 h-4 ${loadingStorage ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            {/* Storage Table */}
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Document Name</th>
                    <th className="py-3 px-4">File Format</th>
                    <th className="py-3 px-4 text-right">File Size</th>
                    <th className="py-3 px-4 text-right">Row Count</th>
                    <th className="py-3 px-4">Upload Timestamp</th>
                    <th className="py-3 px-4 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStorageFiles.length > 0 ? (
                    filteredStorageFiles.map((file) => (
                      <tr key={file.file_id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 flex items-center space-x-2.5">
                          {file.file_type === 'PDF' ? (
                            <FileText className="w-4 h-4 text-rose-500 shrink-0" />
                          ) : (
                            <FileSpreadsheet className="w-4 h-4 text-blue-500 shrink-0" />
                          )}
                          <span className="font-semibold text-slate-800">{file.filename}</span>
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-slate-600">{file.file_type}</td>
                        <td className="py-3 px-4 text-right font-mono text-slate-600">{file.formatted_size}</td>
                        <td className="py-3 px-4 text-right font-mono text-slate-600">
                          {file.row_count > 0 ? file.row_count.toLocaleString() : '—'}
                        </td>
                        <td className="py-3 px-4 text-slate-500 font-mono text-[11px]">{file.upload_date}</td>
                        <td className="py-3 px-4 text-center">
                          <div className="flex items-center justify-center space-x-2">
                            <a
                              href={file.download_url}
                              download
                              className="p-1.5 bg-slate-100 hover:bg-blue-50 hover:text-blue-600 text-slate-600 rounded-lg transition"
                              title="Download File"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </a>
                            <button
                              onClick={() => handleDeleteStorage(file.file_id, file.filename)}
                              className="p-1.5 bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-600 rounded-lg transition cursor-pointer"
                              title="Delete File"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="6" className="py-8 text-center text-slate-400">
                        {loadingStorage ? 'Loading storage files...' : 'No files found in storage repository. Upload custom documents above to populate.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-[11px] text-slate-500 flex items-center justify-between">
              <span>Repository Location: <code className="font-mono text-slate-700">data/storage/uploads/</code></span>
              <span>Storage Provider: <strong className="text-slate-700">Persistent Disk & Cloud Mirror</strong></span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
