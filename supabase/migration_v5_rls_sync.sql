-- ToolMate Idempotent Migration v5 (RLS Ownership Sync)
-- Enables Row-Level Security across all 6 core tables and syncs policies
-- with authenticated Supabase user ownership (`auth.uid()`), while keeping
-- public read access for the verified technician directory and `service_role`
-- server routes (including 1-tap Demo Mode) working seamlessly.

-- Ensure public directory SELECT grants remain intact
GRANT SELECT ON TABLE
  public.profiles,
  public.technicians,
  public.availability_slots
TO anon, authenticated;

-- 1. Enable RLS on all 6 core tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.technicians ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.availability_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.escrow_transactions ENABLE ROW LEVEL SECURITY;

-- 2. profiles: public read for technician directory, self read/write for own account
DROP POLICY IF EXISTS "Public read technician profiles or self" ON public.profiles;
CREATE POLICY "Public read technician profiles or self"
  ON public.profiles
  FOR SELECT
  TO anon, authenticated
  USING (role = 'technician' OR auth.uid() = id);

DROP POLICY IF EXISTS "Users insert own profile" ON public.profiles;
CREATE POLICY "Users insert own profile"
  ON public.profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users update own profile" ON public.profiles;
CREATE POLICY "Users update own profile"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- 3. technicians: public directory read, owner write
DROP POLICY IF EXISTS "Public read technicians directory" ON public.technicians;
CREATE POLICY "Public read technicians directory"
  ON public.technicians
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Technicians insert own record" ON public.technicians;
CREATE POLICY "Technicians insert own record"
  ON public.technicians
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Technicians update own record" ON public.technicians;
CREATE POLICY "Technicians update own record"
  ON public.technicians
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 4. availability_slots: public directory read, technician owner write
DROP POLICY IF EXISTS "Public read availability slots" ON public.availability_slots;
CREATE POLICY "Public read availability slots"
  ON public.availability_slots
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Technicians manage own availability slots" ON public.availability_slots;
CREATE POLICY "Technicians manage own availability slots"
  ON public.availability_slots
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.technicians t
      WHERE t.id = availability_slots.technician_id
        AND t.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.technicians t
      WHERE t.id = availability_slots.technician_id
        AND t.user_id = auth.uid()
    )
  );

-- 5. service_requests: homeowner owner + assigned booking technician read, homeowner write
DROP POLICY IF EXISTS "Participants read service requests" ON public.service_requests;
CREATE POLICY "Participants read service requests"
  ON public.service_requests
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() = homeowner_id
    OR EXISTS (
      SELECT 1
      FROM public.bookings b
      JOIN public.technicians t ON t.id = b.technician_id
      WHERE b.request_id = service_requests.id
        AND t.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Homeowners insert own service requests" ON public.service_requests;
CREATE POLICY "Homeowners insert own service requests"
  ON public.service_requests
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = homeowner_id);

DROP POLICY IF EXISTS "Homeowners update own service requests" ON public.service_requests;
CREATE POLICY "Homeowners update own service requests"
  ON public.service_requests
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = homeowner_id)
  WITH CHECK (auth.uid() = homeowner_id);

-- 6. bookings: homeowner or assigned technician read/update, homeowner insert
DROP POLICY IF EXISTS "Participants read own bookings" ON public.bookings;
CREATE POLICY "Participants read own bookings"
  ON public.bookings
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.service_requests sr
      WHERE sr.id = bookings.request_id
        AND sr.homeowner_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1
      FROM public.technicians t
      WHERE t.id = bookings.technician_id
        AND t.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Homeowners insert own bookings" ON public.bookings;
CREATE POLICY "Homeowners insert own bookings"
  ON public.bookings
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.service_requests sr
      WHERE sr.id = bookings.request_id
        AND sr.homeowner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Participants update own bookings" ON public.bookings;
CREATE POLICY "Participants update own bookings"
  ON public.bookings
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.service_requests sr
      WHERE sr.id = bookings.request_id
        AND sr.homeowner_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1
      FROM public.technicians t
      WHERE t.id = bookings.technician_id
        AND t.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.service_requests sr
      WHERE sr.id = bookings.request_id
        AND sr.homeowner_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1
      FROM public.technicians t
      WHERE t.id = bookings.technician_id
        AND t.user_id = auth.uid()
    )
  );

-- 7. escrow_transactions: participant read-only; mutations restricted to server service_role
DROP POLICY IF EXISTS "Participants read own escrow transactions" ON public.escrow_transactions;
CREATE POLICY "Participants read own escrow transactions"
  ON public.escrow_transactions
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.bookings b
      LEFT JOIN public.service_requests sr ON sr.id = b.request_id
      LEFT JOIN public.technicians t ON t.id = b.technician_id
      WHERE b.id = escrow_transactions.booking_id
        AND (sr.homeowner_id = auth.uid() OR t.user_id = auth.uid())
    )
  );
