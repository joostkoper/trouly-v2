import { NextResponse } from 'next/server';
import { getStripe } from '@/lib/stripe';
import { createClient } from '@supabase/supabase-js';
import { sendContributionReceivedEmail, sendGuestContributionConfirmationEmail } from '@/lib/email';
import { finalizeSucceededGiftPayment, sanitizeStripeMetadata } from '@/lib/payment-records';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const { paymentIntentId } = await req.json();
    if (!paymentIntentId || typeof paymentIntentId !== 'string') {
      return NextResponse.json({ error: 'missing_payment_intent_id' }, { status: 400 });
    }

    const stripe = getStripe();
    const pi = await stripe.paymentIntents.retrieve(paymentIntentId);

    if (pi.status !== 'succeeded') {
      return NextResponse.json({ ok: false, status: pi.status });
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL as string;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY as string;
    const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });

    const metadata = sanitizeStripeMetadata(pi.metadata);
    const registryId = metadata.registry_id ?? '';
    if (!registryId) {
      return NextResponse.json({ error: 'missing_registry_id' }, { status: 400 });
    }
    const finalized = await finalizeSucceededGiftPayment({
      admin,
      stripe,
      paymentIntent: pi,
      metadata,
    });

    const { giftId, baseAmountCents, guestEmail, totalCents, netCents } = finalized;

    // Dev fallback: also send couple notification on finalize in non-production
    try {
      // Only run this notification fallback when running locally.
      // On Vercel (preview/production) the webhook handles notifications.
      const isLocalDev = !process.env.VERCEL && (process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test');
      if (isLocalDev) {
        const payloadFilter: Record<string, unknown> = { data: { object: { id: pi.id } } };
        try {
          const { data: existingEvt } = await admin
            .from('stripe_webhook_events')
            .select('id')
            .eq('type', 'payment_intent.succeeded')
            .contains('payload', payloadFilter)
            .limit(1)
            .maybeSingle();
          if (existingEvt?.id) {
            return NextResponse.json({ ok: true, baseAmountCents, guestEmail, giftId, totalCents, netCents });
          }
        } catch {}

        interface RegistryNamesRow { partner1_name: string | null; partner2_name: string | null }
        const { data: regNames } = await admin
          .from('registries')
          .select('partner1_name, partner2_name')
          .eq('id', registryId)
          .single<RegistryNamesRow>();
        const coupleNames = regNames
          ? `${regNames.partner1_name || ''} & ${regNames.partner2_name || ''}`.replace(/\s*&\s*&?\s*$/, '').trim() || 'Jullie'
          : 'Jullie';

        const { data: members } = await admin
          .from('registry_members')
          .select('user_id, role')
          .eq('registry_id', registryId)
          .in('role', ['owner', 'editor']);

        const userIdPromises = Array.isArray(members)
          ? members
              .map((member) => (typeof member === 'object' && member && 'user_id' in member ? (member as { user_id: string | null }).user_id : null))
              .filter((id): id is string => typeof id === 'string' && id.length > 0)
              .map(async (uid) => {
                try {
                  const { data } = await admin.auth.admin.getUserById(uid)
                  const user = data?.user
                  if (!user) return null
                  const prefs = (user.user_metadata?.notificationPreferences ?? {}) as { giftUpdates?: boolean }
                  if (prefs && prefs.giftUpdates === false) return null
                  return user.email?.trim() || null
                } catch {
                  return null
                }
              })
          : [];

        const resolvedEmails = (await Promise.all(userIdPromises)).filter((email): email is string => Boolean(email))

        const paymentMethodLabel = finalized.paymentMethodLabel
        const contributorNames = finalized.contributorNames
        const baseAmount = finalized.baseAmount

        interface GiftDetailsRow { title: string | null; image_url: string | null }
        let giftTitle: string | null = null
        let giftImageUrl: string | null = null
        if (giftId) {
          try {
            const { data: giftRow } = await admin
              .from('gifts')
              .select('title, image_url')
              .eq('id', giftId)
              .single<GiftDetailsRow>()
            giftTitle = giftRow?.title ?? null
            giftImageUrl = giftRow?.image_url ?? null
          } catch {}
        }

        const serviceFeeTotal = Math.max(finalized.amount - baseAmount, 0);
        await sendContributionReceivedEmail({
          to: resolvedEmails.length > 0 ? resolvedEmails : 'dev@trouly.nl',
          coupleNames,
          contributorNames,
          amount: baseAmount,
          paymentMethod: paymentMethodLabel,
          message: metadata.message ?? '',
          fee: serviceFeeTotal,
          total: finalized.amount,
          giftTitle,
          otherContributors: finalized.otherContributors,
        })

        if (guestEmail) {
          const receiptLink = finalized.receiptUrl ?? undefined;
          await sendGuestContributionConfirmationEmail({
            to: guestEmail,
            registryNames: coupleNames,
            contributorName: contributorNames,
            amount: finalized.amount,
            paymentMethod: paymentMethodLabel,
            giftTitle,
            giftImageUrl,
            message: metadata.message ?? '',
            receiptUrl: receiptLink,
          })
        }
      }
    } catch (error) {
      console.error('finalize dev notify error', error);
    }
    return NextResponse.json({ ok: true, baseAmountCents, guestEmail, giftId, totalCents, netCents });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'server_error';
    console.error('finalize error', err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
