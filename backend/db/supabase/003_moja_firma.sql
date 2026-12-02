-- Migracja 003: "Moja firma". Dane firm użytkowników są prywatne: RLS na właściciela (auth.uid()).
-- Przeglądarka zapisuje je bezpośrednio przez Data API z tokenem zalogowanego użytkownika;
-- baza sama pilnuje, że nikt nie widzi cudzych firm (także przy błędzie w aplikacji).

CREATE TABLE IF NOT EXISTS user_company (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 300),
  nip text CHECK (nip IS NULL OR nip ~ '^\d{10}$'),
  krs text CHECK (krs IS NULL OR krs ~ '^\d{10}$'),
  regon text,
  legal_form text,
  source text NOT NULL DEFAULT 'manual' CHECK (source IN ('manual','krs')),
  source_fetched_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS user_company_owner ON user_company(owner);

-- Branże firmy: węzły hierarchii PKD Flaglera (segment). Kod PKD z KRS zapisany obok, nawet gdy nie ma węzła.
CREATE TABLE IF NOT EXISTS user_company_industry (
  company_id uuid NOT NULL REFERENCES user_company(id) ON DELETE CASCADE,
  segment_id text NOT NULL REFERENCES segment(id),
  pkd_code text,
  is_primary boolean NOT NULL DEFAULT false,
  revenue_share_pct double precision CHECK (revenue_share_pct IS NULL OR revenue_share_pct BETWEEN 0 AND 100),
  source text NOT NULL DEFAULT 'manual' CHECK (source IN ('manual','krs')),
  PRIMARY KEY (company_id, segment_id)
);

-- Kategorie produktowe: taksonomia użytkownika, opcjonalnie powiązana z branżą lub kodem towarowym CN.
CREATE TABLE IF NOT EXISTS user_company_category (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES user_company(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 200),
  segment_id text REFERENCES segment(id),
  cn_code text,
  revenue_share_pct double precision CHECK (revenue_share_pct IS NULL OR revenue_share_pct BETWEEN 0 AND 100),
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Wskaźniki firmy w definicjach zgodnych z GUS, żeby porównanie z branżą było uczciwe.
CREATE TABLE IF NOT EXISTS user_company_kpi (
  company_id uuid NOT NULL REFERENCES user_company(id) ON DELETE CASCADE,
  period text NOT NULL CHECK (period ~ '^\d{4}$'),
  metric text NOT NULL CHECK (metric IN ('revenue_pln','net_profit_pln','employees','gross_margin_pct')),
  value double precision NOT NULL,
  source text NOT NULL DEFAULT 'user' CHECK (source IN ('user','krs')),
  note text,
  entered_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, period, metric)
);

-- Obserwowane: rynki (segment), firmy (company z bazy publicznej), kategorie (tekst).
CREATE TABLE IF NOT EXISTS user_watch (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('segment','company','category')),
  ref text NOT NULL,
  label text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner, kind, ref)
);

-- Własność firmy sprawdzana podzapytaniem do user_company: jej własne RLS widzi tylko firmy zalogowanego,
-- więc nie trzeba funkcji z podwyższonymi uprawnieniami (SECURITY DEFINER).
DROP POLICY IF EXISTS owner_all ON user_company_industry;
DROP POLICY IF EXISTS owner_all ON user_company_category;
DROP POLICY IF EXISTS owner_all ON user_company_kpi;
DROP FUNCTION IF EXISTS public.flagler_owns_company(uuid);

CREATE OR REPLACE FUNCTION public.flagler_touch_updated() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS
  $$ BEGIN NEW.updated_at := now(); RETURN NEW; END $$;
DROP TRIGGER IF EXISTS user_company_touch ON user_company;
CREATE TRIGGER user_company_touch BEFORE UPDATE ON user_company FOR EACH ROW EXECUTE FUNCTION public.flagler_touch_updated();
REVOKE EXECUTE ON FUNCTION public.flagler_touch_updated() FROM PUBLIC, anon, authenticated;

ALTER TABLE user_company ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_company_industry ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_company_category ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_company_kpi ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_watch ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE t text;
BEGIN
  -- Tylko zalogowani, tylko własne wiersze. anon nie ma żadnych uprawnień.
  FOREACH t IN ARRAY ARRAY['user_company','user_company_industry','user_company_category','user_company_kpi','user_watch'] LOOP
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated', t);
    EXECUTE format('DROP POLICY IF EXISTS owner_all ON public.%I', t);
  END LOOP;
  CREATE POLICY owner_all ON user_company FOR ALL TO authenticated USING (owner = auth.uid()) WITH CHECK (owner = auth.uid());
  CREATE POLICY owner_all ON user_watch FOR ALL TO authenticated USING (owner = auth.uid()) WITH CHECK (owner = auth.uid());
  FOREACH t IN ARRAY ARRAY['user_company_industry','user_company_category','user_company_kpi'] LOOP
    EXECUTE format('CREATE POLICY owner_all ON public.%I FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM public.user_company c WHERE c.id = company_id AND c.owner = auth.uid())) WITH CHECK (EXISTS (SELECT 1 FROM public.user_company c WHERE c.id = company_id AND c.owner = auth.uid()))', t);
  END LOOP;
END $$;
