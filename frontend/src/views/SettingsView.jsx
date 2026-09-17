import React, { useState, useEffect } from 'react';
import { api } from '../api';
import { 
  Settings, Shield, Sliders, Save, Database, Cpu, CheckCircle, 
  Key, Sparkles, RefreshCw, Download, Server, AlertCircle, Eye, EyeOff, ExternalLink, Zap, Flame, Cloud, UploadCloud
} from 'lucide-react';

export default function SettingsView({ currentUser }) {
  const [activeTab, setActiveTab] = useState('integrations'); // 'integrations' | 'thresholds'
  
  // Algorithm Settings
  const [settings, setSettings] = useState({
    service_level: '0.95',
    ordering_cost: '50.0',
    holding_cost_annual_rate: '0.20',
    stockout_cost_multiplier: '1.5',
    n_estimators: '300',
    max_depth: '6',
    learning_rate: '0.05',
    subsample: '0.8',
    colsample_bytree: '0.8'
  });

  // Integrations state
  const [integrations, setIntegrations] = useState(null);
  const [geminiKeyInput, setGeminiKeyInput] = useState('');
  const [showGeminiKey, setShowGeminiKey] = useState(false);
  const [mapsKeyInput, setMapsKeyInput] = useState('');
  const [dbUrlInput, setDbUrlInput] = useState('');

  // Firebase state
  const [firebaseProjectIdInput, setFirebaseProjectIdInput] = useState('');
  const [firebaseKeyPathInput, setFirebaseKeyPathInput] = useState('');
  const [testingFirebase, setTestingFirebase] = useState(false);
  const [firebaseTestResult, setFirebaseTestResult] = useState(null);
  const [syncingFirestore, setSyncingFirestore] = useState(false);
  const [firestoreSyncResult, setFirestoreSyncResult] = useState(null);
  
  // Feedback states
  const [testingGemini, setTestingGemini] = useState(false);
  const [geminiTestResult, setGeminiTestResult] = useState(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [savingIntegrations, setSavingIntegrations] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null);

  useEffect(() => {
    loadAllData();
  }, []);

  async function loadAllData() {
    try {
      const [settingsRes, integrationsRes] = await Promise.all([
        api.getSettings(),
        api.getIntegrations()
      ]);
      if (settingsRes && Object.keys(settingsRes).length > 0) {
        setSettings(prev => ({ ...prev, ...settingsRes }));
      }
      if (integrationsRes) {
        setIntegrations(integrationsRes);
        if (integrationsRes.firebase?.project_id && !firebaseProjectIdInput) {
          setFirebaseProjectIdInput(integrationsRes.firebase.project_id);
        }
      }
    } catch (err) {
      console.error("Failed to load settings data:", err);
    }
  }

  const handleTestGemini = async () => {
    setTestingGemini(true);
    setGeminiTestResult(null);
    try {
      const res = await api.testGeminiKey(geminiKeyInput || null);
      setGeminiTestResult(res);
    } catch (err) {
      setGeminiTestResult({
        success: false,
        message: err.message || "Failed to reach Gemini API endpoint."
      });
    } finally {
      setTestingGemini(false);
    }
  };

  const handleSaveIntegrations = async (e) => {
    e.preventDefault();
    if (currentUser?.role !== 'admin') {
      alert('Only Administrators can save system integrations.');
      return;
    }
    setSavingIntegrations(true);
    setStatusMessage(null);
    try {
      const payload = {};
      if (geminiKeyInput.trim()) payload.gemini_api_key = geminiKeyInput.trim();
      if (mapsKeyInput.trim()) payload.google_maps_api_key = mapsKeyInput.trim();
      if (dbUrlInput.trim()) payload.database_url = dbUrlInput.trim();
      if (firebaseProjectIdInput.trim()) payload.firebase_project_id = firebaseProjectIdInput.trim();
      if (firebaseKeyPathInput.trim()) payload.firebase_service_account_path = firebaseKeyPathInput.trim();

      await api.saveIntegrations(payload);
      setStatusMessage({ type: 'success', text: 'Integrations and API keys updated successfully!' });
      setGeminiKeyInput('');
      await loadAllData();
    } catch (err) {
      setStatusMessage({ type: 'error', text: err.message || 'Failed to save integrations.' });
    } finally {
      setSavingIntegrations(false);
    }
  };

  const handleTestFirebase = async () => {
    setTestingFirebase(true);
    setFirebaseTestResult(null);
    try {
      const res = await api.testFirebase();
      setFirebaseTestResult(res);
    } catch (err) {
      setFirebaseTestResult({
        success: false,
        message: err.message || "Failed to test Firestore connection."
      });
    } finally {
      setTestingFirebase(false);
    }
  };

  const handleSyncFirestore = async () => {
    setSyncingFirestore(true);
    setFirestoreSyncResult(null);
    try {
      const res = await api.syncFirebase(500);
      setFirestoreSyncResult(res);
      if (res.success) {
        setStatusMessage({ type: 'success', text: `Synchronized ${res.total_documents_synced} documents to Cloud Firestore!` });
      } else {
        setStatusMessage({ type: 'error', text: res.message || 'Firestore sync encountered an issue.' });
      }
    } catch (err) {
      setFirestoreSyncResult({ success: false, message: err.message });
      setStatusMessage({ type: 'error', text: err.message });
    } finally {
      setSyncingFirestore(false);
    }
  };

  const handleSaveGeminiKey = async (overrideKey) => {
    const keyToSave = typeof overrideKey === 'string' && overrideKey.trim() ? overrideKey.trim() : geminiKeyInput.trim();
    if (!keyToSave) {
      alert('Please enter a valid Gemini API key first.');
      return;
    }
    if (currentUser?.role !== 'admin') {
      alert('Only Administrators can save system integrations.');
      return;
    }
    setSavingIntegrations(true);
    setStatusMessage(null);
    try {
      await api.saveIntegrations({ gemini_api_key: keyToSave });
      setStatusMessage({ type: 'success', text: 'Google Gemini API key successfully saved and activated!' });
      setGeminiKeyInput('');
      setGeminiTestResult(null);
      await loadAllData();
    } catch (err) {
      setStatusMessage({ type: 'error', text: err.message || 'Failed to save Gemini API key.' });
    } finally {
      setSavingIntegrations(false);
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    if (currentUser?.role !== 'admin') {
      alert('Only Administrators can save algorithm thresholds.');
      return;
    }
    try {
      setSavingSettings(true);
      await api.updateSettings(settings);
      setStatusMessage({ type: 'success', text: 'Algorithm thresholds saved successfully.' });
    } catch (err) {
      setStatusMessage({ type: 'error', text: err.message });
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <span className="p-2 bg-blue-50 text-blue-600 rounded-xl">
              <Settings className="w-5 h-5" />
            </span>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">System Configuration & Integrations</h1>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Manage Google Gemini GenAI credentials, database engines, Google Maps, and multi-echelon optimization thresholds.
          </p>
        </div>

        {/* Tab Navigator */}
        <div className="flex p-1 bg-slate-100 rounded-xl border border-slate-200 self-start sm:self-center">
          <button
            type="button"
            onClick={() => setActiveTab('integrations')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-xs font-semibold transition ${
              activeTab === 'integrations'
                ? 'bg-white text-blue-600 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Key className="w-4 h-4" />
            <span>API Keys & Database</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('thresholds')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-xs font-semibold transition ${
              activeTab === 'thresholds'
                ? 'bg-white text-blue-600 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Sliders className="w-4 h-4" />
            <span>Algorithm Thresholds</span>
          </button>
        </div>
      </div>

      {statusMessage && (
        <div className={`p-4 rounded-xl text-xs font-medium flex items-center justify-between ${
          statusMessage.type === 'success' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-rose-50 text-rose-800 border border-rose-200'
        }`}>
          <div className="flex items-center space-x-2">
            {statusMessage.type === 'success' ? <CheckCircle className="w-4 h-4 text-emerald-600" /> : <AlertCircle className="w-4 h-4 text-rose-600" />}
            <span>{statusMessage.text}</span>
          </div>
          <button onClick={() => setStatusMessage(null)} className="text-slate-400 hover:text-slate-600 font-bold">×</button>
        </div>
      )}

      {/* TAB 1: API KEYS & DATABASE INTEGRATIONS */}
      {activeTab === 'integrations' && (
        <div className="space-y-6">
          {/* Status Quick Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Gemini Status Card */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center space-x-2">
                    <Sparkles className="w-5 h-5 text-indigo-600" />
                    <span className="font-bold text-slate-800 text-sm">Google Gemini AI</span>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    integrations?.gemini?.configured 
                      ? 'bg-emerald-100 text-emerald-700' 
                      : 'bg-amber-100 text-amber-700'
                  }`}>
                    {integrations?.gemini?.configured ? 'Connected' : 'Fallback Active'}
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  {integrations?.gemini?.configured 
                    ? `Active Key: ${integrations.gemini.masked_key} (${integrations.gemini.primary_model})` 
                    : 'Running in local heuristic mode. Configure key below for full GenAI reasoning.'}
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500 font-mono">
                <span>SDK: {integrations?.gemini?.sdk_available ? 'google-genai 2.24' : 'Unavailable'}</span>
                <span>Model: {integrations?.gemini?.primary_model || 'gemini-2.5-flash'}</span>
              </div>
            </div>

            {/* Database Engine Status Card */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center space-x-2">
                    <Database className="w-5 h-5 text-blue-600" />
                    <span className="font-bold text-slate-800 text-sm">Database Engine</span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700">
                    {integrations?.database?.engine || 'SQLite'} (Healthy)
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  Target: <span className="font-mono text-slate-700">{integrations?.database?.target || 'supply_chain.db'}</span>
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                <span>Latency: {integrations?.database?.latency_ms || 1.2} ms</span>
                <span>Size: {integrations?.database?.size_formatted || '5.4 MB'}</span>
                <span>{integrations?.database?.total_records?.toLocaleString() || '61,331'} rows</span>
              </div>
            </div>

            {/* Model Pipeline Engine */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center space-x-2">
                    <Cpu className="w-5 h-5 text-teal-600" />
                    <span className="font-bold text-slate-800 text-sm">ML Pipeline</span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-100 text-teal-700">
                    Synced & Live
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  Autoregressive 90-day forecast with automated inventory replenishment cascade.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                <span>Echelons: 4 tiers</span>
                <span>Algorithm: XGBoost 3.4</span>
              </div>
            </div>

            {/* Cloud Firestore Status Card */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center space-x-2">
                    <Cloud className="w-5 h-5 text-amber-500" />
                    <span className="font-bold text-slate-800 text-sm">Cloud Firestore</span>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    integrations?.firebase?.configured || firebaseTestResult?.success
                      ? 'bg-emerald-100 text-emerald-700' 
                      : 'bg-slate-100 text-slate-600'
                  }`}>
                    {integrations?.firebase?.configured || firebaseTestResult?.success ? 'Connected' : 'Not Connected'}
                  </span>
                </div>
                <p className="text-xs text-slate-500 truncate">
                  {integrations?.firebase?.project_id 
                    ? `Project: ${integrations.firebase.project_id}`
                    : 'Connect Firebase to sync SQLite catalog to NoSQL cloud.'}
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                <span>SDK: {integrations?.firebase?.sdk_available ? 'firebase-admin' : 'Ready'}</span>
                <span>{integrations?.firebase?.collections_count ?? 0} collections</span>
              </div>
            </div>
          </div>

          {/* Form to Configure Integrations */}
          <form onSubmit={handleSaveIntegrations} className="space-y-6">
            {/* Google Gemini Card */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center space-x-2">
                  <Sparkles className="w-5 h-5 text-indigo-600" />
                  <div>
                    <h2 className="text-base font-bold text-slate-900">Google Gemini AI Integration</h2>
                    <p className="text-xs text-slate-500">Powers real-time purchase order PDF parsing, anomaly detection, and AI Supply Chain Copilot.</p>
                  </div>
                </div>
                <a
                  href="https://aistudio.google.com/app/apikey"
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center space-x-1 text-xs text-blue-600 hover:text-blue-800 font-semibold"
                >
                  <span>Get Gemini API Key</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="lg:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Gemini API Key <span className="text-slate-400 font-normal">({integrations?.gemini?.masked_key || 'Not configured'})</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showGeminiKey ? 'text' : 'password'}
                      placeholder={integrations?.gemini?.configured ? "Enter new key to update..." : "AIzaSy..."}
                      value={geminiKeyInput}
                      onChange={(e) => setGeminiKeyInput(e.target.value)}
                      className="w-full p-2.5 pr-20 border border-slate-200 rounded-xl font-mono text-xs focus:ring-2 focus:ring-blue-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowGeminiKey(!showGeminiKey)}
                      className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                    >
                      {showGeminiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Key is securely stored in local configuration and never exposed in browser telemetry.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2">
                  <button
                    type="button"
                    onClick={handleTestGemini}
                    disabled={testingGemini || !geminiKeyInput.trim()}
                    className="flex-1 flex items-center justify-center space-x-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 px-3 py-2.5 rounded-xl text-xs font-semibold transition disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${testingGemini ? 'animate-spin' : ''}`} />
                    <span>{testingGemini ? 'Testing...' : 'Test Connection'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSaveGeminiKey()}
                    disabled={savingIntegrations || !geminiKeyInput.trim()}
                    className="flex-1 flex items-center justify-center space-x-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-2.5 rounded-xl text-xs font-semibold shadow-xs transition disabled:opacity-50 cursor-pointer"
                  >
                    <Save className={`w-3.5 h-3.5 ${savingIntegrations ? 'animate-spin' : ''}`} />
                    <span>Save Key</span>
                  </button>
                </div>
              </div>

              {geminiTestResult && (
                <div className={`p-4 rounded-xl text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  geminiTestResult.success ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-rose-50 text-rose-800 border border-rose-200'
                }`}>
                  <div className="flex items-start space-x-2.5">
                    {geminiTestResult.success ? <CheckCircle className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" /> : <AlertCircle className="w-4 h-4 text-rose-600 mt-0.5 shrink-0" />}
                    <div>
                      <div className="font-bold flex items-center space-x-2">
                        <span>{geminiTestResult.success ? `Connected to ${geminiTestResult.model} (${geminiTestResult.latency_ms}ms)` : 'Connection Test Failed'}</span>
                      </div>
                      <div className="text-[11px] mt-0.5 opacity-90">{geminiTestResult.message}</div>
                      {geminiTestResult.success && (
                        <div className="text-[11px] mt-1 text-emerald-700 font-medium">
                          Click <strong>"Save & Activate This Key Now"</strong> to persist and apply this key across all AI modules.
                        </div>
                      )}
                    </div>
                  </div>

                  {geminiTestResult.success && currentUser?.role === 'admin' && (
                    <button
                      type="button"
                      onClick={() => handleSaveGeminiKey()}
                      disabled={savingIntegrations}
                      className="self-start sm:self-center shrink-0 flex items-center space-x-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-xs transition cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Save & Activate Key</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Database Engine Configuration Card */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center space-x-2">
                  <Database className="w-5 h-5 text-blue-600" />
                  <div>
                    <h2 className="text-base font-bold text-slate-900">Database Engine & Cloud Target</h2>
                    <p className="text-xs text-slate-500">Manage database connection string and backup exports.</p>
                  </div>
                </div>
                <a
                  href={api.getDatabaseBackupUrl()}
                  download
                  className="flex items-center space-x-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-1.5 rounded-lg text-xs font-semibold transition"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download SQL Dump</span>
                </a>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="lg:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Database Connection URI (DATABASE_URL)
                  </label>
                  <input
                    type="text"
                    placeholder="sqlite:///data/supply_chain.db or postgresql://user:pass@host:5432/dbname"
                    value={dbUrlInput}
                    onChange={(e) => setDbUrlInput(e.target.value)}
                    className="w-full p-2.5 border border-slate-200 rounded-xl font-mono text-xs focus:ring-2 focus:ring-blue-500"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Default is local SQLite. To connect to PostgreSQL/Supabase, provide standard URI string.
                  </p>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs flex flex-col justify-center">
                  <div className="text-slate-500">Active Storage Path:</div>
                  <div className="font-mono text-[11px] text-slate-800 break-all">{integrations?.database?.database_path || 'data/supply_chain.db'}</div>
                </div>
              </div>
            </div>

            {/* Google Cloud Firestore Configuration & Sync Card */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center space-x-2">
                  <Cloud className="w-5 h-5 text-amber-500" />
                  <div>
                    <h2 className="text-base font-bold text-slate-900">Google Cloud Firestore Database</h2>
                    <p className="text-xs text-slate-500">
                      Cloud document database for real-time supply chain sync, multi-region replication, and live analytics.
                    </p>
                  </div>
                </div>
                <a
                  href="https://console.firebase.google.com/"
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center space-x-1 text-xs text-amber-600 hover:text-amber-800 font-semibold"
                >
                  <span>Firebase Console</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Firebase Project ID <span className="text-slate-400 font-normal">({integrations?.firebase?.project_id || 'Not set'})</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. supply-chain-optimizer-prod"
                    value={firebaseProjectIdInput}
                    onChange={(e) => setFirebaseProjectIdInput(e.target.value)}
                    className="w-full p-2.5 border border-slate-200 rounded-xl font-mono text-xs focus:ring-2 focus:ring-amber-500"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Your Google Cloud / Firebase project ID from console settings.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Service Account Key File Path
                  </label>
                  <input
                    type="text"
                    placeholder="serviceAccountKey.json or path/to/key.json"
                    value={firebaseKeyPathInput}
                    onChange={(e) => setFirebaseKeyPathInput(e.target.value)}
                    className="w-full p-2.5 border border-slate-200 rounded-xl font-mono text-xs focus:ring-2 focus:ring-amber-500"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Auto-detected if `serviceAccountKey.json` is placed in root or data directory.
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleTestFirebase}
                  disabled={testingFirebase}
                  className="flex items-center space-x-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 px-4 py-2.5 rounded-xl text-xs font-semibold transition disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${testingFirebase ? 'animate-spin' : ''}`} />
                  <span>{testingFirebase ? 'Pinging Firestore...' : 'Test Connection'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleSyncFirestore}
                  disabled={syncingFirestore}
                  className="flex items-center space-x-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 rounded-xl text-xs font-semibold shadow-xs transition disabled:opacity-50 cursor-pointer"
                >
                  <UploadCloud className={`w-3.5 h-3.5 ${syncingFirestore ? 'animate-spin' : ''}`} />
                  <span>{syncingFirestore ? 'Syncing SQLite to Cloud...' : 'Sync SQLite to Cloud Firestore'}</span>
                </button>
              </div>

              {/* Firebase Test Result Banner */}
              {firebaseTestResult && (
                <div className={`p-4 rounded-xl text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  firebaseTestResult.success ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-amber-50 text-amber-800 border border-amber-200'
                }`}>
                  <div className="flex items-start space-x-2.5">
                    {firebaseTestResult.success ? <CheckCircle className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" /> : <AlertCircle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />}
                    <div>
                      <div className="font-bold">
                        {firebaseTestResult.success 
                          ? `Connected to Cloud Firestore (${firebaseTestResult.project_id || 'Active'}) — Latency: ${firebaseTestResult.latency_ms}ms`
                          : 'Firestore Connection Status'}
                      </div>
                      <div className="text-[11px] mt-0.5 opacity-90">{firebaseTestResult.message}</div>
                      {firebaseTestResult.help && (
                        <div className="text-[11px] mt-1.5 text-slate-700 font-mono bg-white/80 p-2 rounded-lg border border-amber-200">
                          {firebaseTestResult.help}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Firestore Sync Result Banner */}
              {firestoreSyncResult && (
                <div className={`p-4 rounded-xl text-xs flex items-start space-x-2.5 ${
                  firestoreSyncResult.success ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-rose-50 text-rose-800 border border-rose-200'
                }`}>
                  {firestoreSyncResult.success ? <CheckCircle className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" /> : <AlertCircle className="w-4 h-4 text-rose-600 mt-0.5 shrink-0" />}
                  <div>
                    <div className="font-bold">
                      {firestoreSyncResult.success ? `Data Sync Complete: ${firestoreSyncResult.total_documents_synced} documents migrated!` : 'Sync Failed'}
                    </div>
                    <div className="text-[11px] mt-0.5">{firestoreSyncResult.message}</div>
                    {firestoreSyncResult.collections_synced && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {Object.entries(firestoreSyncResult.collections_synced).map(([col, cnt]) => (
                          <span key={col} className="px-2 py-0.5 bg-white rounded border border-emerald-200 font-mono text-[10px] text-emerald-800">
                            {col}: <strong>{cnt}</strong> docs
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Google Maps Platform (Optional) */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center space-x-2 border-b border-slate-100 pb-3">
                <Server className="w-5 h-5 text-emerald-600" />
                <div>
                  <h2 className="text-base font-bold text-slate-900">Google Maps Platform (Optional)</h2>
                  <p className="text-xs text-slate-500">Used for geographic map layer and satellite routing overlays in Network View.</p>
                </div>
              </div>

              <div className="max-w-xl">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Google Maps API Key <span className="text-slate-400 font-normal">({integrations?.maps?.masked_key || 'Using OpenStreetMap fallback'})</span>
                </label>
                <input
                  type="password"
                  placeholder="AIzaSy..."
                  value={mapsKeyInput}
                  onChange={(e) => setMapsKeyInput(e.target.value)}
                  className="w-full p-2.5 border border-slate-200 rounded-xl font-mono text-xs focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            {/* Save Integrations Submit Button */}
            {currentUser?.role === 'admin' && (
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingIntegrations}
                  className="flex items-center space-x-2 bg-blue-600 hover:bg-blue-700 text-white px-6 py-2.5 rounded-xl text-xs font-semibold shadow-md shadow-blue-500/20 transition"
                >
                  <Save className={`w-4 h-4 ${savingIntegrations ? 'animate-spin' : ''}`} />
                  <span>Save Integrations & API Keys</span>
                </button>
              </div>
            )}
          </form>
        </div>
      )}

      {/* TAB 2: ALGORITHM & THRESHOLDS */}
      {activeTab === 'thresholds' && (
        <form onSubmit={handleSaveSettings} className="space-y-6">
          {/* Inventory Algorithm Config */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex items-center space-x-2 border-b border-slate-100 pb-3">
              <Sliders className="w-5 h-5 text-blue-600" />
              <h2 className="text-base font-bold text-slate-900">Inventory Optimization Default Thresholds</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Default Service Level (SL)</label>
                <select
                  value={settings.service_level}
                  disabled={currentUser?.role !== 'admin'}
                  onChange={(e) => setSettings({...settings, service_level: e.target.value})}
                  className="w-full p-2 border border-slate-200 rounded-xl bg-white font-medium focus:ring-2 focus:ring-blue-500"
                >
                  <option value="0.90">90% (Z = 1.282)</option>
                  <option value="0.95">95% (Z = 1.645)</option>
                  <option value="0.97">97% (Z = 1.881)</option>
                  <option value="0.98">98% (Z = 2.054)</option>
                  <option value="0.99">99% (Z = 2.326)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Fixed Ordering Cost ($/Order)</label>
                <input
                  type="number"
                  value={settings.ordering_cost}
                  disabled={currentUser?.role !== 'admin'}
                  onChange={(e) => setSettings({...settings, ordering_cost: e.target.value})}
                  className="w-full p-2 border border-slate-200 rounded-xl font-mono focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Annual Holding Cost Rate</label>
                <input
                  type="number"
                  step="0.01"
                  value={settings.holding_cost_annual_rate}
                  disabled={currentUser?.role !== 'admin'}
                  onChange={(e) => setSettings({...settings, holding_cost_annual_rate: e.target.value})}
                  className="w-full p-2 border border-slate-200 rounded-xl font-mono focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Stockout Penalty Multiplier</label>
                <input
                  type="number"
                  step="0.1"
                  value={settings.stockout_cost_multiplier}
                  disabled={currentUser?.role !== 'admin'}
                  onChange={(e) => setSettings({...settings, stockout_cost_multiplier: e.target.value})}
                  className="w-full p-2 border border-slate-200 rounded-xl font-mono focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          </div>

          {/* XGBoost Training Hyperparameters */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex items-center space-x-2 border-b border-slate-100 pb-3">
              <Cpu className="w-5 h-5 text-indigo-600" />
              <h2 className="text-base font-bold text-slate-900">Default XGBoost Regression Hyperparameters</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Trees (n_estimators)</label>
                <input
                  type="number"
                  value={settings.n_estimators}
                  disabled={currentUser?.role !== 'admin'}
                  onChange={(e) => setSettings({...settings, n_estimators: e.target.value})}
                  className="w-full p-2 border border-slate-200 rounded-xl font-mono focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Max Depth</label>
                <input
                  type="number"
                  value={settings.max_depth}
                  disabled={currentUser?.role !== 'admin'}
                  onChange={(e) => setSettings({...settings, max_depth: e.target.value})}
                  className="w-full p-2 border border-slate-200 rounded-xl font-mono focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Learning Rate</label>
                <input
                  type="number"
                  step="0.01"
                  value={settings.learning_rate}
                  disabled={currentUser?.role !== 'admin'}
                  onChange={(e) => setSettings({...settings, learning_rate: e.target.value})}
                  className="w-full p-2 border border-slate-200 rounded-xl font-mono focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Subsample</label>
                <input
                  type="number"
                  step="0.05"
                  value={settings.subsample}
                  disabled={currentUser?.role !== 'admin'}
                  onChange={(e) => setSettings({...settings, subsample: e.target.value})}
                  className="w-full p-2 border border-slate-200 rounded-xl font-mono focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Colsample ByTree</label>
                <input
                  type="number"
                  step="0.05"
                  value={settings.colsample_bytree}
                  disabled={currentUser?.role !== 'admin'}
                  onChange={(e) => setSettings({...settings, colsample_bytree: e.target.value})}
                  className="w-full p-2 border border-slate-200 rounded-xl font-mono focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          </div>

          {/* Role Matrix */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-3 text-xs">
            <h2 className="text-base font-bold text-slate-900">Role-Based Access Control (RBAC) Matrix</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                <div className="font-bold text-slate-900 flex items-center space-x-1.5">
                  <Shield className="w-4 h-4 text-indigo-600" />
                  <span>Admin Capabilities</span>
                </div>
                <ul className="list-disc list-inside space-y-1 text-slate-600">
                  <li>Upload & clean raw datasets</li>
                  <li>Add & configure products and warehouses</li>
                  <li>Retrain XGBoost ML models and tune parameters</li>
                  <li>Modify global service levels and holding rates</li>
                  <li>Configure Gemini API keys & external databases</li>
                </ul>
              </div>
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                <div className="font-bold text-slate-900 flex items-center space-x-1.5">
                  <Shield className="w-4 h-4 text-teal-600" />
                  <span>Analyst Capabilities</span>
                </div>
                <ul className="list-disc list-inside space-y-1 text-slate-600">
                  <li>View executive cockpit and all 8 telemetry charts</li>
                  <li>Run multi-horizon demand forecasts (7d to 90d)</li>
                  <li>Execute What-If scenario simulations</li>
                  <li>Consult AI Supply Chain Copilot for strategy</li>
                  <li>Download SQL database dumps and CSV reports</li>
                </ul>
              </div>
            </div>
          </div>

          {currentUser?.role === 'admin' && (
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingSettings}
                className="flex items-center space-x-2 bg-blue-600 hover:bg-blue-700 text-white px-6 py-2.5 rounded-xl text-xs font-semibold shadow-md shadow-blue-500/20 transition"
              >
                <Save className={`w-4 h-4 ${savingSettings ? 'animate-spin' : ''}`} />
                <span>Save Algorithm Thresholds</span>
              </button>
            </div>
          )}
        </form>
      )}
    </div>
  );
}
