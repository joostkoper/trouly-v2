import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase';
import { createClient } from '@supabase/supabase-js';
// Using canonical table name directly

const MAX_BYTES = 10 * 1024 * 1024; // 10MB
const ALLOWED = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/avif']);
const DEFAULT_BUCKET = 'omslagfoto';

export async function POST(request: NextRequest) {
  try {
    const supa = await createSupabaseServerClient();
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL as string | undefined;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY as string | undefined;
    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json({ error: 'Server misconfigured' }, { status: 500 });
    }
    const {
      data: { user },
      error: userErr,
    } = await supa.auth.getUser();
    if (userErr || !user) {
      return NextResponse.json({ error: 'Niet geautoriseerd' }, { status: 401 });
    }

    const form = await request.formData();
    const file = form.get('file') as File | null;
    const coupleId = String(form.get('coupleId') || '');

    if (!file || !coupleId) {
      return NextResponse.json({ error: 'Bestand of coupleId ontbreekt' }, { status: 400 });
    }

    if (!ALLOWED.has(file.type)) {
      return NextResponse.json({ error: 'Alleen JPG, PNG of WebP toegestaan' }, { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: 'Bestand te groot (max 10MB)' }, { status: 400 });
    }

    // Verify user is an owner/editor via membership
    const { data: mem, error: mErr } = await supa
      .from('registry_members')
      .select('role')
      .eq('registry_id', coupleId)
      .eq('user_id', user.id)
      .in('role', ['owner','editor'])
      .maybeSingle();
    if (mErr || !mem) {
      return NextResponse.json({ error: 'Geen toegang om deze foto te wijzigen' }, { status: 403 });
    }

    // Compose safe path
    const name = (file as File).name as string | undefined;
    const ext = (name && name.includes('.') ? name.split('.').pop() : undefined) ||
      (file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg');
    const objectPath = `${coupleId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

    // Try multiple bucket candidates to be resilient to naming (case) differences
    const envBucket = (process.env.NEXT_PUBLIC_SUPABASE_COVER_BUCKET || '').trim();
    const candidates = Array.from(
      new Set(
        [envBucket, envBucket.toLowerCase(), envBucket.toUpperCase(), 'Omslagfoto', DEFAULT_BUCKET, 'covers']
          .filter(Boolean)
      )
    );

    const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });
    let usedBucket = '';
    const errors: string[] = [];
    for (const b of candidates) {
      const { error: upErr } = await admin.storage.from(b).upload(objectPath, file, {
        contentType: file.type,
        upsert: true,
        cacheControl: '31536000',
      });
      if (!upErr) { usedBucket = b; break; }
      errors.push(`${b}: ${upErr.message || 'unknown error'}`);
    }
    if (!usedBucket) {
      console.error('Upload errors:', errors);
      return NextResponse.json({ error: `Uploaden mislukt. Buckets geprobeerd: ${errors.join(' | ')}` }, { status: 500 });
    }

    const { data: pub } = admin.storage.from(usedBucket).getPublicUrl(objectPath);
    const publicUrl = pub.publicUrl;

    const { error: dbErr } = await admin
      .from('registries')
      .update({ cover_image_url: publicUrl })
      .eq('id', coupleId);
    if (dbErr) {
      console.error('DB update error', dbErr);
      return NextResponse.json({ error: 'Bijwerken mislukt' }, { status: 500 });
    }

    return NextResponse.json({ publicUrl });
  } catch (err: unknown) {
    console.error('Upload route error', err);
    return NextResponse.json({ error: 'Onverwachte fout' }, { status: 500 });
  }
}
