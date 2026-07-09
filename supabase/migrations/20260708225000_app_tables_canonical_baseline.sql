-- Canonical baseline for app tables that were previously represented only by
-- loose root-level SQL scripts. Keep this migration idempotent so it can repair
-- existing DEV databases and bootstrap fresh environments.

CREATE TABLE IF NOT EXISTS public.wedding_sites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  registry_id uuid NULL REFERENCES public.registries(id) ON DELETE SET NULL,
  slug text NOT NULL UNIQUE,
  title text NULL,
  visibility text NOT NULL DEFAULT 'private' CHECK (visibility IN ('private', 'public')),
  published_at timestamptz NULL,
  password_hash text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.wedding_sites
  ADD COLUMN IF NOT EXISTS owner_user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS registry_id uuid REFERENCES public.registries(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS slug text,
  ADD COLUMN IF NOT EXISTS title text,
  ADD COLUMN IF NOT EXISTS visibility text NOT NULL DEFAULT 'private',
  ADD COLUMN IF NOT EXISTS published_at timestamptz,
  ADD COLUMN IF NOT EXISTS password_hash text,
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'wedding_sites_visibility_check'
      AND conrelid = 'public.wedding_sites'::regclass
  ) THEN
    ALTER TABLE public.wedding_sites
      ADD CONSTRAINT wedding_sites_visibility_check CHECK (visibility IN ('private', 'public'));
  END IF;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS wedding_sites_slug_uidx ON public.wedding_sites(slug);
CREATE INDEX IF NOT EXISTS wedding_sites_owner_user_idx ON public.wedding_sites(owner_user_id);
CREATE INDEX IF NOT EXISTS wedding_sites_registry_idx ON public.wedding_sites(registry_id);

CREATE TABLE IF NOT EXISTS public.wedding_site_theme (
  site_id uuid PRIMARY KEY REFERENCES public.wedding_sites(id) ON DELETE CASCADE,
  preset text NOT NULL DEFAULT 'classic',
  colors jsonb NOT NULL DEFAULT '{}'::jsonb,
  fonts jsonb NOT NULL DEFAULT '{}'::jsonb,
  layout jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.wedding_site_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id uuid NOT NULL REFERENCES public.wedding_sites(id) ON DELETE CASCADE,
  type text NOT NULL,
  sort_order integer NOT NULL,
  is_enabled boolean NOT NULL DEFAULT true,
  content jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS wedding_site_sections_sort_idx ON public.wedding_site_sections(site_id, sort_order);
CREATE INDEX IF NOT EXISTS wedding_site_sections_type_idx ON public.wedding_site_sections(site_id, type);

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_wedding_sites_updated_at ON public.wedding_sites;
CREATE TRIGGER trg_wedding_sites_updated_at
  BEFORE UPDATE ON public.wedding_sites
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_wedding_site_theme_updated_at ON public.wedding_site_theme;
CREATE TRIGGER trg_wedding_site_theme_updated_at
  BEFORE UPDATE ON public.wedding_site_theme
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_wedding_site_sections_updated_at ON public.wedding_site_sections;
CREATE TRIGGER trg_wedding_site_sections_updated_at
  BEFORE UPDATE ON public.wedding_site_sections
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.initialize_wedding_site_defaults()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  INSERT INTO public.wedding_site_theme (site_id)
  VALUES (NEW.id)
  ON CONFLICT (site_id) DO NOTHING;

  INSERT INTO public.wedding_site_sections (site_id, type, sort_order, is_enabled, content)
  VALUES
    (NEW.id, 'announcement', 10, false, jsonb_build_object('text', '')),
    (NEW.id, 'welcome', 20, true, jsonb_build_object('names', '', 'date', '', 'location', '', 'intro', '', 'ctaLabel', 'Bekijk onze cadeaulijst', 'coverImageUrl', '')),
    (NEW.id, 'story', 30, true, jsonb_build_object('title', 'Ons verhaal', 'body', '')),
    (NEW.id, 'schedule', 40, false, jsonb_build_object('title', 'Planning', 'days', '[]'::jsonb)),
    (NEW.id, 'travel', 50, false, jsonb_build_object('title', 'Reis', 'body', '')),
    (NEW.id, 'registry', 60, true, jsonb_build_object('title', 'Cadeaulijst', 'intro', '', 'mode', 'embed', 'linkLabel', 'Bekijk onze cadeaulijst')),
    (NEW.id, 'faq', 70, false, jsonb_build_object('title', 'FAQ', 'items', '[]'::jsonb))
  ON CONFLICT DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_wedding_site_defaults ON public.wedding_sites;
CREATE TRIGGER trg_wedding_site_defaults
  AFTER INSERT ON public.wedding_sites
  FOR EACH ROW
  EXECUTE FUNCTION public.initialize_wedding_site_defaults();

CREATE TABLE IF NOT EXISTS public.templates (
  id text PRIMARY KEY,
  category text NOT NULL,
  title text NOT NULL,
  description text,
  image_url text,
  price numeric,
  location text,
  website_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.templates
  ADD COLUMN IF NOT EXISTS category text,
  ADD COLUMN IF NOT EXISTS title text,
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS image_url text,
  ADD COLUMN IF NOT EXISTS price numeric,
  ADD COLUMN IF NOT EXISTS location text,
  ADD COLUMN IF NOT EXISTS website_url text,
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS templates_category_idx ON public.templates(category);
CREATE INDEX IF NOT EXISTS templates_price_idx ON public.templates(price);

DO $$
DECLARE
  category_type regtype;
BEGIN
  SELECT atttypid::regtype
    INTO category_type
  FROM pg_attribute
  WHERE attrelid = 'public.templates'::regclass
    AND attname = 'category'
    AND NOT attisdropped;

  IF category_type = 'text[]'::regtype THEN
    INSERT INTO public.templates (id, category, title, description, image_url)
    VALUES
      ('honeymoon_fund', ARRAY['funds']::text[], 'Huwelijksreisfonds', 'Draag bij aan onze droomreis na de bruiloft.', 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1200&h=900&fit=crop&crop=center'),
      ('flights', ARRAY['transport']::text[], 'Vluchten', 'Help ons om samen naar een nieuwe bestemming te vliegen.', 'https://images.unsplash.com/photo-1504194104404-433180773017?w=1200&h=900&fit=crop&crop=center'),
      ('spa_day', ARRAY['relaxation']::text[], 'Spa-dag voor twee', 'Een ontspannende spa-behandeling om samen tot rust te komen.', 'https://images.unsplash.com/photo-1544161515-4ab6ce6db874?w=1200&h=900&fit=crop&crop=center'),
      ('wine_tasting', ARRAY['dining']::text[], 'Wijnproeverij', 'Ontdek nieuwe smaken met een begeleide wijnproeverij.', 'https://images.unsplash.com/photo-1510812431401-41d2bd2722f3?w=1200&h=900&fit=crop&crop=center'),
      ('cooking_class', ARRAY['dining']::text[], 'Kookworkshop voor twee', 'Leer samen heerlijke gerechten maken met een professionele chef.', 'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=1200&h=900&fit=crop&crop=center')
    ON CONFLICT (id) DO UPDATE SET
      category = EXCLUDED.category,
      title = EXCLUDED.title,
      description = EXCLUDED.description,
      image_url = EXCLUDED.image_url;
  ELSE
    INSERT INTO public.templates (id, category, title, description, image_url)
    VALUES
      ('honeymoon_fund', 'funds', 'Huwelijksreisfonds', 'Draag bij aan onze droomreis na de bruiloft.', 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1200&h=900&fit=crop&crop=center'),
      ('flights', 'transport', 'Vluchten', 'Help ons om samen naar een nieuwe bestemming te vliegen.', 'https://images.unsplash.com/photo-1504194104404-433180773017?w=1200&h=900&fit=crop&crop=center'),
      ('spa_day', 'relaxation', 'Spa-dag voor twee', 'Een ontspannende spa-behandeling om samen tot rust te komen.', 'https://images.unsplash.com/photo-1544161515-4ab6ce6db874?w=1200&h=900&fit=crop&crop=center'),
      ('wine_tasting', 'dining', 'Wijnproeverij', 'Ontdek nieuwe smaken met een begeleide wijnproeverij.', 'https://images.unsplash.com/photo-1510812431401-41d2bd2722f3?w=1200&h=900&fit=crop&crop=center'),
      ('cooking_class', 'dining', 'Kookworkshop voor twee', 'Leer samen heerlijke gerechten maken met een professionele chef.', 'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=1200&h=900&fit=crop&crop=center')
    ON CONFLICT (id) DO UPDATE SET
      category = EXCLUDED.category,
      title = EXCLUDED.title,
      description = EXCLUDED.description,
      image_url = EXCLUDED.image_url;
  END IF;
END;
$$;

CREATE TABLE IF NOT EXISTS public.template_overrides (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  template_id text NOT NULL,
  title text,
  description text,
  image_url text,
  is_deleted boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, template_id)
);

DROP TRIGGER IF EXISTS trg_template_overrides_updated_at ON public.template_overrides;
CREATE TRIGGER trg_template_overrides_updated_at
  BEFORE UPDATE ON public.template_overrides
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.email_verification_tokens (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS email_verification_tokens_user_idx ON public.email_verification_tokens(user_id);
CREATE INDEX IF NOT EXISTS email_verification_tokens_exp_idx ON public.email_verification_tokens(expires_at);

ALTER TABLE public.wedding_sites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wedding_site_theme ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wedding_site_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.template_overrides ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_verification_tokens ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS wedding_sites_owner_select ON public.wedding_sites;
CREATE POLICY wedding_sites_owner_select ON public.wedding_sites
  FOR SELECT USING (auth.uid() = owner_user_id);

DROP POLICY IF EXISTS wedding_sites_owner_insert ON public.wedding_sites;
CREATE POLICY wedding_sites_owner_insert ON public.wedding_sites
  FOR INSERT WITH CHECK (auth.uid() = owner_user_id);

DROP POLICY IF EXISTS wedding_sites_owner_update ON public.wedding_sites;
CREATE POLICY wedding_sites_owner_update ON public.wedding_sites
  FOR UPDATE USING (auth.uid() = owner_user_id) WITH CHECK (auth.uid() = owner_user_id);

DROP POLICY IF EXISTS wedding_sites_owner_delete ON public.wedding_sites;
CREATE POLICY wedding_sites_owner_delete ON public.wedding_sites
  FOR DELETE USING (auth.uid() = owner_user_id);

DROP POLICY IF EXISTS wedding_sites_public_select ON public.wedding_sites;
CREATE POLICY wedding_sites_public_select ON public.wedding_sites
  FOR SELECT USING (
    visibility = 'public'
    AND published_at IS NOT NULL
    AND password_hash IS NULL
  );

DROP POLICY IF EXISTS wedding_site_theme_owner_select ON public.wedding_site_theme;
CREATE POLICY wedding_site_theme_owner_select ON public.wedding_site_theme
  FOR SELECT USING (EXISTS (SELECT 1 FROM public.wedding_sites ws WHERE ws.id = site_id AND ws.owner_user_id = auth.uid()));

DROP POLICY IF EXISTS wedding_site_theme_owner_insert ON public.wedding_site_theme;
CREATE POLICY wedding_site_theme_owner_insert ON public.wedding_site_theme
  FOR INSERT WITH CHECK (EXISTS (SELECT 1 FROM public.wedding_sites ws WHERE ws.id = site_id AND ws.owner_user_id = auth.uid()));

DROP POLICY IF EXISTS wedding_site_theme_owner_update ON public.wedding_site_theme;
CREATE POLICY wedding_site_theme_owner_update ON public.wedding_site_theme
  FOR UPDATE USING (EXISTS (SELECT 1 FROM public.wedding_sites ws WHERE ws.id = site_id AND ws.owner_user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.wedding_sites ws WHERE ws.id = site_id AND ws.owner_user_id = auth.uid()));

DROP POLICY IF EXISTS wedding_site_theme_owner_delete ON public.wedding_site_theme;
CREATE POLICY wedding_site_theme_owner_delete ON public.wedding_site_theme
  FOR DELETE USING (EXISTS (SELECT 1 FROM public.wedding_sites ws WHERE ws.id = site_id AND ws.owner_user_id = auth.uid()));

DROP POLICY IF EXISTS wedding_site_theme_public_select ON public.wedding_site_theme;
CREATE POLICY wedding_site_theme_public_select ON public.wedding_site_theme
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.wedding_sites ws
      WHERE ws.id = site_id
        AND ws.visibility = 'public'
        AND ws.published_at IS NOT NULL
        AND ws.password_hash IS NULL
    )
  );

DROP POLICY IF EXISTS wedding_site_sections_owner_select ON public.wedding_site_sections;
CREATE POLICY wedding_site_sections_owner_select ON public.wedding_site_sections
  FOR SELECT USING (EXISTS (SELECT 1 FROM public.wedding_sites ws WHERE ws.id = site_id AND ws.owner_user_id = auth.uid()));

DROP POLICY IF EXISTS wedding_site_sections_owner_insert ON public.wedding_site_sections;
CREATE POLICY wedding_site_sections_owner_insert ON public.wedding_site_sections
  FOR INSERT WITH CHECK (EXISTS (SELECT 1 FROM public.wedding_sites ws WHERE ws.id = site_id AND ws.owner_user_id = auth.uid()));

DROP POLICY IF EXISTS wedding_site_sections_owner_update ON public.wedding_site_sections;
CREATE POLICY wedding_site_sections_owner_update ON public.wedding_site_sections
  FOR UPDATE USING (EXISTS (SELECT 1 FROM public.wedding_sites ws WHERE ws.id = site_id AND ws.owner_user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.wedding_sites ws WHERE ws.id = site_id AND ws.owner_user_id = auth.uid()));

DROP POLICY IF EXISTS wedding_site_sections_owner_delete ON public.wedding_site_sections;
CREATE POLICY wedding_site_sections_owner_delete ON public.wedding_site_sections
  FOR DELETE USING (EXISTS (SELECT 1 FROM public.wedding_sites ws WHERE ws.id = site_id AND ws.owner_user_id = auth.uid()));

DROP POLICY IF EXISTS wedding_site_sections_public_select ON public.wedding_site_sections;
CREATE POLICY wedding_site_sections_public_select ON public.wedding_site_sections
  FOR SELECT USING (
    is_enabled = true
    AND EXISTS (
      SELECT 1 FROM public.wedding_sites ws
      WHERE ws.id = site_id
        AND ws.visibility = 'public'
        AND ws.published_at IS NOT NULL
        AND ws.password_hash IS NULL
    )
  );

DROP POLICY IF EXISTS templates_public_select ON public.templates;
CREATE POLICY templates_public_select ON public.templates
  FOR SELECT USING (true);

DROP POLICY IF EXISTS template_overrides_select_own ON public.template_overrides;
CREATE POLICY template_overrides_select_own ON public.template_overrides
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS template_overrides_insert_own ON public.template_overrides;
CREATE POLICY template_overrides_insert_own ON public.template_overrides
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS template_overrides_update_own ON public.template_overrides;
CREATE POLICY template_overrides_update_own ON public.template_overrides
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS template_overrides_delete_own ON public.template_overrides;
CREATE POLICY template_overrides_delete_own ON public.template_overrides
  FOR DELETE USING (auth.uid() = user_id);

REVOKE ALL ON public.email_verification_tokens FROM anon, authenticated;
GRANT SELECT ON public.templates TO anon, authenticated;
