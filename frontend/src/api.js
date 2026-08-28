const API_BASE = '/api';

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
  uploadDataset: (formData) => request('/data/upload', { method: 'POST', body: formData }),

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

  // Replenishment Planning
  getReplenishmentOrders: () => request('/replenishment'),
  executeReplenishment: () => request('/replenishment/execute', { method: 'POST' }),
  updateOrderAction: (payload) => request('/replenishment/order-action', { method: 'POST', body: payload }),

  // What-If Simulation
  runSimulation: (params) => request('/simulate', { method: 'POST', body: params }),

  // Model Performance
  getModelPerformance: () => request('/models/performance'),
  trainModel: (config) => request('/models/train', { method: 'POST', body: config }),

  // Reports
  getReports: (reportType = 'executive') => request(`/reports?report_type=${reportType}`),

  // Document & Data Analyzer
  uploadAndAnalyze: (formData) => request('/analyze/upload', { method: 'POST', body: formData }),
  getSampleCsvAnalysis: () => request('/analyze/sample-csv'),

  // Settings
  getSettings: () => request('/settings'),
  updateSettings: (settings) => request('/settings', { method: 'POST', body: settings })
};
