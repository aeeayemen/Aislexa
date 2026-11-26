-- ==============================================================================
-- AISLEXA SMART RETAIL — IDEMPOTENT SUPABASE SEED DATA SCRIPT
-- ==============================================================================
-- Instructions:
-- 1. Create or identify your test user in Supabase Studio -> Authentication -> Users.
-- 2. Replace '00000000-0000-0000-0000-000000000000' with your actual user's UUID.
-- 3. Execute this SQL script in the Supabase SQL Editor.
-- 4. Safe to run multiple times (idempotent with ON CONFLICT DO NOTHING).
-- ==============================================================================

DO $$
DECLARE
  -- Target test user ID (Replace with your actual auth.users id or first registered user)
  target_user_id UUID := COALESCE(
    (SELECT id FROM auth.users ORDER BY created_at ASC LIMIT 1),
    '00000000-0000-0000-0000-000000000000'::UUID
  );
  order_1_id UUID := '11111111-1111-1111-1111-111111111111'::UUID;
  order_2_id UUID := '22222222-2222-2222-2222-222222222222'::UUID;
  order_3_id UUID := '33333333-3333-3333-3333-333333333333'::UUID;
BEGIN
  -- Verify user exists in auth.users before seeding to prevent foreign key errors
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = target_user_id) THEN
    RAISE NOTICE 'No auth user found. Please sign up or create a user in auth.users first, or replace target_user_id.';
    RETURN;
  END IF;

  RAISE NOTICE 'Seeding Aislexa Smart Retail sample data for user: %', target_user_id;

  -- 1. Seed or Update Profile
  INSERT INTO public.profiles (id, full_name, phone, default_city, default_address, created_at, updated_at)
  VALUES (
    target_user_id,
    'Sarah Al-Mansoor',
    '+1 (512) 555-0194',
    'Austin, TX',
    '742 Evergreen Terrace, Suite 200',
    NOW() - INTERVAL '10 days',
    NOW()
  )
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    phone = EXCLUDED.phone,
    default_city = EXCLUDED.default_city,
    default_address = EXCLUDED.default_address;

  -- 2. Seed Realistic Orders
  -- Order 1: Active In-Transit via ShipVex Air Express (SVX-84920-RYD)
  INSERT INTO public.orders (
    id,
    order_number,
    user_id,
    tracking_number,
    shipping_method,
    shipping_cost,
    subtotal,
    total_amount,
    delivery_city,
    delivery_address,
    status,
    items_json,
    created_at
  )
  VALUES (
    order_1_id,
    'ALX-2026-8841',
    target_user_id,
    'SVX-84920-RYD',
    'Priority Air Express (1-2 Days)',
    14.50,
    54.00,
    68.50,
    'Austin, TX',
    '742 Evergreen Terrace, Suite 200',
    'In Transit',
    '[
      {"id": "demo-it-1", "product": {"id": "WMT-APP-001", "name": "George Men''s Linen Blend Casual Overshirt", "price": 28.50, "image": "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=500&auto=format&fit=crop&q=80"}, "size": "M", "quantity": 1},
      {"id": "demo-it-2", "product": {"id": "WMT-APP-003", "name": "Athletic Works Men''s Core Active Tee", "price": 25.50, "image": "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=500&auto=format&fit=crop&q=80"}, "size": "L", "quantity": 1}
    ]'::jsonb,
    NOW() - INTERVAL '1 day'
  )
  ON CONFLICT (order_number) DO NOTHING;

  -- Order 2: Delivered Ground Shipment (SVX-99412-RYD)
  INSERT INTO public.orders (
    id,
    order_number,
    user_id,
    tracking_number,
    shipping_method,
    shipping_cost,
    subtotal,
    total_amount,
    delivery_city,
    delivery_address,
    status,
    items_json,
    created_at
  )
  VALUES (
    order_2_id,
    'ALX-2026-1042',
    target_user_id,
    'SVX-99412-RYD',
    'Standard Ground Delivery (3-5 Days)',
    0.00,
    45.00,
    45.00,
    'Austin, TX',
    '742 Evergreen Terrace, Suite 200',
    'Delivered',
    '[
      {"id": "demo-it-3", "product": {"id": "WMT-APP-002", "name": "Time and Tru Women''s Lightweight Denim Chore Jacket", "price": 45.00, "image": "https://images.unsplash.com/photo-1544441893-675973e31985?w=500&auto=format&fit=crop&q=80"}, "size": "M", "quantity": 1}
    ]'::jsonb,
    NOW() - INTERVAL '4 days'
  )
  ON CONFLICT (order_number) DO NOTHING;

  -- Order 3: Out for Delivery Same-Day Express (SVX-30194-JED)
  INSERT INTO public.orders (
    id,
    order_number,
    user_id,
    tracking_number,
    shipping_method,
    shipping_cost,
    subtotal,
    total_amount,
    delivery_city,
    delivery_address,
    status,
    items_json,
    created_at
  )
  VALUES (
    order_3_id,
    'ALX-2026-3019',
    target_user_id,
    'SVX-30194-JED',
    'Same-Day Priority Dispatch',
    24.00,
    115.00,
    139.00,
    'San Francisco, CA',
    'Corniche Road, Coastal Tower 12',
    'Out for Delivery',
    '[
      {"id": "demo-it-4", "product": {"id": "WMT-HOM-001", "name": "Mainstays Ceramic Nonstick 12-Piece Cookware Set", "price": 65.00, "image": "https://images.unsplash.com/photo-1584990347449-39958f2762a5?w=500&auto=format&fit=crop&q=80"}, "size": "One Size", "quantity": 1},
      {"id": "demo-it-5", "product": {"id": "WMT-FTW-001", "name": "Ozark Trail Men''s All-Weather Trail Runners", "price": 50.00, "image": "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=500&auto=format&fit=crop&q=80"}, "size": "One Size", "quantity": 1}
    ]'::jsonb,
    NOW() - INTERVAL '7 hours'
  )
  ON CONFLICT (order_number) DO NOTHING;

  -- 3. Seed Shipment Events for Order 1 (In Transit - Step 3)
  INSERT INTO public.shipment_events (order_id, tracking_number, milestone_step, status_label, location, note, occurred_at)
  VALUES
    (order_1_id, 'SVX-84920-RYD', 1, 'Manifest Created & Packed', 'Aislexa Central Depot', 'Electronic shipping manifest received via Aislexa checkout', NOW() - INTERVAL '22 hours'),
    (order_1_id, 'SVX-84920-RYD', 2, 'Handed Over to ShipVex', 'Central Logistics Terminal', 'Package intake and barcode verification scanned by carrier partner', NOW() - INTERVAL '16 hours'),
    (order_1_id, 'SVX-84920-RYD', 3, 'In Transit — Regional Sort Hub', 'Newark Air Sorting Terminal (EWR)', 'Customs cleared · Arrived at regional sorting facility', NOW() - INTERVAL '3 hours')
  ON CONFLICT DO NOTHING;

  -- 4. Seed Shipment Events for Order 2 (Delivered - Steps 1-5)
  INSERT INTO public.shipment_events (order_id, tracking_number, milestone_step, status_label, location, note, occurred_at)
  VALUES
    (order_2_id, 'SVX-99412-RYD', 1, 'Manifest Created', 'Aislexa Fulfillment Center', 'Order verified and packed in recyclable FSC apparel box', NOW() - INTERVAL '4 days'),
    (order_2_id, 'SVX-99412-RYD', 2, 'Carrier Pickup', 'Eastern Logistics Depot', 'Carrier handover to ShipVex Ground linehaul division', NOW() - INTERVAL '3 days 18 hours'),
    (order_2_id, 'SVX-99412-RYD', 3, 'In Transit — Highway Linehaul', 'Austin, TX Central Sorting Facility', 'Package processed through central sorting bay', NOW() - INTERVAL '2 days 6 hours'),
    (order_2_id, 'SVX-99412-RYD', 4, 'Out for Delivery', 'Austin, TX Metro Sector', 'Dispatched with local delivery van #04', NOW() - INTERVAL '1 day 8 hours'),
    (order_2_id, 'SVX-99412-RYD', 5, 'Delivered Successfully', '742 Evergreen Terrace, Suite 200', 'Delivered and signed by Sarah Al-Mansoor at reception', NOW() - INTERVAL '1 day 2 hours')
  ON CONFLICT DO NOTHING;

  -- 5. Seed Shipment Events for Order 3 (Out for Delivery - Step 4)
  INSERT INTO public.shipment_events (order_id, tracking_number, milestone_step, status_label, location, note, occurred_at)
  VALUES
    (order_3_id, 'SVX-30194-JED', 1, 'Manifest Created & Priority Labeled', 'Ontario Logistics Hub (CA)', 'Order packed and tagged for Same-Day Dispatch', NOW() - INTERVAL '7 hours'),
    (order_3_id, 'SVX-30194-JED', 2, 'Handed Over to ShipVex', 'Oakland Regional Depot', 'Loaded onto Metro Express dispatch vehicle', NOW() - INTERVAL '5 hours'),
    (order_3_id, 'SVX-30194-JED', 3, 'In Transit — Sorting Cleared', 'Coastal Zone Terminal', 'Routing sequence confirmed', NOW() - INTERVAL '3 hours'),
    (order_3_id, 'SVX-30194-JED', 4, 'Out for Delivery', 'Corniche Route Sector', 'Driver on final mile delivery · Contactless Mobile POS unit ready', NOW() - INTERVAL '45 minutes')
  ON CONFLICT DO NOTHING;

  RAISE NOTICE 'Seed completed successfully for user: %', target_user_id;
END $$;
