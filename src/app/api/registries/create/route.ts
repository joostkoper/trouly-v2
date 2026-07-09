import { cookies } from 'next/headers';
import { randomUUID } from 'crypto';
import { NextResponse } from 'next/server';
import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs';
import { createClient, type PostgrestError } from '@supabase/supabase-js';

type Json = import('@/types').Json;

function optionalString(value: Json | undefined): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function optionalBoolean(value: Json | undefined): boolean {
  return typeof value === 'boolean' ? value : false;
}

function serviceFeeMode(value: Json | undefined): 'guest_pays' | 'owner_pays' {
  return value === 'owner_pays' ? 'owner_pays' : 'guest_pays';
}

export async function POST(req: Request) {
  try {
    const raw = await req.json().catch(() => ({}));
    const payload = (raw || {}) as Record<string, Json>;
    const toInsert = {
      id: randomUUID(),
      slug: optionalString(payload.slug),
      title: optionalString(payload.title) ?? 'Onze Trouly',
      partner1_name: optionalString(payload.partner1_name) ?? '',
      partner2_name: optionalString(payload.partner2_name) ?? '',
      wedding_date: optionalString(payload.wedding_date),
      is_wedding_undecided: optionalBoolean(payload.is_wedding_undecided),
      description: optionalString(payload.description),
      cover_image_url: optionalString(payload.cover_image_url),
      greeting: optionalString(payload.greeting),
      is_public: false,
      service_fee_mode: serviceFeeMode(payload.service_fee_mode),
      service_fee_percent: 3.5,
    };

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL as string | undefined;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string | undefined;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY as string | undefined;
    if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
      return NextResponse.json(
        { error: 'Server misconfigured: missing Supabase env' },
        { status: 500 },
      );
    }

    let userId: string | null = null;
    const authHeader = req.headers.get('authorization') || req.headers.get('x-supabase-authorization') || '';
    const bearer = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (bearer) {
      const userClient = createClient(supabaseUrl, supabaseAnonKey, {
        auth: { persistSession: false },
        global: { headers: { Authorization: `Bearer ${bearer}` } },
      });
      const { data, error } = await userClient.auth.getUser();
      if (!error && data?.user?.id) userId = data.user.id;
    }

    if (!userId) {
      const supabase = createRouteHandlerClient({ cookies: () => cookies() });
      const { data, error } = await supabase.auth.getUser();
      if (!error && data?.user?.id) userId = data.user.id;
    }

    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });
    const { data: inserted, error: insertError } = await admin
      .from('registries')
      .insert(toInsert)
      .select('id, slug')
      .single();

    if (insertError || !inserted) {
      const pgErr = insertError as PostgrestError | null;
      const status = pgErr?.code === '23505' ? 409 : 400;
      return NextResponse.json(
        {
          error: insertError?.message || 'Insert failed',
          code: pgErr?.code,
          details: pgErr?.details,
          hint: pgErr?.hint,
        },
        { status },
      );
    }

    await admin
      .from('registry_members')
      .upsert({ registry_id: inserted.id, user_id: userId, role: 'owner' }, { onConflict: 'registry_id,user_id' });

    return NextResponse.json({ id: inserted.id, slug: inserted.slug });
  } catch (err: unknown) {
    console.error('Unexpected registry create error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unexpected error' },
      { status: 500 },
    );
  }
}
