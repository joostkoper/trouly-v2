-- Retried HTTP requests can see the same Stripe intent and reservation after
-- the first attempt attached successfully but the response was lost.

CREATE OR REPLACE FUNCTION public.attach_gift_payment_reservation(
  p_reservation_id uuid,
  p_payment_intent_id text
)
RETURNS boolean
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
    AND (payment_intent_id IS NULL OR payment_intent_id = p_payment_intent_id);

  RETURN FOUND;
END;
$$;

CREATE OR REPLACE FUNCTION public.attach_activation_discount_reservation(
  p_reservation_id text,
  p_payment_intent_id text
)
RETURNS boolean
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
  WHERE id = p_reservation_id::uuid
    AND status = 'reserved'
    AND (payment_intent_id IS NULL OR payment_intent_id = p_payment_intent_id);

  RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION public.attach_gift_payment_reservation(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.attach_gift_payment_reservation(uuid, text) TO service_role;

REVOKE ALL ON FUNCTION public.attach_activation_discount_reservation(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.attach_activation_discount_reservation(text, text) TO service_role;
