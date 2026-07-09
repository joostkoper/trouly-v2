import { NextResponse } from 'next/server';
import { createSupabaseAdminClient } from '@/lib/supabase-admin';
import { createSupabaseServerClient } from '@/lib/supabase';
import { hashPasswordServer } from '@/lib/hashPasswordServer';
import type { WeddingSite } from '@/types/wedding-site';

export const runtime = 'nodejs';

async function getAuthedUserId() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error) return null;
  return data.user?.id ?? null;
}

async function getOwnedSite(siteId: string, userId: string) {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from('wedding_sites')
    .select('*')
    .eq('id', siteId)
    .eq('owner_user_id', userId)
    .maybeSingle<WeddingSite>();

  if (error) {
    throw new Error(`Wedding site lookup failed: ${error.message}`);
  }

  return data ?? null;
}

function formatSite(site: WeddingSite) {
  const { password_hash: _passwordHash, ...safeSite } = site;
  return {
    ...safeSite,
    requiresPassword: Boolean(site.password_hash),
  };
}

export async function PUT(request: Request, ctx: { params: Promise<{ siteId?: string }> }) {
  try {
    const { siteId: rawSiteId } = await ctx.params;
    const siteId = typeof rawSiteId === 'string' ? rawSiteId.trim() : '';
    const body = (await request.json().catch(() => ({}))) as { password?: string };
    const password = body.password?.trim() ?? '';

    if (!siteId) return NextResponse.json({ error: 'missing_site_id' }, { status: 400 });
    if (password.length < 8) return NextResponse.json({ error: 'password_too_short' }, { status: 400 });

    const userId = await getAuthedUserId();
    if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    const site = await getOwnedSite(siteId, userId);
    if (!site) return NextResponse.json({ error: 'not_found' }, { status: 404 });

    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from('wedding_sites')
      .update({ password_hash: hashPasswordServer(password) })
      .eq('id', site.id)
      .select()
      .single<WeddingSite>();

    if (error) throw new Error(error.message);
    return NextResponse.json({ site: formatSite(data) });
  } catch (error) {
    console.error('Failed to save wedding site password', error);
    return NextResponse.json({ error: 'unexpected_error' }, { status: 500 });
  }
}

export async function DELETE(_request: Request, ctx: { params: Promise<{ siteId?: string }> }) {
  try {
    const { siteId: rawSiteId } = await ctx.params;
    const siteId = typeof rawSiteId === 'string' ? rawSiteId.trim() : '';
    if (!siteId) return NextResponse.json({ error: 'missing_site_id' }, { status: 400 });

    const userId = await getAuthedUserId();
    if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    const site = await getOwnedSite(siteId, userId);
    if (!site) return NextResponse.json({ error: 'not_found' }, { status: 404 });

    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from('wedding_sites')
      .update({ password_hash: null })
      .eq('id', site.id)
      .select()
      .single<WeddingSite>();

    if (error) throw new Error(error.message);
    return NextResponse.json({ site: formatSite(data) });
  } catch (error) {
    console.error('Failed to remove wedding site password', error);
    return NextResponse.json({ error: 'unexpected_error' }, { status: 500 });
  }
}
