-- Make discounted activation checkout creation retry-safe across lost HTTP
-- responses after Stripe intent creation and reservation attach.

ALTER TABLE public.activation_discount_reservations
  ADD COLUMN IF NOT EXISTS client_request_id text;

CREATE UNIQUE INDEX IF NOT EXISTS activation_discount_reservations_client_request_uidx
  ON public.activation_discount_reservations(client_request_id)
  WHERE client_request_id IS NOT NULL
    AND status IN ('reserved', 'succeeded');

CREATE OR REPLACE FUNCTION public.reserve_activation_discount_for_registry(
  p_code text,
  p_registry_id uuid,
  p_client_request_id text
)
RETURNS TABLE (
  reservation_id text,
  percent integer,
  payment_intent_id text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_code text := upper(trim(coalesce(p_code, '')));
  v_client_request_id text := NULLIF(trim(coalesce(p_client_request_id, '')), '');
  v_discount public.activation_discounts%ROWTYPE;
  v_existing public.activation_discount_reservations%ROWTYPE;
  v_reservation_id uuid;
BEGIN
  IF COALESCE(auth.role(), '') <> 'service_role' THEN
    RAISE EXCEPTION 'service role required'
      USING ERRCODE = '42501';
  END IF;

  IF v_code = '' OR p_registry_id IS NULL THEN
    RETURN QUERY SELECT NULL::text, 0, NULL::text;
    RETURN;
  END IF;

  IF v_client_request_id IS NOT NULL THEN
    SELECT *
    INTO v_existing
    FROM public.activation_discount_reservations
    WHERE client_request_id = v_client_request_id
      AND code = v_code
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
        RETURN QUERY SELECT v_existing.id::text, v_discount.percent, v_existing.payment_intent_id;
        RETURN;
      END IF;

      RETURN QUERY SELECT NULL::text, 0, NULL::text;
      RETURN;
    END IF;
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
      IF v_client_request_id IS NOT NULL AND v_existing.client_request_id IS NULL THEN
        UPDATE public.activation_discount_reservations
        SET client_request_id = v_client_request_id,
            updated_at = timezone('utc'::text, now())
        WHERE id = v_existing.id;
      END IF;

      RETURN QUERY SELECT v_existing.id::text, v_discount.percent, v_existing.payment_intent_id;
      RETURN;
    END IF;

    RETURN QUERY SELECT NULL::text, 0, NULL::text;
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
    RETURN QUERY SELECT NULL::text, 0, NULL::text;
    RETURN;
  END IF;

  INSERT INTO public.activation_discount_reservations(code, registry_id, client_request_id)
  VALUES (v_code, p_registry_id, v_client_request_id)
  RETURNING id INTO v_reservation_id;

  UPDATE public.activation_discounts
  SET used_count = used_count + 1
  WHERE code = v_code;

  RETURN QUERY SELECT v_reservation_id::text, v_discount.percent, NULL::text;
END;
$$;

CREATE OR REPLACE FUNCTION public.reserve_activation_discount_for_registry(
  p_code text,
  p_registry_id uuid
)
RETURNS TABLE (
  reservation_id text,
  percent integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT r.reservation_id, r.percent
  FROM public.reserve_activation_discount_for_registry(p_code, p_registry_id, NULL::text) r;
END;
$$;

REVOKE ALL ON FUNCTION public.reserve_activation_discount_for_registry(text, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_activation_discount_for_registry(text, uuid, text) TO service_role;

REVOKE ALL ON FUNCTION public.reserve_activation_discount_for_registry(text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_activation_discount_for_registry(text, uuid) TO service_role;
