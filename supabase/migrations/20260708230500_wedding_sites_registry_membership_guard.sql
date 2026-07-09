-- A wedding site may only be linked to a registry managed by the site's owner.
-- This closes cross-registry hijacking both through RLS and through privileged
-- server writes.

CREATE OR REPLACE FUNCTION public.user_can_manage_registry(
  p_registry_id uuid,
  p_user_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    p_registry_id IS NULL
    OR (
      p_user_id IS NOT NULL
      AND EXISTS (
        SELECT 1
        FROM public.registry_members m
        WHERE m.registry_id = p_registry_id
          AND m.user_id = p_user_id
          AND m.role IN ('owner', 'editor')
      )
    );
$$;

REVOKE ALL ON FUNCTION public.user_can_manage_registry(uuid, uuid) FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.current_user_can_manage_registry(p_registry_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.user_can_manage_registry(p_registry_id, auth.uid());
$$;

REVOKE ALL ON FUNCTION public.current_user_can_manage_registry(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_user_can_manage_registry(uuid) TO authenticated;

UPDATE public.wedding_sites
SET registry_id = NULL
WHERE registry_id IS NOT NULL
  AND NOT public.user_can_manage_registry(registry_id, owner_user_id);

DROP POLICY IF EXISTS wedding_sites_owner_select ON public.wedding_sites;
CREATE POLICY wedding_sites_owner_select ON public.wedding_sites
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() = owner_user_id
    AND public.current_user_can_manage_registry(registry_id)
  );

DROP POLICY IF EXISTS wedding_sites_owner_insert ON public.wedding_sites;
CREATE POLICY wedding_sites_owner_insert ON public.wedding_sites
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = owner_user_id
    AND public.current_user_can_manage_registry(registry_id)
  );

DROP POLICY IF EXISTS wedding_sites_owner_update ON public.wedding_sites;
CREATE POLICY wedding_sites_owner_update ON public.wedding_sites
  FOR UPDATE
  TO authenticated
  USING (
    auth.uid() = owner_user_id
    AND public.current_user_can_manage_registry(registry_id)
  )
  WITH CHECK (
    auth.uid() = owner_user_id
    AND public.current_user_can_manage_registry(registry_id)
  );

DROP POLICY IF EXISTS wedding_sites_owner_delete ON public.wedding_sites;
CREATE POLICY wedding_sites_owner_delete ON public.wedding_sites
  FOR DELETE
  TO authenticated
  USING (
    auth.uid() = owner_user_id
    AND public.current_user_can_manage_registry(registry_id)
  );

DROP POLICY IF EXISTS wedding_site_theme_owner_select ON public.wedding_site_theme;
CREATE POLICY wedding_site_theme_owner_select ON public.wedding_site_theme
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.wedding_sites ws
      WHERE ws.id = site_id
        AND ws.owner_user_id = auth.uid()
        AND public.current_user_can_manage_registry(ws.registry_id)
    )
  );

DROP POLICY IF EXISTS wedding_site_theme_owner_insert ON public.wedding_site_theme;
CREATE POLICY wedding_site_theme_owner_insert ON public.wedding_site_theme
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.wedding_sites ws
      WHERE ws.id = site_id
        AND ws.owner_user_id = auth.uid()
        AND public.current_user_can_manage_registry(ws.registry_id)
    )
  );

DROP POLICY IF EXISTS wedding_site_theme_owner_update ON public.wedding_site_theme;
CREATE POLICY wedding_site_theme_owner_update ON public.wedding_site_theme
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.wedding_sites ws
      WHERE ws.id = site_id
        AND ws.owner_user_id = auth.uid()
        AND public.current_user_can_manage_registry(ws.registry_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.wedding_sites ws
      WHERE ws.id = site_id
        AND ws.owner_user_id = auth.uid()
        AND public.current_user_can_manage_registry(ws.registry_id)
    )
  );

DROP POLICY IF EXISTS wedding_site_theme_owner_delete ON public.wedding_site_theme;
CREATE POLICY wedding_site_theme_owner_delete ON public.wedding_site_theme
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.wedding_sites ws
      WHERE ws.id = site_id
        AND ws.owner_user_id = auth.uid()
        AND public.current_user_can_manage_registry(ws.registry_id)
    )
  );

DROP POLICY IF EXISTS wedding_site_sections_owner_select ON public.wedding_site_sections;
CREATE POLICY wedding_site_sections_owner_select ON public.wedding_site_sections
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.wedding_sites ws
      WHERE ws.id = site_id
        AND ws.owner_user_id = auth.uid()
        AND public.current_user_can_manage_registry(ws.registry_id)
    )
  );

DROP POLICY IF EXISTS wedding_site_sections_owner_insert ON public.wedding_site_sections;
CREATE POLICY wedding_site_sections_owner_insert ON public.wedding_site_sections
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.wedding_sites ws
      WHERE ws.id = site_id
        AND ws.owner_user_id = auth.uid()
        AND public.current_user_can_manage_registry(ws.registry_id)
    )
  );

DROP POLICY IF EXISTS wedding_site_sections_owner_update ON public.wedding_site_sections;
CREATE POLICY wedding_site_sections_owner_update ON public.wedding_site_sections
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.wedding_sites ws
      WHERE ws.id = site_id
        AND ws.owner_user_id = auth.uid()
        AND public.current_user_can_manage_registry(ws.registry_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.wedding_sites ws
      WHERE ws.id = site_id
        AND ws.owner_user_id = auth.uid()
        AND public.current_user_can_manage_registry(ws.registry_id)
    )
  );

DROP POLICY IF EXISTS wedding_site_sections_owner_delete ON public.wedding_site_sections;
CREATE POLICY wedding_site_sections_owner_delete ON public.wedding_site_sections
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.wedding_sites ws
      WHERE ws.id = site_id
        AND ws.owner_user_id = auth.uid()
        AND public.current_user_can_manage_registry(ws.registry_id)
    )
  );

CREATE OR REPLACE FUNCTION public.enforce_wedding_site_registry_manager()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.user_can_manage_registry(NEW.registry_id, NEW.owner_user_id) THEN
    RAISE EXCEPTION 'wedding site owner must manage linked registry'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_wedding_site_registry_manager() FROM PUBLIC;

DROP TRIGGER IF EXISTS wedding_sites_registry_manager_guard ON public.wedding_sites;
CREATE TRIGGER wedding_sites_registry_manager_guard
  BEFORE INSERT OR UPDATE OF owner_user_id, registry_id ON public.wedding_sites
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_wedding_site_registry_manager();
