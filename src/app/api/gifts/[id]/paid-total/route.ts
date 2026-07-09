import { NextResponse } from 'next/server';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { resolveRegistryAccess, type RegistryAccessRow } from '@/lib/registry-public-access';

export const runtime = 'nodejs';

type GiftAccessRow = {
  id: string;
  short_id: string | null;
  registry_id: string;
  is_hidden: boolean | null;
  hide_progress: boolean | null;
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SHORT_ID_RE = /^[0-9A-Za-z]{8}$/;

async function findGift(admin: SupabaseClient, identifier: string) {
  const query = admin
    .from('gifts')
    .select('id, short_id, registry_id, is_hidden, hide_progress');

  if (UUID_RE.test(identifier)) {
    return query.eq('id', identifier).maybeSingle<GiftAccessRow>();
  }

  if (SHORT_ID_RE.test(identifier)) {
    return query.eq('short_id', identifier).maybeSingle<GiftAccessRow>();
  }

  return { data: null, error: null };
}

export async function GET(req: Request, ctx: { params: Promise<{ id?: string }> }) {
  try {
    const { id } = await ctx.params;
    const giftId = id as string | undefined;
    if (!giftId) return NextResponse.json({ error: 'missing_gift_id' }, { status: 400 });

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL as string | undefined;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY as string | undefined;
    if (!supabaseUrl || !serviceRoleKey) return NextResponse.json({ error: 'server_misconfigured' }, { status: 500 });

    const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });

    const { data: gift, error: giftError } = await findGift(admin, giftId);
    if (giftError || !gift) return NextResponse.json({ error: 'not_found' }, { status: 404 });

    const { data: registry, error: registryError } = await admin
      .from('registries')
      .select('id, is_public, activation_paid_at, password_hash')
      .eq('id', gift.registry_id)
      .maybeSingle<RegistryAccessRow>();

    if (registryError || !registry) return NextResponse.json({ error: 'not_found' }, { status: 404 });

    const access = await resolveRegistryAccess(admin, req, registry);
    if (!access || (gift.is_hidden && access !== 'owner')) {
      return NextResponse.json({ error: 'not_found' }, { status: 404 });
    }

    if (gift.hide_progress && access !== 'owner') {
      return NextResponse.json({ ok: true, total: 0, hidden: true });
    }

    // Sum base_amount for succeeded payments for this gift
    type Row = { base_amount: number | string | null };
    const { data, error } = await admin
      .from('payments')
      .select('base_amount')
      .eq('gift_id', gift.id)
      .eq('status', 'succeeded');
    if (error) return NextResponse.json({ error: error.message || 'query_failed' }, { status: 500 });

    const total = (data || []).reduce((acc: number, r: Row) => {
      const v = typeof r.base_amount === 'number' ? r.base_amount : parseFloat(String(r.base_amount || '0')) || 0;
      return acc + (Number.isFinite(v) ? v : 0);
    }, 0);

    return NextResponse.json({ ok: true, total });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'unexpected_error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
