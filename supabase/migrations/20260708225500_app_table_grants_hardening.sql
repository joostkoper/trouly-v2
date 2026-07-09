-- Keep table privileges aligned with the RLS model. RLS is the main boundary,
-- but least-privilege grants reduce accidental exposure if policies change.

REVOKE ALL ON public.wedding_sites FROM anon, authenticated;
REVOKE ALL ON public.wedding_site_theme FROM anon, authenticated;
REVOKE ALL ON public.wedding_site_sections FROM anon, authenticated;
REVOKE ALL ON public.templates FROM anon, authenticated;
REVOKE ALL ON public.template_overrides FROM anon, authenticated;
REVOKE ALL ON public.email_verification_tokens FROM anon, authenticated;

GRANT SELECT ON public.wedding_sites TO anon;
GRANT SELECT ON public.wedding_site_theme TO anon;
GRANT SELECT ON public.wedding_site_sections TO anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.wedding_sites TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.wedding_site_theme TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.wedding_site_sections TO authenticated;

GRANT SELECT ON public.templates TO anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.template_overrides TO authenticated;
