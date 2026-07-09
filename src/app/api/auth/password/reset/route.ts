import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { Resend } from 'resend';
import React from 'react';
import CouplePasswordResetEmail, { subject as coupleResetSubject } from '@/emails/couple-password-reset';
import { getClientIp, rateLimit } from '@/lib/rate-limit';

const ok = () => NextResponse.json({ ok: true });

export async function POST(req: Request) {
  try {
    const { email } = await req.json().catch(() => ({ email: '' }));
    const trimmed = String(email || '').trim().toLowerCase();
    if (!trimmed) return NextResponse.json({ error: 'invalid_email' }, { status: 400 });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(trimmed)) {
      return NextResponse.json({ error: 'invalid_email' }, { status: 400 });
    }

    const ip = getClientIp(req);
    const ipLimit = rateLimit(`password-reset:ip:${ip}`, 10, 60 * 60 * 1000);
    const emailLimit = rateLimit(`password-reset:email:${trimmed}`, 3, 60 * 60 * 1000);
    if (!ipLimit.allowed || !emailLimit.allowed) {
      return ok();
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL as string;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY as string;
    if (!supabaseUrl || !serviceRoleKey) return NextResponse.json({ error: 'server_misconfigured' }, { status: 500 });
    const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });

    // Generate a password recovery link (action_link) for this user
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || '';
    const redirectTo = appUrl ? `${appUrl}/wachtwoord-reset` : undefined;
    const { data, error } = await admin.auth.admin.generateLink({ type: 'recovery', email: trimmed, options: redirectTo ? { redirectTo } : undefined });
    const resetUrl = data?.properties?.action_link;
    if (error || !resetUrl) {
      console.warn('password reset link skipped', error?.message ?? 'missing action_link');
      return ok();
    }

    // Send via Resend with custom template
    const resend = new Resend(process.env.RESEND_API_KEY);
    const isDev = process.env.NODE_ENV !== 'production';
    const to = isDev ? (process.env.RESEND_DEV_TO || trimmed) : trimmed;

    await resend.emails.send({
      from: 'Trouly <no-reply@trouly.nl>',
      to,
      subject: coupleResetSubject(),
      react: React.createElement(CouplePasswordResetEmail, { resetUrl }),
      tags: [{ name: 'environment', value: isDev ? 'dev' : 'prod' }]
    });

    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('password reset error', e);
    return ok();
  }
}
