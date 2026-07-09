-- A registry can only become publicly visible after activation.

CREATE OR REPLACE FUNCTION public.prevent_unactivated_registry_publication()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.is_public IS TRUE AND NEW.activation_paid_at IS NULL THEN
    RAISE EXCEPTION 'registry activation is required before publication'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.prevent_unactivated_registry_publication() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.prevent_unactivated_registry_publication() FROM anon;
REVOKE ALL ON FUNCTION public.prevent_unactivated_registry_publication() FROM authenticated;

DROP TRIGGER IF EXISTS registries_prevent_unactivated_publication ON public.registries;
CREATE TRIGGER registries_prevent_unactivated_publication
  BEFORE INSERT OR UPDATE OF is_public, activation_paid_at ON public.registries
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_unactivated_registry_publication();

UPDATE public.registries
SET is_public = false
WHERE is_public IS TRUE
  AND activation_paid_at IS NULL;
