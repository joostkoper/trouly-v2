-- Harden activation entitlements and discount consumption.
-- activation_paid_at must be a server-owned entitlement, never a browser-owned field.

CREATE TABLE IF NOT EXISTS public.activation_discount_redemptions (
  event_id TEXT PRIMARY KEY,
  code TEXT NOT NULL REFERENCES public.activation_discounts(code),
  registry_id UUID NOT NULL REFERENCES public.registries(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS activation_discount_redemptions_code_idx
  ON public.activation_discount_redemptions(code);

ALTER TABLE public.activation_discount_redemptions ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_trusted_service_context()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SET search_path = public
AS $$
  SELECT COALESCE(auth.role(), '') = 'service_role';
$$;

REVOKE ALL ON FUNCTION public.is_trusted_service_context() FROM PUBLIC;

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

DROP TRIGGER IF EXISTS registries_prevent_client_activation_paid_at_update ON public.registries;
CREATE TRIGGER registries_prevent_client_activation_paid_at_update
  BEFORE INSERT OR UPDATE OF activation_paid_at ON public.registries
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_client_activation_paid_at_update();

CREATE OR REPLACE FUNCTION public.activate_registry_with_free_discount(
  p_registry_id UUID,
  p_code TEXT
)
RETURNS TABLE (
  activated BOOLEAN,
  already_activated BOOLEAN,
  discount_percent INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_code TEXT := upper(trim(coalesce(p_code, '')));
  v_registry public.registries%ROWTYPE;
  v_discount public.activation_discounts%ROWTYPE;
  v_inserted INTEGER := 0;
BEGIN
  IF NOT public.is_trusted_service_context() THEN
    RAISE EXCEPTION 'service role required'
      USING ERRCODE = '42501';
  END IF;

  IF p_registry_id IS NULL OR v_code = '' THEN
    RETURN QUERY SELECT FALSE, FALSE, 0;
    RETURN;
  END IF;

  SELECT *
  INTO v_registry
  FROM public.registries
  WHERE id = p_registry_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT FALSE, FALSE, 0;
    RETURN;
  END IF;

  IF v_registry.activation_paid_at IS NOT NULL THEN
    RETURN QUERY SELECT FALSE, TRUE, 0;
    RETURN;
  END IF;

  SELECT *
  INTO v_discount
  FROM public.activation_discounts
  WHERE code = v_code
  FOR UPDATE;

  IF NOT FOUND
    OR v_discount.active IS NOT TRUE
    OR (v_discount.valid_from IS NOT NULL AND v_discount.valid_from > now())
    OR (v_discount.valid_to IS NOT NULL AND v_discount.valid_to < now())
    OR (v_discount.max_uses IS NOT NULL AND v_discount.used_count >= v_discount.max_uses)
    OR v_discount.percent <> 100
  THEN
    RETURN QUERY SELECT FALSE, FALSE, 0;
    RETURN;
  END IF;

  INSERT INTO public.activation_discount_redemptions(event_id, code, registry_id)
  VALUES ('free:' || p_registry_id::TEXT || ':' || v_code, v_code, p_registry_id)
  ON CONFLICT (event_id) DO NOTHING;

  GET DIAGNOSTICS v_inserted = ROW_COUNT;
  IF v_inserted = 0 THEN
    RETURN QUERY SELECT FALSE, FALSE, v_discount.percent;
    RETURN;
  END IF;

  UPDATE public.activation_discounts
  SET used_count = used_count + 1
  WHERE code = v_code;

  UPDATE public.registries
  SET activation_paid_at = now()
  WHERE id = p_registry_id;

  RETURN QUERY SELECT TRUE, FALSE, v_discount.percent;
END;
$$;

REVOKE ALL ON FUNCTION public.activate_registry_with_free_discount(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.activate_registry_with_free_discount(UUID, TEXT) TO service_role;

CREATE OR REPLACE FUNCTION public.consume_activation_discount_for_event(
  p_event_id TEXT,
  p_code TEXT,
  p_registry_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_code TEXT := upper(trim(coalesce(p_code, '')));
  v_discount public.activation_discounts%ROWTYPE;
  v_inserted INTEGER := 0;
BEGIN
  IF NOT public.is_trusted_service_context() THEN
    RAISE EXCEPTION 'service role required'
      USING ERRCODE = '42501';
  END IF;

  IF p_event_id IS NULL OR length(trim(p_event_id)) = 0 THEN
    RAISE EXCEPTION 'missing_event_id';
  END IF;

  IF v_code = '' THEN
    RETURN FALSE;
  END IF;

  SELECT *
  INTO v_discount
  FROM public.activation_discounts
  WHERE code = v_code
  FOR UPDATE;

  IF NOT FOUND
    OR v_discount.active IS NOT TRUE
    OR (v_discount.valid_from IS NOT NULL AND v_discount.valid_from > now())
    OR (v_discount.valid_to IS NOT NULL AND v_discount.valid_to < now())
    OR (v_discount.max_uses IS NOT NULL AND v_discount.used_count >= v_discount.max_uses)
  THEN
    RETURN FALSE;
  END IF;

  INSERT INTO public.activation_discount_redemptions(event_id, code, registry_id)
  VALUES (p_event_id, v_code, p_registry_id)
  ON CONFLICT (event_id) DO NOTHING;

  GET DIAGNOSTICS v_inserted = ROW_COUNT;
  IF v_inserted = 0 THEN
    RETURN FALSE;
  END IF;

  UPDATE public.activation_discounts
  SET used_count = used_count + 1
  WHERE code = v_code;

  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_activation_discount_for_event(TEXT, TEXT, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.consume_activation_discount_for_event(TEXT, TEXT, UUID) TO service_role;
