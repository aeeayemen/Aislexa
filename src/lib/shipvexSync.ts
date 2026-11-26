import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { AislexaOrder, TrackingCheckpoint } from '../types/agentWeb';

// Dedicated credentials for ShipVex Peer Logistics Service
const SHIPVEX_SUPABASE_URL = 'https://sgywbkkatrdeaghykltl.supabase.co';
const SHIPVEX_SUPABASE_KEY = 'sb_publishable_JRW10xr0Cn0ayRM7sunwVA_c5w6tY0Z';

let shipvexClient: SupabaseClient | null = null;

function getShipvexClient(): SupabaseClient | null {
  if (shipvexClient) return shipvexClient;
  try {
    shipvexClient = createClient(SHIPVEX_SUPABASE_URL, SHIPVEX_SUPABASE_KEY);
    return shipvexClient;
  } catch (err) {
    console.warn('Failed to initialize ShipVex client:', err);
    return null;
  }
}

export interface LiveShipmentStatus {
  trackingNumber: string;
  currentStep: number; // 1 to 5
  status: AislexaOrder['status'];
  statusText: string;
  lastCheckpoint: string;
  estimatedArrival: string;
  checkpoints: TrackingCheckpoint[];
  source: 'shipvex_cloud' | 'broadcast' | 'unchanged';
  changed: boolean;
}

// In-memory cross-tab channel for zero-latency peer updates
const CHANNEL_NAME = 'shipvex_tracking_sync';
let broadcastChannel: BroadcastChannel | null = null;
try {
  if (typeof BroadcastChannel !== 'undefined') {
    broadcastChannel = new BroadcastChannel(CHANNEL_NAME);
  }
} catch {
  // Ignore in environments without BroadcastChannel
}

export class ShipvexSyncService {
  /**
   * Listen to real-time events from ShipVex (e.g. if open in another tab/window)
   */
  public static subscribeToUpdates(onUpdate: (data: { trackingNumber: string; step: number; statusText: string }) => void): () => void {
    if (!broadcastChannel) return () => {};

    const handler = (event: MessageEvent) => {
      if (event.data?.type === 'SHIPMENT_UPDATED' && event.data?.trackingNumber) {
        onUpdate({
          trackingNumber: event.data.trackingNumber,
          step: event.data.step,
          statusText: event.data.statusText || '',
        });
      }
    };

    broadcastChannel.addEventListener('message', handler);
    return () => {
      broadcastChannel?.removeEventListener('message', handler);
    };
  }

  /**
   * Registers newly placed Aislexa order with ShipVex carrier database
   */
  public static async registerShipmentWithShipVex(
    order: AislexaOrder
  ): Promise<{ success: boolean; error?: string }> {
    const client = getShipvexClient();

    // 1. Broadcast locally so any open ShipVex tab sees it instantly
    try {
      broadcastChannel?.postMessage({
        type: 'SHIPMENT_REGISTERED',
        trackingNumber: order.trackingNumber,
        orderId: order.id,
        destinationCity: order.destinationCity,
        tier: order.shippingTier.name,
      });
    } catch {
      // ignore
    }

    if (!client) {
      return { success: false, error: 'ShipVex Supabase client is not initialized.' };
    }

    try {
      // Upsert into svx_shipments
      const shipmentPayload = {
        tracking_number: order.trackingNumber,
        carrier_name: order.carrierPartner || 'ShipVex Smart Freight',
        service_tier: order.shippingTier.name,
        origin_hub: 'Aislexa Fulfillment Depot (Hub 01)',
        destination_city: order.destinationCity,
        destination_address: order.shippingAddress?.street || '',
        weight_kg: 1.5,
        item_count: order.items.reduce((acc, it) => acc + it.quantity, 0),
        declared_value: order.subtotal,
        shipping_cost: order.shippingCost,
        current_step: order.currentStep || 2,
        status_text: order.status,
        last_checkpoint: order.lastCheckpoint || 'Carrier Intake Scanned',
        estimated_arrival: order.estimatedDelivery || 'In 2 Business Days',
        external_order_ref: order.id,
        notes: `Aislexa Checkout Order ${order.id}`,
        updated_at: new Date().toISOString(),
      };

      const { error: shipErr } = await client
        .from('svx_shipments')
        .upsert(shipmentPayload, { onConflict: 'tracking_number' });

      if (shipErr) {
        console.error('ShipVex shipment registration error:', shipErr.message);
        return { success: false, error: shipErr.message };
      }

      // Replace checkpoints cleanly (delete-then-insert avoids 42P10 when unique constraint is absent)
      if (order.checkpoints && order.checkpoints.length > 0) {
        await client
          .from('svx_tracking_checkpoints')
          .delete()
          .eq('tracking_number', order.trackingNumber);

        const cpPayload = order.checkpoints.map((cp, idx) => ({
          tracking_number: order.trackingNumber,
          step_number: idx + 1,
          time_label: cp.time,
          location: cp.location,
          description: cp.description,
          completed: cp.completed,
          active: cp.active,
        }));

        const { error: cpErr } = await client
          .from('svx_tracking_checkpoints')
          .insert(cpPayload);

        if (cpErr) {
          console.warn('ShipVex checkpoints insert notice:', cpErr.message);
        }
      }

      return { success: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error('Failed to register shipment with ShipVex:', msg);
      return { success: false, error: msg };
    }
  }

  /**
   * Fetches the REAL live tracking status of a shipment from ShipVex.
   * Compares with the current order status and only marks 'changed' if ShipVex state has actually differed!
   */
  public static async queryShipVexLiveStatus(
    trackingNumber: string,
    currentOrder: AislexaOrder
  ): Promise<LiveShipmentStatus> {
    const cleanId = trackingNumber.trim().toUpperCase();
    const client = getShipvexClient();

    // Default result assuming no change unless ShipVex explicitly reports different state
    const fallbackStatus: LiveShipmentStatus = {
      trackingNumber: cleanId,
      currentStep: currentOrder.currentStep || 2,
      status: currentOrder.status,
      statusText: currentOrder.status,
      lastCheckpoint: currentOrder.lastCheckpoint || 'In Transit via ShipVex',
      estimatedArrival: currentOrder.estimatedDelivery || 'In 1 Business Day',
      checkpoints: currentOrder.checkpoints || [],
      source: 'unchanged',
      changed: false,
    };

    if (!client) {
      return fallbackStatus;
    }

    try {
      // 1. Query svx_shipments on ShipVex Supabase
      const { data: shipment, error: shipErr } = await client
        .from('svx_shipments')
        .select('*')
        .eq('tracking_number', cleanId)
        .maybeSingle();

      if (shipErr || !shipment) {
        // If not found by full trackingNumber, try prefix match (without city code)
        const prefix = cleanId.split('-').slice(0, 2).join('-');
        const { data: prefixShipment } = await client
          .from('svx_shipments')
          .select('*')
          .ilike('tracking_number', `${prefix}%`)
          .order('updated_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (!prefixShipment) {
          return fallbackStatus;
        }

        return this.processShipmentData(prefixShipment, currentOrder, client);
      }

      return this.processShipmentData(shipment, currentOrder, client);
    } catch (err) {
      console.warn('Error querying ShipVex live status:', err);
      return fallbackStatus;
    }
  }

  private static async processShipmentData(
    shipment: any,
    currentOrder: AislexaOrder,
    client: SupabaseClient
  ): Promise<LiveShipmentStatus> {
    const liveStep = Math.min(5, Math.max(1, Number(shipment.current_step) || currentOrder.currentStep || 2));

    // Convert step to Aislexa Order Status
    let mappedStatus: AislexaOrder['status'] = 'In Transit';
    if (liveStep >= 5) {
      mappedStatus = 'Delivered';
    } else if (liveStep === 4) {
      mappedStatus = 'Out for Delivery';
    } else if (liveStep === 1) {
      mappedStatus = 'Confirmed';
    } else {
      mappedStatus = 'In Transit';
    }

    // Fetch live checkpoints from svx_tracking_checkpoints
    let liveCheckpoints: TrackingCheckpoint[] = currentOrder.checkpoints || [];
    try {
      const { data: cpData } = await client
        .from('svx_tracking_checkpoints')
        .select('*')
        .eq('tracking_number', shipment.tracking_number)
        .order('step_number', { ascending: true });

      if (cpData && cpData.length > 0) {
        liveCheckpoints = cpData.map((cp: any) => ({
          time: cp.time_label || 'Live',
          location: cp.location || '',
          description: cp.description || '',
          completed: Boolean(cp.completed),
          active: Boolean(cp.active),
        }));
      }
    } catch {
      // keep existing checkpoints
    }

    // Ensure checkpoints correctly reflect completion and active milestone
    const defaultSteps = [
      { num: 1, loc: 'Aislexa Fulfillment Depot (Hub 01)', desc: 'Packed & Verified' },
      { num: 2, loc: 'Carrier Intake Depot', desc: 'Carrier Pickup — Package Handover' },
      { num: 3, loc: 'Regional Cargo Sort Hub', desc: 'In Transit Hub — Processing & Sorting' },
      { num: 4, loc: 'Metro District Courier Van', desc: 'Out for Delivery — On Route' },
      { num: 5, loc: currentOrder.destinationCity, desc: 'Final Delivery & Customer Handover' },
    ];

    if (!liveCheckpoints || liveCheckpoints.length < 5) {
      liveCheckpoints = defaultSteps.map((s) => ({
        time: s.num === liveStep ? 'Just now' : s.num < liveStep ? 'Completed' : 'Pending',
        location: s.loc,
        description: s.desc,
        completed: s.num <= liveStep,
        active: s.num === liveStep && liveStep < 5,
      }));
    } else {
      liveCheckpoints = liveCheckpoints.map((cp, idx) => {
        const stepNum = idx + 1;
        return {
          ...cp,
          completed: stepNum <= liveStep,
          active: stepNum === liveStep && liveStep < 5,
        };
      });
    }

    // Standard ETAs per step
    const etaMap: Record<number, string> = {
      1: 'In 3 Business Days',
      2: currentOrder.shippingTier?.sla || '3–5 Business Days',
      3: 'Tomorrow by 2:00 PM',
      4: 'Today by 5:30 PM',
      5: 'Delivered Successfully',
    };
    const liveEta = shipment.estimated_arrival || etaMap[liveStep] || currentOrder.estimatedDelivery || 'In 1 Business Day';

    // Check if the shipping site actually changed compared to what we have in Aislexa
    const hasStepChanged = liveStep !== (currentOrder.currentStep || 2);
    const hasStatusChanged = mappedStatus !== currentOrder.status;
    const hasCheckpointChanged = shipment.last_checkpoint && shipment.last_checkpoint !== currentOrder.lastCheckpoint;

    const changed = Boolean(hasStepChanged || hasStatusChanged || hasCheckpointChanged);

    return {
      trackingNumber: shipment.tracking_number || currentOrder.trackingNumber,
      currentStep: liveStep,
      status: mappedStatus,
      statusText: shipment.status_text || mappedStatus,
      lastCheckpoint: shipment.last_checkpoint || currentOrder.lastCheckpoint || 'Carrier Processing',
      estimatedArrival: liveEta,
      checkpoints: liveCheckpoints,
      source: 'shipvex_cloud',
      changed,
    };
  }
}
