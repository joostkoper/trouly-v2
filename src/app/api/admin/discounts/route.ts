import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { createSupabaseServerClient } from '@/lib/supabase';
import { isAdminEmailServer } from '@/lib/admin';

export async function GET() {
  try {
    const supa = await createSupabaseServerClient();
    const { data: { user } } = await supa.auth.getUser();
    if (!user || !isAdminEmailServer(user.email)) return NextResponse.json({ error: 'forbidden' }, { status: 403 });

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL as string;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY as string;
    const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });
    const { data, error } = await admin.from('activation_discounts').select('*').order('created_at', { ascending: false }).limit(200);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ items: data });
  } catch (e) {
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const supa = await createSupabaseServerClient();
    const { data: { user } } = await supa.auth.getUser();
    if (!user || !isAdminEmailServer(user.email)) return NextResponse.json({ error: 'forbidden' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const code = String(body.code || '').trim().toUpperCase();
    const percent = Number(body.percent || 0);
    const active = body.active !== false;
    const note = body.note ? String(body.note) : null;
    const max_uses = body.max_uses != null ? Number(body.max_uses) : null;
    const valid_from = body.valid_from ? new Date(body.valid_from).toISOString() : null;
    const valid_to = body.valid_to ? new Date(body.valid_to).toISOString() : null;
    if (!code || !Number.isFinite(percent) || percent < 0 || percent > 100) {
      return NextResponse.json({ error: 'invalid_input' }, { status: 400 });
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL as string;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY as string;
    const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });
    const { data, error } = await admin.from('activation_discounts').insert({ code, percent, active, note, max_uses, valid_from, valid_to, created_by: user.id }).select('*');
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ item: data?.[0] || null });
  } catch {
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
}

