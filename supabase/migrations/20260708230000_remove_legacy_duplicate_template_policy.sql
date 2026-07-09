-- Retire the loose root-script policy name now that templates_public_select is
-- the canonical read policy.

DROP POLICY IF EXISTS templates_select_all ON public.templates;
