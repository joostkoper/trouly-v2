-- Keep reservations counted until explicit release or successful payment record.
-- Expiry is advisory for UX/cleanup, not a capacity release mechanism.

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
    IF v_price_cents IS NULL THEN RAISE EXCEPTION 'gift_price_required'; END IF;
    IF v_paid_cents + v_reserved_cents > 0 THEN RAISE EXCEPTION 'gift_already_funded_or_reserved'; END IF;
    IF p_base_amount_cents <> v_price_cents THEN RAISE EXCEPTION 'amount_must_equal_full_price'; END IF;
  ELSIF v_mode = 'split' THEN
    v_portion_count := COALESCE(v_gift.portion_count, 0);
    IF v_gift.portion_amount IS NOT NULL AND v_gift.portion_amount > 0 THEN
      v_portion_cents := round(v_gift.portion_amount * 100)::INTEGER;
    ELSIF v_price_cents IS NOT NULL AND v_portion_count > 0 THEN
      v_portion_cents := round(v_price_cents::NUMERIC / v_portion_count)::INTEGER;
    END IF;

    IF v_price_cents IS NULL OR v_portion_cents IS NULL OR v_portion_count <= 0 THEN RAISE EXCEPTION 'split_gift_not_configured'; END IF;
    IF p_base_amount_cents % v_portion_cents <> 0 THEN RAISE EXCEPTION 'amount_must_match_portions'; END IF;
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
    IF v_allowed_max_cents < 5 THEN RAISE EXCEPTION 'gift_already_fully_funded'; END IF;
    IF p_base_amount_cents > v_allowed_max_cents THEN RAISE EXCEPTION 'amount_exceeds_allowed_contribution'; END IF;
  END IF;

  INSERT INTO public.gift_payment_reservations(registry_id, gift_id, base_amount_cents)
  VALUES (p_registry_id, p_gift_id, p_base_amount_cents)
  RETURNING id INTO v_reservation_id;

  RETURN QUERY SELECT v_reservation_id, v_paid_cents, v_reserved_cents;
END;
$$;

GRANT EXECUTE ON FUNCTION public.reserve_gift_payment(UUID, UUID, INTEGER) TO service_role;
