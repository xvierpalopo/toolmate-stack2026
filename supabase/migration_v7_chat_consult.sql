-- =====================================================================
-- ToolMate Idempotent Migration v7 (Pre-Arrival Safety Chat + Online Pro Consult Credit)
-- Safe to run multiple times in Supabase SQL Editor.
-- =====================================================================

-- 1. Lightweight chat messages table supporting both:
--    - mode = 'pre_arrival' (scoped to booking_id)
--    - mode = 'online_consult' (scoped to session_key)
CREATE TABLE IF NOT EXISTS public.booking_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID REFERENCES public.bookings(id) ON DELETE CASCADE,
  session_key TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('pre_arrival', 'online_consult')),
  sender_role TEXT NOT NULL CHECK (sender_role IN ('homeowner', 'technician', 'senior_pro', 'system')),
  sender_name TEXT NOT NULL,
  content TEXT NOT NULL CHECK (char_length(content) BETWEEN 1 AND 600),
  is_quick_chip BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_booking_messages_session_created
  ON public.booking_messages (session_key, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_booking_messages_booking_created
  ON public.booking_messages (booking_id, created_at ASC)
  WHERE booking_id IS NOT NULL;

-- 2. Optional consult_credit_idr column on bookings (0 or 15000)
ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS consult_credit_idr INTEGER NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.bookings'::regclass
      AND conname = 'bookings_consult_credit_idr_check'
  ) THEN
    ALTER TABLE public.bookings
      ADD CONSTRAINT bookings_consult_credit_idr_check
      CHECK (consult_credit_idr IN (0, 15000));
  END IF;
END $$;

-- 3. Enable RLS on booking_messages (service role bypasses RLS; participants can read/insert)
ALTER TABLE public.booking_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS booking_messages_select_participant ON public.booking_messages;
CREATE POLICY booking_messages_select_participant
  ON public.booking_messages
  FOR SELECT
  USING (
    booking_id IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.bookings b
      LEFT JOIN public.service_requests sr ON sr.id = b.request_id
      LEFT JOIN public.technicians t ON t.id = b.technician_id
      WHERE b.id = booking_messages.booking_id
        AND (sr.homeowner_id = auth.uid() OR t.user_id = auth.uid())
    )
  );

DROP POLICY IF EXISTS booking_messages_insert_participant ON public.booking_messages;
CREATE POLICY booking_messages_insert_participant
  ON public.booking_messages
  FOR INSERT
  WITH CHECK (
    booking_id IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.bookings b
      LEFT JOIN public.service_requests sr ON sr.id = b.request_id
      LEFT JOIN public.technicians t ON t.id = b.technician_id
      WHERE b.id = booking_messages.booking_id
        AND (sr.homeowner_id = auth.uid() OR t.user_id = auth.uid())
    )
  );
