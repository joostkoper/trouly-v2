-- Reproducible core schema/RLS baseline for Trouly.
-- This migration is intentionally idempotent so it can harden an existing DEV
-- database and also bootstrap the tables that later migrations depend on.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.registries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE,
  title TEXT,
  partner1_name TEXT,
  partner2_name TEXT,
  wedding_date DATE,
  is_wedding_undecided BOOLEAN DEFAULT false,
  description TEXT,
  cover_image_url TEXT,
  greeting TEXT,
  is_public BOOLEAN DEFAULT false,
  password_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.registries
  ADD COLUMN IF NOT EXISTS slug TEXT,
  ADD COLUMN IF NOT EXISTS title TEXT,
  ADD COLUMN IF NOT EXISTS partner1_name TEXT,
  ADD COLUMN IF NOT EXISTS partner2_name TEXT,
  ADD COLUMN IF NOT EXISTS wedding_date DATE,
  ADD COLUMN IF NOT EXISTS is_wedding_undecided BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS description TEXT,
  ADD COLUMN IF NOT EXISTS cover_image_url TEXT,
  ADD COLUMN IF NOT EXISTS greeting TEXT,
  ADD COLUMN IF NOT EXISTS is_public BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS password_hash TEXT,
  ADD COLUMN IF NOT EXISTS font_id TEXT,
  ADD COLUMN IF NOT EXISTS overlay_text_color TEXT,
  ADD COLUMN IF NOT EXISTS overlay_opacity INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cover_layout_base TEXT,
  ADD COLUMN IF NOT EXISTS cover_layout_hpos TEXT,
  ADD COLUMN IF NOT EXISTS cover_layout_vpos TEXT,
  ADD COLUMN IF NOT EXISTS cover_layout_talign TEXT,
  ADD COLUMN IF NOT EXISTS stripe_account_id TEXT,
  ADD COLUMN IF NOT EXISTS stripe_charges_enabled BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS stripe_payouts_enabled BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS stripe_details_submitted BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS stripe_capabilities JSONB,
  ADD COLUMN IF NOT EXISTS stripe_requirements JSONB,
  ADD COLUMN IF NOT EXISTS stripe_onboarded_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS service_fee_mode TEXT,
  ADD COLUMN IF NOT EXISTS service_fee_percent NUMERIC(5,2) DEFAULT 3.5,
  ADD COLUMN IF NOT EXISTS payment_methods_enabled JSONB,
  ADD COLUMN IF NOT EXISTS thankyou_title TEXT,
  ADD COLUMN IF NOT EXISTS thankyou_message TEXT,
  ADD COLUMN IF NOT EXISTS thankyou_apply_to_all BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS thankyou_updated_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS thankyou_image_url TEXT,
  ADD COLUMN IF NOT EXISTS thankyou_image_focal_x DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS thankyou_image_focal_y DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS cover_image_focal_x DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS cover_image_focal_y DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS cover_image_focal_x_mobile DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS cover_image_focal_y_mobile DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS cover_image_focal_x_tablet DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS cover_image_focal_y_tablet DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS activation_paid_at TIMESTAMPTZ;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'registries' AND column_name = 'registry_password'
  ) THEN
    UPDATE public.registries
    SET password_hash = registry_password
    WHERE password_hash IS NULL
      AND registry_password IS NOT NULL;
  END IF;
END $$;

UPDATE public.registries
SET is_public = false
WHERE is_public IS NULL;

CREATE TABLE IF NOT EXISTS public.registry_members (
  registry_id UUID NOT NULL REFERENCES public.registries(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('owner', 'editor')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  PRIMARY KEY (registry_id, user_id)
);

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'registries' AND column_name = 'user1_id'
  ) THEN
    INSERT INTO public.registry_members(registry_id, user_id, role)
    SELECT id, user1_id, 'owner'
    FROM public.registries
    WHERE user1_id IS NOT NULL
    ON CONFLICT (registry_id, user_id) DO NOTHING;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'registries' AND column_name = 'user2_id'
  ) THEN
    INSERT INTO public.registry_members(registry_id, user_id, role)
    SELECT id, user2_id, 'editor'
    FROM public.registries
    WHERE user2_id IS NOT NULL
    ON CONFLICT (registry_id, user_id) DO NOTHING;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.gifts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  registry_id UUID NOT NULL REFERENCES public.registries(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  price NUMERIC,
  location TEXT,
  category TEXT,
  priority TEXT CHECK (priority IN ('low', 'medium', 'high')),
  image_url TEXT,
  is_claimed BOOLEAN DEFAULT false,
  claimed_by_name TEXT,
  claimed_by_email TEXT,
  claimed_message TEXT,
  claimed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.gifts
  ADD COLUMN IF NOT EXISTS payment_type TEXT,
  ADD COLUMN IF NOT EXISTS max_contribution NUMERIC,
  ADD COLUMN IF NOT EXISTS portion_count INTEGER,
  ADD COLUMN IF NOT EXISTS portion_amount NUMERIC,
  ADD COLUMN IF NOT EXISTS hide_progress BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS location TEXT,
  ADD COLUMN IF NOT EXISTS is_hidden BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS short_id TEXT,
  ADD COLUMN IF NOT EXISTS sort_index INTEGER;

CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  registry_id UUID NOT NULL REFERENCES public.registries(id) ON DELETE CASCADE,
  gift_id UUID REFERENCES public.gifts(id) ON DELETE SET NULL,
  currency TEXT NOT NULL DEFAULT 'eur',
  amount NUMERIC(10,2) NOT NULL,
  fee_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  net_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  service_fee_mode TEXT CHECK (service_fee_mode IN ('guest_pays', 'owner_pays', 'split')),
  platform_fee_percent NUMERIC(5,2),
  payment_intent_id TEXT UNIQUE,
  charge_id TEXT,
  application_fee_id TEXT,
  transfer_id TEXT,
  balance_transaction_id TEXT,
  transfer_group TEXT,
  destination_account_id TEXT,
  status TEXT NOT NULL,
  guest_name TEXT,
  guest_email TEXT,
  message TEXT,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS thanked_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS payment_method TEXT,
  ADD COLUMN IF NOT EXISTS base_amount NUMERIC,
  ADD COLUMN IF NOT EXISTS stripe_fee_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS stripe_fee_fixed_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS stripe_fee_percent NUMERIC(5,2),
  ADD COLUMN IF NOT EXISTS stripe_fee_percent_amount NUMERIC(10,2) NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.stripe_webhook_events (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  account TEXT,
  payload JSONB NOT NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  processed_at TIMESTAMPTZ,
  registry_id UUID REFERENCES public.registries(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS public.activation_discounts (
  code TEXT PRIMARY KEY,
  percent INTEGER NOT NULL CHECK (percent >= 0 AND percent <= 100),
  active BOOLEAN NOT NULL DEFAULT true,
  note TEXT,
  max_uses INTEGER,
  used_count INTEGER NOT NULL DEFAULT 0,
  valid_from TIMESTAMPTZ,
  valid_to TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by UUID REFERENCES auth.users(id)
);

CREATE INDEX IF NOT EXISTS registries_slug_idx ON public.registries(slug);
CREATE UNIQUE INDEX IF NOT EXISTS registries_slug_lower_idx ON public.registries(lower(slug));
CREATE INDEX IF NOT EXISTS gifts_registry_sort_idx ON public.gifts(registry_id, sort_index DESC, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS gifts_short_id_uniq ON public.gifts(short_id) WHERE short_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_payments_registry_id ON public.payments(registry_id);
CREATE INDEX IF NOT EXISTS idx_payments_gift_id ON public.payments(gift_id);
CREATE INDEX IF NOT EXISTS idx_payments_created_at ON public.payments(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payments_thanked_at ON public.payments(thanked_at);
CREATE INDEX IF NOT EXISTS payments_payment_method_idx ON public.payments(payment_method);
CREATE INDEX IF NOT EXISTS idx_stripe_webhook_events_type ON public.stripe_webhook_events(type);
CREATE INDEX IF NOT EXISTS idx_stripe_webhook_events_account ON public.stripe_webhook_events(account);

ALTER TABLE public.registries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.registry_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stripe_webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activation_discounts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own registries" ON public.registries;
DROP POLICY IF EXISTS "Users can insert their own registries" ON public.registries;
DROP POLICY IF EXISTS "Users can update their own registries" ON public.registries;
DROP POLICY IF EXISTS "Users can delete their own registries" ON public.registries;
DROP POLICY IF EXISTS "Anyone can view public registries by slug" ON public.registries;
DROP POLICY IF EXISTS registries_insert_authenticated ON public.registries;
DROP POLICY IF EXISTS registries_owner_select ON public.registries;
DROP POLICY IF EXISTS registries_owner_update ON public.registries;
DROP POLICY IF EXISTS registries_owner_delete ON public.registries;
DROP POLICY IF EXISTS registries_public_select ON public.registries;

CREATE POLICY registries_insert_authenticated
  ON public.registries
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND activation_paid_at IS NULL
    AND is_public IS NOT TRUE
  );

CREATE POLICY registries_owner_select
  ON public.registries
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.registry_members m
      WHERE m.registry_id = registries.id
        AND m.user_id = auth.uid()
    )
  );

CREATE POLICY registries_owner_update
  ON public.registries
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.registry_members m
      WHERE m.registry_id = registries.id
        AND m.user_id = auth.uid()
        AND m.role IN ('owner', 'editor')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.registry_members m
      WHERE m.registry_id = registries.id
        AND m.user_id = auth.uid()
        AND m.role IN ('owner', 'editor')
    )
  );

CREATE POLICY registries_owner_delete
  ON public.registries
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.registry_members m
      WHERE m.registry_id = registries.id
        AND m.user_id = auth.uid()
        AND m.role = 'owner'
    )
  );

CREATE POLICY registries_public_select
  ON public.registries
  FOR SELECT
  TO anon, authenticated
  USING (
    is_public IS TRUE
    AND activation_paid_at IS NOT NULL
    AND password_hash IS NULL
  );

DROP POLICY IF EXISTS "Users can view gifts for their registries" ON public.gifts;
DROP POLICY IF EXISTS "Users can insert gifts for their registries" ON public.gifts;
DROP POLICY IF EXISTS "Users can update gifts for their registries" ON public.gifts;
DROP POLICY IF EXISTS "Users can delete gifts for their registries" ON public.gifts;
DROP POLICY IF EXISTS "Anyone can view gifts for public registries" ON public.gifts;
DROP POLICY IF EXISTS gifts_owner_select ON public.gifts;
DROP POLICY IF EXISTS gifts_owner_insert ON public.gifts;
DROP POLICY IF EXISTS gifts_owner_update ON public.gifts;
DROP POLICY IF EXISTS gifts_owner_delete ON public.gifts;
DROP POLICY IF EXISTS gifts_public_select ON public.gifts;

CREATE POLICY gifts_owner_select
  ON public.gifts
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.registry_members m
      WHERE m.registry_id = gifts.registry_id
        AND m.user_id = auth.uid()
    )
  );

CREATE POLICY gifts_owner_insert
  ON public.gifts
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.registry_members m
      WHERE m.registry_id = gifts.registry_id
        AND m.user_id = auth.uid()
        AND m.role IN ('owner', 'editor')
    )
  );

CREATE POLICY gifts_owner_update
  ON public.gifts
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.registry_members m
      WHERE m.registry_id = gifts.registry_id
        AND m.user_id = auth.uid()
        AND m.role IN ('owner', 'editor')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.registry_members m
      WHERE m.registry_id = gifts.registry_id
        AND m.user_id = auth.uid()
        AND m.role IN ('owner', 'editor')
    )
  );

CREATE POLICY gifts_owner_delete
  ON public.gifts
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.registry_members m
      WHERE m.registry_id = gifts.registry_id
        AND m.user_id = auth.uid()
        AND m.role IN ('owner', 'editor')
    )
  );

CREATE POLICY gifts_public_select
  ON public.gifts
  FOR SELECT
  TO anon, authenticated
  USING (
    COALESCE(is_hidden, false) IS FALSE
    AND EXISTS (
      SELECT 1 FROM public.registries r
      WHERE r.id = gifts.registry_id
        AND r.is_public IS TRUE
        AND r.activation_paid_at IS NOT NULL
        AND r.password_hash IS NULL
    )
  );

DROP POLICY IF EXISTS registry_members_insert_self ON public.registry_members;
DROP POLICY IF EXISTS registry_members_update_self ON public.registry_members;
DROP POLICY IF EXISTS registry_members_select_self ON public.registry_members;
DROP POLICY IF EXISTS registry_members_delete_self ON public.registry_members;

CREATE POLICY registry_members_select_self
  ON public.registry_members
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Members can view payments" ON public.payments;
DROP POLICY IF EXISTS payments_member_select ON public.payments;

CREATE POLICY payments_member_select
  ON public.payments
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.registry_members m
      WHERE m.registry_id = payments.registry_id
        AND m.user_id = auth.uid()
        AND m.role IN ('owner', 'editor')
    )
  );
