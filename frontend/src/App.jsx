import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';

import DashboardView from './views/DashboardView';
import DataManagementView from './views/DataManagementView';
import DataAnalyzerView from './views/DataAnalyzerView';
import ProductsView from './views/ProductsView';
import SupplyChainNetworkView from './views/SupplyChainNetworkView';
import DemandForecastingView from './views/DemandForecastingView';
import InventoryOptimizationView from './views/InventoryOptimizationView';
import ReplenishmentPlanningView from './views/ReplenishmentPlanningView';
import WhatIfSimulationView from './views/WhatIfSimulationView';
import ModelPerformanceView from './views/ModelPerformanceView';
import ReportsView from './views/ReportsView';
import SettingsView from './views/SettingsView';

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [currentUser, setCurrentUser] = useState({
    id: 1,
    name: 'Admin User',
    email: 'admin@supplychain.ai',
    role: 'admin'
  });

  const handleSwitchRole = () => {
    if (currentUser.role === 'admin') {
      setCurrentUser({
        id: 2,
        name: 'Supply Chain Analyst',
        email: 'analyst@supplychain.ai',
        role: 'analyst'
      });
      localStorage.setItem('sc_token', 'token_2_analyst');
    } else {
      setCurrentUser({
        id: 1,
        name: 'Admin User',
        email: 'admin@supplychain.ai',
        role: 'admin'
      });
      localStorage.setItem('sc_token', 'token_1_admin');
    }
  };

  const renderActiveView = () => {
    switch (activeTab) {
      case 'dashboard':
        return <DashboardView onNavigate={(tab) => setActiveTab(tab)} />;
      case 'data':
        return <DataManagementView currentUser={currentUser} />;
      case 'analyzer':
        return <DataAnalyzerView currentUser={currentUser} />;
      case 'products':
        return <ProductsView currentUser={currentUser} />;
      case 'network':
        return <SupplyChainNetworkView />;
      case 'forecasting':
        return <DemandForecastingView />;
      case 'inventory':
        return <InventoryOptimizationView />;
      case 'replenishment':
        return <ReplenishmentPlanningView currentUser={currentUser} />;
      case 'simulation':
        return <WhatIfSimulationView />;
      case 'model':
        return <ModelPerformanceView currentUser={currentUser} />;
      case 'reports':
        return <ReportsView />;
      case 'settings':
        return <SettingsView currentUser={currentUser} />;
      default:
        return <DashboardView onNavigate={(tab) => setActiveTab(tab)} />;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col antialiased selection:bg-blue-500 selection:text-white">
      <Navbar
        currentUser={currentUser}
        onSwitchRole={handleSwitchRole}
      />
      <div className="flex flex-1">
        <Sidebar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          currentUser={currentUser}
        />
        <main className="flex-1 p-6 md:p-8 max-w-7xl w-full mx-auto">
          {renderActiveView()}
        </main>
      </div>
    </div>
  );
}
