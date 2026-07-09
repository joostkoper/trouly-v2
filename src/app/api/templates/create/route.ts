import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase';
import { createClient } from '@supabase/supabase-js';
import { slugify } from '@/lib/utils';
import type { Json } from '@/types';
import { isAdminEmailServer } from '@/lib/admin';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    const supa = await createSupabaseServerClient();
    const { data: { user } } = await supa.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Niet geautoriseerd' }, { status: 401 });
    if (!isAdminEmailServer(user.email)) return NextResponse.json({ error: 'Verboden' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const title: string | undefined = body?.title?.trim();
    if (!title) return NextResponse.json({ error: 'Titel is verplicht' }, { status: 400 });

    const description: string | null = body?.description ? String(body.description) : null;
    const image_url: string | null = body?.image_url ? String(body.image_url) : null;
    const priceRaw = body?.price;
    const categoryRaw: string | null = body?.category ? String(body.category) : null; // comma list or single

    let price: number | null | undefined = undefined;
    if (priceRaw === null) price = null; else if (typeof priceRaw !== 'undefined') {
      const n = typeof priceRaw === 'string' ? Number(priceRaw) : priceRaw;
      if (Number.isNaN(n) || n < 0) return NextResponse.json({ error: 'Ongeldige prijs' }, { status: 400 });
      price = n;
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL as string | undefined;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY as string | undefined;
    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json({ error: 'Server misconfigured (env keys missing)' }, { status: 500 });
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });

    const makeId = (suffix?: string) => {
      const base = slugify(title) || 'sjabloon';
      return suffix ? `${base}-${suffix}` : base;
    };

    // Build payload; category may be coerced below
    const basePayload: Record<string, Json> = {
      title,
      description,
      image_url,
      category: categoryRaw,
    };
    if (typeof price !== 'undefined') basePayload.price = price;

    type TemplateRow = {
      id: string;
      title: string;
      description: string | null;
      image_url: string | null;
      category: string | string[] | null;
      price?: number | null;
    };

    const tryInsert = async (id: string, payload: Record<string, Json>) => {
      const { data, error } = await admin
        .from('templates')
        .insert({ id, ...payload })
        .select('id, title, description, image_url, category, price')
        .maybeSingle();
      return { data, error } as { data: TemplateRow | null; error: { message?: string; code?: string } | null };
    };

    let id = makeId();
    const toSend: Record<string, Json> = { ...basePayload };

    let attempt = 0;
    while (attempt < 5) {
      const { data, error } = await tryInsert(id, toSend);
      if (!error && data) {
        return NextResponse.json({ ok: true, row: data });
      }
      const msg = String(error?.message || '');
      const code = String(error?.code || '');
      // Handle duplicate id
      if (code === '23505' || msg.toLowerCase().includes('duplicate')) {
        id = makeId(Math.random().toString(36).slice(2, 6));
        attempt++;
        continue;
      }
      // Handle array/text category mismatch
      if (msg.toLowerCase().includes('malformed array literal') && typeof toSend.category === 'string') {
        const s = String(toSend.category);
        const parts = s.includes(',') || s.includes(';') ? s.split(/[,;]\s*/).map(x => x.trim()).filter(Boolean) : [s];
        toSend.category = parts;
        attempt++;
        continue;
      }
      // Unknown column handling across schema variants
      if (code === '42703' || msg.includes('column')) {
        const maybeCols = ['price', 'location', 'website_url', 'category'];
        let pruned = false;
        for (const col of maybeCols) {
          if (col in toSend) { delete (toSend as Record<string, unknown>)[col]; pruned = true; }
        }
        if (pruned) { attempt++; continue; }
      }
      return NextResponse.json({ error: msg || 'Maken mislukt' }, { status: 500 });
    }

    return NextResponse.json({ error: 'Kon geen uniek ID genereren' }, { status: 500 });
  } catch (err: unknown) {
    console.error('templates.create: unhandled error', err);
    const message = err instanceof Error ? err.message : 'Onbekende fout';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
