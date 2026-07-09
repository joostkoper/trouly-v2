import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createClient } from '@supabase/supabase-js';
import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs';

export const runtime = 'nodejs';

async function getAuthedUserId(req: Request): Promise<string | null> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  const authHeader = req.headers.get('authorization') || req.headers.get('x-supabase-authorization') || '';
  const bearer = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (bearer) {
    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false },
      global: { headers: { Authorization: `Bearer ${bearer}` } },
    });
    const { data, error } = await userClient.auth.getUser();
    if (!error && data?.user?.id) return data.user.id;
  }
  const cookieStore = cookies();
  const supabase = createRouteHandlerClient({ cookies: () => cookies() });
  const { data, error } = await supabase.auth.getUser();
  if (!error && data?.user?.id) return data.user.id;
  return null;
}

type SendResult = { total: number; sent: number; skipped: number; provider: string };

async function sendEmailResend(to: string, subject: string, html: string, text: string): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.THANKYOU_FROM_EMAIL || 'no-reply@trouly.app';
  if (!apiKey) return false;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to, subject, html, text })
  }).catch(() => null);
  return !!res && res.ok;
}

async function sendEmailSendgrid(to: string, subject: string, html: string, text: string): Promise<boolean> {
  const apiKey = process.env.SENDGRID_API_KEY;
  const from = process.env.THANKYOU_FROM_EMAIL || 'no-reply@trouly.app';
  if (!apiKey) return false;
  const res = await fetch('https://api.sendgrid.com/v3/mail/send', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      personalizations: [{ to: [{ email: to }] }],
      from: { email: from },
      subject,
      content: [
        { type: 'text/plain', value: text },
        { type: 'text/html', value: html }
      ]
    })
  }).catch(() => null);
  return !!res && (res.status === 202 || res.ok);
}

export async function POST(req: Request) {
  try {
    const userId = await getAuthedUserId(req);
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL as string;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY as string;
    const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });

    // Find registry for this user
    const { data: reg } = await admin
      .from('registries')
      .select('id, registry_members!inner(user_id, role), thankyou_title, thankyou_message')
      .eq('registry_members.user_id', userId)
      .in('registry_members.role', ['owner','editor'])
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!reg) return NextResponse.json({ error: 'No registry found' }, { status: 404 });

    const subject = reg.thankyou_title || 'Bedankt voor je bijdrage!';
    const message = reg.thankyou_message || 'Een gebaar dat veel betekent.\nDankzij deze bijdrage wordt iets moois mogelijk gemaakt, iets dat voor altijd deel blijft van ons verhaal.';
    const html = `<div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;line-height:1.6;color:#111">
      <h2 style="margin:0 0 8px 0;color:#111">${subject}</h2>
      <p style="margin:0 0 16px 0;color:#333">${message}</p>
    </div>`;
    const text = `${subject}\n\n${message}`;

    // Discover pending contributors (with email)
    const { data: payments } = await admin
      .from('payments')
      .select('id, guest_email')
      .eq('registry_id', reg.id)
      .eq('status', 'succeeded')
      .is('thanked_at', null)
      .not('guest_email', 'is', null)
      .limit(1000);

    const rows = (payments || []) as Array<{ id: string; guest_email: string | null }>;
    const total = rows.length;

    // Pick provider
    let provider = 'none';
    const hasResend = !!process.env.RESEND_API_KEY;
    const hasSendgrid = !!process.env.SENDGRID_API_KEY;
    if (hasResend) provider = 'resend'; else if (hasSendgrid) provider = 'sendgrid';

    if (provider === 'none') {
      return NextResponse.json({ error: 'No email provider configured', total, sent: 0, skipped: total, provider }, { status: 400 });
    }

    // Send emails sequentially to be gentle; small batches are expected
    let sent = 0;
    const okIds: string[] = [];
    for (const row of rows) {
      const to = (row.guest_email || '').trim();
      if (!to) continue;
      let ok = false;
      if (provider === 'resend') ok = await sendEmailResend(to, subject, html, text);
      else if (provider === 'sendgrid') ok = await sendEmailSendgrid(to, subject, html, text);
      if (ok) { sent += 1; okIds.push(row.id); }
    }

    if (okIds.length > 0) {
      await admin.from('payments').update({ thanked_at: new Date().toISOString() }).in('id', okIds);
    }

    const result: SendResult = { total, sent, skipped: total - sent, provider };
    return NextResponse.json(result);
  } catch (err: unknown) {
    console.error('send-thankyous error', err);
    const message = err instanceof Error ? err.message : 'Unexpected error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
