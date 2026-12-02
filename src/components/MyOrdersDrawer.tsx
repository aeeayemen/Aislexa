import React, { useState } from 'react';
import type { AislexaOrder, CustomerUser } from '../types/agentWeb';
import { useLanguage, translateStatus } from '../context/LanguageContext';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  orders: AislexaOrder[];
  onClearOrders?: () => void;
  onTrackOnShipVex?: (trackingNumber: string) => void;
  onRefreshOrderStatus?: (orderId: string) => Promise<{ changed: boolean; message: string; step?: number } | null | void> | void;
  onSeedOrders?: () => Promise<void> | void;
  currentUser?: CustomerUser | null;
  onOpenAuth?: () => void;
}

export const MyOrdersDrawer: React.FC<Props> = ({
  isOpen,
  onClose,
  orders,
  onClearOrders,
  onTrackOnShipVex,
  onRefreshOrderStatus,
  onSeedOrders,
  currentUser,
  onOpenAuth,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [refreshingOrderId, setRefreshingOrderId] = useState<string | null>(null);
  const [syncNotices, setSyncNotices] = useState<Record<string, { message: string; changed: boolean }>>({});
  const [expandedTrackingId, setExpandedTrackingId] = useState<string | null>(null);
  const [filterTab, setFilterTab] = useState<'all' | 'transit' | 'delivered'>('all');
  const [isSeeding, setIsSeeding] = useState(false);
  const { t, lang } = useLanguage();

  if (!isOpen) return null;

  const handleCopyTracking = (trackingNum: string) => {
    navigator.clipboard.writeText(trackingNum);
    setCopiedId(trackingNum);
    setTimeout(() => setCopiedId(null), 2500);
  };

  const handleOpenShipVex = (trackingNum: string) => {
    if (onTrackOnShipVex) {
      onTrackOnShipVex(trackingNum);
    } else {
      window.open(`https://shipvex-logistics-peer.onrender.com#tracking?id=${encodeURIComponent(trackingNum)}`, '_blank');
    }
  };

  const handleRefreshClick = async (orderId: string) => {
    setRefreshingOrderId(orderId);
    try {
      const res = await onRefreshOrderStatus?.(orderId);
      if (res && res.message) {
        setSyncNotices((prev) => ({ ...prev, [orderId]: { message: res.message, changed: res.changed } }));
        setTimeout(() => {
          setSyncNotices((prev) => {
            const next = { ...prev };
            delete next[orderId];
            return next;
          });
        }, 4500);
      }
    } catch (err) {
      console.warn('Error refreshing order status:', err);
    } finally {
      setRefreshingOrderId(null);
    }
  };

  const steps = [
    { num: 1, label: 'Packed & Verified', sub: 'Aislexa Depot', icon: 'fa-solid fa-box-open' },
    { num: 2, label: 'Carrier Pickup', sub: 'ShipVex Handover', icon: 'fa-solid fa-dolly' },
    { num: 3, label: 'In Transit Hub', sub: 'Air / Sort Terminal', icon: 'fa-solid fa-plane-departure' },
    { num: 4, label: 'Out for Delivery', sub: 'Metro Courier Van', icon: 'fa-solid fa-truck-fast' },
    { num: 5, label: 'Delivered', sub: 'Customer Handover', icon: 'fa-solid fa-circle-check' },
  ];

  const filteredOrders = orders.filter((o) => {
    if (filterTab === 'transit') return o.status !== 'Delivered';
    if (filterTab === 'delivered') return o.status === 'Delivered';
    return true;
  });

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <aside className="w-screen max-w-2xl bg-white shadow-2xl flex flex-col transform transition-transform animate-in slide-in-from-right duration-300">
          {/* Header */}
          <div className="bg-[#0071DC] text-white px-6 py-5 flex items-center justify-between shadow-md">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center text-white">
                <i className="fa-solid fa-box-open text-lg" />
              </div>
              <div>
                <h2 className="text-xl font-bold tracking-tight flex items-center gap-2">
                  {t.myOrdersTitle}
                  <span className="text-xs bg-[#FFC220] text-[#004F9A] font-bold px-2 py-0.5 rounded-full">
                    {orders.length}
                  </span>
                </h2>
                <p className="text-xs text-blue-100 flex items-center gap-1.5 mt-0.5">
                  <i className="fa-solid fa-shield-halved text-[11px]" />
                  {t.myOrdersSubtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {onSeedOrders && (
                <button
                  type="button"
                  onClick={async () => {
                    setIsSeeding(true);
                    try {
                      await onSeedOrders();
                    } finally {
                      setIsSeeding(false);
                    }
                  }}
                  disabled={isSeeding}
                  className="px-2.5 py-1 text-xs font-bold bg-[#FFC220] hover:bg-[#FDB813] text-[#004F9A] rounded-lg transition-colors flex items-center gap-1.5 shadow-2xs cursor-pointer"
                  title="Seed sample orders & tracking milestones to Supabase / Local storage"
                >
                  <i className={`fa-solid ${isSeeding ? 'fa-spinner fa-spin' : 'fa-cloud-arrow-down'} text-xs`} />
                  <span className="hidden sm:inline">{isSeeding ? t.seeding : t.seedSampleData}</span>
                </button>
              )}

              {orders.length > 0 && onClearOrders && (
                <button
                  onClick={() => {
                    if (window.confirm('Clear all order history from this browser?')) {
                      onClearOrders();
                    }
                  }}
                  className="px-2.5 py-1 text-xs text-white/80 hover:text-white hover:bg-white/10 rounded transition-colors"
                  title="Clear history"
                >
                  <i className="fa-solid fa-trash-can mr-1" />
                  Clear
                </button>
              )}
              <button
                onClick={onClose}
                className="w-8 h-8 rounded-full flex items-center justify-center text-white hover:bg-white/20 transition-colors focus:outline-none cursor-pointer"
                aria-label="Close orders"
              >
                <i className="fa-solid fa-xmark text-lg" />
              </button>
            </div>
          </div>

          {/* Quick Filter Tabs */}
          {orders.length > 0 && (
            <div className="flex border-b border-gray-200 bg-gray-50 px-6 text-xs font-bold text-gray-600">
              <button
                onClick={() => setFilterTab('all')}
                className={`py-3 mr-4 transition-colors cursor-pointer ${
                  filterTab === 'all'
                    ? 'text-[#0071DC] border-b-2 border-[#0071DC]'
                    : 'hover:text-gray-900'
                }`}
              >
                All Orders ({orders.length})
              </button>
              <button
                onClick={() => setFilterTab('transit')}
                className={`py-3 mr-4 transition-colors cursor-pointer ${
                  filterTab === 'transit'
                    ? 'text-[#0071DC] border-b-2 border-[#0071DC]'
                    : 'hover:text-gray-900'
                }`}
              >
                In Transit ({orders.filter((o) => o.status !== 'Delivered').length})
              </button>
              <button
                onClick={() => setFilterTab('delivered')}
                className={`py-3 transition-colors cursor-pointer ${
                  filterTab === 'delivered'
                    ? 'text-[#0071DC] border-b-2 border-[#0071DC]'
                    : 'hover:text-gray-900'
                }`}
              >
                Delivered ({orders.filter((o) => o.status === 'Delivered').length})
              </button>
            </div>
          )}

          {/* Orders Content */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-[#F2F4F7]">
            {!currentUser ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-8 bg-white rounded-3xl border border-gray-200 shadow-sm">
                <div className="w-20 h-20 rounded-full bg-blue-50 text-[#0071DC] flex items-center justify-center text-3xl mb-4 border border-blue-100 shadow-inner">
                  <i className="fa-solid fa-lock" />
                </div>
                <h3 className="text-xl font-bold text-gray-900 mb-1">Sign In to View Orders</h3>
                <p className="text-sm text-gray-500 max-w-sm mb-6 leading-relaxed">
                  You are browsing in Browse-Only Mode. Please sign in or create an account to view your past orders and live ShipVex package tracking.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAuth?.();
                  }}
                  className="px-6 py-3 rounded-full bg-[#0071DC] hover:bg-[#004F9A] text-white text-xs font-bold transition-all shadow-md cursor-pointer flex items-center gap-2"
                >
                  <i className="fa-solid fa-circle-user text-[#FFC220]" />
                  <span>Sign In or Create Account</span>
                </button>
              </div>
            ) : orders.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-8 bg-white rounded-2xl border border-gray-200 shadow-xs">
                <div className="w-20 h-20 rounded-full bg-blue-50 text-[#0071DC] flex items-center justify-center text-3xl mb-4 border border-blue-100">
                  <i className="fa-solid fa-box-archive" />
                </div>
                <h3 className="text-lg font-bold text-gray-900 mb-1">No Orders Placed Yet</h3>
                <p className="text-sm text-gray-500 max-w-sm mb-6">
                  Add items from the Aislexa catalog, calculate rates via our ShipVex peer logistics agent, and complete checkout to review them here.
                </p>

                {onSeedOrders && (
                  <button
                    type="button"
                    onClick={async () => {
                      setIsSeeding(true);
                      try {
                        await onSeedOrders();
                      } finally {
                        setIsSeeding(false);
                      }
                    }}
                    disabled={isSeeding}
                    className="mb-3 px-5 py-2.5 bg-[#FFC220] hover:bg-[#FDB813] text-[#004F9A] text-xs font-bold rounded-xl transition-all shadow-sm flex items-center gap-2 cursor-pointer"
                  >
                    <i className={`fa-solid ${isSeeding ? 'fa-spinner fa-spin' : 'fa-cloud-arrow-down'} text-sm`} />
                    <span>{isSeeding ? 'Seeding Sample Data...' : 'Seed Sample Orders & Tracking for My Account'}</span>
                  </button>
                )}

                <button
                  onClick={onClose}
                  className="px-5 py-2.5 bg-[#0071DC] text-white text-sm font-semibold rounded-full hover:bg-[#0057A8] transition-colors shadow-sm cursor-pointer"
                >
                  Start Shopping
                </button>
              </div>
            ) : filteredOrders.length === 0 ? (
              <div className="p-8 text-center bg-white rounded-2xl border border-gray-200 text-sm text-gray-500">
                No orders match the selected filter.
              </div>
            ) : (
              filteredOrders.map((order) => {
                const isCopied = copiedId === order.trackingNumber;
                const isRefreshing = refreshingOrderId === order.id;
                const currentStep = order.currentStep || (order.status === 'Delivered' ? 5 : 3);
                const isExpanded = expandedTrackingId === order.id;

                return (
                  <div
                    key={order.id}
                    className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden transition-all hover:border-blue-300"
                  >
                    {/* Order Top Bar */}
                    <div className="p-4 bg-gray-50 border-b border-gray-200 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-gray-900 text-sm">{order.id}</span>
                          <span
                            className={`px-2.5 py-0.5 text-xs font-semibold rounded-full flex items-center gap-1.5 border ${
                              order.status === 'Delivered'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : order.status === 'Out for Delivery'
                                ? 'bg-amber-50 text-amber-700 border-amber-200'
                                : 'bg-blue-50 text-[#0071DC] border-blue-200'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                order.status === 'Delivered'
                                  ? 'bg-emerald-500'
                                  : 'bg-[#0071DC] animate-ping'
                              }`}
                            />
                            {translateStatus(order.status, lang)}
                          </span>
                        </div>
                        <p className="text-xs text-gray-500 mt-0.5">
                          {lang === 'ar' ? 'تاريخ الطلب:' : 'Placed on'} {order.timestamp}
                        </p>
                      </div>

                      <div className="text-end">
                        <span className="text-xs text-gray-500 block">{lang === 'ar' ? 'الإجمالي المدفوع' : 'Total Paid'}</span>
                        <span className="font-black text-gray-900 text-base">
                          ${order.total.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    {/* ShipVex Courier & Real-Time Tracking Section */}
                    <div className="p-4 border-b border-gray-100 bg-gradient-to-b from-blue-50/70 to-white">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                        <div className="flex items-start gap-2.5">
                          <div className="w-9 h-9 rounded-xl bg-[#0071DC] text-white flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
                            <i className="fa-solid fa-truck-fast text-sm" />
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs font-bold text-[#004F9A] uppercase tracking-wider">
                                {order.carrierPartner || 'ShipVex Smart Freight'}
                              </span>
                              <span className="text-[10px] bg-blue-100 text-[#0071DC] px-1.5 py-0.2 rounded font-bold">
                                Peer MVP 0.3
                              </span>
                            </div>
                            <p className="text-xs font-semibold text-gray-800 mt-0.5">
                              {order.shippingTier.name} — <span className="text-emerald-700">{order.shippingTier.sla}</span>
                            </p>
                            <p className="text-[11px] text-gray-500">
                              Destination: <span className="font-medium text-gray-700">{order.destinationCity}</span>
                              {order.shippingAddress?.street && ` (${order.shippingAddress.street})`}
                            </p>
                          </div>
                        </div>

                        {/* Tracking Controls */}
                        <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
                          {/* Live Refresh Status Button */}
                          {order.status !== 'Delivered' && (
                            <button
                              type="button"
                              onClick={() => handleRefreshClick(order.id)}
                              disabled={isRefreshing}
                              className="px-3 py-1.5 text-xs font-bold rounded-lg bg-white border border-blue-200 text-[#0071DC] hover:bg-blue-50 transition-colors flex items-center gap-1.5 shadow-2xs cursor-pointer"
                              title="Fetch live GPS progression via ShipVex peer agent"
                            >
                              <i className={`fa-solid fa-arrows-rotate text-xs ${isRefreshing ? 'fa-spin text-[#0071DC]' : ''}`} />
                              <span>{isRefreshing ? 'Syncing...' : 'Refresh Status'}</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleCopyTracking(order.trackingNumber)}
                            className={`px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors flex items-center gap-1 border cursor-pointer ${
                              isCopied
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                            }`}
                            title="Copy ShipVex Tracking ID"
                          >
                            <i className={`fa-solid ${isCopied ? 'fa-check' : 'fa-copy'}`} />
                            <span className="font-mono">{order.trackingNumber}</span>
                          </button>
                        </div>
                      </div>

                      {/* Live Sync Status Notice Banner */}
                      {syncNotices[order.id] && (
                        <div
                          className={`mb-2 px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between animate-in fade-in slide-in-from-top-1 duration-200 border ${
                            syncNotices[order.id].changed
                              ? 'bg-emerald-50 text-emerald-900 border-emerald-200 shadow-2xs'
                              : 'bg-blue-50 text-[#004F9A] border-blue-200 shadow-2xs'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <i
                              className={`fa-solid ${
                                syncNotices[order.id].changed
                                  ? 'fa-circle-check text-emerald-600'
                                  : 'fa-arrows-rotate text-[#0071DC]'
                              }`}
                            />
                            <span>{syncNotices[order.id].message}</span>
                          </div>
                          <span className="text-[10px] font-mono text-gray-500 bg-white px-2 py-0.5 rounded-full border border-gray-200 shadow-2xs">
                            ShipVex Peer Sync
                          </span>
                        </div>
                      )}

                      {/* Visual 5-Step Stepper Inside Aislexa */}
                      <div className="bg-white p-3.5 rounded-xl border border-blue-100 shadow-2xs my-2">
                        <div className="grid grid-cols-5 gap-1.5 relative">
                          {steps.map((st) => {
                            const isDone = st.num <= currentStep;
                            const isCurrent = st.num === currentStep;

                            return (
                              <div key={st.num} className="flex flex-col items-center text-center">
                                <div
                                  className={`w-8 h-8 rounded-full flex items-center justify-center text-xs transition-all shadow-2xs ${
                                    isCurrent
                                      ? 'bg-[#0071DC] text-white ring-4 ring-blue-100 scale-105'
                                      : isDone
                                      ? 'bg-emerald-600 text-white'
                                      : 'bg-gray-100 text-gray-400 border border-gray-200'
                                  }`}
                                >
                                  <i className={st.icon} />
                                </div>
                                <span
                                  className={`text-[10px] mt-1.5 leading-tight font-medium ${
                                    isCurrent ? 'font-bold text-[#0071DC]' : isDone ? 'text-gray-800' : 'text-gray-400'
                                  }`}
                                >
                                  {st.label}
                                </span>
                              </div>
                            );
                          })}
                        </div>

                        {/* Estimated Arrival Note */}
                        <div className="mt-3 pt-2.5 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
                          <span className="flex items-center gap-1.5">
                            <i className="fa-solid fa-clock text-[#0071DC]" />
                            <span>ETA: <strong className="text-gray-800">{order.estimatedDelivery || 'In 1 Business Day'}</strong></span>
                          </span>
                          <button
                            type="button"
                            onClick={() => setExpandedTrackingId(isExpanded ? null : order.id)}
                            className="text-[#0071DC] font-semibold hover:underline flex items-center gap-1 cursor-pointer"
                          >
                            <span>{isExpanded ? 'Hide Checkpoints' : 'View Checkpoints'}</span>
                            <i className={`fa-solid fa-chevron-down text-[10px] transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                          </button>
                        </div>
                      </div>

                      {/* Expandable Detailed Checkpoints Timeline */}
                      {isExpanded && (
                        <div className="mt-3 p-3 bg-white rounded-xl border border-gray-200 text-xs space-y-2 animate-in fade-in duration-150">
                          <div className="font-bold text-gray-800 uppercase tracking-wider text-[10px] mb-1">
                            GPS Transit Checkpoints Log:
                          </div>
                          {(order.checkpoints || []).map((cp, cIdx) => (
                            <div
                              key={cIdx}
                              className={`flex items-start gap-2.5 p-2 rounded-lg ${
                                cp.active ? 'bg-blue-50 text-blue-900 font-semibold' : 'text-gray-600'
                              }`}
                            >
                              <div
                                className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 mt-0.5 text-[9px] ${
                                  cp.active
                                    ? 'bg-[#0071DC] text-white animate-pulse'
                                    : cp.completed
                                    ? 'bg-emerald-100 text-emerald-700'
                                    : 'bg-gray-200 text-gray-400'
                                }`}
                              >
                                <i className={`fa-solid ${cp.completed ? 'fa-check' : 'fa-circle'}`} />
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex justify-between gap-2">
                                  <span className="font-bold">{cp.location}</span>
                                  <span className="font-mono text-[10px] text-gray-400">{cp.time}</span>
                                </div>
                                <p className="text-[11px] text-gray-500 mt-0.5">{cp.description}</p>
                              </div>
                            </div>
                          ))}

                          <div className="pt-2 border-t border-gray-100 text-right">
                            <button
                              type="button"
                              onClick={() => handleOpenShipVex(order.trackingNumber)}
                              className="text-xs text-[#0071DC] hover:underline font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <i className="fa-solid fa-arrow-up-right-from-square text-[10px]" />
                              Inspect on ShipVex Peer Portal (:5174)
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Itemized Products */}
                    <div className="p-4 space-y-3">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                        Package Contents ({order.items.reduce((s, it) => s + it.quantity, 0)} items)
                      </div>
                      <div className="space-y-2">
                        {order.items.map((cartItem) => (
                          <div
                            key={cartItem.id}
                            className="flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <img
                                src={cartItem.product.image}
                                alt={cartItem.product.name}
                                className="w-9 h-9 object-cover rounded-md border border-gray-200 shrink-0"
                              />
                              <div className="min-w-0">
                                <p className="font-semibold text-gray-800 truncate">
                                  {cartItem.product.name}
                                </p>
                                <p className="text-[11px] text-gray-500">
                                  Size: {cartItem.size} · Qty: {cartItem.quantity}
                                </p>
                              </div>
                            </div>
                            <span className="font-medium text-gray-900 shrink-0">
                              ${(cartItem.product.price * cartItem.quantity).toFixed(2)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Order Financial Footer */}
                    <div className="px-4 py-3 bg-gray-50/70 border-t border-gray-100 flex items-center justify-between text-xs text-gray-600">
                      <span>Subtotal: ${order.subtotal.toFixed(2)} · Shipping: ${order.shippingCost.toFixed(2)}</span>
                      <span className="font-bold text-gray-900 text-sm">
                        Paid: ${order.total.toFixed(2)}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Drawer Footer */}
          <div className="p-4 bg-white border-t border-gray-200 flex items-center justify-between text-xs text-gray-500">
            <span className="flex items-center gap-1.5">
              <i className="fa-solid fa-globe text-[#0071DC]" />
              Worldwide Agentic Web MVP 0.3
            </span>
            <button
              onClick={onClose}
              className="px-4 py-1.5 font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
};
