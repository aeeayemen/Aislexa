import type { CustomerUser, AislexaOrder, CustomerAddress, TrackingCheckpoint } from '../types/agentWeb';
import { CATALOG } from '../data/catalog';

const STORAGE_KEY_CURRENT_USER = 'aislexa_current_user';
const STORAGE_KEY_USERS = 'aislexa_users';
const ORDERS_KEY_PREFIX = 'aislexa_orders_';

export const DEMO_USER_ID = 'usr-sarah-demo';

export const DEMO_ADDRESS: CustomerAddress = {
  recipientName: 'Sarah Al-Mansoor',
  phone: '+1 (512) 555-0194',
  street: '742 Evergreen Terrace, Suite 200',
  city: 'Austin, TX',
  postalCode: '12364',
  country: 'United States',
  isDefault: true,
};

export const DEMO_USER: CustomerUser = {
  id: DEMO_USER_ID,
  name: 'Sarah Al-Mansoor',
  email: 'sarah.mansoor@example.com',
  phone: '+1 (512) 555-0194',
  isDemo: true,
  avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
  address: DEMO_ADDRESS,
  createdAt: '2026-01-15T10:00:00.000Z',
};

export function createInitialDemoOrders(): AislexaOrder[] {
  const p1 = CATALOG[0]; // Linen Overshirt
  const p2 = CATALOG[2] || CATALOG[1]; // Active Tee or Denim
  const p3 = CATALOG[3] || CATALOG[0]; // Jacket / Shoes

  const checkpointsInTransit: TrackingCheckpoint[] = [
    {
      time: 'Yesterday 09:30 AM',
      location: 'Aislexa Fulfillment Depot (Hub 01)',
      description: 'Order Confirmed, Verified & Barcode Affixed',
      completed: true,
      active: false,
    },
    {
      time: 'Yesterday 04:00 PM',
      location: 'Central Logistics Terminal',
      description: 'Handed Over to ShipVex Air Express (DHL Partner)',
      completed: true,
      active: false,
    },
    {
      time: 'Today 06:15 AM',
      location: 'Austin, TX Regional Air Sort Hub',
      description: 'In Transit — Customs Cleared & Sorted to Local Delivery Depot',
      completed: true,
      active: true,
    },
    {
      time: 'Pending',
      location: 'Austin, TX Local Metro Delivery Van #14',
      description: 'Out for Delivery with Mobile POS Courier Unit',
      completed: false,
      active: false,
    },
    {
      time: 'Pending',
      location: '742 Evergreen Terrace, Suite 200',
      description: 'Final Delivery & Digital Proof of Receipt',
      completed: false,
      active: false,
    },
  ];

  const checkpointsDelivered: TrackingCheckpoint[] = [
    {
      time: '3 Days Ago 11:00 AM',
      location: 'Aislexa Automated Warehouse',
      description: 'Order Packaged & QC Inspected',
      completed: true,
      active: false,
    },
    {
      time: '3 Days Ago 05:00 PM',
      location: 'Central Hub Terminal',
      description: 'Dispatched with ShipVex Ground Linehaul',
      completed: true,
      active: false,
    },
    {
      time: '2 Days Ago 08:30 AM',
      location: 'Austin, TX Eastern Sorting Facility',
      description: 'Sorted to Neighborhood Zone',
      completed: true,
      active: false,
    },
    {
      time: 'Yesterday 09:15 AM',
      location: 'Austin, TX Olaya Courier Sector',
      description: 'Out for Final Mile Delivery',
      completed: true,
      active: false,
    },
    {
      time: 'Yesterday 02:40 PM',
      location: '742 Evergreen Terrace, Suite 200',
      description: 'Delivered & Signed by Sarah Al-Mansoor',
      completed: true,
      active: true,
    },
  ];

  const inTransitOrder: AislexaOrder = {
    id: 'ALX-2026-8841',
    userId: DEMO_USER_ID,
    timestamp: 'Yesterday at 09:30 AM',
    items: [
      {
        id: 'demo-it-1',
        product: p1,
        size: 'M',
        quantity: 1,
        addedAt: '2026-11-24T09:30:00.000Z',
      },
      {
        id: 'demo-it-2',
        product: p2,
        size: 'L',
        quantity: 1,
        addedAt: '2026-11-24T09:30:00.000Z',
      },
    ],
    subtotal: p1.price + p2.price,
    shippingTier: {
      id: 'express',
      name: 'Priority Air Express',
      price: 14.5,
      sla: '1–2 Business Days',
      carrier: 'ShipVex Air Express (DHL Partner)',
      isFree: false,
    },
    shippingCost: 14.5,
    total: p1.price + p2.price + 14.5,
    destinationCity: 'Austin, TX',
    shippingAddress: DEMO_ADDRESS,
    trackingNumber: 'SVX-84920-RYD',
    status: 'In Transit',
    currentStep: 3,
    carrierPartner: 'ShipVex Air Express (Partner: DHL)',
    estimatedDelivery: 'Tomorrow by 2:00 PM',
    lastCheckpoint: 'Austin, TX Regional Air Sort Terminal · Customs Cleared',
    checkpoints: checkpointsInTransit,
    lastUpdated: new Date().toISOString(),
  };

  const deliveredOrder: AislexaOrder = {
    id: 'ALX-2026-1042',
    userId: DEMO_USER_ID,
    timestamp: '3 Days Ago at 11:00 AM',
    items: [
      {
        id: 'demo-it-3',
        product: p3,
        size: 'One Size',
        quantity: 1,
        addedAt: '2026-11-22T11:00:00.000Z',
      },
    ],
    subtotal: p3.price,
    shippingTier: {
      id: 'standard',
      name: 'Standard Ground',
      price: 0.0,
      sla: '3–5 Business Days',
      carrier: 'ShipVex Ground Logistics',
      isFree: true,
    },
    shippingCost: 0.0,
    total: p3.price,
    destinationCity: 'Austin, TX',
    shippingAddress: DEMO_ADDRESS,
    trackingNumber: 'SVX-99412-RYD',
    status: 'Delivered',
    currentStep: 5,
    carrierPartner: 'ShipVex Ground Logistics',
    estimatedDelivery: 'Delivered Successfully',
    lastCheckpoint: 'Final Delivery Confirmed & Signed at Reception',
    checkpoints: checkpointsDelivered,
    lastUpdated: new Date().toISOString(),
  };

  return [inTransitOrder, deliveredOrder];
}

/**
 * Retrieve current signed-in user from localStorage (returns null when signed out / browse-only)
 */
export function getCurrentUser(): CustomerUser | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CURRENT_USER);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch {
    // ignore
  }
  return null;
}

export function setCurrentUser(user: CustomerUser | null): void {
  try {
    if (user) {
      localStorage.setItem(STORAGE_KEY_CURRENT_USER, JSON.stringify(user));
      saveUser(user);
    } else {
      localStorage.removeItem(STORAGE_KEY_CURRENT_USER);
    }
  } catch {
    // ignore
  }
}

export function getAllUsers(): CustomerUser[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_USERS);
    if (raw) {
      const list: CustomerUser[] = JSON.parse(raw);
      if (!list.some((u) => u.id === DEMO_USER_ID)) {
        list.unshift(DEMO_USER);
      }
      return list;
    }
  } catch {
    // ignore
  }
  return [DEMO_USER];
}

export function saveUser(user: CustomerUser): void {
  try {
    const users = getAllUsers();
    const idx = users.findIndex((u) => u.id === user.id);
    if (idx >= 0) {
      users[idx] = user;
    } else {
      users.push(user);
    }
    localStorage.setItem(STORAGE_KEY_USERS, JSON.stringify(users));
  } catch {
    // ignore
  }
}

/**
 * Get orders for a given user ID (returns empty array for signed-out visitors)
 */
export function getOrdersForUser(userId?: string | null): AislexaOrder[] {
  if (!userId || userId === 'guest') {
    return [];
  }

  const key = ORDERS_KEY_PREFIX + userId;
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch {
    // ignore
  }

  // If this is the demo user and no orders yet, seed them
  if (userId === DEMO_USER_ID) {
    const initial = createInitialDemoOrders();
    saveOrdersForUser(userId, initial);
    return initial;
  }

  return [];
}

export function saveOrdersForUser(userId: string, orders: AislexaOrder[]): void {
  if (!userId || userId === 'guest') return;
  const key = ORDERS_KEY_PREFIX + userId;
  try {
    localStorage.setItem(key, JSON.stringify(orders));
  } catch {
    // ignore
  }
}

export function addOrderForUser(userId: string, newOrder: AislexaOrder): AislexaOrder[] {
  const orders = getOrdersForUser(userId);
  const updated = [newOrder, ...orders];
  saveOrdersForUser(userId, updated);
  return updated;
}

/**
 * Updates order with live tracking telemetry from ShipVex (ONLY if it changed or needs update)
 */
export function updateOrderWithLiveTracking(
  userId: string,
  orderId: string,
  liveData: {
    currentStep: number;
    status: AislexaOrder['status'];
    lastCheckpoint: string;
    estimatedDelivery?: string;
    checkpoints?: TrackingCheckpoint[];
  }
): { order: AislexaOrder; changed: boolean } | null {
  const orders = getOrdersForUser(userId);
  const target = orders.find((o) => o.id === orderId);
  if (!target) return null;

  const changed =
    target.currentStep !== liveData.currentStep ||
    target.status !== liveData.status ||
    (liveData.lastCheckpoint && target.lastCheckpoint !== liveData.lastCheckpoint);

  if (!changed) {
    return { order: target, changed: false };
  }

  const updatedOrder: AislexaOrder = {
    ...target,
    currentStep: liveData.currentStep,
    status: liveData.status,
    lastCheckpoint: liveData.lastCheckpoint,
    estimatedDelivery: liveData.estimatedDelivery || target.estimatedDelivery,
    checkpoints: liveData.checkpoints && liveData.checkpoints.length > 0 ? liveData.checkpoints : target.checkpoints,
    lastUpdated: new Date().toISOString(),
  };

  const updatedList = orders.map((o) => (o.id === orderId ? updatedOrder : o));
  saveOrdersForUser(userId, updatedList);
  return { order: updatedOrder, changed: true };
}

/**
 * Advance order milestone (Step 1 -> 2 -> 3 -> 4 -> 5)
 */
export function advanceOrderMilestone(userId: string, orderId: string): AislexaOrder | null {
  const orders = getOrdersForUser(userId);
  const target = orders.find((o) => o.id === orderId);
  if (!target) return null;

  const currentStep = target.currentStep || 2;
  if (currentStep >= 5) return target;

  const nextStep = currentStep + 1;
  const nowStr = 'Just now';

  const defaultCheckpoints = target.checkpoints || [
    { time: '1 Day Ago', location: 'Fulfillment Hub', description: 'Order Confirmed & Packed', completed: true, active: false },
    { time: 'Yesterday', location: 'Carrier Depot', description: 'Handed Over to ShipVex', completed: true, active: false },
    { time: 'Today', location: 'Sorting Hub', description: 'In Transit — Processing', completed: false, active: false },
    { time: 'Pending', location: 'Local Delivery Van', description: 'Out for Delivery', completed: false, active: false },
    { time: 'Pending', location: target.destinationCity, description: 'Final Delivery & Receipt', completed: false, active: false },
  ];

  const updatedCheckpoints: TrackingCheckpoint[] = defaultCheckpoints.map((cp, idx) => {
    const stepNum = idx + 1;
    if (stepNum < nextStep) {
      return { ...cp, completed: true, active: false };
    }
    if (stepNum === nextStep) {
      return { ...cp, time: nowStr, completed: true, active: true };
    }
    return { ...cp, completed: false, active: false };
  });

  let nextStatus: AislexaOrder['status'] = 'In Transit';
  let nextEta = target.estimatedDelivery || 'In 1 Business Day';

  if (nextStep === 3) {
    nextStatus = 'In Transit';
    nextEta = 'Tomorrow by 2:00 PM';
  } else if (nextStep === 4) {
    nextStatus = 'Out for Delivery';
    nextEta = 'Today by 5:30 PM';
  } else if (nextStep === 5) {
    nextStatus = 'Delivered';
    nextEta = 'Delivered Successfully';
  }

  const updatedOrder: AislexaOrder = {
    ...target,
    currentStep: nextStep,
    status: nextStatus,
    estimatedDelivery: nextEta,
    lastCheckpoint: updatedCheckpoints[nextStep - 1]?.description || 'Updated',
    checkpoints: updatedCheckpoints,
    lastUpdated: new Date().toISOString(),
  };

  const updatedList = orders.map((o) => (o.id === orderId ? updatedOrder : o));
  saveOrdersForUser(userId, updatedList);
  return updatedOrder;
}

/**
 * Initialize storage with default Sarah Al-Mansoor account & orders if completely fresh
 */
export function initializeAuthAndDemo(): { user: CustomerUser | null; orders: AislexaOrder[] } {
  const user = getCurrentUser();
  const orders = user ? getOrdersForUser(user.id) : [];
  return { user, orders };
}
