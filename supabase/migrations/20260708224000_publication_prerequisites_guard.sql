-- Publication requires the full go-live checklist, even if a client tries to
-- update registries.is_public directly through Supabase.

CREATE OR REPLACE FUNCTION public.prevent_unactivated_registry_publication()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  visible_gift_count integer := 0;
  normalized_greeting text := btrim(coalesce(NEW.greeting, ''));
  stripe_ready boolean := false;
  payments_configured boolean := false;
BEGIN
  IF NEW.is_public IS DISTINCT FROM TRUE THEN
    RETURN NEW;
  END IF;

  SELECT count(*)
    INTO visible_gift_count
  FROM public.gifts g
  WHERE g.registry_id = NEW.id
    AND coalesce(g.is_hidden, false) IS FALSE;

  stripe_ready :=
    NEW.stripe_account_id IS NOT NULL
    AND coalesce(NEW.stripe_details_submitted, false) IS TRUE
    AND coalesce(NEW.stripe_charges_enabled, false) IS TRUE
    AND coalesce(NEW.stripe_payouts_enabled, false) IS TRUE;

  payments_configured := coalesce(NEW.stripe_charges_enabled, false) IS TRUE OR stripe_ready;

  IF NEW.activation_paid_at IS NULL THEN
    RAISE EXCEPTION 'registry activation is required before publication'
      USING ERRCODE = '23514';
  END IF;

  IF visible_gift_count < 1 THEN
    RAISE EXCEPTION 'at least one visible gift is required before publication'
      USING ERRCODE = '23514';
  END IF;

  IF normalized_greeting = '' OR normalized_greeting = 'Jullie persoonlijke bericht komt hier...' THEN
    RAISE EXCEPTION 'a custom greeting is required before publication'
      USING ERRCODE = '23514';
  END IF;

  IF payments_configured IS NOT TRUE THEN
    RAISE EXCEPTION 'payment methods must be configured before publication'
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
  BEFORE INSERT OR UPDATE OF is_public ON public.registries
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_unactivated_registry_publication();
