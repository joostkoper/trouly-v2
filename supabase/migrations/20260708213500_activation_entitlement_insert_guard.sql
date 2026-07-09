-- Fix trust-boundary details for activation entitlements.
-- SECURITY DEFINER functions must not trust CURRENT_USER; only the request JWT
-- service_role claim is accepted for activation entitlement writes.

CREATE OR REPLACE FUNCTION public.is_trusted_service_context()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SET search_path = public
AS $$
  SELECT COALESCE(auth.role(), '') = 'service_role';
$$;

REVOKE ALL ON FUNCTION public.is_trusted_service_context() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_trusted_service_context() FROM anon;
REVOKE ALL ON FUNCTION public.is_trusted_service_context() FROM authenticated;
GRANT EXECUTE ON FUNCTION public.is_trusted_service_context() TO service_role;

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

REVOKE ALL ON FUNCTION public.prevent_client_activation_paid_at_update() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.prevent_client_activation_paid_at_update() FROM anon;
REVOKE ALL ON FUNCTION public.prevent_client_activation_paid_at_update() FROM authenticated;
GRANT EXECUTE ON FUNCTION public.prevent_client_activation_paid_at_update() TO service_role;

DROP TRIGGER IF EXISTS registries_prevent_client_activation_paid_at_update ON public.registries;
CREATE TRIGGER registries_prevent_client_activation_paid_at_update
  BEFORE INSERT OR UPDATE OF activation_paid_at ON public.registries
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_client_activation_paid_at_update();

DROP POLICY IF EXISTS registries_insert_authenticated ON public.registries;
CREATE POLICY registries_insert_authenticated
  ON public.registries
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND activation_paid_at IS NULL
    AND is_public IS NOT TRUE
  );
