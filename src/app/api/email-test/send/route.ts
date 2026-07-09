import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { sendContributionReceivedEmail } from '@/lib/email';
import { Resend } from 'resend';
import React from 'react';
import GuestContributionConfirmationEmail, { subject as guestConfirmSubject } from '@/emails/guest-contribution-confirmation';
import GuestPaymentFailedEmail, { subject as guestFailedSubject } from '@/emails/guest-payment-failed';
import GuestRefundEmail, { subject as guestRefundSubject } from '@/emails/guest-refund';
import CoupleWelcomeEmail, { subject as coupleWelcomeSubject } from '@/emails/couple-welcome';
import CoupleVerifyEmail, { subject as coupleVerifySubject } from '@/emails/couple-verify-email';
import CoupleDigestEmail, { subject as coupleDigestSubject } from '@/emails/couple-digest';
import CouplePayoutConfirmedEmail, { subject as couplePayoutSubject } from '@/emails/couple-payout-confirmed';
import CouplePasswordResetEmail, { subject as coupleResetSubject } from '@/emails/couple-password-reset';
import CoupleSecurityNoticeEmail, { subject as coupleSecuritySubject } from '@/emails/couple-security-notice';
import CoupleActivationConfirmedEmail, { subject as coupleActivationSubject } from '@/emails/couple-activation-confirmed';
import AdminWebhookErrorEmail, { subject as adminWebhookSubject } from '@/emails/admin-webhook-error';
import AdminNewSignupEmail, { subject as adminSignupSubject } from '@/emails/admin-new-signup';
import AdminTestEmail, { subject as adminTestSubject } from '@/emails/admin-test';
import type { Json } from '@/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Body = {
  registryId?: string | null;
  paymentId?: string | null;
  overrideTo?: string | null;
  template?: string | null;
};

export async function POST(req: Request) {
  try {
    if (process.env.NODE_ENV === 'production') {
      return NextResponse.json({ error: 'Not available in production' }, { status: 403 });
    }
    const { registryId, paymentId, overrideTo, template } = (await req.json()) as Body;
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL as string;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY as string;
    if (!supabaseUrl || !serviceRoleKey) return NextResponse.json({ error: 'server_misconfigured' }, { status: 500 });
    const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });

    // Resolve registry
    let rid = registryId || null;
    if (!rid && paymentId) {
      const { data: p } = await admin
        .from('payments')
        .select('registry_id')
        .eq('id', paymentId)
        .maybeSingle();
      rid = p?.registry_id || null;
    }
    if (!rid) return NextResponse.json({ error: 'missing_registry' }, { status: 400 });

    // Load couple names
    const { data: reg } = await admin
      .from('registries')
      .select('partner1_name, partner2_name')
      .eq('id', rid)
      .single();
    const coupleNames = reg ? `${reg.partner1_name || ''} & ${reg.partner2_name || ''}`.replace(/\s*&\s*&?\s*$/, '').trim() : 'Jullie';

    // Pick payment data (if any) or fall back to sample
    let contributorNames = 'Anoniem';
    let amount = 42.0;
    let paymentMethod = 'via iDEAL';
    let message = '';
    let fee = 0;
    let total = amount;
    let giftTitle: string | null = null;
    let giftImageUrl: string | null = null;
    if (paymentId) {
      type PaymentRow = {
        id: string;
        registry_id: string;
        gift_id: string | null;
        amount: number | string | null;
        base_amount: number | null;
        fee_amount: number | null;
        guest_name: string | null;
        message: string | null;
        payment_method: string | null;
        metadata: Record<string, Json> | null;
        created_at: string;
      };
        const { data: row } = await admin
        .from('payments')
        .select('id, registry_id, gift_id, amount, base_amount, fee_amount, guest_name, message, payment_method, metadata, created_at')
        .eq('id', paymentId)
        .maybeSingle();
      if (row) {
        const r = row;
        contributorNames = (r.guest_name || 'Anoniem');
        amount = typeof r.base_amount === 'number' ? r.base_amount : (r?.metadata && typeof r.metadata.base_amount_cents === 'number' ? Number(r.metadata.base_amount_cents)/100 : (typeof r.amount === 'number' ? r.amount : parseFloat(String(r.amount || '0')) || 0));
        message = String(r.message || (r.metadata && (r.metadata as Record<string, Json>).message) || '');
        fee = typeof r.fee_amount === 'number' ? r.fee_amount : parseFloat(String(r.fee_amount || '0')) || 0;
        total = typeof r.amount === 'number' ? r.amount : parseFloat(String(r.amount || '0')) || amount;
        const pm = String(r.payment_method || (r.metadata && ((r.metadata as Record<string, Json>).confirmed_payment_method as string)) || (r.metadata && ((r.metadata as Record<string, Json>).payment_method_type as string)) || '').toLowerCase();
        paymentMethod = pm === 'ideal' ? 'via iDEAL' : pm === 'bancontact' ? 'via Bancontact' : pm === 'card' ? 'via Creditcard' : 'via Stripe';
        if (r.gift_id) {
          const { data: gift } = await admin
            .from('gifts')
            .select('title, image_url')
            .eq('id', r.gift_id)
            .maybeSingle();
          giftTitle = gift?.title || null;
          giftImageUrl = gift?.image_url || null;
        }
      }
    }

    // Resolve recipients (in production); in dev the helper will route to RESEND_DEV_TO
    let to: string | string[] = overrideTo || '';
    if (!to) {
      // Collect owner/editor emails
      try {
        const { data: members } = await admin
          .from('registry_members')
          .select('user_id, role')
          .eq('registry_id', rid)
          .in('role', ['owner','editor']);
        const userIds = (members || []).map((m) => m.user_id).filter(Boolean);
        const emails: string[] = [];
        for (const uid of userIds) {
          try {
            const { data } = await admin.auth.admin.getUserById(uid);
            const e = (data?.user?.email || '').trim();
            if (e) emails.push(e);
          } catch {}
        }
        if (emails.length > 0) to = emails;
      } catch {}
    }

    const resend = new Resend(process.env.RESEND_API_KEY);
    const isDev = process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test';
    const fallbackTo = to || 'dev@trouly.nl';

    const kind = (template || 'couple.contribution').toLowerCase();
    switch (kind) {
      case 'guest.confirmation': {
        const dest = isDev ? (process.env.RESEND_DEV_TO || fallbackTo) : (overrideTo || (await (async () => {
          // Prefer guest email from payment
          if (paymentId) {
            const { data } = await admin
              .from('payments')
              .select('guest_email')
              .eq('id', paymentId)
              .maybeSingle();
            const ge = (data?.guest_email || '').trim();
            if (ge) return ge;
          }
          return fallbackTo;
        })())) as string;
        await resend.emails.send({
          from: 'Trouly <no-reply@trouly.nl>',
          to: dest,
          subject: guestConfirmSubject({ registryNames: coupleNames, amount }),
          react: React.createElement(GuestContributionConfirmationEmail, { registryNames: coupleNames, contributorName: contributorNames, amount, paymentMethod, giftTitle, giftImageUrl, message }),
          tags: [{ name: 'environment', value: isDev ? 'dev' : 'prod' }],
        });
        break;
      }
      case 'guest.failed': {
        const dest = isDev ? (process.env.RESEND_DEV_TO || fallbackTo) : fallbackTo;
        await resend.emails.send({
          from: 'Trouly <no-reply@trouly.nl>', to: dest, subject: guestFailedSubject({ registryNames: coupleNames }),
          react: React.createElement(GuestPaymentFailedEmail, { registryNames: coupleNames, contributorName: contributorNames, amount, paymentMethod, retryUrl: (process.env.NEXT_PUBLIC_APP_URL || 'https://trouly.nl') }),
          tags: [{ name: 'environment', value: isDev ? 'dev' : 'prod' }],
        });
        break;
      }
      case 'guest.refund': {
        const dest = isDev ? (process.env.RESEND_DEV_TO || fallbackTo) : fallbackTo;
        await resend.emails.send({
          from: 'Trouly <no-reply@trouly.nl>', to: dest, subject: guestRefundSubject({ amount }),
          react: React.createElement(GuestRefundEmail, { registryNames: coupleNames, contributorName: contributorNames, amount, refundReason: 'Terugbetaling op verzoek', giftTitle }),
          tags: [{ name: 'environment', value: isDev ? 'dev' : 'prod' }],
        });
        break;
      }
      case 'couple.welcome': {
        const dest = isDev ? (process.env.RESEND_DEV_TO || fallbackTo) : (to || fallbackTo);
        await resend.emails.send({ from: 'Trouly <no-reply@trouly.nl>', to: dest, subject: coupleWelcomeSubject({ coupleNames }), react: React.createElement(CoupleWelcomeEmail, { coupleNames, dashboardUrl: `${process.env.NEXT_PUBLIC_APP_URL || 'https://trouly.nl'}/dashboard` }), tags: [{ name: 'environment', value: isDev ? 'dev' : 'prod' }] });
        break;
      }
      case 'couple.verify': {
        const dest = isDev ? (process.env.RESEND_DEV_TO || fallbackTo) : (to || fallbackTo);
        const verifyUrl = `${process.env.NEXT_PUBLIC_APP_URL || 'https://trouly.nl'}/inloggen/verify?token=demo`;
        await resend.emails.send({ from: 'Trouly <no-reply@trouly.nl>', to: dest, subject: coupleVerifySubject(), react: React.createElement(CoupleVerifyEmail, { coupleNames, verifyUrl }), tags: [{ name: 'environment', value: isDev ? 'dev' : 'prod' }] });
        break;
      }
      case 'couple.digest': {
        // Prepare sample items using last 3 payments
        type DigestRow = { guest_name: string | null; amount: number | string | null; base_amount: number | null; metadata: Record<string, Json> | null; payment_method: string | null; created_at: string };
        const { data: payRows } = await admin
          .from('payments')
          .select('guest_name, amount, base_amount, metadata, payment_method, created_at')
          .eq('registry_id', rid)
          .order('created_at', { ascending: false })
          .limit(3);
        const items = (payRows || []).map((r) => ({
          contributor: r.guest_name || 'Anoniem',
          amount: typeof r.base_amount === 'number' ? r.base_amount : (r?.metadata && typeof r.metadata.base_amount_cents === 'number' ? Number(r.metadata.base_amount_cents)/100 : (typeof r.amount === 'number' ? r.amount : parseFloat(String(r.amount || '0')) || 0)),
          method: String(r.payment_method || (r.metadata && (r.metadata as Record<string, Json>).confirmed_payment_method) || '').toLowerCase(),
          when: new Date(r.created_at).toLocaleString('nl-NL'),
        }));
        const totalDigest = items.reduce((acc: number, it) => acc + (it.amount || 0), 0);
        const dest = isDev ? (process.env.RESEND_DEV_TO || fallbackTo) : (to || fallbackTo);
        await resend.emails.send({ from: 'Trouly <no-reply@trouly.nl>', to: dest, subject: coupleDigestSubject({ periodLabel: 'Vandaag' }), react: React.createElement(CoupleDigestEmail, { coupleNames, periodLabel: 'Vandaag', items, total: totalDigest, dashboardUrl: `${process.env.NEXT_PUBLIC_APP_URL || 'https://trouly.nl'}/dashboard` }), tags: [{ name: 'environment', value: isDev ? 'dev' : 'prod' }] });
        break;
      }
      case 'couple.payout': {
        const dest = isDev ? (process.env.RESEND_DEV_TO || fallbackTo) : (to || fallbackTo);
        await resend.emails.send({ from: 'Trouly <no-reply@trouly.nl>', to: dest, subject: couplePayoutSubject({ amount }), react: React.createElement(CouplePayoutConfirmedEmail, { coupleNames, amount, arrivalEstimate: 'binnen 1–2 werkdagen', periodLabel: 'Afgelopen 7 dagen' }), tags: [{ name: 'environment', value: isDev ? 'dev' : 'prod' }] });
        break;
      }
      case 'couple.activation': {
        const dest = isDev ? (process.env.RESEND_DEV_TO || fallbackTo) : (to || fallbackTo);
        await resend.emails.send({ from: 'Trouly <no-reply@trouly.nl>', to: dest, subject: coupleActivationSubject({ amount: 59 }), react: React.createElement(CoupleActivationConfirmedEmail, { coupleNames, amount: 59, dashboardUrl: `${process.env.NEXT_PUBLIC_APP_URL || 'https://trouly.nl'}/dashboard` }), tags: [{ name: 'environment', value: isDev ? 'dev' : 'prod' }] });
        break;
      }
      case 'couple.reset': {
        const dest = isDev ? (process.env.RESEND_DEV_TO || fallbackTo) : (to || fallbackTo);
        const resetUrl = `${process.env.NEXT_PUBLIC_APP_URL || 'https://trouly.nl'}/wachtwoord-vergeten/reset?token=demo`;
        await resend.emails.send({ from: 'Trouly <no-reply@trouly.nl>', to: dest, subject: coupleResetSubject(), react: React.createElement(CouplePasswordResetEmail, { resetUrl }), tags: [{ name: 'environment', value: isDev ? 'dev' : 'prod' }] });
        break;
      }
      case 'couple.security': {
        const dest = isDev ? (process.env.RESEND_DEV_TO || fallbackTo) : (to || fallbackTo);
        await resend.emails.send({ from: 'Trouly <no-reply@trouly.nl>', to: dest, subject: coupleSecuritySubject({ title: 'E‑mailadres gewijzigd' }), react: React.createElement(CoupleSecurityNoticeEmail, { title: 'E‑mailadres gewijzigd', message: 'Het e‑mailadres van jullie account is recent gewijzigd. Als dit niet door jullie is gedaan, wijzig dan direct het wachtwoord en neem contact met ons op.', dashboardUrl: `${process.env.NEXT_PUBLIC_APP_URL || 'https://trouly.nl'}/account` }), tags: [{ name: 'environment', value: isDev ? 'dev' : 'prod' }] });
        break;
      }
      case 'admin.webhook_error': {
        const dest = isDev ? (process.env.RESEND_DEV_TO || fallbackTo) : (overrideTo || process.env.ADMIN_EMAIL || fallbackTo);
        await resend.emails.send({ from: 'Trouly <no-reply@trouly.nl>', to: dest, subject: adminWebhookSubject({ type: 'payment_intent.succeeded' }), react: React.createElement(AdminWebhookErrorEmail, { eventId: 'evt_test_123', type: 'payment_intent.succeeded', registryId: rid, errorMessage: 'Voorbeeldfoutmelding\nStacktrace…' }), tags: [{ name: 'environment', value: isDev ? 'dev' : 'prod' }] });
        break;
      }
      case 'admin.new_signup': {
        const dest = isDev ? (process.env.RESEND_DEV_TO || fallbackTo) : (overrideTo || process.env.ADMIN_EMAIL || fallbackTo);
        const createdAt = new Date().toISOString();
        await resend.emails.send({ from: 'Trouly <no-reply@trouly.nl>', to: dest, subject: adminSignupSubject({ coupleNames }), react: React.createElement(AdminNewSignupEmail, { coupleNames, email: overrideTo || 'demo@trouly.nl', createdAt }), tags: [{ name: 'environment', value: isDev ? 'dev' : 'prod' }] });
        break;
      }
      case 'admin.test': {
        const dest = isDev ? (process.env.RESEND_DEV_TO || fallbackTo) : (overrideTo || process.env.ADMIN_EMAIL || fallbackTo);
        await resend.emails.send({ from: 'Trouly <no-reply@trouly.nl>', to: dest, subject: adminTestSubject(), react: React.createElement(AdminTestEmail, { note: 'Voorbeeldnotitie' }), tags: [{ name: 'environment', value: isDev ? 'dev' : 'prod' }] });
        break;
      }
      case 'couple.contribution':
      default: {
        // Try to resolve other contributors from the last payment on this registry (if provided)
        let otherContributors: string | null = null;
        try {
          if (rid) {
            type Row = { metadata: Record<string, Json> | null };
            const { data: last } = await admin
              .from('payments')
              .select('metadata')
              .eq('registry_id', rid)
              .order('created_at', { ascending: false })
              .limit(1)
              .maybeSingle();
            const meta = last?.metadata as Record<string, Json> | undefined;
            const oc = meta && typeof meta.other_contributors === 'string' ? (meta.other_contributors as string) : null;
            otherContributors = oc || null;
          }
        } catch {}
        await sendContributionReceivedEmail({ to: to || 'dev@trouly.nl', coupleNames, contributorNames, amount, paymentMethod, message, fee, total, giftTitle, otherContributors });
        break;
      }
    }

    return NextResponse.json({ ok: true, sent: true });
  } catch (e: unknown) {
    console.error('email-test send error', e);
    const message = e instanceof Error ? e.message : 'unexpected_error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
