-- Deterministic activation discount reservations are shared per registry/code
-- for a short window and must not be released by an individual PaymentIntent.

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

  IF position(':' in p_reservation_id) > 0 THEN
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

REVOKE ALL ON FUNCTION public.release_activation_discount_reservation(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.release_activation_discount_reservation(TEXT) FROM anon;
REVOKE ALL ON FUNCTION public.release_activation_discount_reservation(TEXT) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.release_activation_discount_reservation(TEXT) TO service_role;
