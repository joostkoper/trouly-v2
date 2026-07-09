import { NextResponse } from 'next/server';
import { createSupabaseAdminClient } from '@/lib/supabase-admin';
import { createSupabaseServerClient } from '@/lib/supabase';
import { hashPasswordServer } from '@/lib/hashPasswordServer';
import type { Couple } from '@/types';

export const runtime = 'nodejs';

async function getAuthedUserId() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error) return null;
  return data.user?.id ?? null;
}

async function canManageRegistry(registryId: string, userId: string) {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from('registry_members')
    .select('role')
    .eq('registry_id', registryId)
    .eq('user_id', userId)
    .in('role', ['owner', 'editor'])
    .maybeSingle<{ role: string }>();

  if (error) {
    throw new Error(`Registry access lookup failed: ${error.message}`);
  }

  return Boolean(data?.role);
}

function formatRegistry(registry: Couple) {
  const {
    password_hash: _passwordHash,
    registry_password: _registryPassword,
    ...safeRegistry
  } = registry as Couple & { registry_password?: string | null };

  return {
    ...safeRegistry,
    requiresPassword: Boolean((registry as Couple & { password_hash?: string | null }).password_hash),
  };
}

export async function PUT(request: Request, ctx: { params: Promise<{ id?: string }> }) {
  try {
    const { id } = await ctx.params;
    const registryId = typeof id === 'string' ? id.trim() : '';
    const body = (await request.json().catch(() => ({}))) as { password?: string };
    const password = body.password?.trim() ?? '';

    if (!registryId) return NextResponse.json({ error: 'missing_registry_id' }, { status: 400 });
    if (password.length < 8) return NextResponse.json({ error: 'password_too_short' }, { status: 400 });

    const userId = await getAuthedUserId();
    if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    if (!(await canManageRegistry(registryId, userId))) {
      return NextResponse.json({ error: 'not_found' }, { status: 404 });
    }

    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from('registries')
      .update({ password_hash: hashPasswordServer(password) })
      .eq('id', registryId)
      .select()
      .single<Couple>();

    if (error) throw new Error(error.message);
    return NextResponse.json({ registry: formatRegistry(data) });
  } catch (error) {
    console.error('Failed to save registry password', error);
    return NextResponse.json({ error: 'unexpected_error' }, { status: 500 });
  }
}

export async function DELETE(_request: Request, ctx: { params: Promise<{ id?: string }> }) {
  try {
    const { id } = await ctx.params;
    const registryId = typeof id === 'string' ? id.trim() : '';
    if (!registryId) return NextResponse.json({ error: 'missing_registry_id' }, { status: 400 });

    const userId = await getAuthedUserId();
    if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    if (!(await canManageRegistry(registryId, userId))) {
      return NextResponse.json({ error: 'not_found' }, { status: 404 });
    }

    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from('registries')
      .update({ password_hash: null })
      .eq('id', registryId)
      .select()
      .single<Couple>();

    if (error) throw new Error(error.message);
    return NextResponse.json({ registry: formatRegistry(data) });
  } catch (error) {
    console.error('Failed to remove registry password', error);
    return NextResponse.json({ error: 'unexpected_error' }, { status: 500 });
  }
}
