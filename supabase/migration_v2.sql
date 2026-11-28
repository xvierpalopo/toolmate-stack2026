-- ToolMate Idempotent Migration v2 (Upgrade existing `users` + legacy statuses to v2)
CREATE EXTENSION IF NOT EXISTS postgis;

-- 1. Rename `users` -> `profiles` if not yet migrated
DO $$
BEGIN
  IF to_regclass('public.users') IS NOT NULL
     AND to_regclass('public.profiles') IS NULL THEN
    ALTER TABLE public.users RENAME TO profiles;
  END IF;
END $$;

-- 2. Extend `technicians` with directory & schedule metadata
ALTER TABLE public.technicians
  ADD COLUMN IF NOT EXISTS specialty TEXT NOT NULL DEFAULT 'General Technician',
  ADD COLUMN IF NOT EXISTS area TEXT NOT NULL DEFAULT 'Depok',
  ADD COLUMN IF NOT EXISTS jobs_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS weekly_hours TEXT NOT NULL DEFAULT 'Mon–Sat · 08:00 – 18:00',
  ADD COLUMN IF NOT EXISTS map_pin_x INTEGER NOT NULL DEFAULT 175,
  ADD COLUMN IF NOT EXISTS map_pin_y INTEGER NOT NULL DEFAULT 120;

ALTER TABLE public.technicians
  ALTER COLUMN base_inspection_fee SET DEFAULT 35000;

-- 3. Extend `bookings` & upgrade state-machine CHECK constraint + active-slot partial unique index
ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS quote_items JSONB,
  ADD COLUMN IF NOT EXISTS total_quote INTEGER,
  ADD COLUMN IF NOT EXISTS remaining_amount INTEGER,
  ADD COLUMN IF NOT EXISTS completion_photo_url TEXT,
  ADD COLUMN IF NOT EXISTS auto_release_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS issue_report JSONB,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.bookings'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%status%'
  LOOP
    EXECUTE format('ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS %I', r.conname);
  END LOOP;
END $$;

UPDATE public.bookings
SET status = CASE status
  WHEN 'pending' THEN 'WAITING_TECH'
  WHEN 'accepted' THEN 'ACCEPTED'
  WHEN 'in_progress' THEN 'IN_PROGRESS'
  WHEN 'completed' THEN 'COMPLETED'
  WHEN 'cancelled' THEN 'CANCELLED'
  WHEN 'expired' THEN 'REBOOK_REQUIRED'
  ELSE status
END
WHERE status IN ('pending', 'accepted', 'in_progress', 'completed', 'cancelled', 'expired');

ALTER TABLE public.bookings
  ALTER COLUMN status SET DEFAULT 'WAITING_TECH';

ALTER TABLE public.bookings
  ADD CONSTRAINT bookings_status_check CHECK (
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
  );

DROP INDEX IF EXISTS public.idx_bookings_active_slot;
CREATE UNIQUE INDEX idx_bookings_active_slot
  ON public.bookings (technician_id, slot_id)
  WHERE status IN (
    'WAITING_TECH',
    'ACCEPTED',
    'QUOTE_SENT',
    'IN_PROGRESS',
    'DECLINED_PENDING_REPORT',
    'PENDING_CONFIRMATION'
  );

-- 4. Extend `escrow_transactions` & upgrade stage/status CHECK constraints
ALTER TABLE public.escrow_transactions
  ADD COLUMN IF NOT EXISTS payment_method TEXT NOT NULL DEFAULT 'SANDBOX_QRIS',
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.escrow_transactions'::regclass
      AND contype = 'c'
      AND (
        pg_get_constraintdef(oid) ILIKE '%status%'
        OR pg_get_constraintdef(oid) ILIKE '%stage%'
      )
  LOOP
    EXECUTE format('ALTER TABLE public.escrow_transactions DROP CONSTRAINT IF EXISTS %I', r.conname);
  END LOOP;
END $$;

UPDATE public.escrow_transactions
SET status = 'PAID_OUT'
WHERE status = 'RELEASED';

UPDATE public.escrow_transactions
SET stage = 'INSPECTION_FEE'
WHERE stage NOT IN ('INSPECTION_FEE', 'REPAIR_BALANCE');

ALTER TABLE public.escrow_transactions
  ADD CONSTRAINT escrow_transactions_stage_check CHECK (
    stage IN ('INSPECTION_FEE', 'REPAIR_BALANCE')
  ),
  ADD CONSTRAINT escrow_transactions_status_check CHECK (
    status IN ('PENDING', 'HELD_IN_ESCROW', 'PAID_OUT', 'REFUNDED', 'DISPUTED')
  );

CREATE UNIQUE INDEX IF NOT EXISTS idx_escrow_booking_stage
  ON public.escrow_transactions (booking_id, stage);

-- 5. Ensure supporting FK & lookup indexes exist
CREATE INDEX IF NOT EXISTS idx_service_requests_homeowner
  ON public.service_requests (homeowner_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_bookings_request_id
  ON public.bookings (request_id);

CREATE INDEX IF NOT EXISTS idx_bookings_technician_status
  ON public.bookings (technician_id, status);

CREATE INDEX IF NOT EXISTS idx_bookings_slot_id
  ON public.bookings (slot_id);

-- 6. PostGIS proximity RPC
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

-- 7. Ensure public `issue-photos` bucket and storage policies are configured
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'issue-photos',
  'issue-photos',
  TRUE,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Public read issue-photos" ON storage.objects;
CREATE POLICY "Public read issue-photos"
  ON storage.objects
  FOR SELECT
  TO public
  USING (bucket_id = 'issue-photos');

DROP POLICY IF EXISTS "Allow upload issue-photos" ON storage.objects;
CREATE POLICY "Allow upload issue-photos"
  ON storage.objects
  FOR INSERT
  TO anon, authenticated, service_role
  WITH CHECK (bucket_id = 'issue-photos');

DROP POLICY IF EXISTS "Allow update issue-photos" ON storage.objects;
CREATE POLICY "Allow update issue-photos"
  ON storage.objects
  FOR UPDATE
  TO anon, authenticated, service_role
  USING (bucket_id = 'issue-photos')
  WITH CHECK (bucket_id = 'issue-photos');

-- 8. Ensure Supabase API roles have table/schema privileges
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
