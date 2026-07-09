import { NextRequest, NextResponse } from 'next/server';
import React from 'react';
import { Resend } from 'resend';
import { createSupabaseServerClient } from '@/lib/supabase';
import AdminNewSignupEmail, { subject as adminSignupSubject } from '@/emails/admin-new-signup';

export async function POST(_req: NextRequest) {
  try {
    const supa = await createSupabaseServerClient();
    const { data: { user } } = await supa.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Niet geautoriseerd' }, { status: 401 });
    }

    // Find the most-recent registry for this user to derive names
    const { data: reg } = await supa
      .from('registries')
      .select('id, partner1_name, partner2_name, created_at, registry_members!inner(user_id, role)')
      .eq('registry_members.user_id', user.id)
      .in('registry_members.role', ['owner','editor'])
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    const coupleNames = reg ? `${reg.partner1_name || ''} & ${reg.partner2_name || ''}`.trim() : undefined;
    const createdAt = reg?.created_at || new Date().toISOString();
    const isDev = process.env.NODE_ENV !== 'production';
    const to = isDev
      ? (process.env.RESEND_DEV_TO || 'contact@trouly.nl')
      : (process.env.ADMIN_ALERTS_TO || 'contact@trouly.nl');

    const resend = new Resend(process.env.RESEND_API_KEY);
    type ResendResult = { error?: { message?: string } | null };
    const result = await resend.emails.send({
      from: 'Trouly <no-reply@trouly.nl>',
      to,
      replyTo: 'contact@trouly.nl',
      subject: adminSignupSubject({ coupleNames }),
      react: React.createElement(AdminNewSignupEmail, { coupleNames, email: user.email || undefined, createdAt }),
      tags: [{ name: 'environment', value: isDev ? 'dev' : 'prod' }],
    });

    const maybeResult = result as ResendResult;
    if (maybeResult?.error) {
      return NextResponse.json({ error: maybeResult.error?.message || 'Send failed' }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  } catch (e: unknown) {
    console.error('admin-new-signup send error', e);
    return NextResponse.json({ error: 'Onverwachte fout' }, { status: 500 });
  }
}
