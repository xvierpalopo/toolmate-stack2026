-- ToolMate Idempotent Migration v4 (Optional Auth Profile Sync Trigger)
-- Syncs newly created Supabase Auth users into public.profiles automatically
-- while keeping seeded Depok pilot demo profiles intact.

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role TEXT;
  v_full_name TEXT;
  v_consent TIMESTAMPTZ;
BEGIN
  v_role := COALESCE(NEW.raw_user_meta_data ->> 'role', 'homeowner');
  IF v_role NOT IN ('homeowner', 'technician') THEN
    v_role := 'homeowner';
  END IF;

  v_full_name := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'full_name'), ''),
    SPLIT_PART(COALESCE(NEW.email, 'toolmate'), '@', 1)
  );

  BEGIN
    v_consent := COALESCE(
      (NEW.raw_user_meta_data ->> 'consent_at')::TIMESTAMPTZ,
      NOW()
    );
  EXCEPTION WHEN OTHERS THEN
    v_consent := NOW();
  END;

  INSERT INTO public.profiles (id, role, full_name, email, phone, consent_at)
  VALUES (
    NEW.id,
    v_role,
    v_full_name,
    LOWER(TRIM(NEW.email)),
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'phone'), ''),
    v_consent
  )
  ON CONFLICT (id) DO UPDATE
    SET role = EXCLUDED.role,
        full_name = EXCLUDED.full_name,
        email = EXCLUDED.email,
        consent_at = COALESCE(public.profiles.consent_at, EXCLUDED.consent_at);

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_auth_user();
