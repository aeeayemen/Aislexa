import { getSupabaseClient } from './supabase';
import type { AislexaOrder, CartItem, CustomerUser, TrackingCheckpoint } from '../types/agentWeb';
import { CATALOG } from '../data/catalog';
import type { Product } from '../data/catalog';

export class SupabaseService {
  /**
   * Fetches user profile from 'profiles' table
   */
  public static async fetchProfile(userId: string): Promise<CustomerUser | null> {
    const client = getSupabaseClient();
    if (!client || !userId) return null;

    try {
      const { data, error } = await client
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (error || !data) return null;

      return {
        id: data.id,
        name: data.full_name || 'Aislexa Customer',
        email: '',
        phone: data.phone || '',
        address: {
          recipientName: data.full_name || 'Customer',
          phone: data.phone || '',
          street: data.default_address || 'Central District',
          city: data.default_city || 'Austin, TX',
          country: 'United States',
          isDefault: true,
        },
        createdAt: data.created_at,
      };
    } catch (err) {
      console.warn('Failed to fetch profile from Supabase:', err);
      return null;
    }
  }

  /**
   * Upserts user profile in 'profiles' table
   */
  public static async upsertProfile(user: CustomerUser): Promise<boolean> {
    const client = getSupabaseClient();
    if (!client || !user.id) return false;

    try {
      const { error } = await client.from('profiles').upsert(
        {
          id: user.id,
          full_name: user.name,
          phone: user.phone || user.address.phone,
          default_city: user.address.city || 'Austin, TX',
          default_address: user.address.street || '',
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      );

      if (error) {
        console.warn('Supabase upsertProfile error:', error.message);
        return false;
      }
      return true;
    } catch (err) {
      console.warn('Failed to upsert profile in Supabase:', err);
      return false;
    }
  }

  /**
   * Fetches persistent cart items for user from 'cart_items' table
   */
  public static async fetchCart(userId: string): Promise<CartItem[] | null> {
    const client = getSupabaseClient();
    if (!client || !userId) return null;

    try {
      const { data, error } = await client
        .from('cart_items')
        .select('*')
        .eq('user_id', userId);

      if (error || !data) return null;

      const cart: CartItem[] = data.map((row) => {
        const prod: Product = CATALOG.find((p) => p.id === row.product_id) || {
          id: row.product_id,
          name: row.product_title,
          description: row.product_title,
          category: 'Clothing & Apparel',
          department: "Men's Apparel",
          price: Number(row.unit_price),
          rating: 4.8,
          reviewsCount: 120,
          image: row.image_url || CATALOG[0].image,
          stock: 15,
          sizes: ['M'],
          colors: ['Standard'],
          specs: 'Aislexa verified product',
          care: 'Machine wash gentle',
          badge: 'Best Seller',
        };

        return {
          id: row.id,
          product: prod,
          size: (row.selected_variant as 'S' | 'M' | 'L' | 'XL' | 'One Size') || 'M',
          quantity: row.quantity,
          addedAt: row.updated_at,
        };
      });

      return cart;
    } catch (err) {
      console.warn('Failed to fetch cart from Supabase:', err);
      return null;
    }
  }

  /**
   * Syncs active cart items with Supabase 'cart_items' table
   */
  public static async syncCart(userId: string, cart: CartItem[]): Promise<boolean> {
    const client = getSupabaseClient();
    if (!client || !userId) return false;

    try {
      // Delete existing and insert new
      await client.from('cart_items').delete().eq('user_id', userId);

      if (cart.length > 0) {
        const payload = cart.map((item) => ({
          user_id: userId,
          product_id: item.product.id,
          product_title: item.product.name,
          unit_price: item.product.price,
          quantity: item.quantity,
          selected_variant: item.size,
          image_url: item.product.image,
          updated_at: new Date().toISOString(),
        }));

        const { error } = await client.from('cart_items').insert(payload);
        if (error) {
          console.warn('Supabase syncCart insert error:', error.message);
          return false;
        }
      }
      return true;
    } catch (err) {
      console.warn('Failed to sync cart to Supabase:', err);
      return false;
    }
  }

  /**
   * Fetches user orders joined with their shipment_events from Supabase
   */
  public static async fetchOrders(userId: string): Promise<AislexaOrder[] | null> {
    const client = getSupabaseClient();
    if (!client || !userId) return null;

    try {
      const { data: orderRows, error: orderErr } = await client
        .from('orders')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (orderErr || !orderRows) return null;

      // Fetch shipment events for all user orders
      const orderIds = orderRows.map((o) => o.id);
      let eventsMap: Record<string, any[]> = {};

      if (orderIds.length > 0) {
        const { data: eventRows } = await client
          .from('shipment_events')
          .select('*')
          .in('order_id', orderIds)
          .order('milestone_step', { ascending: true });

        if (eventRows) {
          eventRows.forEach((ev) => {
            if (!eventsMap[ev.order_id]) eventsMap[ev.order_id] = [];
            eventsMap[ev.order_id].push(ev);
          });
        }
      }

      const orders: AislexaOrder[] = orderRows.map((row) => {
        const events = eventsMap[row.id] || [];
        const maxStep = events.reduce((m, ev) => Math.max(m, ev.milestone_step), 1);

        const checkpoints: TrackingCheckpoint[] = events.map((ev, i) => ({
          time: new Date(ev.occurred_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          location: ev.location,
          description: ev.status_label + (ev.note ? ` — ${ev.note}` : ''),
          completed: true,
          active: i === events.length - 1 && row.status !== 'Delivered',
        }));

        let parsedItems: CartItem[] = [];
        try {
          parsedItems = typeof row.items_json === 'string' ? JSON.parse(row.items_json) : row.items_json;
        } catch {
          parsedItems = [];
        }

        return {
          id: row.order_number,
          userId: row.user_id,
          timestamp: new Date(row.created_at).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
          items: parsedItems,
          subtotal: Number(row.subtotal),
          shippingTier: {
            id: row.shipping_cost === 0 ? 'standard' : row.shipping_cost > 20 ? 'sameday' : 'express',
            name: row.shipping_method || 'ShipVex Logistics',
            price: Number(row.shipping_cost),
            sla: row.shipping_cost === 0 ? '3–5 Business Days' : '1–2 Business Days',
            carrier: 'ShipVex Smart Freight',
            isFree: Number(row.shipping_cost) === 0,
          },
          shippingCost: Number(row.shipping_cost),
          total: Number(row.total_amount),
          destinationCity: row.delivery_city,
          shippingAddress: {
            recipientName: 'Customer',
            phone: '',
            street: row.delivery_address || '',
            city: row.delivery_city,
            country: 'United States',
          },
          trackingNumber: row.tracking_number,
          status: row.status as any,
          currentStep: maxStep,
          carrierPartner: 'ShipVex Smart Freight',
          estimatedDelivery: row.status === 'Delivered' ? 'Delivered' : 'Tomorrow by 2:00 PM',
          lastCheckpoint: events[events.length - 1]?.status_label || 'In Transit via ShipVex',
          checkpoints: checkpoints.length > 0 ? checkpoints : undefined,
          lastUpdated: row.created_at,
        };
      });

      return orders;
    } catch (err) {
      console.warn('Failed to fetch orders from Supabase:', err);
      return null;
    }
  }

  /**
   * Saves newly completed checkout order to 'orders' and 'shipment_events'
   */
  public static async saveOrder(order: AislexaOrder): Promise<boolean> {
    const client = getSupabaseClient();
    if (!client || !order.userId) return false;

    try {
      const orderPayload = {
        order_number: order.id,
        user_id: order.userId,
        tracking_number: order.trackingNumber,
        shipping_method: order.shippingTier.name,
        shipping_cost: order.shippingCost,
        subtotal: order.subtotal,
        total_amount: order.total,
        delivery_city: order.destinationCity,
        delivery_address: order.shippingAddress?.street || '',
        status: order.status,
        items_json: order.items,
        created_at: new Date().toISOString(),
      };

      const { data: insertedOrder, error: orderErr } = await client
        .from('orders')
        .insert(orderPayload)
        .select('id')
        .single();

      if (orderErr || !insertedOrder) {
        console.warn('Failed to insert order into Supabase:', orderErr?.message);
        return false;
      }

      // Insert initial shipment events
      const eventsPayload = (order.checkpoints || []).map((cp, idx) => ({
        order_id: insertedOrder.id,
        tracking_number: order.trackingNumber,
        milestone_step: idx + 1,
        status_label: cp.description,
        location: cp.location,
        note: cp.time,
        occurred_at: new Date().toISOString(),
      }));

      if (eventsPayload.length > 0) {
        await client.from('shipment_events').insert(eventsPayload);
      }

      return true;
    } catch (err) {
      console.warn('Failed to save order to Supabase:', err);
      return false;
    }
  }

  /**
   * In-App 1-Click Seeder: Seeds realistic sample orders & tracking events for the current auth user
   */
  public static async seedSampleOrdersForUser(userId: string, profile?: CustomerUser): Promise<AislexaOrder[] | null> {
    const client = getSupabaseClient();
    if (!client || !userId) return null;

    try {
      // 1. Ensure profile exists
      await client.from('profiles').upsert(
        {
          id: userId,
          full_name: profile?.name || 'Sarah Al-Mansoor',
          phone: profile?.phone || '+1 (512) 555-0194',
          default_city: profile?.address.city || 'Austin, TX',
          default_address: profile?.address.street || '742 Evergreen Terrace, Suite 200',
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      );

      // 2. Insert Order 1 (In Transit - Air Express)
      const order1Num = `ALX-2026-${Math.floor(8000 + Math.random() * 900)}`;
      const tracking1 = `SVX-84920-RYD`;
      const p1 = CATALOG[0];
      const p2 = CATALOG[2] || CATALOG[1];

      const { data: o1 } = await client
        .from('orders')
        .insert({
          order_number: order1Num,
          user_id: userId,
          tracking_number: tracking1,
          shipping_method: 'Priority Air Express (1-2 Days)',
          shipping_cost: 14.5,
          subtotal: p1.price + p2.price,
          total_amount: p1.price + p2.price + 14.5,
          delivery_city: 'Austin, TX',
          delivery_address: '742 Evergreen Terrace, Suite 200',
          status: 'In Transit',
          items_json: [
            { id: 'seed-1', product: p1, size: 'M', quantity: 1, addedAt: new Date().toISOString() },
            { id: 'seed-2', product: p2, size: 'L', quantity: 1, addedAt: new Date().toISOString() },
          ],
        })
        .select('id')
        .single();

      if (o1) {
        await client.from('shipment_events').insert([
          { order_id: o1.id, tracking_number: tracking1, milestone_step: 1, status_label: 'Order Confirmed & Packed', location: 'Aislexa Central Depot', note: 'Electronic manifest created' },
          { order_id: o1.id, tracking_number: tracking1, milestone_step: 2, status_label: 'Handed Over to ShipVex Carrier', location: 'Central Logistics Terminal', note: 'Air linehaul intake scan' },
          { order_id: o1.id, tracking_number: tracking1, milestone_step: 3, status_label: 'In Transit — Regional Sorting Hub', location: 'Newark Air Sorting Terminal (EWR)', note: 'Customs cleared & sorted to local depot' },
        ]);
      }

      // 3. Insert Order 2 (Delivered - Ground)
      const order2Num = `ALX-2026-${Math.floor(1000 + Math.random() * 900)}`;
      const tracking2 = `SVX-99412-RYD`;
      const p3 = CATALOG[1];

      const { data: o2 } = await client
        .from('orders')
        .insert({
          order_number: order2Num,
          user_id: userId,
          tracking_number: tracking2,
          shipping_method: 'Standard Ground Delivery (3-5 Days)',
          shipping_cost: 0.0,
          subtotal: p3.price,
          total_amount: p3.price,
          delivery_city: 'Austin, TX',
          delivery_address: '742 Evergreen Terrace, Suite 200',
          status: 'Delivered',
          items_json: [
            { id: 'seed-3', product: p3, size: 'M', quantity: 1, addedAt: new Date().toISOString() },
          ],
        })
        .select('id')
        .single();

      if (o2) {
        await client.from('shipment_events').insert([
          { order_id: o2.id, tracking_number: tracking2, milestone_step: 1, status_label: 'Order Confirmed & Packed', location: 'Aislexa Fulfillment Depot', note: 'Packed' },
          { order_id: o2.id, tracking_number: tracking2, milestone_step: 2, status_label: 'Carrier Handover', location: 'Logistics Depot', note: 'ShipVex Ground' },
          { order_id: o2.id, tracking_number: tracking2, milestone_step: 3, status_label: 'In Transit Hub', location: 'Austin, TX Central Sorting', note: 'Sorted' },
          { order_id: o2.id, tracking_number: tracking2, milestone_step: 4, status_label: 'Out for Delivery', location: 'Austin, TX Metro Sector', note: 'Van #04' },
          { order_id: o2.id, tracking_number: tracking2, milestone_step: 5, status_label: 'Delivered Successfully', location: '742 Evergreen Terrace, Suite 200', note: 'Signed by recipient' },
        ]);
      }

      return await this.fetchOrders(userId);
    } catch (err) {
      console.warn('Failed to seed sample orders in Supabase:', err);
      return null;
    }
  }

  /**
   * Advances order milestone in Supabase shipment_events
   */
  public static async advanceOrderMilestone(orderNumber: string, nextStep: number, label: string, location: string): Promise<boolean> {
    const client = getSupabaseClient();
    if (!client) return false;

    try {
      const { data: order } = await client
        .from('orders')
        .select('id, tracking_number')
        .eq('order_number', orderNumber)
        .maybeSingle();

      if (!order) return false;

      const nextStatus = nextStep >= 5 ? 'Delivered' : nextStep === 4 ? 'Out for Delivery' : 'In Transit';

      await client.from('orders').update({ status: nextStatus }).eq('id', order.id);

      await client.from('shipment_events').insert({
        order_id: order.id,
        tracking_number: order.tracking_number,
        milestone_step: nextStep,
        status_label: label,
        location: location,
        note: 'Live GPS progression updated via ShipVex peer agent',
        occurred_at: new Date().toISOString(),
      });

      return true;
    } catch (err) {
      console.warn('Failed to advance order milestone in Supabase:', err);
      return false;
    }
  }

  /**
   * Fetches all live catalog products from Supabase 'products' table
   */
  public static async fetchProducts(): Promise<Product[] | null> {
    const client = getSupabaseClient();
    if (!client) return null;

    try {
      const { data, error } = await client
        .from('products')
        .select('*')
        .order('id', { ascending: true });

      if (error || !data || data.length === 0) {
        return null;
      }

      return data.map((row) => {
        const localFallback = CATALOG.find((c) => c.id === row.id);
        return {
          id: row.id,
          name: row.title_en || row.name,
          title_en: row.title_en || row.name,
          title_ar: row.title_ar || localFallback?.title_ar || row.name,
          category: row.category,
          category_en: row.category_en || row.category,
          category_ar: row.category_ar || localFallback?.category_ar || row.category,
          department: row.department,
          price: Number(row.price),
          originalPrice: row.original_price ? Number(row.original_price) : undefined,
          rating: Number(row.rating || 4.8),
          reviewsCount: Number(row.reviews_count || 100),
          sizes: (row.sizes || ['S', 'M', 'L', 'XL']) as Array<'S' | 'M' | 'L' | 'XL' | 'One Size'>,
          colors: row.colors || ['Standard'],
          stock: Number(row.stock || 20),
          description: row.description_en || row.description,
          description_en: row.description_en || row.description,
          description_ar: row.description_ar || localFallback?.description_ar || row.description,
          specs: row.specs || '',
          care: row.care || '',
          badge: row.badge as any,
          shippingBadge: row.shipping_badge || 'Free 2-day delivery',
          isDailyDeal: Boolean(row.is_daily_deal),
          image: row.image,
        };
      });
    } catch (err) {
      console.warn('Failed to fetch products from Supabase:', err);
      return null;
    }
  }

  /**
   * Seeds default product catalog into Supabase 'products' table
   */
  public static async seedProductsToSupabase(products: Product[]): Promise<boolean> {
    const client = getSupabaseClient();
    if (!client || !products.length) return false;

    try {
      const payload = products.map((p) => ({
        id: p.id,
        name: p.name,
        category: p.category,
        department: p.department,
        price: p.price,
        original_price: p.originalPrice || null,
        rating: p.rating,
        reviews_count: p.reviewsCount,
        sizes: p.sizes,
        colors: p.colors,
        stock: p.stock,
        description: p.description,
        specs: p.specs,
        care: p.care,
        badge: p.badge || null,
        shipping_badge: p.shippingBadge || 'Free 2-day delivery',
        is_daily_deal: Boolean(p.isDailyDeal),
        image: p.image,
      }));

      const { error } = await client.from('products').upsert(payload, { onConflict: 'id' });
      if (error) {
        console.warn('Supabase seedProducts error:', error.message);
        return false;
      }
      return true;
    } catch (err) {
      console.warn('Failed to seed products in Supabase:', err);
      return false;
    }
  }
}
