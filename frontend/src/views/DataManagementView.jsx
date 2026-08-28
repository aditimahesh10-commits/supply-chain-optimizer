import React, { useState, useEffect } from 'react';
import { api } from '../api';
import { Database, UploadCloud, CheckCircle2, AlertCircle, RefreshCw, Sparkles, FileText, Check } from 'lucide-react';

export default function DataManagementView({ currentUser }) {
  const [quality, setQuality] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cleaning, setCleaning] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [uploadStatus, setUploadStatus] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);

  const loadQuality = async () => {
    try {
      setLoading(true);
      const res = await api.getDataQuality();
      setQuality(res);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQuality();
  }, []);

  const handleClean = async () => {
    try {
      setCleaning(true);
      const res = await api.cleanData();
      alert(res.message || 'Data cleaned successfully.');
      await loadQuality();
    } catch (err) {
      alert(err.message);
    } finally {
      setCleaning(false);
    }
  };

  const handleSeed = async () => {
    if (!confirm('This will seed 14+ months of realistic multi-echelon sales, inventory, and supply chain telemetry. Proceed?')) return;
    try {
      setSeeding(true);
      const res = await api.seedDemo();
      alert(res.message);
      await loadQuality();
    } catch (err) {
      alert(err.message);
    } finally {
      setSeeding(false);
    }
  };

  const handleFileUpload = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      alert('Please choose a CSV file first.');
      return;
    }
    const formData = new FormData();
    formData.append('file', selectedFile);

    try {
      setUploadStatus({ state: 'loading', msg: 'Uploading and validating dataset...' });
      const res = await api.uploadDataset(formData);
      setUploadStatus({ state: 'success', msg: res.message });
      setSelectedFile(null);
      await loadQuality();
    } catch (err) {
      setUploadStatus({ state: 'error', msg: err.message });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Dataset Ingestion & Quality Control</h1>
          <p className="text-sm text-slate-500 mt-1">
            Upload custom historical sales datasets or generate realistic 14-month multi-echelon test telemetry.
          </p>
        </div>
        <div className="flex items-center space-x-3">
          <button
            onClick={handleClean}
            disabled={cleaning}
            className="flex items-center space-x-2 bg-slate-100 hover:bg-slate-200 text-slate-700 px-3.5 py-2 rounded-xl text-xs font-semibold transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${cleaning ? 'animate-spin' : ''}`} />
            <span>Clean & Validate</span>
          </button>
          <button
            onClick={handleSeed}
            disabled={seeding || currentUser?.role !== 'admin'}
            className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-semibold shadow-md transition ${
              currentUser?.role === 'admin'
                ? 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-blue-500/20'
                : 'bg-slate-200 text-slate-400 cursor-not-allowed'
            }`}
          >
            <Sparkles className={`w-3.5 h-3.5 ${seeding ? 'animate-spin' : ''}`} />
            <span>Seed Demo Telemetry</span>
          </button>
        </div>
      </div>

      {/* Quality Summary Grid */}
      {quality && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="bg-white p-4 rounded-xl border border-slate-200 text-center">
            <div className="text-xs text-slate-500 font-semibold uppercase">Total Sales Rows</div>
            <div className="text-xl font-bold text-slate-900 mt-1">{quality.total_sales_rows?.toLocaleString()}</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 text-center">
            <div className="text-xs text-slate-500 font-semibold uppercase">Inventory Rows</div>
            <div className="text-xl font-bold text-slate-900 mt-1">{quality.total_inventory_rows?.toLocaleString()}</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 text-center">
            <div className="text-xs text-slate-500 font-semibold uppercase">Date Span</div>
            <div className="text-xs font-bold text-slate-900 mt-1.5">{quality.date_range?.start} <br />to {quality.date_range?.end}</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 text-center">
            <div className="text-xs text-slate-500 font-semibold uppercase">Missing Keys</div>
            <div className={`text-xl font-bold mt-1 ${quality.missing_values > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
              {quality.missing_values}
            </div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 text-center">
            <div className="text-xs text-slate-500 font-semibold uppercase">Duplicates</div>
            <div className={`text-xl font-bold mt-1 ${quality.duplicate_records > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
              {quality.duplicate_records}
            </div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 text-center">
            <div className="text-xs text-slate-500 font-semibold uppercase">Quality Score</div>
            <div className="text-xl font-bold text-blue-600 mt-1">{quality.data_quality_score}%</div>
          </div>
        </div>
      )}

      {/* Upload Zone */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <h2 className="text-base font-bold text-slate-900 mb-2">Upload Supply Chain Dataset (CSV / Excel)</h2>
        <p className="text-xs text-slate-500 mb-4">
          Expected schema: <span className="font-mono text-slate-700">Date, Product_ID, Warehouse_ID, Sales_Quantity, Price, Promotion, Holiday</span>
        </p>

        <form onSubmit={handleFileUpload} className="space-y-4">
          <div className="border-2 border-dashed border-slate-300 hover:border-blue-500 rounded-2xl p-8 text-center transition bg-slate-50/50">
            <UploadCloud className="w-12 h-12 text-slate-400 mx-auto mb-3" />
            <p className="text-sm font-semibold text-slate-700">
              {selectedFile ? selectedFile.name : 'Select or drag & drop your dataset file'}
            </p>
            <p className="text-xs text-slate-400 mt-1">Supports CSV, XLSX up to 50MB</p>
            <input
              type="file"
              accept=".csv,.xlsx"
              onChange={(e) => setSelectedFile(e.target.files[0])}
              className="mt-4 text-xs text-slate-600 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="text-xs text-slate-500">
              {selectedFile && `Selected: ${selectedFile.name} (${(selectedFile.size / 1024).toFixed(1)} KB)`}
            </div>
            <button
              type="submit"
              disabled={!selectedFile}
              className="bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 text-white disabled:text-slate-400 px-5 py-2.5 rounded-xl text-xs font-semibold shadow-md transition cursor-pointer disabled:cursor-not-allowed"
            >
              Upload & Process Data
            </button>
          </div>
        </form>

        {uploadStatus && (
          <div className={`mt-4 p-3.5 rounded-xl text-xs font-medium ${
            uploadStatus.state === 'success' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' :
            uploadStatus.state === 'error' ? 'bg-rose-50 text-rose-800 border border-rose-200' :
            'bg-blue-50 text-blue-800 border border-blue-200'
          }`}>
            {uploadStatus.msg}
          </div>
        )}
      </div>

      {/* Field Mapping Guide */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <h2 className="text-base font-bold text-slate-900 mb-3">Field Mapping & Validation Rules</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="space-y-2 border border-slate-100 rounded-xl p-3.5 bg-slate-50/50">
            <div className="font-bold text-slate-800 flex items-center space-x-1.5">
              <Check className="w-4 h-4 text-emerald-500" />
              <span>Core Time-Series Keys</span>
            </div>
            <p className="text-slate-600">
              <strong className="font-mono">Date</strong> (YYYY-MM-DD), <strong className="font-mono">Product_ID</strong> (string), and <strong className="font-mono">Warehouse_ID</strong> (string) form the composite primary series key.
            </p>
          </div>
          <div className="space-y-2 border border-slate-100 rounded-xl p-3.5 bg-slate-50/50">
            <div className="font-bold text-slate-800 flex items-center space-x-1.5">
              <Check className="w-4 h-4 text-emerald-500" />
              <span>Target & Demand Quantities</span>
            </div>
            <p className="text-slate-600">
              <strong className="font-mono">Sales_Quantity</strong> must be non-negative. Automated data cleaning clamps negative values to 0.0 and deduplicates timestamps.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
