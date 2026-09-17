import React, { useState, useEffect } from 'react';
import { api } from '../api';
import StatusBadge from '../components/StatusBadge';
import GoogleMapsNetwork from '../components/GoogleMapsNetwork';
import {
  Network, Building2, Factory, Warehouse, Store, ArrowDown, Activity, Clock,
  ShieldAlert, Map, Globe, Navigation, ArrowRight, CheckCircle2, AlertTriangle, Layers, Sparkles
} from 'lucide-react';

export default function SupplyChainNetworkView() {
  const [network, setNetwork] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedNode, setSelectedNode] = useState(null);
  const [viewMode, setViewMode] = useState('map'); // 'map' | 'tree'

  useEffect(() => {
    loadNetwork();
  }, []);

  const loadNetwork = async () => {
    try {
      setLoading(true);
      const res = await api.getNetwork();
      setNetwork(res);
      if (res?.nodes?.length > 0) {
        setSelectedNode(res.nodes[0]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const getEchelonIcon = (echelon) => {
    switch (echelon) {
      case 'Supplier': return Factory;
      case 'Manufacturer': return Building2;
      case 'Central Warehouse': return Warehouse;
      case 'Regional Warehouse': return Warehouse;
      case 'Retail Store': return Store;
      default: return Warehouse;
    }
  };

  if (loading) {
    return (
      <div className="p-12 text-center text-slate-500 font-medium bg-white rounded-2xl border border-slate-200 shadow-xs">
        <Sparkles className="w-6 h-6 text-blue-600 mx-auto mb-2 animate-spin" />
        Loading supply chain network topology and Google Maps spatial coordinates...
      </div>
    );
  }

  const nodes = network?.nodes || [];
  const edges = network?.edges || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Multi-Echelon Network & Spatial Topology</h1>
            <span className="bg-blue-50 text-blue-700 text-xs font-semibold px-2.5 py-0.5 rounded-full border border-blue-200">
              Google Maps Live
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            5-Tier Network Flow: <strong className="text-slate-700">Supplier ➔ Central Hub ➔ Regional Depots ➔ Retail Stores</strong> with dynamic spatial routing.
          </p>
        </div>

        {/* View Switcher Controls */}
        <div className="flex items-center space-x-2 bg-slate-100 p-1 rounded-xl">
          <button
            onClick={() => setViewMode('map')}
            className={`flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              viewMode === 'map' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Map className="w-3.5 h-3.5" />
            <span>Google Maps GIS</span>
          </button>
          <button
            onClick={() => setViewMode('tree')}
            className={`flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              viewMode === 'tree' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Network className="w-3.5 h-3.5" />
            <span>Topological Hierarchy</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Canvas Area */}
        <div className="lg:col-span-2 space-y-4">
          {viewMode === 'map' ? (
            <GoogleMapsNetwork
              nodes={nodes}
              edges={edges}
              selectedNode={selectedNode}
              onSelectNode={setSelectedNode}
            />
          ) : (
            /* Topological Hierarchy View */
            <div className="space-y-4">
              {nodes.map((node, index) => {
                const Icon = getEchelonIcon(node.echelon);
                const isSelected = selectedNode?.id === node.id;
                
                return (
                  <React.Fragment key={node.id}>
                    <div
                      onClick={() => setSelectedNode(node)}
                      className={`bg-white p-5 rounded-2xl border-2 transition cursor-pointer shadow-xs hover:shadow-md ${
                        isSelected ? 'border-blue-600 ring-2 ring-blue-500/20' : 'border-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3.5">
                          <div className={`p-3 rounded-xl ${
                            node.health === 'Critical' ? 'bg-rose-100 text-rose-700' :
                            node.health === 'Warning' ? 'bg-amber-100 text-amber-700' :
                            'bg-emerald-100 text-emerald-700'
                          }`}>
                            <Icon className="w-5 h-5" />
                          </div>
                          <div>
                            <div className="flex items-center space-x-2">
                              <span className="text-xs font-bold text-slate-400 font-mono">{node.id}</span>
                              <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-medium">
                                {node.echelon}
                              </span>
                            </div>
                            <h2 className="text-base font-bold text-slate-900 mt-0.5">{node.name}</h2>
                            <p className="text-xs text-slate-500">{node.location}</p>
                          </div>
                        </div>

                        <div className="text-right">
                          <StatusBadge status={node.health} />
                          <div className="text-xs font-semibold text-slate-600 mt-1.5">
                            Util: {node.utilization_pct}%
                          </div>
                        </div>
                      </div>

                      {/* Telemetry Strip */}
                      <div className="grid grid-cols-4 gap-2 mt-4 pt-3 border-t border-slate-100 text-center text-xs">
                        <div>
                          <div className="text-slate-400">Inventory</div>
                          <div className="font-mono font-bold text-slate-800">{node.current_inventory?.toLocaleString()} u</div>
                        </div>
                        <div>
                          <div className="text-slate-400">Demand Rate</div>
                          <div className="font-mono font-bold text-blue-600">{node.daily_demand} u/d</div>
                        </div>
                        <div>
                          <div className="text-slate-400">Lead Time</div>
                          <div className="font-mono font-bold text-slate-800">{node.lead_time} days</div>
                        </div>
                        <div>
                          <div className="text-slate-400">High Risk SKUs</div>
                          <div className={`font-mono font-bold ${node.high_risk_products > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                            {node.high_risk_products}
                          </div>
                        </div>
                      </div>
                    </div>

                    {index < nodes.length - 1 && (
                      <div className="flex items-center justify-center my-1">
                        <div className="flex items-center space-x-2 bg-slate-100 px-3 py-1 rounded-full text-[11px] font-semibold text-slate-500 border border-slate-200">
                          <ArrowDown className="w-3.5 h-3.5 text-blue-500 animate-bounce" />
                          <span>Echelon Replenishment Link</span>
                        </div>
                      </div>
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          )}
        </div>

        {/* Node Detail Inspector Sidebar */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-6 h-fit sticky top-20">
          <div>
            <h2 className="text-base font-bold text-slate-900">Echelon Facility Telemetry</h2>
            <p className="text-xs text-slate-500">Real-time parameters, coordinates & buffer thresholds</p>
          </div>

          {selectedNode ? (
            <div className="space-y-4 text-xs">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-500">Node Identifier:</span>
                  <span className="font-mono font-bold text-slate-900">{selectedNode.id}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Facility Name:</span>
                  <span className="font-semibold text-slate-900">{selectedNode.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Echelon Tier:</span>
                  <span className="font-semibold text-blue-600">{selectedNode.echelon}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Coordinates (Lat, Lng):</span>
                  <span className="font-mono text-slate-700">
                    {selectedNode.latitude?.toFixed(4)}, {selectedNode.longitude?.toFixed(4)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Health State:</span>
                  <StatusBadge status={selectedNode.health} />
                </div>
              </div>

              <div>
                <div className="flex justify-between font-semibold text-slate-700 mb-1">
                  <span>Capacity Utilization</span>
                  <span>{selectedNode.utilization_pct}%</span>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                  <div
                    className={`h-2.5 rounded-full ${
                      selectedNode.utilization_pct > 85 ? 'bg-rose-500' :
                      selectedNode.utilization_pct > 70 ? 'bg-amber-500' : 'bg-blue-600'
                    }`}
                    style={{ width: `${Math.min(100, selectedNode.utilization_pct)}%` }}
                  ></div>
                </div>
                <div className="flex justify-between text-[11px] text-slate-400 mt-1">
                  <span>Stock: {selectedNode.current_inventory?.toLocaleString()} u</span>
                  <span>Max Cap: {selectedNode.capacity?.toLocaleString()} u</span>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-3 space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-500">Daily Demand Run-Rate:</span>
                  <span className="font-mono font-semibold text-slate-900">{selectedNode.daily_demand} u/d</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Replenishment Lead Time:</span>
                  <span className="font-mono font-semibold text-slate-900">{selectedNode.lead_time} days</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Critical Stockout Items:</span>
                  <span className="font-mono font-semibold text-rose-600">{selectedNode.high_risk_products}</span>
                </div>
              </div>

              <div className="p-3 bg-blue-50/70 border border-blue-100 rounded-xl text-blue-900 text-[11px]">
                <strong>Replenishment Policy:</strong> When downstream retail nodes dip below ROP, demand cascades recursively through this hub before propagating upstream to central manufacturing.
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-400">Select a facility node on the map or tree to inspect telemetry.</p>
          )}
        </div>
      </div>
    </div>
  );
}
