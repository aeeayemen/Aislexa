-- ==============================================================================
-- AISLEXA SMART RETAIL (MVP PROFILE 0.3) — COMPLETE SETUP & SEED SCRIPT
-- ==============================================================================
-- Run this script in the Supabase SQL Editor:
-- https://supabase.com/dashboard/project/egyywxfmffthtzsrzxjb/sql
-- ==============================================================================

-- 1. Create Tables

-- 1.1 Products Table (Live Cloud Retail Catalog)
CREATE TABLE IF NOT EXISTS public.products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  department TEXT NOT NULL,
  price NUMERIC(10, 2) NOT NULL,
  original_price NUMERIC(10, 2),
  rating NUMERIC(3, 2) DEFAULT 4.80,
  reviews_count INTEGER DEFAULT 100,
  sizes TEXT[] DEFAULT ARRAY['S', 'M', 'L', 'XL'],
  colors TEXT[] DEFAULT ARRAY['Standard'],
  stock INTEGER DEFAULT 25,
  description TEXT NOT NULL,
  specs TEXT,
  care TEXT,
  badge TEXT,
  shipping_badge TEXT DEFAULT 'Free 2-day delivery',
  is_daily_deal BOOLEAN DEFAULT false,
  image TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1.2 Profiles Table
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY,
  full_name TEXT NOT NULL,
  phone TEXT,
  default_city TEXT DEFAULT 'Austin, TX',
  default_address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1.3 Cart Items Table
CREATE TABLE IF NOT EXISTS public.cart_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  product_id TEXT NOT NULL,
  product_title TEXT NOT NULL,
  unit_price NUMERIC(10, 2) NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  selected_variant TEXT DEFAULT 'M',
  image_url TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1.4 Orders Table
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number TEXT NOT NULL UNIQUE,
  user_id UUID NOT NULL,
  tracking_number TEXT NOT NULL,
  shipping_method TEXT NOT NULL,
  shipping_cost NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
  subtotal NUMERIC(10, 2) NOT NULL,
  total_amount NUMERIC(10, 2) NOT NULL,
  delivery_city TEXT NOT NULL,
  delivery_address TEXT,
  status TEXT NOT NULL DEFAULT 'In Transit',
  items_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1.5 Shipment Events Table
CREATE TABLE IF NOT EXISTS public.shipment_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  tracking_number TEXT NOT NULL,
  milestone_step INTEGER NOT NULL CHECK (milestone_step BETWEEN 1 AND 5),
  status_label TEXT NOT NULL,
  location TEXT NOT NULL,
  note TEXT,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Indexes
CREATE INDEX IF NOT EXISTS idx_products_category ON public.products(category);
CREATE INDEX IF NOT EXISTS idx_cart_items_user ON public.cart_items(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_user ON public.orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_track ON public.orders(tracking_number);
CREATE INDEX IF NOT EXISTS idx_shipment_events_order ON public.shipment_events(order_id);

-- 3. Row Level Security Policies (Allow both authenticated users and anon clients for demo & live app)
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipment_events ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  -- Products (Public Read/Write)
  DROP POLICY IF EXISTS "Allow all on products" ON public.products;
  CREATE POLICY "Allow all on products" ON public.products FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

  -- Profiles
  DROP POLICY IF EXISTS "Allow all on profiles" ON public.profiles;
  CREATE POLICY "Allow all on profiles" ON public.profiles FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

  -- Cart Items
  DROP POLICY IF EXISTS "Allow all on cart_items" ON public.cart_items;
  CREATE POLICY "Allow all on cart_items" ON public.cart_items FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

  -- Orders
  DROP POLICY IF EXISTS "Allow all on orders" ON public.orders;
  CREATE POLICY "Allow all on orders" ON public.orders FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

  -- Shipment Events
  DROP POLICY IF EXISTS "Allow all on shipment_events" ON public.shipment_events;
  CREATE POLICY "Allow all on shipment_events" ON public.shipment_events FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
END $$;

-- 4. Auto-Confirm all users in auth.users (Resolves "Email not confirmed" error for all accounts)
UPDATE auth.users
SET email_confirmed_at = NOW()
WHERE email_confirmed_at IS NULL;

-- 5. Seed Real Products into public.products
INSERT INTO public.products (
  id, name, category, department, price, original_price, rating, reviews_count,
  sizes, colors, stock, description, specs, care, badge, shipping_badge, is_daily_deal, image
) VALUES
(
  'overshirt-01',
  'George Men’s Relaxed Fit Linen Blend Overshirt',
  'Clothing & Apparel',
  'Men''s Apparel',
  24.98,
  34.98,
  4.80,
  342,
  ARRAY['S', 'M', 'L', 'XL'],
  ARRAY['Sage Green', 'Natural Oatmeal', 'Navy'],
  24,
  'Breezy linen-cotton blend overshirt with dual utility chest pockets and durable corozo buttons. Excellent for lightweight layering.',
  '55% Linen, 45% Cotton (170 GSM)',
  'Machine wash cold on gentle cycle. Tumble dry low.',
  'Rollback',
  'Free 2-day delivery',
  true,
  'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=600&q=80'
),
(
  'chino-02',
  'Free Assembly Men’s Athletic Fit Stretch Twill Chinos',
  'Clothing & Apparel',
  'Men''s Apparel',
  28.00,
  38.00,
  4.70,
  520,
  ARRAY['S', 'M', 'L', 'XL'],
  ARRAY['Khaki Tan', 'Washed Olive', 'Jet Black'],
  35,
  'High-density stretch cotton twill chinos with comfort-flex waistband, tapered ankle opening, and reinforced welt coin pocket.',
  '98% Organic Cotton, 2% Spandex',
  'Machine wash warm inside out. Medium iron if needed.',
  'Best Seller',
  'Free pickup today',
  false,
  'https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?auto=format&fit=crop&w=600&q=80'
),
(
  'blazer-03',
  'Time and Tru Women’s Classic Tailored Double-Breasted Blazer',
  'Clothing & Apparel',
  'Women''s Apparel',
  45.00,
  62.00,
  4.90,
  198,
  ARRAY['S', 'M', 'L', 'XL'],
  ARRAY['Deep Navy', 'Charcoal Heather', 'Houndstooth'],
  14,
  'Sophisticated unconstructed silhouette with notched lapels, functional flap pockets, and silky stretch lining for all-day comfort.',
  '68% Rayon, 28% Nylon, 4% Spandex',
  'Dry clean recommended or machine wash cold gentle.',
  'Rollback',
  'Free 2-day delivery',
  true,
  'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=600&q=80'
),
(
  'dress-04',
  'Scoop Women’s Tiered Cotton Poplin Midi Shirtdress',
  'Clothing & Apparel',
  'Women''s Apparel',
  36.50,
  48.00,
  4.80,
  284,
  ARRAY['S', 'M', 'L', 'XL'],
  ARRAY['Terracotta Coral', 'Forest Green', 'Ivory Floral'],
  20,
  'Flowy tiered midi dress featuring button-front placket, removable tie belt, and convenient side seam pockets.',
  '100% Breathable Poplin Cotton',
  'Machine wash cold with like colors. Line dry.',
  'Popular',
  'Free 2-day delivery',
  false,
  'https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=600&q=80'
),
(
  'sweater-05',
  'George Men’s Fine-Knit Crewneck Merino Blend Sweater',
  'Clothing & Apparel',
  'Men''s Apparel',
  32.00,
  45.00,
  4.90,
  412,
  ARRAY['S', 'M', 'L', 'XL'],
  ARRAY['Heather Grey', 'Navy', 'Oatmeal'],
  19,
  'Superfine temperature-regulating merino wool blend. Ultra-soft against skin, breathable, and naturally odor-resistant.',
  '60% Australian Merino Wool, 40% Acrylic',
  'Hand wash cold or gentle machine cycle. Dry flat.',
  'Best Seller',
  'Free 2-day delivery',
  true,
  'https://images.unsplash.com/photo-1614975058789-41316d0e2e9c?auto=format&fit=crop&w=600&q=80'
),
(
  'trench-06',
  'Time and Tru Women’s Water-Resistant Classic Belted Trench',
  'Clothing & Apparel',
  'Women''s Apparel',
  54.00,
  72.00,
  4.90,
  310,
  ARRAY['S', 'M', 'L', 'XL'],
  ARRAY['Classic Camel', 'Slate Black'],
  12,
  'Timeless double-breasted trench coat with storm flap, buckled cuff straps, and durable water-repellent (DWR) finish.',
  '65% Cotton Gabardine, 35% Polyester',
  'Machine wash cold on gentle. Hang to dry.',
  'Rollback',
  'Free 2-day delivery',
  false,
  'https://images.unsplash.com/photo-1578587018452-892bacefd3f2?auto=format&fit=crop&w=600&q=80'
),
(
  'sneakers-07',
  'Avia Men’s Cloudfoam Cushion Walking & Running Sneakers',
  'Footwear',
  'Footwear',
  29.98,
  42.00,
  4.80,
  890,
  ARRAY['S', 'M', 'L', 'XL'],
  ARRAY['Chalk White / Grey', 'Triple Black', 'Navy / Lime'],
  45,
  'Lightweight athletic sneakers featuring responsive memory-foam insoles, breathable engineered mesh upper, and high-traction rubber soles.',
  'Breathable Knit Mesh Upper, EVA Shock Foam Midsole',
  'Spot clean with mild soap and warm water.',
  'Rollback',
  'Free pickup today',
  true,
  'https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=600&q=80'
),
(
  'boots-08',
  'Ozark Trail Men’s All-Weather Waterproof Chelsea Leather Boots',
  'Footwear',
  'Footwear',
  49.50,
  65.00,
  4.70,
  340,
  ARRAY['S', 'M', 'L', 'XL'],
  ARRAY['Dark Walnut Brown', 'Matte Black'],
  18,
  'Rugged waterproof oiled nubuck leather slip-on Chelsea boots with elastic gore side panels and aggressive lug tread.',
  'Waterproof Oiled Nubuck, Non-Slip Lug Outsole',
  'Treat periodically with leather conditioner spray.',
  'Popular',
  'Free 2-day delivery',
  false,
  'https://images.unsplash.com/photo-1608256246200-53e635b5b65f?auto=format&fit=crop&w=600&q=80'
),
(
  'watch-09',
  'Casio / Tech Pro Solar-Powered Analog Chronograph Watch',
  'Electronics',
  'Electronics',
  48.00,
  69.00,
  4.80,
  420,
  ARRAY['One Size'],
  ARRAY['Silver Stainless / Black Dial', 'Matte Black'],
  22,
  'Solar rechargeable battery system with 6-month power reserve, 50m water resistance, scratch-resistant mineral crystal, and date window.',
  'Stainless Steel Case, Solar Quartz Movement',
  'Wipe with soft lint-free cloth.',
  'Rollback',
  'Free 2-day delivery',
  true,
  'https://images.unsplash.com/photo-1524805444758-089113d48a6d?auto=format&fit=crop&w=600&q=80'
),
(
  'audio-10',
  'onn. Wireless Active Noise-Canceling Bluetooth Earbuds with Case',
  'Electronics',
  'Electronics',
  24.88,
  39.99,
  4.70,
  680,
  ARRAY['One Size'],
  ARRAY['Gloss White', 'Matte Black'],
  50,
  'Up to 32 hours total battery life with fast-charging case. Hybrid active noise canceling with ambient pass-through awareness mode.',
  'Bluetooth 5.3, IPX4 Sweat Resistant, USB-C',
  'Wipe ear tips clean with dry cloth.',
  'Best Seller',
  'Free pickup today',
  false,
  'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?auto=format&fit=crop&w=600&q=80'
),
(
  'blanket-11',
  'Mainstays 15-lb Weighted Microfiber Sensory Cooling Blanket',
  'Home & Kitchen',
  'Home & Kitchen',
  39.98,
  55.00,
  4.90,
  1120,
  ARRAY['One Size'],
  ARRAY['Slate Grey', 'Soft Navy'],
  28,
  'Evenly distributed non-toxic micro-glass beads encased in 7-layer diamond quilted microfiber for comforting deep touch pressure.',
  '48" x 72", 15 lbs weight, 100% Breathable Microfiber',
  'Commercial machine wash cold gentle, tumble dry low.',
  'Best Seller',
  'Free 2-day delivery',
  true,
  'https://images.unsplash.com/photo-1584100936595-c0654b55a2e2?auto=format&fit=crop&w=600&q=80'
),
(
  'mug-12',
  'Better Homes & Gardens 4-Piece Handcrafted Ceramic Stoneware Mug Set',
  'Home & Kitchen',
  'Home & Kitchen',
  19.98,
  28.00,
  4.80,
  450,
  ARRAY['One Size'],
  ARRAY['Speckled Cream / Tan', 'Sage Green'],
  36,
  'Set of four 16oz artisan-glazed reactive stoneware mugs with comfortable oversized handles. Dishwasher and microwave safe.',
  'Durable High-Fire Reactive Glaze Stoneware Ceramic',
  'Dishwasher and microwave safe.',
  'Rollback',
  'Free pickup today',
  false,
  'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=600&q=80'
)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  category = EXCLUDED.category,
  department = EXCLUDED.department,
  price = EXCLUDED.price,
  original_price = EXCLUDED.original_price,
  rating = EXCLUDED.rating,
  reviews_count = EXCLUDED.reviews_count,
  sizes = EXCLUDED.sizes,
  colors = EXCLUDED.colors,
  stock = EXCLUDED.stock,
  description = EXCLUDED.description,
  specs = EXCLUDED.specs,
  care = EXCLUDED.care,
  badge = EXCLUDED.badge,
  shipping_badge = EXCLUDED.shipping_badge,
  is_daily_deal = EXCLUDED.is_daily_deal,
  image = EXCLUDED.image,
  updated_at = NOW();

-- 6. Seed Sample Orders & Tracking for First User
DO $$
DECLARE
  target_user_id UUID := COALESCE(
    (SELECT id FROM auth.users ORDER BY created_at ASC LIMIT 1),
    '00000000-0000-0000-0000-000000000000'::UUID
  );
  order_1_id UUID := '11111111-1111-1111-1111-111111111111'::UUID;
  order_2_id UUID := '22222222-2222-2222-2222-222222222222'::UUID;
BEGIN
  -- Insert or Update Profile
  INSERT INTO public.profiles (id, full_name, phone, default_city, default_address, created_at, updated_at)
  VALUES (
    target_user_id,
    'Sarah Al-Mansoor',
    '+1 (512) 555-0194',
    'Austin, TX',
    '742 Evergreen Terrace, Suite 200',
    NOW() - INTERVAL '5 days',
    NOW()
  )
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    phone = EXCLUDED.phone;

  -- Seed Order 1 (In Transit - Air Express - Step 3)
  INSERT INTO public.orders (
    id, order_number, user_id, tracking_number, shipping_method, shipping_cost,
    subtotal, total_amount, delivery_city, delivery_address, status, items_json, created_at
  ) VALUES (
    order_1_id,
    'ALX-2026-8841',
    target_user_id,
    'SVX-84920-RYD',
    'Priority Air Express (1-2 Days)',
    14.50,
    52.98,
    67.48,
    'Austin, TX',
    '742 Evergreen Terrace, Suite 200',
    'In Transit',
    '[
      {"id": "it-1", "product": {"id": "overshirt-01", "name": "George Men’s Relaxed Fit Linen Blend Overshirt", "price": 24.98, "image": "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=600&q=80"}, "size": "M", "quantity": 1},
      {"id": "it-2", "product": {"id": "chino-02", "name": "Free Assembly Men’s Athletic Fit Stretch Twill Chinos", "price": 28.00, "image": "https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?auto=format&fit=crop&w=600&q=80"}, "size": "L", "quantity": 1}
    ]'::jsonb,
    NOW() - INTERVAL '1 day'
  ) ON CONFLICT (order_number) DO NOTHING;

  -- Insert shipment tracking events for Order 1
  INSERT INTO public.shipment_events (order_id, tracking_number, milestone_step, status_label, location, note, occurred_at)
  VALUES
    (order_1_id, 'SVX-84920-RYD', 1, 'Order Confirmed & Packed', 'Aislexa Central Fulfillment Hub', 'Barcode Affixed', NOW() - INTERVAL '24 hours'),
    (order_1_id, 'SVX-84920-RYD', 2, 'Handed Over to ShipVex Carrier', 'Central Cargo Loading Bay', 'Air Express Courier Assigned', NOW() - INTERVAL '18 hours'),
    (order_1_id, 'SVX-84920-RYD', 3, 'In Transit — Sorting Hub', 'Newark Air Sorting Terminal (EWR)', 'Customs Cleared', NOW() - INTERVAL '6 hours')
  ON CONFLICT DO NOTHING;

  -- Seed Order 2 (Delivered - Ground Delivery - Step 5)
  INSERT INTO public.orders (
    id, order_number, user_id, tracking_number, shipping_method, shipping_cost,
    subtotal, total_amount, delivery_city, delivery_address, status, items_json, created_at
  ) VALUES (
    order_2_id,
    'ALX-2026-9912',
    target_user_id,
    'SVX-99412-RYD',
    'Standard Ground Delivery (3-5 Days)',
    0.00,
    54.00,
    54.00,
    'Austin, TX',
    '742 Evergreen Terrace, Suite 200',
    'Delivered',
    '[
      {"id": "it-3", "product": {"id": "trench-06", "name": "Time and Tru Women’s Water-Resistant Classic Belted Trench", "price": 54.00, "image": "https://images.unsplash.com/photo-1578587018452-892bacefd3f2?auto=format&fit=crop&w=600&q=80"}, "size": "S", "quantity": 1}
    ]'::jsonb,
    NOW() - INTERVAL '5 days'
  ) ON CONFLICT (order_number) DO NOTHING;

  INSERT INTO public.shipment_events (order_id, tracking_number, milestone_step, status_label, location, note, occurred_at)
  VALUES
    (order_2_id, 'SVX-99412-RYD', 1, 'Order Confirmed & Packed', 'Aislexa Fulfillment Depot', 'Standard Packaging', NOW() - INTERVAL '5 days'),
    (order_2_id, 'SVX-99412-RYD', 2, 'Handed Over to ShipVex Ground', 'Austin, TX 78701', 'Fleet Truck #4', NOW() - INTERVAL '4 days'),
    (order_2_id, 'SVX-99412-RYD', 3, 'In Transit — Regional Sorting Hub', 'Austin, TX Central Cargo Terminal', 'Sorted for Last Mile', NOW() - INTERVAL '3 days'),
    (order_2_id, 'SVX-99412-RYD', 4, 'Out for Delivery', 'Local Olaya Delivery Van', 'Driver en route', NOW() - INTERVAL '2 days'),
    (order_2_id, 'SVX-99412-RYD', 5, 'Delivered — Signed by Recipient', '742 Evergreen Terrace, Suite 200', 'Signed by Sarah Al-Mansoor', NOW() - INTERVAL '2 days')
  ON CONFLICT DO NOTHING;

END $$;
