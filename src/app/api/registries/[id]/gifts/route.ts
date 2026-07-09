import { NextResponse } from 'next/server';
import { createSupabaseAdminClient } from '@/lib/supabase-admin';
import { resolveRegistryAccess, type RegistryAccessRow } from '@/lib/registry-public-access';

export const runtime = 'nodejs';

export async function GET(request: Request, ctx: { params: Promise<{ id?: string }> }) {
  try {
    const { id } = await ctx.params;
    const registryId = typeof id === 'string' ? id.trim() : '';
    if (!registryId) {
      return NextResponse.json({ error: 'missing_registry_id' }, { status: 400 });
    }

    const admin = createSupabaseAdminClient();
    const { data: registry, error: registryError } = await admin
      .from('registries')
      .select('id, is_public, activation_paid_at, password_hash')
      .eq('id', registryId)
      .maybeSingle<RegistryAccessRow>();

    if (registryError || !registry) {
      return NextResponse.json({ error: 'not_found' }, { status: 404 });
    }

    const access = await resolveRegistryAccess(admin, request, registry);
    if (!access) {
      return NextResponse.json({ error: 'not_found' }, { status: 404 });
    }

    let query = admin
      .from('gifts')
      .select('*')
      .eq('registry_id', registryId)
      .order('sort_index', { ascending: false, nullsFirst: false })
      .order('created_at', { ascending: false });

    if (access !== 'owner') {
      query = query.eq('is_hidden', false);
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: 'query_failed' }, { status: 500 });
    }

    return NextResponse.json({ gifts: data ?? [] });
  } catch (error) {
    console.error('Failed to load registry gifts', error);
    return NextResponse.json({ error: 'unexpected_error' }, { status: 500 });
  }
}
