-- ToolMate Canonical Database Schema (6 Core Tables + PostGIS RPC)
CREATE EXTENSION IF NOT EXISTS postgis;

-- 1. User profiles (homeowners and technicians)
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  role TEXT NOT NULL CHECK (role IN ('homeowner', 'technician')),
  full_name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  phone TEXT,
  consent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Verified technician directory with PostGIS geography coordinates
CREATE TABLE IF NOT EXISTS technicians (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES profiles(id) ON DELETE CASCADE,
  trade_category TEXT NOT NULL CHECK (trade_category IN ('ac', 'plumbing', 'electrical')),
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  rating NUMERIC(3, 2) NOT NULL DEFAULT 5.00 CHECK (rating >= 0 AND rating <= 5),
  location GEOGRAPHY(POINT, 4326) NOT NULL,
  base_inspection_fee INTEGER NOT NULL DEFAULT 35000 CHECK (base_inspection_fee >= 0),
  specialty TEXT NOT NULL DEFAULT 'General Technician',
  area TEXT NOT NULL DEFAULT 'Depok',
  jobs_count INTEGER NOT NULL DEFAULT 0 CHECK (jobs_count >= 0),
  weekly_hours TEXT NOT NULL DEFAULT 'Mon–Sat · 08:00 – 18:00',
  map_pin_x INTEGER NOT NULL DEFAULT 175,
  map_pin_y INTEGER NOT NULL DEFAULT 120
);

CREATE INDEX IF NOT EXISTS idx_technicians_location
  ON technicians USING GIST (location);

CREATE INDEX IF NOT EXISTS idx_technicians_trade_verified
  ON technicians (trade_category, is_verified);

-- 3. 2-hour availability slots with 30-minute travel buffer
CREATE TABLE IF NOT EXISTS availability_slots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  technician_id UUID NOT NULL REFERENCES technicians(id) ON DELETE CASCADE,
  slot_start TIMESTAMPTZ NOT NULL,
  slot_end TIMESTAMPTZ NOT NULL,
  is_locked BOOLEAN NOT NULL DEFAULT FALSE,
  travel_buffer_minutes INTEGER NOT NULL DEFAULT 30 CHECK (travel_buffer_minutes >= 0),
  CHECK (slot_end > slot_start)
);

CREATE INDEX IF NOT EXISTS idx_availability_slots_tech_start
  ON availability_slots (technician_id, slot_start);

-- 4. AI Triage & homeowner service requests (compatible with POST /api/triage)
CREATE TABLE IF NOT EXISTS service_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  homeowner_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  photo_url TEXT,
  description TEXT NOT NULL,
  ai_triage_json JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_service_requests_homeowner
  ON service_requests (homeowner_id, created_at DESC);

-- 5. Bookings with strict state machine & partial unique anti double-booking index
CREATE TABLE IF NOT EXISTS bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES service_requests(id) ON DELETE CASCADE,
  technician_id UUID NOT NULL REFERENCES technicians(id) ON DELETE CASCADE,
  slot_id UUID NOT NULL REFERENCES availability_slots(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'WAITING_TECH' CHECK (
    status IN (
      'WAITING_TECH',
      'ACCEPTED',
      'REBOOK_REQUIRED',
      'QUOTE_SENT',
      'IN_PROGRESS',
      'DECLINED_PENDING_REPORT',
      'HANDOVER_COMPLETED',
      'PENDING_CONFIRMATION',
      'COMPLETED',
      'DISPUTED',
      'CANCELLED'
    )
  ),
  idempotency_key TEXT UNIQUE NOT NULL,
  expires_at TIMESTAMPTZ,
  quote_items JSONB,
  total_quote INTEGER CHECK (total_quote IS NULL OR total_quote >= 0),
  remaining_amount INTEGER CHECK (remaining_amount IS NULL OR remaining_amount >= 0),
  completion_photo_url TEXT,
  auto_release_at TIMESTAMPTZ,
  issue_report JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_bookings_active_slot
  ON bookings (technician_id, slot_id)
  WHERE status IN (
    'WAITING_TECH',
    'ACCEPTED',
    'QUOTE_SENT',
    'IN_PROGRESS',
    'DECLINED_PENDING_REPORT',
    'PENDING_CONFIRMATION'
  );

CREATE INDEX IF NOT EXISTS idx_bookings_request_id
  ON bookings (request_id);

CREATE INDEX IF NOT EXISTS idx_bookings_technician_status
  ON bookings (technician_id, status);

CREATE INDEX IF NOT EXISTS idx_bookings_slot_id
  ON bookings (slot_id);

-- 6. 2-Stage Escrow ledger (Inspection Fee Rp 35,000 + Repair Balance)
CREATE TABLE IF NOT EXISTS escrow_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  stage TEXT NOT NULL CHECK (stage IN ('INSPECTION_FEE', 'REPAIR_BALANCE')),
  amount INTEGER NOT NULL CHECK (amount >= 0),
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (
    status IN ('PENDING', 'HELD_IN_ESCROW', 'PAID_OUT', 'REFUNDED', 'DISPUTED')
  ),
  payment_method TEXT NOT NULL DEFAULT 'SANDBOX_QRIS',
  diagnostic_handover_report JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_escrow_transactions_booking
  ON escrow_transactions (booking_id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_escrow_booking_stage
  ON escrow_transactions (booking_id, stage);

-- PostGIS proximity query RPC (default origin: Kukusan, Depok -6.3645, 106.8240)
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

-- Ensure Supabase API roles have table/schema privileges
GRANT USAGE ON SCHEMA public, extensions TO anon, authenticated, service_role;

GRANT ALL PRIVILEGES ON TABLE
  public.profiles,
  public.technicians,
  public.availability_slots,
  public.service_requests,
  public.bookings,
  public.escrow_transactions
TO service_role;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;

GRANT SELECT ON TABLE
  public.profiles,
  public.technicians,
  public.availability_slots
TO anon, authenticated;
