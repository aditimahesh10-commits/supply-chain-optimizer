import React, { useState, useEffect } from 'react';
import { APIProvider, Map, AdvancedMarker, Pin } from '@vis.gl/react-google-maps';
import { 
  Building2, Warehouse, Store, Factory, MapPin, 
  Layers, ShieldAlert, CheckCircle2, Clock, Navigation, ExternalLink, Key, Sparkles, AlertCircle
} from 'lucide-react';
import { api } from '../api';

// Professional dark slate map vector styling
const DARK_SLATE_MAP_STYLES = [
  { elementType: "geometry", stylers: [{ color: "#1e293b" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#0f172a" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#94a3b8" }] },
  {
    featureType: "administrative.locality",
    elementType: "labels.text.fill",
    stylers: [{ color: "#cbd5e1" }],
  },
  {
    featureType: "poi",
    elementType: "labels.text.fill",
    stylers: [{ color: "#64748b" }],
  },
  {
    featureType: "poi.park",
    elementType: "geometry",
    stylers: [{ color: "#1e293b" }],
  },
  {
    featureType: "road",
    elementType: "geometry",
    stylers: [{ color: "#334155" }],
  },
  {
    featureType: "road",
    elementType: "geometry.stroke",
    stylers: [{ color: "#1e293b" }],
  },
  {
    featureType: "road.highway",
    elementType: "geometry",
    stylers: [{ color: "#475569" }],
  },
  {
    featureType: "road.highway",
    elementType: "geometry.stroke",
    stylers: [{ color: "#1e293b" }],
  },
  {
    featureType: "water",
    elementType: "geometry",
    stylers: [{ color: "#0f172a" }],
  },
  {
    featureType: "water",
    elementType: "labels.text.fill",
    stylers: [{ color: "#475569" }],
  },
];

export default function GoogleMapsNetwork({ nodes = [], edges = [], selectedNode, onSelectNode }) {
  const [apiKey, setApiKey] = useState(() => {
    return localStorage.getItem('gmaps_api_key') || import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
  });
  const [mapType, setMapType] = useState('roadmap'); // 'roadmap' | 'hybrid'
  const [showKeyModal, setShowKeyModal] = useState(false);
  const [customKeyInput, setCustomKeyInput] = useState('');
  const [activeNode, setActiveNode] = useState(selectedNode || nodes[0] || null);

  // Attempt to fetch configured key from backend if not already set
  useEffect(() => {
    if (!apiKey && api.getMapsConfig) {
      api.getMapsConfig().then(cfg => {
        if (cfg?.google_maps_api_key) {
          setApiKey(cfg.google_maps_api_key);
        }
      }).catch(() => {});
    }
  }, [apiKey]);

  useEffect(() => {
    if (selectedNode) {
      setActiveNode(selectedNode);
    } else if (nodes.length > 0 && !activeNode) {
      setActiveNode(nodes[0]);
    }
  }, [selectedNode, nodes]);

  const handleSaveKey = () => {
    if (customKeyInput.trim()) {
      const clean = customKeyInput.trim();
      setApiKey(clean);
      localStorage.setItem('gmaps_api_key', clean);
      setShowKeyModal(false);
    }
  };

  const handleClearKey = () => {
    setApiKey('');
    localStorage.removeItem('gmaps_api_key');
    setShowKeyModal(false);
  };

  const getEchelonBadge = (echelon) => {
    switch (echelon) {
      case 'Supplier': return { color: '#ec4899', bg: 'bg-pink-100 text-pink-700 border-pink-200' };
      case 'Manufacturer': return { color: '#6366f1', bg: 'bg-indigo-100 text-indigo-700 border-indigo-200' };
      case 'Central Warehouse': return { color: '#2563eb', bg: 'bg-blue-100 text-blue-700 border-blue-200' };
      case 'Regional Warehouse': return { color: '#059669', bg: 'bg-emerald-100 text-emerald-700 border-emerald-200' };
      case 'Retail Store': return { color: '#d97706', bg: 'bg-amber-100 text-amber-700 border-amber-200' };
      default: return { color: '#8b5cf6', bg: 'bg-purple-100 text-purple-700 border-purple-200' };
    }
  };

  return (
    <div className="relative w-full rounded-2xl overflow-hidden border border-slate-200 bg-slate-900 shadow-md">
      {/* Top Map Control Bar */}
      <div className="absolute top-4 left-4 right-4 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="flex items-center space-x-2 bg-slate-900/90 backdrop-blur-md px-3.5 py-2 rounded-xl border border-slate-700 shadow-lg pointer-events-auto">
          <div className="flex items-center space-x-2">
            <span className={`w-2 h-2 rounded-full ${apiKey ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`}></span>
            <span className="text-xs font-bold text-white tracking-wide">Google Maps GIS</span>
          </div>
          <span className="text-slate-600">|</span>
          <span className="text-[11px] text-slate-300 font-mono">
            {apiKey ? 'API Key Active' : 'Interactive Demo Mode'}
          </span>
        </div>

        <div className="flex items-center space-x-2 bg-slate-900/90 backdrop-blur-md p-1.5 rounded-xl border border-slate-700 shadow-lg pointer-events-auto">
          <button
            onClick={() => setMapType(mapType === 'roadmap' ? 'hybrid' : 'roadmap')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              mapType === 'hybrid' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5 inline mr-1" />
            <span>{mapType === 'hybrid' ? 'Satellite' : 'Vector Map'}</span>
          </button>

          <button
            onClick={() => setShowKeyModal(true)}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-500/20 text-amber-300 hover:bg-amber-500/30 border border-amber-500/30 transition cursor-pointer"
            title="Configure Google Maps API Key"
          >
            <Key className="w-3.5 h-3.5" />
            <span>{apiKey ? 'Manage Key' : 'Enter API Key'}</span>
          </button>
        </div>
      </div>

      {/* Main Map Canvas */}
      {apiKey ? (
        <div className="w-full h-[540px] relative">
          <APIProvider apiKey={apiKey}>
            <Map
              mapId="DEMO_MAP_ID"
              defaultCenter={{ lat: 39.8283, lng: -98.5795 }}
              defaultZoom={4}
              mapTypeId={mapType}
              styles={mapType === 'roadmap' ? DARK_SLATE_MAP_STYLES : []}
              internalUsageAttributionIds={["gmp_git_agentskills_v1"]}
              disableDefaultUI={false}
              className="w-full h-full"
            >
              {nodes.map((node) => {
                const badge = getEchelonBadge(node.echelon);
                const isSelected = activeNode?.id === node.id;
                return (
                  <AdvancedMarker
                    key={node.id}
                    position={{ lat: node.latitude, lng: node.longitude }}
                    onClick={() => {
                      setActiveNode(node);
                      if (onSelectNode) onSelectNode(node);
                    }}
                    title={`${node.name} (${node.echelon})`}
                  >
                    <Pin
                      background={badge.color}
                      borderColor="#ffffff"
                      glyphColor="#ffffff"
                      scale={isSelected ? 1.35 : 1.0}
                    />
                  </AdvancedMarker>
                );
              })}
            </Map>
          </APIProvider>
        </div>
      ) : (
        /* High-Fidelity Interactive Fallback when no Google Maps Key is set */
        <div className="w-full h-[540px] bg-slate-900 flex flex-col justify-between p-6 relative select-none">
          {/* Subtle Grid Lines */}
          <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff05_1px,transparent_1px),linear-gradient(to_bottom,#ffffff05_1px,transparent_1px)] bg-[size:40px_40px] pointer-events-none"></div>

          {/* SVG Map Projection with Animated Transit Lines */}
          <svg className="w-full h-full absolute inset-0 z-0">
            <defs>
              <linearGradient id="routeFlowBlue" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ec4899" stopOpacity="0.8" />
                <stop offset="30%" stopColor="#6366f1" stopOpacity="0.8" />
                <stop offset="60%" stopColor="#3b82f6" stopOpacity="0.8" />
                <stop offset="100%" stopColor="#10b981" stopOpacity="0.8" />
              </linearGradient>
            </defs>
            {/* Draw Simulated Transit Arcs between nodes */}
            <path d="M 80,240 Q 280,180 480,210" fill="none" stroke="url(#routeFlowBlue)" strokeWidth="2.5" strokeDasharray="6 4" className="animate-pulse opacity-70" />
            <path d="M 480,210 Q 640,160 760,200" fill="none" stroke="url(#routeFlowBlue)" strokeWidth="2" strokeDasharray="5 3" className="opacity-70" />
            <path d="M 480,210 Q 560,320 620,380" fill="none" stroke="url(#routeFlowBlue)" strokeWidth="2" strokeDasharray="5 3" className="opacity-70" />
            <path d="M 480,210 Q 380,300 240,320" fill="none" stroke="url(#routeFlowBlue)" strokeWidth="2" strokeDasharray="5 3" className="opacity-70" />
          </svg>

          {/* Interactive Node Markers Overlaid on Canvas */}
          <div className="relative z-10 w-full h-full flex flex-col justify-between">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-14">
              {nodes.slice(0, 8).map((node) => {
                const badge = getEchelonBadge(node.echelon);
                const isSelected = activeNode?.id === node.id;
                return (
                  <button
                    key={node.id}
                    onClick={() => {
                      setActiveNode(node);
                      if (onSelectNode) onSelectNode(node);
                    }}
                    className={`p-3 rounded-xl border text-left transition-all backdrop-blur-md cursor-pointer ${
                      isSelected
                        ? 'bg-slate-800 border-blue-500 shadow-lg shadow-blue-900/40 ring-1 ring-blue-500'
                        : 'bg-slate-900/80 border-slate-700 hover:border-slate-500 hover:bg-slate-800/80'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${badge.bg}`}>
                        {node.echelon}
                      </span>
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: badge.color }}></span>
                    </div>
                    <div className="text-xs font-bold text-white truncate">{node.name}</div>
                    <div className="text-[10px] text-slate-400 flex items-center space-x-1 mt-0.5">
                      <MapPin className="w-2.5 h-2.5 text-blue-400" />
                      <span>{node.location || `${node.latitude?.toFixed(2)}, ${node.longitude?.toFixed(2)}`}</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Quick Demo Key Helper Banner */}
            <div className="bg-slate-800/90 backdrop-blur-md p-4 rounded-xl border border-slate-700 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
              <div className="flex items-center space-x-3">
                <div className="p-2 rounded-lg bg-blue-500/20 text-blue-400">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-bold text-white text-sm">Activate Google Maps Live Geographic Satellite & Streets View</div>
                  <div className="text-slate-300 text-xs mt-0.5">
                    Enter your Google Cloud Maps API key or use the free Google Maps Demo Key to enable real-time map pan, zoom, satellite, and terrain controls.
                  </div>
                </div>
              </div>

              <div className="flex items-center space-x-2 shrink-0">
                <a
                  href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentskills_v1"
                  target="_blank"
                  rel="noreferrer"
                  className="px-3.5 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-white font-medium text-xs transition flex items-center space-x-1"
                >
                  <span>Get Free Demo Key</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                <button
                  onClick={() => setShowKeyModal(true)}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition shadow-md shadow-blue-900/40 cursor-pointer"
                >
                  Enter API Key
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Floating Selected Node Drawer / Info Card */}
      {activeNode && (
        <div className="absolute bottom-4 left-4 max-w-sm w-full bg-slate-900/95 backdrop-blur-xl p-4 rounded-2xl border border-slate-700 shadow-2xl z-20 text-white space-y-3">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <div className="flex items-center space-x-2">
              <div className="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center text-white font-bold text-xs">
                {activeNode.id?.slice(0, 2) || 'ND'}
              </div>
              <div>
                <h4 className="font-bold text-xs text-white leading-none">{activeNode.name}</h4>
                <span className="text-[10px] text-blue-400 font-medium">{activeNode.echelon}</span>
              </div>
            </div>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-semibold">
              Live GIS
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="p-2 bg-slate-800/80 rounded-xl border border-slate-700/60">
              <div className="text-slate-400">Geo Coordinates</div>
              <div className="font-mono text-white text-[10px] mt-0.5">
                {activeNode.latitude?.toFixed(3)}°N, {activeNode.longitude?.toFixed(3)}°W
              </div>
            </div>

            <div className="p-2 bg-slate-800/80 rounded-xl border border-slate-700/60">
              <div className="text-slate-400">Lead Time</div>
              <div className="font-bold text-amber-300 text-xs mt-0.5">
                {activeNode.lead_time || 3} Days
              </div>
            </div>

            <div className="p-2 bg-slate-800/80 rounded-xl border border-slate-700/60">
              <div className="text-slate-400">Utilization</div>
              <div className="font-bold text-emerald-400 text-xs mt-0.5">
                {activeNode.utilization_pct || 75}%
              </div>
            </div>

            <div className="p-2 bg-slate-800/80 rounded-xl border border-slate-700/60">
              <div className="text-slate-400">Current Stock</div>
              <div className="font-bold text-white text-xs mt-0.5">
                {activeNode.current_inventory?.toLocaleString() || '12,500'} u
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Google Maps API Key Modal */}
      {showKeyModal && (
        <div className="absolute inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 p-6 rounded-2xl border border-slate-700 max-w-lg w-full shadow-2xl space-y-4 text-white">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center space-x-2">
                <Key className="w-5 h-5 text-amber-400" />
                <h3 className="font-bold text-base">Google Maps Platform Integration</h3>
              </div>
              <button 
                onClick={() => setShowKeyModal(false)}
                className="text-slate-400 hover:text-white font-bold text-lg cursor-pointer"
              >
                ×
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              To render live interactive Google Maps (Vector, Satellite, Street View) for the multi-echelon network, enter your API key below or configure it in your environment file.
            </p>

            <div className="bg-slate-800/80 p-3.5 rounded-xl border border-slate-700 space-y-2 text-xs">
              <div className="font-semibold text-white flex items-center space-x-1.5">
                <Sparkles className="w-3.5 h-3.5 text-blue-400" />
                <span>Ways to integrate your key:</span>
              </div>
              <ol className="list-decimal list-inside space-y-1 text-slate-300 text-[11px] leading-relaxed">
                <li>
                  <strong className="text-white">Directly below:</strong> Paste it and click "Save & Activate" (saved in your browser).
                </li>
                <li>
                  <strong className="text-white">In frontend/.env:</strong> Set <code className="bg-slate-900 px-1 py-0.5 rounded text-amber-300">VITE_GOOGLE_MAPS_API_KEY=AIzaSy...</code>
                </li>
                <li>
                  <strong className="text-white">In root .env:</strong> Set <code className="bg-slate-900 px-1 py-0.5 rounded text-amber-300">GOOGLE_MAPS_API_KEY=AIzaSy...</code>
                </li>
              </ol>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Google Maps API Key {apiKey && <span className="text-emerald-400 font-normal">(Currently Set)</span>}
              </label>
              <input
                type="password"
                placeholder={apiKey ? '••••••••••••••••••••••••••••' : 'AIzaSy...'}
                value={customKeyInput}
                onChange={(e) => setCustomKeyInput(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 font-mono text-xs text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <a
                href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentskills_v1"
                target="_blank"
                rel="noreferrer"
                className="text-xs text-blue-400 hover:text-blue-300 font-semibold flex items-center space-x-1"
              >
                <span>Get Free Demo Key</span>
                <ExternalLink className="w-3 h-3" />
              </a>

              <div className="flex items-center space-x-2">
                {apiKey && (
                  <button
                    type="button"
                    onClick={handleClearKey}
                    className="px-3 py-2 rounded-xl text-rose-400 hover:bg-rose-500/10 text-xs font-semibold transition"
                  >
                    Clear Key
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowKeyModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveKey}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition shadow-md shadow-blue-900/40 cursor-pointer"
                >
                  Save & Activate
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
