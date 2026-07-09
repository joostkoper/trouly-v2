import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase';
import { createClient } from '@supabase/supabase-js';
import type { Json } from '@/types';
import { isAdminEmailServer } from '@/lib/admin';

type Body = {
  id: string;
  image_url?: string | null;
  title?: string | null;
  description?: string | null;
  price?: number | string | null;
  category?: string | null;
};

export async function POST(req: NextRequest) {
  try {
    const supa = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supa.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Niet geautoriseerd (geen user)' }, { status: 401 });
    }
    if (!isAdminEmailServer(user.email)) {
      return NextResponse.json({ error: 'Verboden' }, { status: 403 });
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL as string | undefined;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY as string | undefined;
    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json({ error: 'Server misconfigured (env keys missing)' }, { status: 500 });
    }

    const body = (await req.json()) as Partial<Body> | null;
    if (!body || !body.id) {
      return NextResponse.json({ error: 'Ongeldige parameters (id ontbreekt)' }, { status: 400 });
    }

    const { id, image_url, title, description, price, category } = body;
    let priceVal: number | null | undefined = undefined;
    if (price === null) {
      priceVal = null;
    } else if (typeof price !== 'undefined') {
      const n = typeof price === 'string' ? Number(price) : price;
      if (Number.isNaN(n) || n < 0) {
        return NextResponse.json({ error: 'Ongeldige prijs' }, { status: 400 });
      }
      priceVal = n;
    }

    const payload: Record<string, Json> = {};
    if (typeof image_url !== 'undefined') payload.image_url = image_url;
    if (typeof title !== 'undefined') payload.title = title;
    if (typeof description !== 'undefined') payload.description = description;
    if (typeof priceVal !== 'undefined') payload.price = priceVal;
    if (typeof category !== 'undefined') payload.category = category;

    if (Object.keys(payload).length === 0) {
      return NextResponse.json({ ok: true, noChange: true });
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });
    // Ensure row exists
    const { data: row, error: getErr } = await admin
      .from('templates')
      .select('id')
      .eq('id', id)
      .maybeSingle();
    if (getErr) {
      console.error('templates.update: getErr', getErr);
      return NextResponse.json({ error: getErr.message || 'Ophalen mislukt' }, { status: 500 });
    }
    if (!row) {
      return NextResponse.json({ error: 'Sjabloon niet gevonden' }, { status: 404 });
    }

    // Try update with graceful degradation if some columns don't exist yet
    const toSend: Record<string, Json> = { ...payload };
    const tryUpdate = async () => {
      const { data, error } = await admin
        .from('templates')
        .update(toSend)
        .eq('id', id)
        .select('id')
        .maybeSingle();
      return error as { message?: string; code?: string } | null;
    };
    let err = await tryUpdate();
    // Handle type mismatch for array columns (e.g., category text[])
    if (err && String(err.message || '').toLowerCase().includes('malformed array literal') && typeof toSend.category === 'string') {
      const s = String(toSend.category);
      const parts = s.includes(',') || s.includes(';') ? s.split(/[,;]\s*/).map(x => x.trim()).filter(Boolean) : [s];
      toSend.category = parts;
      err = await tryUpdate();
    }
    if (err && (String(err.code) === '42703' || String(err.message || '').includes('column'))) {
      // Prune optional columns that may not exist in older schemas
      const maybeCols = ['price', 'location', 'website_url', 'category'];
      for (const col of maybeCols) {
        if (!err) break;
        if (col in toSend) {
          delete (toSend as Record<string, unknown>)[col];
          err = await tryUpdate();
        }
      }
    }
    if (err) {
      console.error('templates.update: updateErr', err, 'payload=', toSend);
      return NextResponse.json({ error: err.message || 'Update mislukt' }, { status: 500 });
    }

    // Fetch updated row to confirm changes visible immediately
    const { data: updated, error: checkErr } = await admin
      .from('templates')
      .select('id, image_url, title, description, category, price')
      .eq('id', id)
      .maybeSingle();
    if (checkErr) {
      console.error('templates.update: checkErr', checkErr);
      return NextResponse.json({ error: checkErr.message || 'Controle mislukt' }, { status: 500 });
    }
    return NextResponse.json({ ok: true, row: updated });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Onbekende fout';
    console.error('templates.update: unhandled error', err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
export const runtime = 'nodejs';
