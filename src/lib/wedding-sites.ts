import type { SupabaseClient } from '@supabase/supabase-js';
import { createSupabaseServerClient } from '@/lib/supabase';
import { slugify } from '@/lib/utils';
import { DEFAULT_WEDDING_THEME, WEDDING_SECTION_DEFINITIONS } from '@/lib/wedding-site-defaults';
import type { WeddingSite, WeddingSiteSection, WeddingSiteTheme, WeddingSiteVisibility } from '@/types/wedding-site';

export type WeddingSiteBundle = {
  site: WeddingSite;
  theme: WeddingSiteTheme | null;
  sections: WeddingSiteSection[];
};

type RegistrySummary = {
  id: string;
  slug?: string | null;
  partner1_name?: string | null;
  partner2_name?: string | null;
  title?: string | null;
  registry_name?: string | null;
  wedding_date?: string | null;
  cover_image_url?: string | null;
};

const MAX_SLUG_ATTEMPTS = 20;

const buildBaseSlug = (registry?: RegistrySummary | null) => {
  const raw = registry?.slug
    || slugify(registry?.title || '')
    || slugify(registry?.registry_name || '')
    || slugify(`${registry?.partner1_name || ''} ${registry?.partner2_name || ''}`)
    || 'onze-trouly';
  return raw || 'onze-trouly';
};

async function fetchRegistrySummary(supabase: SupabaseClient, registryId: string) {
  const { data, error } = await supabase
    .from('registries')
    .select('id, slug, partner1_name, partner2_name, title, wedding_date, cover_image_url')
    .eq('id', registryId)
    .maybeSingle<RegistrySummary>();
  if (error) {
    return null;
  }
  return data ?? null;
}

async function ensureTheme(supabase: SupabaseClient, siteId: string) {
  const { data, error } = await supabase
    .from('wedding_site_theme')
    .select('*')
    .eq('site_id', siteId)
    .maybeSingle<WeddingSiteTheme>();
  if (error) {
    return null;
  }
  if (data) return data;

  const { data: inserted, error: insertError } = await supabase
    .from('wedding_site_theme')
    .insert({
      site_id: siteId,
      preset: DEFAULT_WEDDING_THEME.preset,
      colors: DEFAULT_WEDDING_THEME.colors,
      fonts: DEFAULT_WEDDING_THEME.fonts,
      layout: DEFAULT_WEDDING_THEME.layout,
    })
    .select('*')
    .single<WeddingSiteTheme>();
  if (insertError) return null;
  return inserted ?? null;
}

async function ensureSections(supabase: SupabaseClient, siteId: string) {
  const { data, error } = await supabase
    .from('wedding_site_sections')
    .select('*')
    .eq('site_id', siteId)
    .order('sort_order', { ascending: true })
    .returns<WeddingSiteSection[]>();
  if (error) {
    return [];
  }
  const sections = data ?? [];
  const existingTypes = new Set(sections.map((section) => section.type));
  const missing = WEDDING_SECTION_DEFINITIONS.filter((def) => !existingTypes.has(def.type));
  if (missing.length === 0) {
    return sections;
  }

  const payload = missing.map((def) => ({
    site_id: siteId,
    type: def.type,
    sort_order: def.sortOrder,
    is_enabled: def.defaultEnabled,
    content: def.defaultContent,
  }));

  const { data: inserted, error: insertError } = await supabase
    .from('wedding_site_sections')
    .insert(payload)
    .select('*')
    .returns<WeddingSiteSection[]>();

  if (insertError) {
    return sections;
  }

  const combined = [...sections, ...(inserted ?? [])];
  return combined.sort((a, b) => a.sort_order - b.sort_order);
}

async function insertWeddingSite(
  supabase: SupabaseClient,
  ownerUserId: string,
  registryId: string | null,
  baseSlug: string,
  title?: string | null
) {
  const normalized = slugify(baseSlug) || 'onze-trouly';
  let lastError: unknown = null;

  for (let i = 0; i < MAX_SLUG_ATTEMPTS; i += 1) {
    const candidate = i === 0 ? normalized : `${normalized}-${i + 1}`;
    const { data, error } = await supabase
      .from('wedding_sites')
      .insert({
        owner_user_id: ownerUserId,
        registry_id: registryId,
        slug: candidate,
        title: title ?? null,
      })
      .select('*')
      .single<WeddingSite>();

    if (!error && data) {
      return data;
    }

    lastError = error;
    if (!error || (error as { code?: string }).code !== '23505') {
      break;
    }
  }

  if (lastError) {
    throw lastError;
  }

  throw new Error('Unable to create wedding site');
}

export async function getOrCreateWeddingSiteForOwner(ownerUserId: string, registryId?: string | null): Promise<WeddingSiteBundle> {
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from('wedding_sites')
    .select('*')
    .eq('owner_user_id', ownerUserId)
    .order('created_at', { ascending: false })
    .limit(1);

  if (registryId) {
    query = query.eq('registry_id', registryId);
  }

  const { data: existingSite, error: existingError } = await query.maybeSingle<WeddingSite>();
  if (existingError) {
    throw existingError;
  }

  let site = existingSite ?? null;

  if (!site) {
    const registry = registryId ? await fetchRegistrySummary(supabase, registryId) : null;
    const baseSlug = buildBaseSlug(registry);
    const title = registry?.title || registry?.registry_name || null;
    site = await insertWeddingSite(supabase, ownerUserId, registryId ?? null, baseSlug, title ?? null);
  }

  const [theme, sections] = await Promise.all([
    ensureTheme(supabase, site.id),
    ensureSections(supabase, site.id),
  ]);

  return { site, theme, sections };
}

export async function getWeddingSiteByIdForOwner(siteId: string, ownerUserId: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('wedding_sites')
    .select('*')
    .eq('id', siteId)
    .eq('owner_user_id', ownerUserId)
    .maybeSingle<WeddingSite>();
  if (error) throw error;
  return data ?? null;
}

export async function getWeddingSitePublicBySlug(slug: string): Promise<WeddingSiteBundle | null> {
  const supabase = await createSupabaseServerClient();
  const { data: registry, error: registryError } = await supabase
    .from('registries')
    .select('id')
    .eq('slug', slug)
    .maybeSingle<{ id: string }>();
  if (registryError || !registry) return null;

  const { data: site, error } = await supabase
    .from('wedding_sites')
    .select('*')
    .eq('registry_id', registry.id)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle<WeddingSite>();
  if (error || !site) return null;

  const [theme, sections] = await Promise.all([
    supabase.from('wedding_site_theme').select('*').eq('site_id', site.id).maybeSingle<WeddingSiteTheme>().then((res) => res.data ?? null),
    supabase
      .from('wedding_site_sections')
      .select('*')
      .eq('site_id', site.id)
      .eq('is_enabled', true)
      .order('sort_order', { ascending: true })
      .returns<WeddingSiteSection[]>()
      .then((res) => res.data ?? []),
  ]);

  return { site, theme, sections };
}

export async function listSectionsForOwner(siteId: string, ownerUserId: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('wedding_site_sections')
    .select('*')
    .eq('site_id', siteId)
    .order('sort_order', { ascending: true })
    .returns<WeddingSiteSection[]>();
  if (error) throw error;

  const { data: site } = await supabase
    .from('wedding_sites')
    .select('id')
    .eq('id', siteId)
    .eq('owner_user_id', ownerUserId)
    .maybeSingle();
  if (!site) return [];

  return data ?? [];
}

export async function updateThemeForOwner(siteId: string, ownerUserId: string, patch: Partial<WeddingSiteTheme>) {
  const supabase = await createSupabaseServerClient();
  const { data: site } = await supabase
    .from('wedding_sites')
    .select('id')
    .eq('id', siteId)
    .eq('owner_user_id', ownerUserId)
    .maybeSingle();
  if (!site) return null;

  const { data, error } = await supabase
    .from('wedding_site_theme')
    .update(patch)
    .eq('site_id', siteId)
    .select('*')
    .single<WeddingSiteTheme>();
  if (error) throw error;
  return data ?? null;
}

export async function updateSectionForOwner(sectionId: string, ownerUserId: string, patch: Partial<WeddingSiteSection>) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('wedding_site_sections')
    .update(patch)
    .eq('id', sectionId)
    .select('*')
    .single<WeddingSiteSection>();
  if (error) throw error;

  const { data: site } = await supabase
    .from('wedding_sites')
    .select('id')
    .eq('id', data.site_id)
    .eq('owner_user_id', ownerUserId)
    .maybeSingle();
  if (!site) return null;

  return data ?? null;
}

export async function reorderSectionsForOwner(siteId: string, ownerUserId: string, orderedIds: string[]) {
  const supabase = await createSupabaseServerClient();
  const { data: site } = await supabase
    .from('wedding_sites')
    .select('id')
    .eq('id', siteId)
    .eq('owner_user_id', ownerUserId)
    .maybeSingle();
  if (!site) return [];

  const updates = orderedIds.map((id, index) =>
    supabase
      .from('wedding_site_sections')
      .update({ sort_order: (index + 1) * 10 })
      .eq('id', id)
      .eq('site_id', siteId)
  );

  const results = await Promise.all(updates);
  const failed = results.find((res) => res.error);
  if (failed?.error) throw failed.error;

  const { data } = await supabase
    .from('wedding_site_sections')
    .select('*')
    .eq('site_id', siteId)
    .order('sort_order', { ascending: true })
    .returns<WeddingSiteSection[]>();
  return data ?? [];
}

export async function setSiteVisibilityForOwner(siteId: string, ownerUserId: string, visibility: WeddingSiteVisibility) {
  const supabase = await createSupabaseServerClient();
  const { data: site, error } = await supabase
    .from('wedding_sites')
    .select('*')
    .eq('id', siteId)
    .eq('owner_user_id', ownerUserId)
    .maybeSingle<WeddingSite>();
  if (error || !site) return null;

  const patch: Partial<WeddingSite> = { visibility };
  if (visibility === 'public' && !site.published_at) {
    patch.published_at = new Date().toISOString();
  }

  const { data: updated, error: updateError } = await supabase
    .from('wedding_sites')
    .update(patch)
    .eq('id', siteId)
    .select('*')
    .single<WeddingSite>();

  if (updateError) throw updateError;
  return updated ?? null;
}
