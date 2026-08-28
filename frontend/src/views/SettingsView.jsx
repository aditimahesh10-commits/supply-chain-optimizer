import React, { useState, useEffect } from 'react';
import { api } from '../api';
import { Settings, Shield, Sliders, Save, Database, Cpu, CheckCircle } from 'lucide-react';

export default function SettingsView({ currentUser }) {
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

  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function loadSettings() {
      try {
        const res = await api.getSettings();
        if (res && Object.keys(res).length > 0) {
          setSettings(prev => ({ ...prev, ...res }));
        }
      } catch (err) {
        console.error(err);
      }
    }
    loadSettings();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    if (currentUser?.role !== 'admin') {
      alert('Only Administrators can save system settings.');
      return;
    }
    try {
      setSaving(true);
      await api.updateSettings(settings);
      alert('Settings saved successfully.');
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">System & Algorithm Settings</h1>
          <p className="text-sm text-slate-500 mt-1">
            Global service level targets, cost parameters, and default XGBoost hyperparameters.
          </p>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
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
              >
              </input>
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
              >
              </input>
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
              >
              </input>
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
                <li>Approve & dispatch replenishment orders</li>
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
                <li>Inspect multi-echelon cascade traces</li>
                <li>Generate and export CSV / printable reports</li>
              </ul>
            </div>
          </div>
        </div>

        {currentUser?.role === 'admin' && (
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="flex items-center space-x-2 bg-blue-600 hover:bg-blue-700 text-white px-6 py-2.5 rounded-xl text-xs font-semibold shadow-md shadow-blue-500/20 transition"
            >
              <Save className={`w-4 h-4 ${saving ? 'animate-spin' : ''}`} />
              <span>Save System Settings</span>
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
