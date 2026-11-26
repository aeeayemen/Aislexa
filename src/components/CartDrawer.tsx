import React, { useState, useEffect } from 'react';
import type { CartItem, AislexaOrder, ShippingTierOption, CustomerUser, TrackingCheckpoint } from '../types/agentWeb';
import { useLanguage } from '../context/LanguageContext';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  cart: CartItem[];
  onRemoveItem: (id: string) => void;
  onClearCart: () => void;
  onUpdateQuantity?: (id: string, newQty: number) => void;
  onRequestShippingQuote: () => void;
  onOrderPlaced?: (order: AislexaOrder) => Promise<{ syncedToShipVex: boolean; shipvexError?: string } | void> | void;
  onOpenOrders?: () => void;
  currentUser?: CustomerUser | null;
  onOpenAuth?: () => void;
}

export const CartDrawer: React.FC<Props> = ({
  isOpen,
  onClose,
  cart,
  onRemoveItem,
  onClearCart,
  onUpdateQuantity,
  onRequestShippingQuote,
  onOrderPlaced,
  onOpenOrders,
  currentUser,
  onOpenAuth,
}) => {
  const [selectedTierId, setSelectedTierId] = useState<'standard' | 'express' | 'sameday'>('standard');
  const [destinationCity, setDestinationCity] = useState(currentUser?.address?.city || 'Austin, TX');
  const [recipientName, setRecipientName] = useState(currentUser?.address?.recipientName || currentUser?.name || '');
  const [streetAddress, setStreetAddress] = useState(currentUser?.address?.street || '');
  const [recipientPhone, setRecipientPhone] = useState(currentUser?.address?.phone || '');
  const [confirmedOrder, setConfirmedOrder] = useState<AislexaOrder | null>(null);
  const [copiedTracking, setCopiedTracking] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [shipvexSyncWarning, setShipvexSyncWarning] = useState<string | null>(null);
  const { t, pick } = useLanguage();

  useEffect(() => {
    if (currentUser) {
      if (currentUser.address?.city) setDestinationCity(currentUser.address.city);
      if (currentUser.address?.recipientName || currentUser.name) {
        setRecipientName(currentUser.address?.recipientName || currentUser.name);
      }
      if (currentUser.address?.street) setStreetAddress(currentUser.address.street);
      if (currentUser.address?.phone || currentUser.phone) {
        setRecipientPhone(currentUser.address?.phone || currentUser.phone);
      }
    } else {
      setRecipientName('');
      setStreetAddress('');
      setRecipientPhone('');
    }
  }, [currentUser]);

  if (!isOpen) return null;

  const subtotal = cart.reduce((acc, item) => acc + item.product.price * item.quantity, 0);

  // ShipVex Dynamic Shipping Tiers
  const qualifiesForFreeGround = subtotal >= 100;

  const shippingTiers: Record<'standard' | 'express' | 'sameday', ShippingTierOption> = {
    standard: {
      id: 'standard',
      name: 'Standard Ground',
      price: qualifiesForFreeGround ? 0.0 : 8.5,
      sla: '3–5 Business Days',
      carrier: 'ShipVex Ground Logistics',
      isFree: qualifiesForFreeGround,
    },
    express: {
      id: 'express',
      name: 'Priority Air Express',
      price: 14.5,
      sla: '1–2 Business Days',
      carrier: 'ShipVex Air Express (DHL Partner)',
      isFree: false,
    },
    sameday: {
      id: 'sameday',
      name: 'Same-Day Priority Dispatch',
      price: 24.0,
      sla: 'Today by 7:00 PM',
      carrier: 'ShipVex Same-Day Fleet',
      isFree: false,
    },
  };

  const selectedTier = shippingTiers[selectedTierId];
  const grandTotal = subtotal + selectedTier.price;

  const handlePlaceOrder = async () => {
    if (cart.length === 0 || isSubmitting) return;
    setIsSubmitting(true);
    setShipvexSyncWarning(null);

    const orderId = `ALX-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const trackingSuffix = destinationCity.toUpperCase().includes('JED')
      ? 'JED'
      : destinationCity.toUpperCase().includes('DMM')
      ? 'DMM'
      : destinationCity.toUpperCase().includes('DXB')
      ? 'DXB'
      : 'RYD';
    const trackingNumber = `SVX-${Math.floor(10000 + Math.random() * 90000)}-${trackingSuffix}`;

    const checkpoints: TrackingCheckpoint[] = [
      {
        time: 'Just now',
        location: 'Aislexa Fulfillment Depot (Hub 01)',
        description: 'Order Confirmed, Verified & Barcode Affixed',
        completed: true,
        active: false,
      },
      {
        time: 'Just now',
        location: 'Central Logistics Terminal',
        description: `Carrier Package Handover to ${selectedTier.carrier}`,
        completed: true,
        active: true,
      },
      {
        time: 'Scheduled',
        location: `${destinationCity} Regional Cargo Sort Hub`,
        description: 'In Transit — Processing & Customs Clearance',
        completed: false,
        active: false,
      },
      {
        time: 'Scheduled',
        location: `${destinationCity} Local Delivery Van`,
        description: 'Out for Final Mile Delivery with Mobile POS Unit',
        completed: false,
        active: false,
      },
      {
        time: 'Pending',
        location: streetAddress || destinationCity,
        description: `Final Delivery & Signature by ${recipientName}`,
        completed: false,
        active: false,
      },
    ];

    const newOrder: AislexaOrder = {
      id: orderId,
      userId: currentUser?.id || 'usr-sarah-demo',
      timestamp: 'Just now',
      items: [...cart],
      subtotal,
      shippingTier: selectedTier,
      shippingCost: selectedTier.price,
      total: grandTotal,
      destinationCity,
      shippingAddress: {
        recipientName,
        phone: recipientPhone,
        street: streetAddress,
        city: destinationCity,
        country: 'United States',
      },
      trackingNumber,
      status: 'In Transit',
      currentStep: 2,
      carrierPartner: selectedTier.carrier,
      estimatedDelivery: selectedTier.sla,
      lastCheckpoint: `Carrier Handover — Dispatched with ${selectedTier.carrier}`,
      checkpoints,
      lastUpdated: new Date().toISOString(),
    };

    try {
      const syncResult = await onOrderPlaced?.(newOrder);
      if (syncResult && syncResult.syncedToShipVex === false) {
        setShipvexSyncWarning(
          syncResult.shipvexError || 'Could not confirm shipment sync with ShipVex cloud.'
        );
      }
      onClearCart();
      setConfirmedOrder(newOrder);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyTracking = (trackNum: string) => {
    navigator.clipboard.writeText(trackNum);
    setCopiedTracking(true);
    setTimeout(() => setCopiedTracking(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <aside className="w-screen max-w-md bg-white shadow-2xl flex flex-col transform transition-transform animate-in slide-in-from-right duration-300">
          {/* Header */}
          <div className="bg-[#0071DC] text-white px-6 py-5 flex items-center justify-between shadow-md">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center text-white">
                <i className="fa-solid fa-cart-shopping text-base" />
              </div>
              <div>
                <h3 className="text-lg font-bold tracking-tight">{t.cartTitle}</h3>
                <p className="text-xs text-blue-100 flex items-center gap-1.5 mt-0.5">
                  <i className="fa-solid fa-shield-halved text-[10px]" />
                  {t.cartSubtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {cart.length > 0 && (
                <button
                  onClick={onClearCart}
                  className="px-2.5 py-1 text-xs text-white/80 hover:text-white hover:bg-white/10 rounded transition-colors"
                  title="Clear Cart"
                >
                  Clear
                </button>
              )}
              <button
                onClick={onClose}
                className="w-8 h-8 rounded-full flex items-center justify-center text-white hover:bg-white/20 transition-colors cursor-pointer"
              >
                <i className="fa-solid fa-xmark text-lg" />
              </button>
            </div>
          </div>

          {/* Cart Body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-[#F2F4F7]">
            {confirmedOrder ? (
              /* ORDER CONFIRMED RECEIPT VIEW */
              <div className="bg-white rounded-2xl border border-emerald-200 p-6 shadow-sm space-y-5 animate-in zoom-in-95 duration-200">
                {/* Top Success Badge */}
                <div className="text-center">
                  <div className="w-14 h-14 bg-emerald-100 text-emerald-700 rounded-full flex items-center justify-center text-2xl mx-auto mb-3 shadow-xs">
                    <i className="fa-solid fa-circle-check" />
                  </div>
                  <h3 className="text-lg font-extrabold text-slate-900">{t.orderConfirmed}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {t.orderIdLabel} <strong className="text-slate-800">{confirmedOrder.id}</strong>
                  </p>
                </div>

                {shipvexSyncWarning && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-start gap-2">
                    <i className="fa-solid fa-triangle-exclamation text-amber-600 mt-0.5" />
                    <div>
                      <div className="font-bold">{t.syncWarningTitle}</div>
                      <div className="text-[11px] mt-0.5">{shipvexSyncWarning}</div>
                    </div>
                  </div>
                )}

                {/* Primary Action Button: Open in My Orders */}
                <div className="pt-1">
                  <button
                    onClick={() => {
                      setConfirmedOrder(null);
                      onClose();
                      onOpenOrders?.();
                    }}
                    className="w-full py-3 bg-[#0071DC] hover:bg-[#004F9A] text-white text-xs font-bold rounded-xl shadow-md transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <i className="fa-solid fa-box-open text-sm text-[#FFC220]" />
                    <span>{t.viewInMyOrders}</span>
                  </button>
                </div>

                {/* ShipVex Carrier Tracking Card */}
                <div className="bg-blue-50/80 border border-blue-200 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-bold text-[#004F9A]">
                      <i className="fa-solid fa-truck-fast text-sm" />
                      <span>ShipVex Smart Carrier Handoff</span>
                    </div>
                    <span className="text-[10px] bg-blue-100 text-[#0071DC] font-bold px-2 py-0.5 rounded-full">
                      Peer Network
                    </span>
                  </div>

                  <div className="bg-white p-3 rounded-lg border border-blue-100 space-y-2">
                    <div className="text-[11px] text-slate-500 font-medium">Tracking Number:</div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-sm font-bold text-[#0071DC]">
                        {confirmedOrder.trackingNumber}
                      </span>
                      <button
                        onClick={() => handleCopyTracking(confirmedOrder.trackingNumber)}
                        className={`px-2.5 py-1 rounded text-xs font-medium transition-colors flex items-center gap-1 border ${
                          copiedTracking
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <i className={`fa-solid ${copiedTracking ? 'fa-check' : 'fa-copy'} text-[10px]`} />
                        <span>{copiedTracking ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="text-xs text-slate-600 flex justify-between items-center pt-1">
                    <span>Estimated Delivery SLA:</span>
                    <span className="font-bold text-slate-900">{confirmedOrder.shippingTier.sla}</span>
                  </div>
                </div>

                {/* Secondary navigation */}
                <div className="text-center">
                  <button
                    onClick={() => {
                      setConfirmedOrder(null);
                      onClose();
                    }}
                    className="text-xs text-slate-500 hover:text-slate-800 font-semibold cursor-pointer underline"
                  >
                    Close &amp; Continue Shopping
                  </button>
                </div>
              </div>
            ) : cart.length === 0 ? (
              /* Empty Cart / Signed-out prompt */
              <div className="h-full flex flex-col items-center justify-center text-center text-[#64748B] py-16 px-4">
                {!currentUser ? (
                  <>
                    <div className="w-16 h-16 rounded-full bg-blue-50 text-[#0071DC] flex items-center justify-center text-2xl mb-3 shadow-inner">
                      <i className="fa-solid fa-lock" />
                    </div>
                    <p className="text-base font-bold text-[#1E293B]">Sign In to View Your Cart</p>
                    <p className="text-xs text-[#64748B] mt-1.5 max-w-xs leading-relaxed">
                      You are in Browse-Only Mode. Sign in or create an account to add items, view your saved cart, and checkout.
                    </p>
                    <button
                      onClick={() => {
                        onClose();
                        onOpenAuth?.();
                      }}
                      className="mt-5 px-6 py-2.5 rounded-full bg-[#0071DC] hover:bg-[#004F9A] text-white text-xs font-bold transition-all shadow-md cursor-pointer flex items-center gap-2"
                    >
                      <i className="fa-solid fa-circle-user text-[#FFC220]" />
                      <span>Sign In / Create Account</span>
                    </button>
                  </>
                ) : (
                  <>
                    <i className="fa-solid fa-cart-shopping text-4xl text-slate-300 mb-3" />
                    <p className="text-sm font-bold text-[#1E293B]">Your cart is empty</p>
                    <p className="text-xs text-[#64748B] mt-1 max-w-xs">
                      Browse our departments or tap &quot;Ask AI Shopping Assistant&quot; to find great deals!
                    </p>
                  </>
                )}
              </div>
            ) : (
              /* Cart Item List */
              cart.map((item) => (
                <div
                  key={item.id}
                  className="flex gap-3 p-3.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs"
                >
                  <img
                    src={item.product.image}
                    alt={item.product.name}
                    className="w-16 h-16 rounded-xl object-contain bg-slate-50 p-1 shrink-0 border border-slate-100"
                  />
                  <div className="flex-1 flex flex-col justify-between">
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="font-semibold text-xs text-[#1E293B] line-clamp-1">
                          {pick(item.product, 'title') || item.product.name}
                        </h4>
                        <p className="text-[11px] text-[#64748B] mt-0.5">
                          Size: <span className="text-[#0071DC] font-bold">{item.size}</span> · ${item.product.price.toFixed(2)}
                        </p>
                      </div>
                      <button
                        onClick={() => onRemoveItem(item.id)}
                        className="text-[#64748B] hover:text-rose-600 p-1 transition-colors cursor-pointer"
                        title="Remove item"
                      >
                        <i className="fa-solid fa-trash-can text-xs" />
                      </button>
                    </div>

                    <div className="flex justify-between items-center pt-2">
                      <div className="flex items-center gap-2 bg-[#F2F4F7] border border-[#E2E8F0] rounded-full px-2 py-0.5">
                        <button
                          onClick={() => {
                            if (item.quantity > 1) {
                              onUpdateQuantity?.(item.id, item.quantity - 1);
                            } else {
                              onRemoveItem(item.id);
                            }
                          }}
                          className="text-[#64748B] hover:text-[#1E293B] cursor-pointer"
                        >
                          <i className="fa-solid fa-minus text-[10px]" />
                        </button>
                        <span className="font-bold text-[#1E293B] text-xs">{item.quantity}</span>
                        <button
                          onClick={() => onUpdateQuantity?.(item.id, item.quantity + 1)}
                          className="text-[#64748B] hover:text-[#1E293B] cursor-pointer"
                        >
                          <i className="fa-solid fa-plus text-[10px]" />
                        </button>
                      </div>

                      <span className="text-[#1E293B] font-extrabold text-sm">
                        ${(item.product.price * item.quantity).toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer & Checkout Form */}
          {cart.length > 0 && !confirmedOrder && (
            <div className="bg-[#F8FAFC] px-6 py-4 border-t border-[#E2E8F0] space-y-3.5 shrink-0 max-h-[50vh] overflow-y-auto">
              {/* Shipping Recipient & Address */}
              <div className="p-3 bg-white rounded-xl border border-slate-200 text-xs space-y-2">
                <div className="flex items-center justify-between text-slate-800 font-bold">
                  <span className="flex items-center gap-1.5">
                    <i className="fa-solid fa-location-dot text-[#0071DC]" />
                    <span>Delivery Address</span>
                  </span>
                  <span className="text-[10px] bg-blue-50 text-[#0071DC] px-2 py-0.5 rounded font-semibold">
                    {currentUser?.name || 'Sarah Al-Mansoor'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] text-slate-500 font-semibold block mb-0.5">Destination City</label>
                    <select
                      value={destinationCity}
                      onChange={(e) => setDestinationCity(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2 py-1 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#0071DC]"
                    >
                      <option value="Austin, TX">Austin, TX (Central Hub)</option>
                      <option value="San Francisco, CA">San Francisco, CA (West Coast)</option>
                      <option value="Chicago, IL">New York, NY (East Coast)</option>
                      <option value="Dubai">Dubai (Cross-Border)</option>
                      <option value="New York">New York</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500 font-semibold block mb-0.5">Recipient Name</label>
                    <input
                      type="text"
                      value={recipientName}
                      onChange={(e) => setRecipientName(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2 py-1 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#0071DC]"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] text-slate-500 font-semibold block mb-0.5">Street Address</label>
                  <input
                    type="text"
                    value={streetAddress}
                    onChange={(e) => setStreetAddress(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2 py-1 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#0071DC]"
                  />
                </div>
              </div>

              {/* Shipping Tier Selector (ShipVex Peer Rates) */}
              <div>
                <div className="flex items-center justify-between text-xs font-bold text-slate-700 mb-1.5">
                  <span className="flex items-center gap-1.5">
                    <i className="fa-solid fa-truck-fast text-[#0071DC]" />
                    <span>Select ShipVex Shipping Tier:</span>
                  </span>
                  <button
                    type="button"
                    onClick={onRequestShippingQuote}
                    className="text-[10px] text-[#0071DC] font-bold hover:underline cursor-pointer"
                  >
                    Consult AI Agent
                  </button>
                </div>

                <div className="space-y-1.5">
                  {(Object.keys(shippingTiers) as Array<'standard' | 'express' | 'sameday'>).map((tierKey) => {
                    const t = shippingTiers[tierKey];
                    const isSelected = selectedTierId === tierKey;

                    return (
                      <button
                        key={tierKey}
                        type="button"
                        onClick={() => setSelectedTierId(tierKey)}
                        className={`w-full p-2.5 rounded-xl border text-left flex items-center justify-between transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-blue-50/80 border-[#0071DC] ring-1 ring-[#0071DC] shadow-2xs'
                            : 'bg-white border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                            isSelected ? 'border-[#0071DC] bg-[#0071DC]' : 'border-slate-300'
                          }`}>
                            {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                          </span>
                          <div>
                            <div className="text-xs font-bold text-slate-800">{t.name}</div>
                            <div className="text-[10px] text-slate-500">{t.sla}</div>
                          </div>
                        </div>
                        <div className="text-xs font-mono font-bold">
                          {t.isFree ? (
                            <span className="text-emerald-600">FREE ($0.00)</span>
                          ) : (
                            <span className="text-slate-900">${t.price.toFixed(2)}</span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Price Breakdown */}
              <div className="space-y-1 text-xs pt-1 border-t border-slate-200">
                <div className="flex justify-between items-center text-[#64748B]">
                  <span>Items Subtotal:</span>
                  <span className="font-semibold text-[#1E293B]">${subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between items-center text-[#64748B]">
                  <span>ShipVex Shipping ({selectedTier.name}):</span>
                  <span className="font-semibold text-slate-800">
                    {selectedTier.isFree ? <span className="text-emerald-600 font-bold">FREE ($0.00)</span> : `$${selectedTier.price.toFixed(2)}`}
                  </span>
                </div>
                <div className="flex justify-between items-center text-sm font-bold text-[#1E293B] pt-1.5 border-t border-slate-200">
                  <span>Total Amount:</span>
                  <span className="text-[#0071DC] text-base font-extrabold font-mono">
                    ${grandTotal.toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Primary Checkout CTA Button */}
              <div className="pt-1">
                {!currentUser ? (
                  <button
                    onClick={() => {
                      onClose();
                      onOpenAuth?.();
                    }}
                    className="w-full flex items-center justify-center gap-2 py-3 rounded-full bg-[#0071DC] hover:bg-[#004F9A] text-white font-bold text-sm shadow-md transition-all cursor-pointer"
                  >
                    <i className="fa-solid fa-lock text-xs text-[#FFC220]" />
                    <span>Sign In to Complete Order</span>
                  </button>
                ) : (
                  <button
                    onClick={handlePlaceOrder}
                    disabled={isSubmitting}
                    className="w-full flex items-center justify-center gap-2 py-3 rounded-full bg-[#0071DC] hover:bg-[#004F9A] disabled:opacity-60 text-white font-bold text-sm shadow-md transition-all cursor-pointer"
                  >
                    <i className={`fa-solid ${isSubmitting ? 'fa-spinner fa-spin' : 'fa-lock'} text-xs text-[#FFC220]`} />
                    <span>{isSubmitting ? t.dispatchingOrder : `${t.placeOrder} · $${grandTotal.toFixed(2)}`}</span>
                  </button>
                )}
              </div>

              <div className="flex items-center justify-center gap-1.5 text-[10px] text-[#64748B] font-medium">
                <i className="fa-solid fa-shield-halved text-emerald-600 text-[10px]" />
                <span>Sly_Data Protected: Zero private credentials or keys shared with peer</span>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
