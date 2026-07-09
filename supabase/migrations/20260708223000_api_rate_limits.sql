-- Shared API throttling for public password endpoints.

CREATE TABLE IF NOT EXISTS public.api_rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0 CHECK (count >= 0),
  reset_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.api_rate_limits ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.consume_api_rate_limit(
  p_key TEXT,
  p_limit INTEGER,
  p_window_seconds INTEGER
)
RETURNS TABLE (
  allowed BOOLEAN,
  remaining INTEGER,
  reset_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_key TEXT := left(trim(coalesce(p_key, '')), 300);
  v_limit INTEGER := GREATEST(coalesce(p_limit, 1), 1);
  v_window_seconds INTEGER := GREATEST(coalesce(p_window_seconds, 60), 1);
  v_row public.api_rate_limits%ROWTYPE;
BEGIN
  IF COALESCE(auth.role(), '') <> 'service_role' THEN
    RAISE EXCEPTION 'service role required'
      USING ERRCODE = '42501';
  END IF;

  IF v_key = '' THEN
    RAISE EXCEPTION 'missing_rate_limit_key';
  END IF;

  INSERT INTO public.api_rate_limits(key, count, reset_at)
  VALUES (v_key, 0, now() + make_interval(secs => v_window_seconds))
  ON CONFLICT (key) DO NOTHING;

  SELECT *
  INTO v_row
  FROM public.api_rate_limits
  WHERE key = v_key
  FOR UPDATE;

  IF v_row.reset_at <= now() THEN
    UPDATE public.api_rate_limits
    SET count = 1,
        reset_at = now() + make_interval(secs => v_window_seconds),
        updated_at = timezone('utc'::text, now())
    WHERE key = v_key
    RETURNING * INTO v_row;
  ELSE
    UPDATE public.api_rate_limits
    SET count = count + 1,
        updated_at = timezone('utc'::text, now())
    WHERE key = v_key
    RETURNING * INTO v_row;
  END IF;

  RETURN QUERY SELECT
    (v_row.count <= v_limit),
    GREATEST(v_limit - v_row.count, 0),
    v_row.reset_at;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_api_rate_limit(TEXT, INTEGER, INTEGER) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.consume_api_rate_limit(TEXT, INTEGER, INTEGER) FROM anon;
REVOKE ALL ON FUNCTION public.consume_api_rate_limit(TEXT, INTEGER, INTEGER) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.consume_api_rate_limit(TEXT, INTEGER, INTEGER) TO service_role;
