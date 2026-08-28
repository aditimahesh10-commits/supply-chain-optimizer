import React, { useState, useEffect } from 'react';
import { api } from '../api';
import StatusBadge from '../components/StatusBadge';
import { Truck, CheckCircle, Clock, ArrowRight, Play, Check, Send } from 'lucide-react';

export default function ReplenishmentPlanningView({ currentUser }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [executing, setExecuting] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);

  const loadOrders = async () => {
    try {
      setLoading(true);
      const res = await api.getReplenishmentOrders();
      setOrders(res);
      if (res?.length > 0) setSelectedOrder(res[0]);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const handleExecute = async () => {
    try {
      setExecuting(true);
      const res = await api.executeReplenishment();
      alert(`Replenishment engine executed! Generated ${res.length} cascading multi-echelon orders.`);
      await loadOrders();
    } catch (err) {
      alert(err.message);
    } finally {
      setExecuting(false);
    }
  };

  const handleStatusChange = async (orderId, newStatus) => {
    try {
      await api.updateOrderAction({ order_id: orderId, status: newStatus });
      await loadOrders();
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Multi-Echelon Replenishment Orchestration</h1>
          <p className="text-sm text-slate-500 mt-1">
            Automated cascading order triggers: Retail Stores → Regional Depots → Central Hubs → Assembly Factory → Tier-1 Suppliers.
          </p>
        </div>
        <button
          onClick={handleExecute}
          disabled={executing || currentUser?.role !== 'admin'}
          className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl text-xs font-semibold shadow-md transition ${
            currentUser?.role === 'admin'
              ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-blue-500/20'
              : 'bg-slate-200 text-slate-400 cursor-not-allowed'
          }`}
        >
          <Play className={`w-3.5 h-3.5 ${executing ? 'animate-spin' : ''}`} />
          <span>Execute Multi-Echelon Cascade</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Orders Table */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Active Replenishment Requirements</h2>
            <span className="text-xs text-slate-500">{orders.length} Orders</span>
          </div>
          <div className="overflow-x-auto max-h-[550px]">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold sticky top-0 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">Order #</th>
                  <th className="py-2.5 px-3">Product</th>
                  <th className="py-2.5 px-3">Route (Source → Dest)</th>
                  <th className="py-2.5 px-3 text-right">Order Qty</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((o) => {
                  const isSelected = selectedOrder?.id === o.id;
                  return (
                    <tr
                      key={o.id}
                      onClick={() => setSelectedOrder(o)}
                      className={`cursor-pointer transition ${isSelected ? 'bg-blue-50/80 font-semibold' : 'hover:bg-slate-50/70'}`}
                    >
                      <td className="py-2.5 px-3 font-mono font-bold text-blue-600">{o.order_number}</td>
                      <td className="py-2.5 px-3 font-medium text-slate-900">{o.product_id}</td>
                      <td className="py-2.5 px-3 text-slate-600 font-mono">
                        {o.source_node} → {o.destination_node}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">{o.order_quantity} u</td>
                      <td className="py-2.5 px-3 text-center">
                        <StatusBadge status={o.status} />
                      </td>
                      <td className="py-2.5 px-3 text-right space-x-1" onClick={(e) => e.stopPropagation()}>
                        {currentUser?.role === 'admin' && o.status === 'Recommended' && (
                          <button
                            onClick={() => handleStatusChange(o.id, 'Approved')}
                            className="p-1 text-emerald-600 hover:bg-emerald-50 rounded"
                            title="Approve Order"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {currentUser?.role === 'admin' && o.status === 'Approved' && (
                          <button
                            onClick={() => handleStatusChange(o.id, 'Dispatched')}
                            className="p-1 text-blue-600 hover:bg-blue-50 rounded"
                            title="Dispatch Order"
                          >
                            <Send className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Multi-Echelon Cascade Inspector */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-6 h-fit sticky top-20">
          <div>
            <h2 className="text-base font-bold text-slate-900">Echelon Cascade Trace</h2>
            <p className="text-xs text-slate-500">Upstream coordination and deficit propagation log</p>
          </div>

          {selectedOrder ? (
            <div className="space-y-4 text-xs">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-500">Order Reference:</span>
                  <span className="font-mono font-bold text-slate-900">{selectedOrder.order_number}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Item:</span>
                  <span className="font-semibold text-slate-900">{selectedOrder.product_name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Dispatch Route:</span>
                  <span className="font-mono font-bold text-blue-600">{selectedOrder.source_node} → {selectedOrder.destination_node}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Quantity:</span>
                  <span className="font-mono font-bold text-slate-900">{selectedOrder.order_quantity} Units</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Status:</span>
                  <StatusBadge status={selectedOrder.status} />
                </div>
              </div>

              <div>
                <h3 className="font-bold text-slate-800 mb-2">Cascade Propagation Breadcrumb</h3>
                <div className="space-y-2 border-l-2 border-blue-500 pl-3">
                  {(selectedOrder.cascade_trace || []).map((step, sIdx) => (
                    <div key={sIdx} className="bg-slate-50 p-2.5 rounded-lg border border-slate-100 text-slate-700">
                      {step}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-400">Select an order to inspect its multi-echelon propagation path.</p>
          )}
        </div>
      </div>
    </div>
  );
}
