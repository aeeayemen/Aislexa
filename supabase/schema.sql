-- ==============================================================================
-- AISLEXA SMART RETAIL (MVP PROFILE 0.3) — SUPABASE DATABASE SCHEMA
-- ==============================================================================
-- Tables: products, profiles, cart_items, orders, shipment_events
-- Security: Row Level Security (RLS) enabled on all tables
-- ==============================================================================

-- 0. Products Table (Live Retail Catalog)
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

CREATE INDEX IF NOT EXISTS idx_products_category ON public.products(category);

-- 1. Profiles Table (Extends auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  phone TEXT,
  default_city TEXT DEFAULT 'Austin, TX',
  default_address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Cart Items Table (Persistent Per-User Cart)
CREATE TABLE IF NOT EXISTS public.cart_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL,
  product_title TEXT NOT NULL,
  unit_price NUMERIC(10, 2) NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  selected_variant TEXT DEFAULT 'M',
  image_url TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cart_items_user_id ON public.cart_items(user_id);

-- 3. Orders Table
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number TEXT NOT NULL UNIQUE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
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

CREATE INDEX IF NOT EXISTS idx_orders_user_id ON public.orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_tracking_number ON public.orders(tracking_number);

-- 4. Shipment Events Table (ShipVex Checkpoints & Milestones)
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

CREATE INDEX IF NOT EXISTS idx_shipment_events_order_id ON public.shipment_events(order_id);
CREATE INDEX IF NOT EXISTS idx_shipment_events_tracking ON public.shipment_events(tracking_number);

-- ==============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ==============================================================================

-- Enable RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipment_events ENABLE ROW LEVEL SECURITY;

-- 1. Profiles Policies
DO $$ BEGIN
  DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
  DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
  DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
END $$;

CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id);

-- 2. Cart Items Policies
DO $$ BEGIN
  DROP POLICY IF EXISTS "Users can view own cart items" ON public.cart_items;
  DROP POLICY IF EXISTS "Users can insert own cart items" ON public.cart_items;
  DROP POLICY IF EXISTS "Users can update own cart items" ON public.cart_items;
  DROP POLICY IF EXISTS "Users can delete own cart items" ON public.cart_items;
END $$;

CREATE POLICY "Users can view own cart items"
  ON public.cart_items FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own cart items"
  ON public.cart_items FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own cart items"
  ON public.cart_items FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own cart items"
  ON public.cart_items FOR DELETE
  USING (auth.uid() = user_id);

-- 3. Orders Policies
DO $$ BEGIN
  DROP POLICY IF EXISTS "Users can view own orders" ON public.orders;
  DROP POLICY IF EXISTS "Users can insert own orders" ON public.orders;
  DROP POLICY IF EXISTS "Users can update own orders" ON public.orders;
END $$;

CREATE POLICY "Users can view own orders"
  ON public.orders FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own orders"
  ON public.orders FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own orders"
  ON public.orders FOR UPDATE
  USING (auth.uid() = user_id);

-- 4. Shipment Events Policies
DO $$ BEGIN
  DROP POLICY IF EXISTS "Users can view shipment events for own orders" ON public.shipment_events;
  DROP POLICY IF EXISTS "Users can insert shipment events for own orders" ON public.shipment_events;
END $$;

CREATE POLICY "Users can view shipment events for own orders"
  ON public.shipment_events FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.orders
      WHERE orders.id = shipment_events.order_id
        AND orders.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert shipment events for own orders"
  ON public.shipment_events FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.orders
      WHERE orders.id = shipment_events.order_id
        AND orders.user_id = auth.uid()
    )
  );

-- Function to handle new user profile auto-creation on Supabase Auth SignUp
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, phone, default_city, default_address)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
    COALESCE(NEW.raw_user_meta_data->>'phone', '+1 (415) 555-0138'),
    COALESCE(NEW.raw_user_meta_data->>'default_city', 'Austin, TX'),
    COALESCE(NEW.raw_user_meta_data->>'default_address', '742 Evergreen Terrace, Suite 200')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to execute on signup
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
