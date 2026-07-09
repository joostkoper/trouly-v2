import { NextResponse, type NextRequest } from 'next/server';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { resolveRegistryAccess, type RegistryAccessRow } from '@/lib/registry-public-access';

export const runtime = 'nodejs';

type GiftLookupRow = {
  id: string;
  short_id: string | null;
  registry_id: string;
  title: string | null;
  description: string | null;
  price: number | string | null;
  location: string | null;
  priority: 'low' | 'medium' | 'high' | null;
  image_url: string | null;
  store_url: string | null;
  is_claimed: boolean | null;
  is_hidden: boolean | null;
  claimed_by_name: string | null;
  claimed_at: string | null;
  payment_type: 'fixed_full' | 'flexible' | 'split' | 'all_or_nothing' | null;
  max_contribution: number | string | null;
  portion_count: number | null;
  portion_amount: number | string | null;
  hide_progress: boolean | null;
  sort_index: number | null;
  created_at: string;
  updated_at: string;
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SHORT_ID_RE = /^[0-9A-Za-z]{8}$/;

async function findGift(admin: SupabaseClient, identifier: string) {
  const query = admin
    .from('gifts')
    .select('id, short_id, registry_id, title, description, price, location, priority, image_url, store_url, is_claimed, is_hidden, claimed_by_name, claimed_at, payment_type, max_contribution, portion_count, portion_amount, hide_progress, sort_index, created_at, updated_at');

  if (UUID_RE.test(identifier)) {
    return query.eq('id', identifier).maybeSingle<GiftLookupRow>();
  }

  if (SHORT_ID_RE.test(identifier)) {
    return query.eq('short_id', identifier).maybeSingle<GiftLookupRow>();
  }

  return { data: null, error: null };
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL as string;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY as string;
    if (!supabaseUrl || !serviceRoleKey) return NextResponse.json({ error: 'server_misconfigured' }, { status: 500 });

    const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });
    const { id: rawId } = await params;
    const id = typeof rawId === 'string' ? rawId : '';
    if (!id) return NextResponse.json({ error: 'missing_id' }, { status: 400 });

    const { data, error } = await findGift(admin, id);

    if (error || !data) return NextResponse.json({ error: 'not_found' }, { status: 404 });

    const { data: registry, error: registryError } = await admin
      .from('registries')
      .select('id, is_public, activation_paid_at, password_hash')
      .eq('id', data.registry_id)
      .maybeSingle<RegistryAccessRow>();

    if (registryError || !registry) return NextResponse.json({ error: 'not_found' }, { status: 404 });

    const access = await resolveRegistryAccess(admin, request, registry);
    if (!access || (data.is_hidden && access !== 'owner')) {
      return NextResponse.json({ error: 'not_found' }, { status: 404 });
    }

    return NextResponse.json(data);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'unexpected_error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
