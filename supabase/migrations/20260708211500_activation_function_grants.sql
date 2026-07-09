-- Supabase may apply default EXECUTE grants to API roles for new functions.
-- These activation functions are server-only even though they also perform
-- an internal service-role check.

REVOKE ALL ON FUNCTION public.is_trusted_service_context() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_trusted_service_context() FROM anon;
REVOKE ALL ON FUNCTION public.is_trusted_service_context() FROM authenticated;

REVOKE ALL ON FUNCTION public.prevent_client_activation_paid_at_update() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.prevent_client_activation_paid_at_update() FROM anon;
REVOKE ALL ON FUNCTION public.prevent_client_activation_paid_at_update() FROM authenticated;

REVOKE ALL ON FUNCTION public.activate_registry_with_free_discount(UUID, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.activate_registry_with_free_discount(UUID, TEXT) FROM anon;
REVOKE ALL ON FUNCTION public.activate_registry_with_free_discount(UUID, TEXT) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.activate_registry_with_free_discount(UUID, TEXT) TO service_role;

REVOKE ALL ON FUNCTION public.consume_activation_discount_for_event(TEXT, TEXT, UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.consume_activation_discount_for_event(TEXT, TEXT, UUID) FROM anon;
REVOKE ALL ON FUNCTION public.consume_activation_discount_for_event(TEXT, TEXT, UUID) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.consume_activation_discount_for_event(TEXT, TEXT, UUID) TO service_role;
