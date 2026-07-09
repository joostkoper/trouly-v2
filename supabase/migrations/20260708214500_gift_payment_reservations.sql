-- Prevent concurrent guest checkouts from overfunding fixed/split gifts.

CREATE TABLE IF NOT EXISTS public.gift_payment_reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_intent_id TEXT UNIQUE,
  registry_id UUID NOT NULL REFERENCES public.registries(id) ON DELETE CASCADE,
  gift_id UUID NOT NULL REFERENCES public.gifts(id) ON DELETE CASCADE,
  base_amount_cents INTEGER NOT NULL CHECK (base_amount_cents > 0),
  status TEXT NOT NULL DEFAULT 'reserved' CHECK (status IN ('reserved', 'succeeded', 'released')),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '30 minutes'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS gift_payment_reservations_active_idx
  ON public.gift_payment_reservations(gift_id, status, expires_at);

ALTER TABLE public.gift_payment_reservations ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.reserve_gift_payment(
  p_registry_id UUID,
  p_gift_id UUID,
  p_base_amount_cents INTEGER
)
RETURNS TABLE (
  reservation_id UUID,
  paid_total_cents INTEGER,
  reserved_total_cents INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_gift public.gifts%ROWTYPE;
  v_paid_cents INTEGER := 0;
  v_reserved_cents INTEGER := 0;
  v_price_cents INTEGER := NULL;
  v_mode TEXT := 'flexible';
  v_portion_count INTEGER := 0;
  v_portion_cents INTEGER := NULL;
  v_max_contribution_cents INTEGER := NULL;
  v_open_cap_cents INTEGER := 10000000;
  v_allowed_max_cents INTEGER := 10000000;
  v_reservation_id UUID;
BEGIN
  IF COALESCE(auth.role(), '') <> 'service_role' THEN
    RAISE EXCEPTION 'service role required'
      USING ERRCODE = '42501';
  END IF;

  IF p_base_amount_cents IS NULL OR p_base_amount_cents < 5 THEN
    RAISE EXCEPTION 'invalid_amount';
  END IF;

  SELECT *
  INTO v_gift
  FROM public.gifts
  WHERE id = p_gift_id
    AND registry_id = p_registry_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'gift_not_found';
  END IF;

  IF COALESCE(v_gift.is_hidden, false) IS TRUE THEN
    RAISE EXCEPTION 'gift_not_available';
  END IF;

  IF COALESCE(v_gift.is_claimed, false) IS TRUE THEN
    RAISE EXCEPTION 'gift_already_claimed';
  END IF;

  SELECT COALESCE(sum(round(base_amount * 100)), 0)::INTEGER
  INTO v_paid_cents
  FROM public.payments
  WHERE gift_id = p_gift_id
    AND status = 'succeeded';

  SELECT COALESCE(sum(base_amount_cents), 0)::INTEGER
  INTO v_reserved_cents
  FROM public.gift_payment_reservations
  WHERE gift_id = p_gift_id
    AND status = 'reserved';

  IF v_gift.price IS NOT NULL AND v_gift.price > 0 THEN
    v_price_cents := round(v_gift.price * 100)::INTEGER;
  END IF;

  v_mode := COALESCE(v_gift.payment_type, CASE WHEN v_price_cents IS NOT NULL THEN 'fixed_full' ELSE 'flexible' END);

  IF v_mode IN ('fixed_full', 'all_or_nothing') THEN
    IF v_price_cents IS NULL THEN
      RAISE EXCEPTION 'gift_price_required';
    END IF;
    IF v_paid_cents + v_reserved_cents > 0 THEN
      RAISE EXCEPTION 'gift_already_funded_or_reserved';
    END IF;
    IF p_base_amount_cents <> v_price_cents THEN
      RAISE EXCEPTION 'amount_must_equal_full_price';
    END IF;
  ELSIF v_mode = 'split' THEN
    v_portion_count := COALESCE(v_gift.portion_count, 0);
    IF v_gift.portion_amount IS NOT NULL AND v_gift.portion_amount > 0 THEN
      v_portion_cents := round(v_gift.portion_amount * 100)::INTEGER;
    ELSIF v_price_cents IS NOT NULL AND v_portion_count > 0 THEN
      v_portion_cents := round(v_price_cents::NUMERIC / v_portion_count)::INTEGER;
    END IF;

    IF v_price_cents IS NULL OR v_portion_cents IS NULL OR v_portion_count <= 0 THEN
      RAISE EXCEPTION 'split_gift_not_configured';
    END IF;
    IF p_base_amount_cents % v_portion_cents <> 0 THEN
      RAISE EXCEPTION 'amount_must_match_portions';
    END IF;
    IF p_base_amount_cents > GREATEST(v_price_cents - v_paid_cents - v_reserved_cents, 0) THEN
      RAISE EXCEPTION 'amount_exceeds_remaining_total';
    END IF;
  ELSE
    IF v_gift.max_contribution IS NOT NULL AND v_gift.max_contribution > 0 THEN
      v_max_contribution_cents := round(v_gift.max_contribution * 100)::INTEGER;
    END IF;

    IF v_price_cents IS NOT NULL THEN
      v_open_cap_cents := GREATEST(v_price_cents - v_paid_cents - v_reserved_cents, 0);
    END IF;

    v_allowed_max_cents := LEAST(COALESCE(v_max_contribution_cents, v_open_cap_cents), v_open_cap_cents);
    IF v_allowed_max_cents < 5 THEN
      RAISE EXCEPTION 'gift_already_fully_funded';
    END IF;
    IF p_base_amount_cents > v_allowed_max_cents THEN
      RAISE EXCEPTION 'amount_exceeds_allowed_contribution';
    END IF;
  END IF;

  INSERT INTO public.gift_payment_reservations(registry_id, gift_id, base_amount_cents)
  VALUES (p_registry_id, p_gift_id, p_base_amount_cents)
  RETURNING id INTO v_reservation_id;

  RETURN QUERY SELECT v_reservation_id, v_paid_cents, v_reserved_cents;
END;
$$;

CREATE OR REPLACE FUNCTION public.complete_gift_payment_reservation(
  p_reservation_id UUID,
  p_payment_intent_id TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_updated INTEGER := 0;
  v_existing public.gift_payment_reservations%ROWTYPE;
BEGIN
  IF COALESCE(auth.role(), '') <> 'service_role' THEN
    RAISE EXCEPTION 'service role required'
      USING ERRCODE = '42501';
  END IF;

  IF p_reservation_id IS NULL OR p_payment_intent_id IS NULL OR length(trim(p_payment_intent_id)) = 0 THEN
    RAISE EXCEPTION 'missing_reservation';
  END IF;

  UPDATE public.gift_payment_reservations
  SET status = 'succeeded',
      payment_intent_id = p_payment_intent_id,
      updated_at = timezone('utc'::text, now())
  WHERE id = p_reservation_id
    AND status = 'reserved'
    AND (payment_intent_id IS NULL OR payment_intent_id = p_payment_intent_id);

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  IF v_updated = 0 THEN
    SELECT *
    INTO v_existing
    FROM public.gift_payment_reservations
    WHERE id = p_reservation_id;

    IF FOUND
      AND v_existing.status = 'succeeded'
      AND v_existing.payment_intent_id = p_payment_intent_id
    THEN
      RETURN TRUE;
    END IF;

    RAISE EXCEPTION 'reservation_not_available';
  END IF;

  RETURN TRUE;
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
      payment_intent_id = COALESCE(payment_intent_id, p_payment_intent_id),
      updated_at = timezone('utc'::text, now())
  WHERE id = p_reservation_id
    AND status = 'reserved'
    AND (p_payment_intent_id IS NULL OR payment_intent_id IS NULL OR payment_intent_id = p_payment_intent_id);

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated > 0;
END;
$$;

REVOKE ALL ON FUNCTION public.reserve_gift_payment(UUID, UUID, INTEGER) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.reserve_gift_payment(UUID, UUID, INTEGER) FROM anon;
REVOKE ALL ON FUNCTION public.reserve_gift_payment(UUID, UUID, INTEGER) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_gift_payment(UUID, UUID, INTEGER) TO service_role;

REVOKE ALL ON FUNCTION public.complete_gift_payment_reservation(UUID, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.complete_gift_payment_reservation(UUID, TEXT) FROM anon;
REVOKE ALL ON FUNCTION public.complete_gift_payment_reservation(UUID, TEXT) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.complete_gift_payment_reservation(UUID, TEXT) TO service_role;

REVOKE ALL ON FUNCTION public.release_gift_payment_reservation(UUID, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.release_gift_payment_reservation(UUID, TEXT) FROM anon;
REVOKE ALL ON FUNCTION public.release_gift_payment_reservation(UUID, TEXT) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.release_gift_payment_reservation(UUID, TEXT) TO service_role;
