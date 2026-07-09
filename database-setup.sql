-- Create the registries table
-- Canonical migrations live in supabase/migrations. This legacy setup script is
-- kept for reference and mirrors the current public-read safety rules.
CREATE TABLE IF NOT EXISTS registries (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user1_id UUID REFERENCES auth.users(id) NOT NULL,
  user2_id UUID REFERENCES auth.users(id) NOT NULL,
  partner1_name TEXT NOT NULL,
  partner2_name TEXT NOT NULL,
  wedding_date DATE,
  is_wedding_undecided BOOLEAN DEFAULT false,
  registry_name TEXT NOT NULL,
  description TEXT,
  slug TEXT UNIQUE,
  cover_image_url TEXT,
  greeting TEXT,
  registry_password TEXT,
  private BOOLEAN DEFAULT true,
  is_public BOOLEAN DEFAULT false,
  password_hash TEXT,
  activation_paid_at TIMESTAMPTZ,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Create the gifts table
CREATE TABLE IF NOT EXISTS gifts (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  registry_id UUID REFERENCES registries(id) ON DELETE CASCADE NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  price DECIMAL(10,2),
  location TEXT,
  category TEXT,
  priority TEXT CHECK (priority IN ('low', 'medium', 'high')),
  image_url TEXT,
  is_claimed BOOLEAN DEFAULT false,
  claimed_by_name TEXT,
  claimed_by_email TEXT,
  claimed_message TEXT,
  claimed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Add constraints for slug format
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'registries_slug_format') THEN
    ALTER TABLE registries ADD CONSTRAINT registries_slug_format
      CHECK (slug ~ '^[a-z0-9-]+$' AND length(slug) >= 3);
  END IF;
END $$;

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_registries_slug ON registries(slug);
CREATE INDEX IF NOT EXISTS idx_registries_user1_id ON registries(user1_id);
CREATE INDEX IF NOT EXISTS idx_gifts_registry_id ON gifts(registry_id);

-- Enable Row Level Security
ALTER TABLE registries ENABLE ROW LEVEL SECURITY;
ALTER TABLE gifts ENABLE ROW LEVEL SECURITY;

-- Activation is a server-owned entitlement. Even in this legacy setup script,
-- client/authenticated updates must not be able to mark activation as paid.
CREATE OR REPLACE FUNCTION public.is_trusted_service_context()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SET search_path = public
AS $$
  SELECT COALESCE(auth.role(), '') = 'service_role';
$$;

CREATE OR REPLACE FUNCTION public.prevent_client_activation_paid_at_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (
    (TG_OP = 'INSERT' AND NEW.activation_paid_at IS NOT NULL)
    OR (TG_OP = 'UPDATE' AND OLD.activation_paid_at IS DISTINCT FROM NEW.activation_paid_at)
  )
    AND NOT public.is_trusted_service_context()
  THEN
    RAISE EXCEPTION 'activation_paid_at is server-managed'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS registries_prevent_client_activation_paid_at_update ON public.registries;
CREATE TRIGGER registries_prevent_client_activation_paid_at_update
  BEFORE INSERT OR UPDATE OF activation_paid_at ON public.registries
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_client_activation_paid_at_update();

-- Create RLS policies for registries table
CREATE POLICY "Users can view their own registries" ON registries
  FOR SELECT USING (user1_id = auth.uid() OR user2_id = auth.uid());

CREATE POLICY "Users can insert their own registries" ON registries
  FOR INSERT WITH CHECK (user1_id = auth.uid() OR user2_id = auth.uid());

CREATE POLICY "Users can update their own registries" ON registries
  FOR UPDATE USING (user1_id = auth.uid() OR user2_id = auth.uid());

CREATE POLICY "Users can delete their own registries" ON registries
  FOR DELETE USING (user1_id = auth.uid() OR user2_id = auth.uid());

-- Create RLS policies for gifts table
CREATE POLICY "Users can view gifts for their registries" ON gifts
  FOR SELECT USING (
    registry_id IN (
      SELECT id FROM registries
      WHERE user1_id = auth.uid() OR user2_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert gifts for their registries" ON gifts
  FOR INSERT WITH CHECK (
    registry_id IN (
      SELECT id FROM registries
      WHERE user1_id = auth.uid() OR user2_id = auth.uid()
    )
  );

CREATE POLICY "Users can update gifts for their registries" ON gifts
  FOR UPDATE USING (
    registry_id IN (
      SELECT id FROM registries
      WHERE user1_id = auth.uid() OR user2_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete gifts for their registries" ON gifts
  FOR DELETE USING (
    registry_id IN (
      SELECT id FROM registries
      WHERE user1_id = auth.uid() OR user2_id = auth.uid()
    )
  );

-- Create public access policies for public registries
CREATE POLICY "Anyone can view public registries by slug" ON registries
  FOR SELECT USING (
    is_public = true
    AND activation_paid_at IS NOT NULL
    AND password_hash IS NULL
  );

CREATE POLICY "Anyone can view gifts for public registries" ON gifts
  FOR SELECT USING (
    registry_id IN (
      SELECT id FROM registries
      WHERE is_public = true
        AND activation_paid_at IS NOT NULL
        AND password_hash IS NULL
    )
  );
