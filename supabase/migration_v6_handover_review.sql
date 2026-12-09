-- =====================================================================
-- ToolMate Idempotent Migration v6 (Handover Review, CS Review, Refunded)
-- Safe to run multiple times in Supabase SQL Editor.
-- =====================================================================

-- 1. Upgrade bookings.status CHECK constraint to support:
--    HANDOVER_REVIEW, UNDER_CS_REVIEW, REFUNDED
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

ALTER TABLE public.bookings
  ADD CONSTRAINT bookings_status_check CHECK (
    status IN (
      'WAITING_TECH',
      'ACCEPTED',
      'REBOOK_REQUIRED',
      'QUOTE_SENT',
      'IN_PROGRESS',
      'DECLINED_PENDING_REPORT',
      'HANDOVER_REVIEW',
      'HANDOVER_COMPLETED',
      'PENDING_CONFIRMATION',
      'COMPLETED',
      'DISPUTED',
      'UNDER_CS_REVIEW',
      'REFUNDED',
      'CANCELLED'
    )
  );

-- 2. Keep active-slot partial unique index aligned (lock slot during HANDOVER_REVIEW,
--    unlock on HANDOVER_COMPLETED / COMPLETED / REFUNDED / CANCELLED / REBOOK_REQUIRED).
DROP INDEX IF EXISTS public.idx_bookings_active_slot;
CREATE UNIQUE INDEX idx_bookings_active_slot
  ON public.bookings (technician_id, slot_id)
  WHERE status IN (
    'WAITING_TECH',
    'ACCEPTED',
    'QUOTE_SENT',
    'IN_PROGRESS',
    'DECLINED_PENDING_REPORT',
    'HANDOVER_REVIEW',
    'PENDING_CONFIRMATION'
  );

-- 3. Ensure escrow_transactions.status CHECK constraint allows REFUNDED, DISPUTED, EXPIRED, FAILED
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
