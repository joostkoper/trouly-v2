-- Harden payment reservation lifecycle against retry, stale-lock, and release/success races.

CREATE OR REPLACE FUNCTION public.attach_gift_payment_reservation(
  p_reservation_id UUID,
  p_payment_intent_id TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF COALESCE(auth.role(), '') <> 'service_role' THEN
    RAISE EXCEPTION 'service role required'
      USING ERRCODE = '42501';
  END IF;

  IF p_reservation_id IS NULL OR p_payment_intent_id IS NULL OR length(trim(p_payment_intent_id)) = 0 THEN
    RAISE EXCEPTION 'missing_reservation';
  END IF;

  UPDATE public.gift_payment_reservations
  SET payment_intent_id = p_payment_intent_id,
      updated_at = timezone('utc'::text, now())
  WHERE id = p_reservation_id
    AND status = 'reserved'
    AND payment_intent_id IS NULL;

  RETURN FOUND;
END;
$$;

CREATE OR REPLACE FUNCTION public.release_gift_payment_reservation(
  p_reservation_id UUID,
  p_payment_intent_id TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_updated INTEGER := 0;
BEGIN
  IF COALESCE(auth.role(), '') <> 'service_role' THEN
    RAISE EXCEPTION 'service role required'
      USING ERRCODE = '42501';
  END IF;

  IF p_reservation_id IS NULL THEN
    RETURN FALSE;
  END IF;

  UPDATE public.gift_payment_reservations
  SET status = 'released',
      updated_at = timezone('utc'::text, now())
  WHERE id = p_reservation_id
    AND status = 'reserved'
    AND (
      (p_payment_intent_id IS NOT NULL AND payment_intent_id = p_payment_intent_id)
      OR (p_payment_intent_id IS NULL AND payment_intent_id IS NULL)
    );

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated > 0;
END;
$$;

CREATE OR REPLACE FUNCTION public.reserve_activation_discount_for_registry(
  p_code TEXT,
  p_registry_id UUID
)
RETURNS TABLE (
  reservation_id TEXT,
  percent INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_code TEXT := upper(trim(coalesce(p_code, '')));
  v_discount public.activation_discounts%ROWTYPE;
  v_existing public.activation_discount_reservations%ROWTYPE;
  v_reservation_id UUID;
BEGIN
  IF COALESCE(auth.role(), '') <> 'service_role' THEN
    RAISE EXCEPTION 'service role required'
      USING ERRCODE = '42501';
  END IF;

  IF v_code = '' OR p_registry_id IS NULL THEN
    RETURN QUERY SELECT NULL::TEXT, 0;
    RETURN;
  END IF;

  SELECT *
  INTO v_existing
  FROM public.activation_discount_reservations
  WHERE code = v_code
    AND registry_id = p_registry_id
    AND status = 'reserved'
    AND expires_at > now()
    AND payment_intent_id IS NULL
  ORDER BY created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF FOUND THEN
    SELECT *
    INTO v_discount
    FROM public.activation_discounts
    WHERE code = v_code;

    IF FOUND
      AND v_discount.active IS TRUE
      AND (v_discount.valid_from IS NULL OR v_discount.valid_from <= now())
      AND (v_discount.valid_to IS NULL OR v_discount.valid_to >= now())
    THEN
      RETURN QUERY SELECT v_existing.id::TEXT, v_discount.percent;
      RETURN;
    END IF;

    RETURN QUERY SELECT NULL::TEXT, 0;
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
  THEN
    RETURN QUERY SELECT NULL::TEXT, 0;
    RETURN;
  END IF;

  INSERT INTO public.activation_discount_reservations(code, registry_id)
  VALUES (v_code, p_registry_id)
  RETURNING id INTO v_reservation_id;

  UPDATE public.activation_discounts
  SET used_count = used_count + 1
  WHERE code = v_code;

  RETURN QUERY SELECT v_reservation_id::TEXT, v_discount.percent;
END;
$$;

CREATE OR REPLACE FUNCTION public.attach_activation_discount_reservation(
  p_reservation_id TEXT,
  p_payment_intent_id TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF COALESCE(auth.role(), '') <> 'service_role' THEN
    RAISE EXCEPTION 'service role required'
      USING ERRCODE = '42501';
  END IF;

  IF p_reservation_id IS NULL OR trim(p_reservation_id) = '' OR p_payment_intent_id IS NULL OR trim(p_payment_intent_id) = '' THEN
    RAISE EXCEPTION 'missing_reservation';
  END IF;

  UPDATE public.activation_discount_reservations
  SET payment_intent_id = p_payment_intent_id,
      updated_at = timezone('utc'::text, now())
  WHERE id = p_reservation_id::UUID
    AND status = 'reserved'
    AND payment_intent_id IS NULL;

  RETURN FOUND;
END;
$$;

CREATE OR REPLACE FUNCTION public.release_activation_discount_reservation(
  p_reservation_id TEXT,
  p_payment_intent_id TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_code TEXT;
BEGIN
  IF COALESCE(auth.role(), '') <> 'service_role' THEN
    RAISE EXCEPTION 'service role required'
      USING ERRCODE = '42501';
  END IF;

  IF p_reservation_id IS NULL OR trim(p_reservation_id) = '' OR position(':' in p_reservation_id) > 0 THEN
    RETURN FALSE;
  END IF;

  UPDATE public.activation_discount_reservations
  SET status = 'released',
      updated_at = timezone('utc'::text, now())
  WHERE id = p_reservation_id::UUID
    AND status = 'reserved'
    AND (
      (p_payment_intent_id IS NOT NULL AND payment_intent_id = p_payment_intent_id)
      OR (p_payment_intent_id IS NULL AND payment_intent_id IS NULL)
    )
  RETURNING code INTO v_code;

  IF NOT FOUND THEN
    RETURN FALSE;
  END IF;

  UPDATE public.activation_discounts
  SET used_count = GREATEST(used_count - 1, 0)
  WHERE code = v_code;

  RETURN TRUE;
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
BEGIN
  RETURN public.release_activation_discount_reservation(p_reservation_id, NULL::TEXT);
END;
$$;

REVOKE ALL ON FUNCTION public.attach_gift_payment_reservation(UUID, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.attach_gift_payment_reservation(UUID, TEXT) FROM anon;
REVOKE ALL ON FUNCTION public.attach_gift_payment_reservation(UUID, TEXT) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.attach_gift_payment_reservation(UUID, TEXT) TO service_role;

REVOKE ALL ON FUNCTION public.release_gift_payment_reservation(UUID, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.release_gift_payment_reservation(UUID, TEXT) FROM anon;
REVOKE ALL ON FUNCTION public.release_gift_payment_reservation(UUID, TEXT) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.release_gift_payment_reservation(UUID, TEXT) TO service_role;

REVOKE ALL ON FUNCTION public.reserve_activation_discount_for_registry(TEXT, UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.reserve_activation_discount_for_registry(TEXT, UUID) FROM anon;
REVOKE ALL ON FUNCTION public.reserve_activation_discount_for_registry(TEXT, UUID) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_activation_discount_for_registry(TEXT, UUID) TO service_role;

REVOKE ALL ON FUNCTION public.attach_activation_discount_reservation(TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.attach_activation_discount_reservation(TEXT, TEXT) FROM anon;
REVOKE ALL ON FUNCTION public.attach_activation_discount_reservation(TEXT, TEXT) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.attach_activation_discount_reservation(TEXT, TEXT) TO service_role;

REVOKE ALL ON FUNCTION public.release_activation_discount_reservation(TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.release_activation_discount_reservation(TEXT, TEXT) FROM anon;
REVOKE ALL ON FUNCTION public.release_activation_discount_reservation(TEXT, TEXT) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.release_activation_discount_reservation(TEXT, TEXT) TO service_role;

REVOKE ALL ON FUNCTION public.release_activation_discount_reservation(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.release_activation_discount_reservation(TEXT) FROM anon;
REVOKE ALL ON FUNCTION public.release_activation_discount_reservation(TEXT) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.release_activation_discount_reservation(TEXT) TO service_role;
