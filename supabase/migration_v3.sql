-- ToolMate Idempotent Migration v3
-- 1. 3-Tier Technician Trust & Competency Verification
-- 2. Escrow Audit & Midtrans Gateway Columns
-- 3. Server-Side Address Masking on bookings
-- 4. Updated PostGIS RPC get_technicians_nearby

-- =====================================================================
-- 1. 3-Tier Technician Trust & Competency Verification
-- =====================================================================
ALTER TABLE public.technicians
  ADD COLUMN IF NOT EXISTS verification_tier INTEGER NOT NULL DEFAULT 3,
  ADD COLUMN IF NOT EXISTS verification_profile JSONB NOT NULL DEFAULT '{}'::jsonb;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.technicians'::regclass
      AND conname = 'technicians_verification_tier_check'
  ) THEN
    ALTER TABLE public.technicians
      ADD CONSTRAINT technicians_verification_tier_check
      CHECK (verification_tier BETWEEN 1 AND 3);
  END IF;
END $$;

-- =====================================================================
-- 2. Escrow Audit & Gateway Columns + Extended Status Constraint
-- =====================================================================
ALTER TABLE public.escrow_transactions
  ADD COLUMN IF NOT EXISTS gateway_provider TEXT DEFAULT 'MIDTRANS_SANDBOX',
  ADD COLUMN IF NOT EXISTS gateway_order_id TEXT,
  ADD COLUMN IF NOT EXISTS gateway_transaction_id TEXT,
  ADD COLUMN IF NOT EXISTS actor_role TEXT,
  ADD COLUMN IF NOT EXISTS webhook_event_log JSONB NOT NULL DEFAULT '[]'::jsonb;

CREATE UNIQUE INDEX IF NOT EXISTS idx_escrow_gateway_order_id
  ON public.escrow_transactions (gateway_order_id)
  WHERE gateway_order_id IS NOT NULL;

DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.escrow_transactions'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%status%'
  LOOP
    EXECUTE format('ALTER TABLE public.escrow_transactions DROP CONSTRAINT IF EXISTS %I', r.conname);
  END LOOP;
END $$;

ALTER TABLE public.escrow_transactions
  ADD CONSTRAINT escrow_transactions_status_check CHECK (
    status IN (
      'PENDING',
      'HELD_IN_ESCROW',
      'PAID_OUT',
      'REFUNDED',
      'DISPUTED',
      'EXPIRED',
      'FAILED'
    )
  );

-- =====================================================================
-- 3. Server-Side Address Masking Columns on bookings
-- =====================================================================
ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS masked_area TEXT NOT NULL DEFAULT 'Kukusan, Depok',
  ADD COLUMN IF NOT EXISTS full_address TEXT;

-- =====================================================================
-- 4. Update PostGIS RPC get_technicians_nearby to include 3-Tier Trust
-- =====================================================================
DROP FUNCTION IF EXISTS public.get_technicians_nearby(DOUBLE PRECISION, DOUBLE PRECISION, TEXT);

CREATE OR REPLACE FUNCTION public.get_technicians_nearby(
  p_lat DOUBLE PRECISION DEFAULT -6.3645,
  p_lng DOUBLE PRECISION DEFAULT 106.8240,
  p_category TEXT DEFAULT NULL
)
RETURNS TABLE (
  id UUID,
  user_id UUID,
  full_name TEXT,
  email TEXT,
  phone TEXT,
  trade_category TEXT,
  is_verified BOOLEAN,
  verification_tier INTEGER,
  verification_profile JSONB,
  rating DOUBLE PRECISION,
  base_inspection_fee INTEGER,
  specialty TEXT,
  area TEXT,
  jobs_count INTEGER,
  weekly_hours TEXT,
  map_pin_x INTEGER,
  map_pin_y INTEGER,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  distance_km DOUBLE PRECISION
)
LANGUAGE SQL
STABLE
SECURITY INVOKER
SET search_path = public, extensions
AS $$
  SELECT
    t.id,
    t.user_id,
    p.full_name,
    p.email,
    p.phone,
    t.trade_category,
    t.is_verified,
    t.verification_tier,
    t.verification_profile,
    t.rating::DOUBLE PRECISION AS rating,
    t.base_inspection_fee,
    t.specialty,
    t.area,
    t.jobs_count,
    t.weekly_hours,
    t.map_pin_x,
    t.map_pin_y,
    ST_Y(t.location::geometry) AS lat,
    ST_X(t.location::geometry) AS lng,
    ROUND(
      (
        ST_Distance(
          t.location,
          ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography
        ) / 1000.0
      )::NUMERIC,
      2
    )::DOUBLE PRECISION AS distance_km
  FROM public.technicians t
  INNER JOIN public.profiles p ON p.id = t.user_id
  WHERE p_category IS NULL OR t.trade_category = p_category
  ORDER BY distance_km ASC, t.rating DESC;
$$;

GRANT EXECUTE ON FUNCTION public.get_technicians_nearby(DOUBLE PRECISION, DOUBLE PRECISION, TEXT)
  TO anon, authenticated, service_role;
