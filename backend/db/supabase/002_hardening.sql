-- Migracja 002: zawężenie uprawnień ról publicznych (anon, authenticated) do minimum.
-- Domyślne uprawnienia Supabase nadają m.in. TRUNCATE, REFERENCES i TRIGGER; TRUNCATE omija RLS.
-- Zostawiamy wyłącznie SELECT na tabelach danych publicznych (z polityką public_read).
DO $$
DECLARE t text;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['classification','segment','segment_code_binding','metric','source_document','company','company_identity',
    'company_pkd','observation','manual_input','capital_investment'] LOOP
    EXECUTE format('GRANT SELECT ON public.%I TO anon, authenticated', t);
  END LOOP;
END $$;
-- Nowe tabele w schemacie public nie dostają automatycznie uprawnień dla ról publicznych.
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM anon, authenticated, PUBLIC;
-- Funkcja pomocnicza Supabase (auto-RLS) nie powinna być wywoływalna przez API.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'rls_auto_enable' AND pronamespace = 'public'::regnamespace) THEN
    REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM anon, authenticated, PUBLIC;
  END IF;
END $$;
