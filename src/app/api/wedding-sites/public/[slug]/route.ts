import { NextResponse } from 'next/server';
import { createSupabaseAdminClient } from '@/lib/supabase-admin';
import { createSupabaseServerClient } from '@/lib/supabase';
import { hashPasswordServer, verifyPasswordServer } from '@/lib/hashPasswordServer';
import { consumeDbRateLimit } from '@/lib/db-rate-limit';
import { getClientIp } from '@/lib/rate-limit';
import {
  accessCookieName,
  accessCookieOptions,
  createAccessCookieValue,
  isValidAccessCookie,
} from '@/lib/access-cookie';
import type { WeddingSite, WeddingSiteSection, WeddingSiteTheme } from '@/types/wedding-site';

type RegistrySummary = {
  id: string;
  slug?: string | null;
  partner1_name?: string | null;
  partner2_name?: string | null;
  wedding_date?: string | null;
  cover_image_url?: string | null;
};

const formatSite = (site: WeddingSite) => {
  const { password_hash: _passwordHash, ...rest } = site;
  return rest;
};

async function fetchRegistry(admin: ReturnType<typeof createSupabaseAdminClient>, slug: string) {
  const { data } = await admin
    .from('registries')
    .select('id, slug, partner1_name, partner2_name, wedding_date, cover_image_url')
    .eq('slug', slug)
    .maybeSingle<RegistrySummary>();
  return data ?? null;
}

async function fetchSite(
  admin: ReturnType<typeof createSupabaseAdminClient>,
  registryId: string,
) {
  const { data } = await admin
    .from('wedding_sites')
    .select('*')
    .eq('registry_id', registryId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle<WeddingSite>();
  return data ?? null;
}

function rateLimitResponse(resetAt: number) {
  const retryAfter = Math.max(1, Math.ceil((resetAt - Date.now()) / 1000));
  return NextResponse.json(
    { error: 'Te veel pogingen. Probeer het later opnieuw.' },
    {
      status: 429,
      headers: { 'Retry-After': String(retryAfter) },
    },
  );
}

async function fetchBundle(
  admin: ReturnType<typeof createSupabaseAdminClient>,
  site: WeddingSite,
  registry: RegistrySummary,
  includeDisabled: boolean,
) {
  const sectionsQuery = admin
    .from('wedding_site_sections')
    .select('*')
    .eq('site_id', site.id)
    .order('sort_order', { ascending: true })
    .returns<WeddingSiteSection[]>();
  const [theme, sections] = await Promise.all([
    admin.from('wedding_site_theme').select('*').eq('site_id', site.id).maybeSingle<WeddingSiteTheme>().then((res) => res.data ?? null),
    sectionsQuery.then((res) => res.data ?? []),
  ]);

  const filteredSections = includeDisabled ? sections : sections.filter((section) => section.is_enabled);

  return {
    site: formatSite(site),
    theme,
    sections: filteredSections,
    registry,
  };
}

export async function GET(request: Request, ctx: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await ctx.params;
    const admin = createSupabaseAdminClient();
    const registry = await fetchRegistry(admin, slug);
    if (!registry) {
      return NextResponse.json({ error: 'Niet gevonden' }, { status: 404 });
    }

    const site = await fetchSite(admin, registry.id);
    if (!site) {
      return NextResponse.json({ error: 'Niet gevonden' }, { status: 404 });
    }

    const preview = new URL(request.url).searchParams.get('preview') === 'true';
    let isPreviewOwner = false;
    if (preview) {
      const supabase = await createSupabaseServerClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (user && site.owner_user_id === user.id) {
        isPreviewOwner = true;
        const bundle = await fetchBundle(admin, site, registry, true);
        return NextResponse.json({ ...bundle, preview: true });
      }
    }

    const isPublic = site.visibility === 'public' && Boolean(site.published_at);
    const cookie = request.headers.get('cookie') ?? '';
    const cookieValue = cookie
      .split(';')
      .map((part) => part.trim())
      .find((part) => part.startsWith(`${accessCookieName('site', site.id)}=`))
      ?.split('=')
      .slice(1)
      .join('=');
    const hasPasswordAccess = isValidAccessCookie(cookieValue, 'site', site.id, site.password_hash);
    const requiresPassword = Boolean(site.password_hash);
    if (!isPublic && !isPreviewOwner) {
      return NextResponse.json({
        status: 'private',
        requiresPassword,
        siteId: site.id,
      });
    }

    if (requiresPassword && !hasPasswordAccess && !isPreviewOwner) {
      return NextResponse.json({
        status: 'private',
        requiresPassword,
        siteId: site.id,
      });
    }

    const bundle = await fetchBundle(admin, site, registry, false);
    return NextResponse.json(bundle);
  } catch (error) {
    console.error('Failed to load wedding site', error);
    return NextResponse.json({ error: 'Onverwachte fout' }, { status: 500 });
  }
}

export async function POST(request: Request, ctx: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await ctx.params;
    const body = (await request.json()) as { password?: string };
    const password = body.password?.trim() ?? '';
    if (!password) {
      return NextResponse.json({ error: 'Wachtwoord ontbreekt' }, { status: 400 });
    }

    const admin = createSupabaseAdminClient();
    const registry = await fetchRegistry(admin, slug);
    if (!registry) {
      return NextResponse.json({ error: 'Niet gevonden' }, { status: 404 });
    }

    const site = await fetchSite(admin, registry.id);
    if (!site) {
      return NextResponse.json({ error: 'Niet gevonden' }, { status: 404 });
    }

    if (!site.password_hash) {
      return NextResponse.json({ error: 'Geen wachtwoord ingesteld' }, { status: 403 });
    }

    const isPublic = site.visibility === 'public' && Boolean(site.published_at);
    if (!isPublic) {
      return NextResponse.json({ error: 'Niet beschikbaar' }, { status: 403 });
    }

    const ip = getClientIp(request);
    const ipLimit = await consumeDbRateLimit(admin, `site-password:ip:${ip}:${site.id}`, 10, 10 * 60);
    if (!ipLimit.allowed) return rateLimitResponse(ipLimit.resetAt);
    const siteLimit = await consumeDbRateLimit(admin, `site-password:site:${site.id}`, 60, 10 * 60);
    if (!siteLimit.allowed) return rateLimitResponse(siteLimit.resetAt);

    const verification = verifyPasswordServer(password, site.password_hash);
    if (!verification.valid) {
      return NextResponse.json({ error: 'Onjuist wachtwoord' }, { status: 401 });
    }

    let passwordHash = site.password_hash;
    let verifiedSite = site;
    if (verification.needsRehash) {
      passwordHash = hashPasswordServer(password);
      const { data: updatedSite } = await admin
        .from('wedding_sites')
        .update({ password_hash: passwordHash })
        .eq('id', site.id)
        .select('*')
        .maybeSingle<WeddingSite>();
      if (updatedSite) verifiedSite = updatedSite;
    }

    const bundle = await fetchBundle(admin, verifiedSite, registry, false);
    const response = NextResponse.json(bundle);
    response.cookies.set(
      accessCookieName('site', site.id),
      createAccessCookieValue('site', site.id, passwordHash),
      accessCookieOptions(),
    );
    return response;
  } catch (error) {
    console.error('Failed to verify wedding site password', error);
    return NextResponse.json({ error: 'Onverwachte fout' }, { status: 500 });
  }
}
