-- Replace shared activation discount reservation keys with first-class rows.
-- A registry/code can have at most one active reserved discount at a time.
-- Expired reserved rows are released by the reserve function before capacity is checked.

CREATE TABLE IF NOT EXISTS public.activation_discount_reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL REFERENCES public.activation_discounts(code),
  registry_id UUID NOT NULL REFERENCES public.registries(id) ON DELETE CASCADE,
  payment_intent_id TEXT UNIQUE,
  status TEXT NOT NULL DEFAULT 'reserved' CHECK (status IN ('reserved', 'succeeded', 'released')),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '30 minutes'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS activation_discount_reservations_active_idx
  ON public.activation_discount_reservations(code, registry_id, status, expires_at);

ALTER TABLE public.activation_discount_reservations ENABLE ROW LEVEL SECURITY;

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
  v_expired_count INTEGER := 0;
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

  WITH expired AS (
    UPDATE public.activation_discount_reservations
    SET status = 'released',
        updated_at = timezone('utc'::text, now())
    WHERE code = v_code
      AND status = 'reserved'
      AND expires_at <= now()
    RETURNING id
  )
  SELECT count(*)::INTEGER INTO v_expired_count FROM expired;

  IF v_expired_count > 0 THEN
    UPDATE public.activation_discounts
    SET used_count = GREATEST(used_count - v_expired_count, 0)
    WHERE code = v_code;
  END IF;

  SELECT *
  INTO v_existing
  FROM public.activation_discount_reservations
  WHERE code = v_code
    AND registry_id = p_registry_id
    AND status = 'reserved'
    AND expires_at > now()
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

  UPDATE public.activation_discount_reservations
  SET payment_intent_id = p_payment_intent_id,
      updated_at = timezone('utc'::text, now())
  WHERE id = p_reservation_id::UUID
    AND status = 'reserved'
    AND (payment_intent_id IS NULL OR payment_intent_id = p_payment_intent_id);

  RETURN FOUND;
END;
$$;

CREATE OR REPLACE FUNCTION public.complete_activation_discount_reservation(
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

  UPDATE public.activation_discount_reservations
  SET status = 'succeeded',
      payment_intent_id = COALESCE(payment_intent_id, p_payment_intent_id),
      updated_at = timezone('utc'::text, now())
  WHERE id = p_reservation_id::UUID
    AND status IN ('reserved', 'succeeded')
    AND (payment_intent_id IS NULL OR payment_intent_id = p_payment_intent_id);

  RETURN FOUND;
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

REVOKE ALL ON FUNCTION public.reserve_activation_discount_for_registry(TEXT, UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.reserve_activation_discount_for_registry(TEXT, UUID) FROM anon;
REVOKE ALL ON FUNCTION public.reserve_activation_discount_for_registry(TEXT, UUID) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_activation_discount_for_registry(TEXT, UUID) TO service_role;

REVOKE ALL ON FUNCTION public.attach_activation_discount_reservation(TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.attach_activation_discount_reservation(TEXT, TEXT) FROM anon;
REVOKE ALL ON FUNCTION public.attach_activation_discount_reservation(TEXT, TEXT) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.attach_activation_discount_reservation(TEXT, TEXT) TO service_role;

REVOKE ALL ON FUNCTION public.complete_activation_discount_reservation(TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.complete_activation_discount_reservation(TEXT, TEXT) FROM anon;
REVOKE ALL ON FUNCTION public.complete_activation_discount_reservation(TEXT, TEXT) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.complete_activation_discount_reservation(TEXT, TEXT) TO service_role;

REVOKE ALL ON FUNCTION public.release_activation_discount_reservation(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.release_activation_discount_reservation(TEXT) FROM anon;
REVOKE ALL ON FUNCTION public.release_activation_discount_reservation(TEXT) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.release_activation_discount_reservation(TEXT) TO service_role;
