import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase';
import { createClient } from '@supabase/supabase-js';
import { isAdminEmailServer } from '@/lib/admin';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    const supa = await createSupabaseServerClient();
    const { data: { user } } = await supa.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Niet geautoriseerd' }, { status: 401 });
    if (!isAdminEmailServer(user.email)) return NextResponse.json({ error: 'Verboden' }, { status: 403 });

    const { id } = await req.json().catch(() => ({ id: undefined })) as { id?: string };
    if (!id) return NextResponse.json({ error: 'Ongeldige parameters (id ontbreekt)' }, { status: 400 });

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL as string | undefined;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY as string | undefined;
    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json({ error: 'Server misconfigured (env keys missing)' }, { status: 500 });
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });
    // Ensure row exists first
    const { data: row, error: getErr } = await admin
      .from('templates')
      .select('id')
      .eq('id', id)
      .maybeSingle();
    if (getErr) return NextResponse.json({ error: getErr.message || 'Ophalen mislukt' }, { status: 500 });
    if (!row) return NextResponse.json({ error: 'Sjabloon niet gevonden' }, { status: 404 });

    const { error: delErr } = await admin.from('templates').delete().eq('id', id);
    if (delErr) return NextResponse.json({ error: delErr.message || 'Verwijderen mislukt' }, { status: 500 });

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    console.error('templates.delete: unhandled error', err);
    const message = err instanceof Error ? err.message : 'Onbekende fout';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
