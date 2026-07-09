-- Supabase grants execute on new functions broadly by default. Lock these
-- helper functions down so users cannot probe registry membership directly.

REVOKE ALL ON FUNCTION public.user_can_manage_registry(uuid, uuid) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.enforce_wedding_site_registry_manager() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.current_user_can_manage_registry(uuid) FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.current_user_can_manage_registry(uuid) TO authenticated;
