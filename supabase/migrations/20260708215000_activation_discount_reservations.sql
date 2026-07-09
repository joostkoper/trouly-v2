-- Reserve paid activation discounts when creating the PaymentIntent so max_uses
-- cannot be exceeded by concurrent intents.

CREATE OR REPLACE FUNCTION public.reserve_activation_discount(
  p_code TEXT,
  p_registry_id UUID,
  p_reservation_id TEXT
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_code TEXT := upper(trim(coalesce(p_code, '')));
  v_event_id TEXT := 'reserve:' || trim(coalesce(p_reservation_id, ''));
  v_discount public.activation_discounts%ROWTYPE;
  v_existing public.activation_discount_redemptions%ROWTYPE;
  v_inserted INTEGER := 0;
BEGIN
  IF COALESCE(auth.role(), '') <> 'service_role' THEN
    RAISE EXCEPTION 'service role required'
      USING ERRCODE = '42501';
  END IF;

  IF v_code = '' OR p_registry_id IS NULL OR p_reservation_id IS NULL OR trim(p_reservation_id) = '' THEN
    RETURN 0;
  END IF;

  SELECT *
  INTO v_existing
  FROM public.activation_discount_redemptions
  WHERE event_id = v_event_id
  FOR UPDATE;

  IF FOUND THEN
    IF v_existing.code = v_code
      AND v_existing.registry_id = p_registry_id
      AND v_existing.created_at > now() - interval '30 minutes'
    THEN
      SELECT *
      INTO v_discount
      FROM public.activation_discounts
      WHERE code = v_code;

      IF FOUND
        AND v_discount.active IS TRUE
        AND (v_discount.valid_from IS NULL OR v_discount.valid_from <= now())
        AND (v_discount.valid_to IS NULL OR v_discount.valid_to >= now())
      THEN
        RETURN v_discount.percent;
      END IF;
    END IF;

    RETURN 0;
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
    RETURN 0;
  END IF;

  INSERT INTO public.activation_discount_redemptions(event_id, code, registry_id)
  VALUES (v_event_id, v_code, p_registry_id)
  ON CONFLICT (event_id) DO NOTHING;

  GET DIAGNOSTICS v_inserted = ROW_COUNT;
  IF v_inserted = 0 THEN
    RETURN 0;
  END IF;

  UPDATE public.activation_discounts
  SET used_count = used_count + 1
  WHERE code = v_code;

  RETURN v_discount.percent;
END;
$$;

CREATE OR REPLACE FUNCTION public.release_activation_discount_reservation(
  p_reservation_id TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_event_id TEXT := 'reserve:' || trim(coalesce(p_reservation_id, ''));
  v_code TEXT;
  v_deleted INTEGER := 0;
BEGIN
  IF COALESCE(auth.role(), '') <> 'service_role' THEN
    RAISE EXCEPTION 'service role required'
      USING ERRCODE = '42501';
  END IF;

  IF p_reservation_id IS NULL OR trim(p_reservation_id) = '' THEN
    RETURN FALSE;
  END IF;

  DELETE FROM public.activation_discount_redemptions
  WHERE event_id = v_event_id
  RETURNING code INTO v_code;

  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  IF v_deleted = 0 THEN
    RETURN FALSE;
  END IF;

  UPDATE public.activation_discounts
  SET used_count = GREATEST(used_count - 1, 0)
  WHERE code = v_code;

  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.reserve_activation_discount(TEXT, UUID, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.reserve_activation_discount(TEXT, UUID, TEXT) FROM anon;
REVOKE ALL ON FUNCTION public.reserve_activation_discount(TEXT, UUID, TEXT) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_activation_discount(TEXT, UUID, TEXT) TO service_role;

REVOKE ALL ON FUNCTION public.release_activation_discount_reservation(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.release_activation_discount_reservation(TEXT) FROM anon;
REVOKE ALL ON FUNCTION public.release_activation_discount_reservation(TEXT) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.release_activation_discount_reservation(TEXT) TO service_role;
