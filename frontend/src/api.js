const RAW_API_URL = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_URL) 
  ? import.meta.env.VITE_API_URL.replace(/\/$/, '') 
  : '';
const API_BASE = `${RAW_API_URL}/api`;

function getAuthToken() {
  return localStorage.getItem('sc_token') || 'token_1_admin';
}

export async function request(endpoint, options = {}) {
  const token = getAuthToken();
  const headers = {
    'Authorization': `Bearer ${token}`,
    ...(options.headers || {})
  };

  if (!(options.body instanceof FormData) && options.body && typeof options.body === 'object') {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(options.body);
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers
  });

  if (!response.ok) {
    let errMsg = `Request failed: ${response.status} ${response.statusText}`;
    try {
      const errObj = await response.json();
      if (errObj && errObj.detail) {
        errMsg = errObj.detail;
      }
    } catch (_) {}
    throw new Error(errMsg);
  }

  const contentType = response.headers.get('content-type');
  if (contentType && contentType.includes('application/json')) {
    return await response.json();
  }
  return await response.text();
}

export const api = {
  // Auth
  login: (creds) => request('/auth/login', { method: 'POST', body: creds }),
  getMe: () => request('/auth/me'),

  // Dashboard
  getDashboard: () => request('/dashboard'),

  // Data Management
  getDataQuality: () => request('/data/quality'),
  cleanData: () => request('/data/clean', { method: 'POST' }),
  seedDemo: () => request('/data/seed-demo', { method: 'POST' }),
  uploadDataset: (formData, triggerRetrain = false) => 
    request(`/data/upload?trigger_retrain=${triggerRetrain}`, { method: 'POST', body: formData }),

  // Products & Warehouses
  getProducts: () => request('/products'),
  saveProduct: (prod) => request('/products', { method: 'POST', body: prod }),
  getWarehouses: () => request('/warehouses'),

  // Supply Chain Network
  getNetwork: () => request('/network'),

  // Demand Forecasting
  getForecast: (productId = 'all', warehouseId = 'all', horizonDays = 30) => 
    request(`/forecast?product_id=${productId}&warehouse_id=${warehouseId}&horizon_days=${horizonDays}`),
  getExplainability: (productId, warehouseId) =>
    request(`/forecast/explain?product_id=${productId}&warehouse_id=${warehouseId}`),

  // Inventory Optimization
  getInventoryOptimization: () => request('/inventory/optimization'),
  optimizeInventory: (params) => 
    request(`/inventory/optimize?service_level=${params.serviceLevel}&ordering_cost=${params.orderingCost}&holding_rate=${params.holdingRate}`, { method: 'POST' }),
  createInventoryOrder: (payload) => request('/inventory/create-order', { method: 'POST', body: payload }),
  batchReorderHighRisk: () => request('/inventory/batch-reorder-high-risk', { method: 'POST' }),

  // Replenishment Planning
  getReplenishmentOrders: () => request('/replenishment'),
  executeReplenishment: () => request('/replenishment/execute', { method: 'POST' }),
  updateOrderAction: (payload) => request('/replenishment/order-action', { method: 'POST', body: payload }),

  // What-If Simulation
  runSimulation: (params) => request('/simulate', { method: 'POST', body: params }),

  // Model Performance & Pipeline
  getModelPerformance: () => request('/models/performance'),
  trainModel: (config) => request('/models/train', { method: 'POST', body: config }),
  predictScenario: (scenario) => request('/models/predict', { method: 'POST', body: scenario }),
  exportModel: () => request('/models/export'),
  getPipelineStatus: () => request('/models/pipeline-status'),
  syncPipeline: () => request('/models/sync-pipeline', { method: 'POST' }),

  // Reports
  getReports: (reportType = 'executive') => request(`/reports?report_type=${reportType}`),

  // Document & Data Analyzer
  uploadAndAnalyze: (formData) => request('/analyze/upload', { method: 'POST', body: formData }),
  getSampleCsvAnalysis: () => request('/analyze/sample-csv'),
  getSamplePdfAnalysis: () => request('/analyze/sample-pdf'),

  // Storage Repository
  getStorageFiles: () => request('/storage/files'),
  deleteStorageFile: (fileId) => request(`/storage/files/${fileId}`, { method: 'DELETE' }),

  // Settings & System
  getSettings: () => request('/settings'),
  updateSettings: (settings) => request('/settings', { method: 'POST', body: settings }),

  // Integrations & API Keys
  getIntegrations: () => request('/settings/integrations'),
  saveIntegrations: (payload) => request('/settings/integrations', { method: 'POST', body: payload }),
  testGeminiKey: (apiKey) => request('/settings/test-gemini', { method: 'POST', body: apiKey ? { api_key: apiKey } : {} }),
  getMapsConfig: () => request('/config/maps'),

  // Database Management
  getDatabaseStatus: () => request('/database/status'),
  getDatabaseBackupUrl: () => `${API_BASE}/database/backup`,

  // Google Firebase & Cloud Firestore
  getFirebaseStatus: () => request('/firebase/status'),
  testFirebase: () => request('/firebase/test', { method: 'POST' }),
  syncFirebase: (limit = 1000) => request('/firebase/sync', { method: 'POST', body: { limit } }),

  // AI Supply Chain Copilot
  askAiCopilot: (query, apiKey = null) => request('/ai/copilot', { method: 'POST', body: { query, api_key: apiKey } })
};
