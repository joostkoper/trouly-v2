import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import React from 'react';
import { render as renderEmail } from '@react-email/render';
import type { Json } from '@/types';

import ContributionReceivedEmail, { subject as coupleContributionSubject } from '@/emails/contribution-received';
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

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Body = {
  registryId?: string | null;
  paymentId?: string | null;
  template?: string | null;
};

export async function POST(req: Request) {
  try {
    if (process.env.NODE_ENV === 'production') {
      return NextResponse.json({ error: 'Not available in production' }, { status: 403 });
    }
    const { registryId, paymentId, template } = (await req.json()) as Body;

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

    // Couple names
    const { data: reg } = await admin
      .from('registries')
      .select('partner1_name, partner2_name')
      .eq('id', rid)
      .single();
    const coupleNames = reg ? `${reg.partner1_name || ''} & ${reg.partner2_name || ''}`.replace(/\s*&\s*&?\s*$/, '').trim() : 'Jullie';

    // Payment context
    let contributorNames = 'Anoniem';
    let amount = 42.0;
    let paymentMethod = 'via iDEAL';
    let message = '';
    let fee = 0;
    let total = amount;
    let giftTitle: string | null = null;
    let giftImageUrl: string | null = null;
    let guestEmail: string | null = null;
    let otherContributors: string | null = null;
    if (paymentId) {
      type PaymentRow = {
        id: string;
        registry_id: string;
        gift_id: string | null;
        amount: number | string | null;
        base_amount: number | null;
        fee_amount: number | null;
        guest_name: string | null;
        guest_email: string | null;
        message: string | null;
        payment_method: string | null;
        metadata: Record<string, Json> | null;
        created_at: string;
      };
      const { data: row } = await admin
        .from('payments')
        .select('id, registry_id, gift_id, amount, base_amount, fee_amount, guest_name, guest_email, message, payment_method, metadata, created_at')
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
        if (r.metadata && typeof (r.metadata as Record<string, Json>).other_contributors === 'string') {
          otherContributors = ((r.metadata as Record<string, Json>).other_contributors as string) || null;
        }
        paymentMethod = pm === 'ideal' ? 'via iDEAL' : pm === 'bancontact' ? 'via Bancontact' : pm === 'card' ? 'via Creditcard' : 'via Stripe';
        guestEmail = (r.guest_email || '').trim() || null;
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

    const kind = (template || 'couple.contribution').toLowerCase();
    let toDisplay: string | string[] = '';
    let subj = '';
    let html = '';
    const toHtml = async (el: React.ReactElement): Promise<string> => {
      try {
        const r = renderEmail(el);
        const out = (typeof (r as unknown as Promise<string>)?.then === 'function') ? await (r as unknown as Promise<string>) : r;
        return typeof out === 'string' ? out : String(out);
      } catch {
        return '<div>Kon voorbeeld niet renderen</div>';
      }
    };

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://trouly.nl';
    const dashUrl = `${appUrl}/dashboard`;
    const verifyUrl = `${appUrl}/inloggen/verify?token=demo`;
    const resetUrl = `${appUrl}/wachtwoord-vergeten/reset?token=demo`;

    switch (kind) {
      case 'guest.confirmation': {
        toDisplay = guestEmail || '(guest email)';
        subj = guestConfirmSubject({ registryNames: coupleNames, amount });
        html = await toHtml(React.createElement(GuestContributionConfirmationEmail, { registryNames: coupleNames, contributorName: contributorNames, amount, paymentMethod, giftTitle, giftImageUrl, message }));
        break;
      }
      case 'guest.failed': {
        toDisplay = guestEmail || '(guest email)';
        subj = guestFailedSubject({ registryNames: coupleNames });
        html = await toHtml(React.createElement(GuestPaymentFailedEmail, { registryNames: coupleNames, contributorName: contributorNames, amount, paymentMethod, retryUrl: appUrl }));
        break;
      }
      case 'guest.refund': {
        toDisplay = guestEmail || '(guest email)';
        subj = guestRefundSubject({ amount });
        html = await toHtml(React.createElement(GuestRefundEmail, { registryNames: coupleNames, contributorName: contributorNames, amount, refundReason: 'Terugbetaling op verzoek', giftTitle }));
        break;
      }
      case 'couple.welcome': {
        toDisplay = '(owners/editors)';
        subj = coupleWelcomeSubject({ coupleNames });
        html = await toHtml(React.createElement(CoupleWelcomeEmail, { coupleNames, dashboardUrl: dashUrl }));
        break;
      }
      case 'couple.verify': {
        toDisplay = '(account e‑mail)';
        subj = coupleVerifySubject();
        html = await toHtml(React.createElement(CoupleVerifyEmail, { coupleNames, verifyUrl }));
        break;
      }
      case 'couple.contribution': {
        toDisplay = '(owners/editors)';
        subj = coupleContributionSubject({ contributorNames, amount });
        html = await toHtml(React.createElement(ContributionReceivedEmail, { coupleNames, contributorNames, amount, paymentMethod, message, fee, total, giftTitle, otherContributors }));
        break;
      }
      case 'couple.digest': {
        // build small sample digest
        type DigestRow = {
          guest_name: string | null;
          amount: number | string | null;
          base_amount: number | null;
          metadata: Record<string, Json> | null;
          payment_method: string | null;
          created_at: string;
        };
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
        toDisplay = '(owners/editors)';
        subj = coupleDigestSubject({ periodLabel: 'Vandaag' });
        html = await toHtml(React.createElement(CoupleDigestEmail, { coupleNames, periodLabel: 'Vandaag', items, total: totalDigest, dashboardUrl: dashUrl }));
        break;
      }
      case 'couple.activation': {
        toDisplay = '(owners/editors)';
        subj = coupleActivationSubject({ amount: 59 });
        html = await toHtml(React.createElement(CoupleActivationConfirmedEmail, { coupleNames, amount: 59, dashboardUrl: dashUrl }));
        break;
      }
      case 'couple.payout': {
        toDisplay = '(owners/editors)';
        subj = couplePayoutSubject({ amount });
        html = await toHtml(React.createElement(CouplePayoutConfirmedEmail, { coupleNames, amount, arrivalEstimate: 'binnen 1–2 werkdagen', periodLabel: 'Afgelopen 7 dagen' }));
        break;
      }
      case 'couple.reset': {
        toDisplay = '(account e‑mail)';
        subj = coupleResetSubject();
        html = await toHtml(React.createElement(CouplePasswordResetEmail, { resetUrl }));
        break;
      }
      case 'couple.security': {
        toDisplay = '(account e‑mail)';
        subj = coupleSecuritySubject({ title: 'E‑mailadres gewijzigd' });
        html = await toHtml(React.createElement(CoupleSecurityNoticeEmail, { title: 'E‑mailadres gewijzigd', message: 'Het e‑mailadres van jullie account is recent gewijzigd. Als dit niet door jullie is gedaan, wijzig dan direct het wachtwoord en neem contact met ons op.', dashboardUrl: `${appUrl}/account` }));
        break;
      }
      case 'admin.webhook_error': {
        toDisplay = '(support/admin)';
        subj = adminWebhookSubject({ type: 'payment_intent.succeeded' });
        html = await toHtml(React.createElement(AdminWebhookErrorEmail, { eventId: 'evt_test_123', type: 'payment_intent.succeeded', registryId: rid, errorMessage: 'Voorbeeldfoutmelding\nStacktrace…' }));
        break;
      }
      case 'admin.new_signup': {
        toDisplay = '(support/admin)';
        subj = adminSignupSubject({ coupleNames });
        html = await toHtml(React.createElement(AdminNewSignupEmail, { coupleNames, email: 'demo@trouly.nl', createdAt: new Date().toISOString() }));
        break;
      }
      case 'admin.test': {
        toDisplay = '(support/admin)';
        subj = adminTestSubject();
        html = await toHtml(React.createElement(AdminTestEmail, { note: 'Voorbeeldnotitie' }));
        break;
      }
      default: {
        return NextResponse.json({ error: 'unknown_template' }, { status: 400 });
      }
    }

    return NextResponse.json({ ok: true, subject: subj, to: toDisplay, html });
  } catch (e: unknown) {
    console.error('email-test preview error', e);
    const message = e instanceof Error ? e.message : 'unexpected_error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
