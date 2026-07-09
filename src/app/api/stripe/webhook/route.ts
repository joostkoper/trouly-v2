import { NextResponse } from 'next/server'
import Stripe from 'stripe'
import { getStripe } from '@/lib/stripe'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { sendContributionReceivedEmail, sendGuestContributionConfirmationEmail, sendGuestPaymentFailedEmail, sendCoupleActivationConfirmedEmail, sendGuestRefundEmail } from '@/lib/email'
import { finalizeSucceededGiftPayment, sanitizeStripeMetadata } from '@/lib/payment-records'

type MetadataMap = Stripe.Metadata;
type RefundPaymentRow = {
  id: string
  registry_id: string
  gift_id: string | null
  guest_email: string | null
  guest_name: string | null
  amount: number | null
  metadata: Record<string, unknown> | null
}
type WebhookDatabase = {
  public: {
    Tables: {
      stripe_webhook_events: {
        Row: {
          id: string;
          type: string;
          account: string | null;
          payload: Record<string, unknown>;
          received_at: string;
          processed_at: string | null;
          registry_id: string | null;
        };
        Insert: {
          id: string;
          type: string;
          account?: string | null;
          payload: Record<string, unknown>;
          received_at?: string;
          processed_at?: string | null;
          registry_id?: string | null;
        };
        Update: {
          processed_at?: string | null;
          registry_id?: string | null;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      consume_activation_discount_for_event: {
        Args: {
          p_event_id: string;
          p_code: string;
          p_registry_id: string;
        };
        Returns: boolean;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
type WebhookEventClient = SupabaseClient<WebhookDatabase>;

const parseInteger = (value: string | null | undefined): number => {
  if (value == null || value === '') return 0;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const parseFloatString = (value: string | null | undefined): number | null => {
  if (value == null || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const resolvePaymentMethodName = (code: string | null | undefined): string | null => {
  switch ((code ?? '').toLowerCase()) {
    case 'ideal':
      return 'iDEAL';
    case 'bancontact':
      return 'Bancontact';
    case 'card':
      return 'Creditcard';
    default:
      return code ?? null;
  }
};

async function storeWebhookEvent(
  admin: WebhookEventClient,
  event: Stripe.Event,
  connectAccount: string | null
): Promise<'new' | 'pending_duplicate' | 'processed_duplicate'> {
  const { error: insertError } = await admin
    .from('stripe_webhook_events')
    .insert({ id: event.id, type: event.type, account: connectAccount, payload: event as unknown as Record<string, unknown> });

  if (!insertError) return 'new';

  if (insertError.code !== '23505') {
    throw new Error(`Failed to store webhook event: ${insertError.message}`);
  }

  const { data, error: lookupError } = await admin
    .from('stripe_webhook_events')
    .select('processed_at')
    .eq('id', event.id)
    .maybeSingle<{ processed_at: string | null }>();

  if (lookupError) {
    throw new Error(`Failed to inspect duplicate webhook event: ${lookupError.message}`);
  }

  return data?.processed_at ? 'processed_duplicate' : 'pending_duplicate';
}

async function claimWebhookEvent(
  admin: WebhookEventClient,
  eventId: string,
  registryId: string
): Promise<boolean> {
  const { data, error } = await admin
    .from('stripe_webhook_events')
    .update({ processed_at: new Date().toISOString(), registry_id: registryId })
    .eq('id', eventId)
    .is('processed_at', null)
    .select('id')
    .maybeSingle<{ id: string }>();

  if (error) {
    throw new Error(`Failed to claim webhook event: ${error.message}`);
  }

  return Boolean(data?.id);
}

async function consumeActivationDiscountForEvent(
  admin: WebhookEventClient,
  eventId: string,
  code: string,
  registryId: string
) {
  if (!code) return;

  const { error } = await admin.rpc('consume_activation_discount_for_event', {
    p_event_id: eventId,
    p_code: code,
    p_registry_id: registryId,
  });

  if (error) {
    throw new Error(`activation discount usage update failed: ${error.message}`);
  }
}

async function releaseGiftPaymentReservation(
  admin: SupabaseClient,
  metadata: MetadataMap,
  paymentIntentId: string
) {
  const reservationId = metadata.gift_payment_reservation_id;
  if (!reservationId) return;

  const { error } = await admin.rpc('release_gift_payment_reservation', {
    p_reservation_id: reservationId,
    p_payment_intent_id: paymentIntentId,
  });

  if (error) {
    throw new Error(`payment reservation release failed: ${error.message}`);
  }
}

async function releaseActivationDiscountReservation(admin: SupabaseClient, metadata: MetadataMap, paymentIntentId: string) {
  const reservationId = metadata.discount_reservation_id;
  if (!reservationId) return;
  if (reservationId.includes(':')) return;

  const { error } = await admin.rpc('release_activation_discount_reservation', {
    p_reservation_id: reservationId,
    p_payment_intent_id: paymentIntentId,
  });

  if (error) {
    throw new Error(`activation discount reservation release failed: ${error.message}`);
  }
}

async function completeActivationDiscountReservation(
  admin: SupabaseClient,
  metadata: MetadataMap,
  paymentIntentId: string
) {
  const reservationId = metadata.discount_reservation_id;
  if (!reservationId) return;

  const { data, error } = await admin.rpc('complete_activation_discount_reservation', {
    p_reservation_id: reservationId,
    p_payment_intent_id: paymentIntentId,
  });

  if (error) {
    throw new Error(`activation discount reservation completion failed: ${error.message}`);
  }

  if (data !== true) {
    throw new Error('activation discount reservation was not completed');
  }
}

export const runtime = 'nodejs'

// Ensure Next provides raw body
export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  const stripe = getStripe()
  const sig = req.headers.get('stripe-signature')
  const connectAccount = req.headers.get('stripe-account') || null
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET

  let event: Stripe.Event
  try {
    const raw = await req.text()
    if (!sig || !webhookSecret) throw new Error('Missing webhook signature or secret')
    event = stripe.webhooks.constructEvent(raw, sig, webhookSecret)
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'unknown error'
    console.error('Webhook signature verification failed', message)
    return new NextResponse('Invalid sig', { status: 400 })
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL as string
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY as string
  const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } })

  try {
    const eventState = await storeWebhookEvent(admin as unknown as WebhookEventClient, event, connectAccount);
    if (eventState === 'processed_duplicate') {
      return NextResponse.json({ received: true, duplicate: true });
    }
  } catch (storeError) {
    console.error('Webhook event store error', storeError);
    return new NextResponse('Webhook event store error', { status: 500 });
  }

  try {
    switch (event.type) {
      case 'payment_intent.succeeded': {
        const pi = event.data.object as Stripe.PaymentIntent
        const metadata = sanitizeStripeMetadata(pi.metadata)
        // Support both snake_case and camelCase metadata
        const registryId = (metadata.registry_id as string | undefined) || (metadata.registryId as string | undefined) || ''
        const isActivation = String((metadata.activation as unknown) || '').toLowerCase() === 'true' || String((metadata.purpose as unknown) || '').toLowerCase() === 'activation'
        if (!registryId) {
          break
        }

        // Handle one-time activation purchase separately
        if (isActivation) {
          const activatedAt = new Date(event.created * 1000).toISOString()
          const code = ((metadata.discount_code as string) || '').toUpperCase();
          if (metadata.discount_reservation_id) {
            await completeActivationDiscountReservation(admin, metadata, pi.id)
          } else {
            await consumeActivationDiscountForEvent(admin as unknown as WebhookEventClient, event.id, code, registryId)
          }

          const { data: activatedRegistry, error: activationError } = await admin
            .from('registries')
            .update({ activation_paid_at: activatedAt })
            .eq('id', registryId)
            .select('id')
            .maybeSingle<{ id: string }>()
          if (activationError) {
            throw new Error(`failed to set activation_paid_at: ${activationError.message}`)
          }
          if (!activatedRegistry?.id) {
            throw new Error(`failed to set activation_paid_at: registry ${registryId} was not found`)
          }

          const claimed = await claimWebhookEvent(admin as unknown as WebhookEventClient, event.id, registryId)
          if (!claimed) break

          // Notify owners/editors
          try {
            interface RegRow { partner1_name: string | null; partner2_name: string | null }
            const { data: reg } = await admin
              .from('registries')
              .select('partner1_name, partner2_name')
              .eq('id', registryId)
              .single<RegRow>()
            const coupleNames = reg ? `${reg.partner1_name || ''} & ${reg.partner2_name || ''}`.replace(/\s*&\s*&?\s*$/, '').trim() : 'Jullie'

            interface MemberRow { user_id: string | null; role: string | null }
            const { data: members } = await admin
              .from('registry_members')
              .select('user_id, role')
              .eq('registry_id', registryId)
              .in('role', ['owner', 'editor'])
              .returns<MemberRow[]>()
            const userIds = (members ?? []).map(m => m?.user_id).filter((id): id is string => typeof id === 'string' && id.length > 0)
            const emails: string[] = []
            for (const uid of userIds) {
              try {
                const { data } = await admin.auth.admin.getUserById(uid)
                const email = data?.user?.email?.trim()
                if (email) emails.push(email)
              } catch {}
            }
            if (emails.length > 0) {
              const paidAmount = typeof pi.amount === 'number' ? (pi.amount / 100) : 59;
              await sendCoupleActivationConfirmedEmail({ to: emails, coupleNames, amount: paidAmount, dashboardUrl: `${process.env.NEXT_PUBLIC_APP_URL || 'https://trouly.nl'}/dashboard` })
              }
          } catch (notifyErr) {
            console.error('activation notify error', notifyErr)
          }
          break
        }

        const finalized = await finalizeSucceededGiftPayment({
          admin,
          stripe,
          paymentIntent: pi,
          metadata,
          connectedAccountId: connectAccount,
        })
        const giftId = finalized.giftId

        const claimed = await claimWebhookEvent(admin as unknown as WebhookEventClient, event.id, registryId)

        try {
          if (claimed && registryId) {
            interface RegistryNamesRow { partner1_name: string | null; partner2_name: string | null }
            const { data: regRow } = await admin
              .from('registries')
              .select('partner1_name, partner2_name')
              .eq('id', registryId)
              .single<RegistryNamesRow>()
            const coupleNames = regRow
              ? `${regRow.partner1_name || ''} & ${regRow.partner2_name || ''}`.replace(/\s*&\s*&?\s*$/, '').trim() || 'Jullie'
              : 'Jullie'

            interface RegistryMemberRow { user_id: string | null; role: string | null }
            const { data: members } = await admin
              .from('registry_members')
              .select('user_id, role')
              .eq('registry_id', registryId)
              .in('role', ['owner', 'editor'])
              .returns<RegistryMemberRow[]>()

            const userIds = (members ?? [])
              .map((member) => member?.user_id)
              .filter((id): id is string => typeof id === 'string' && id.length > 0)

            const emails: string[] = []
            for (const uid of userIds) {
              try {
                const { data } = await admin.auth.admin.getUserById(uid)
                const user = data?.user
                if (!user) continue
                const prefs = (user.user_metadata?.notificationPreferences ?? {}) as { giftUpdates?: boolean }
                if (prefs && prefs.giftUpdates === false) continue
                const email = user.email?.trim()
                if (email) emails.push(email)
              } catch {}
            }

            const contributorNames = finalized.contributorNames
            const baseAmount = finalized.baseAmount
            const totalPaid = finalized.totalPaid
            const paymentMethodLabel = finalized.paymentMethodLabel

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

            if (emails.length > 0) {
              const serviceFeeTotal = Math.max(totalPaid - baseAmount, 0);
              await sendContributionReceivedEmail({
                to: emails,
                coupleNames,
                contributorNames,
                amount: baseAmount,
                paymentMethod: paymentMethodLabel,
                message: finalized.message,
                fee: serviceFeeTotal,
                total: totalPaid,
                giftTitle,
                otherContributors: finalized.otherContributors,
              })
            }

            const guestEmail = (finalized.guestEmail ?? '').trim()
            if (guestEmail) {
              const receiptLink = finalized.receiptUrl

              await sendGuestContributionConfirmationEmail({
                to: guestEmail,
                registryNames: coupleNames,
                contributorName: contributorNames,
                amount: totalPaid,
                paymentMethod: paymentMethodLabel,
                giftTitle,
                giftImageUrl,
                message: finalized.message,
                receiptUrl: receiptLink,
              })
            }
          }
        } catch (notifyError) {
          console.error('notify couple email error', notifyError)
        }
        break
      }
      case 'payment_intent.payment_failed': {
        const pi = event.data.object as Stripe.PaymentIntent
        const metadata = sanitizeStripeMetadata(pi.metadata)
        const registryId = metadata.registry_id ?? ''
        if (!registryId) {
          break
        }

        const giftId = metadata.gift_id ?? null
        const amount = (typeof pi.amount === 'number' ? pi.amount : parseInteger(String(pi.amount ?? 0))) / 100
        const feeAmount = parseInteger(metadata.application_fee_amount_cents) / 100
        const currency = (pi.currency ?? 'eur').toString()
        const mode = metadata.service_fee_mode === 'owner_pays' ? 'owner_pays' : 'guest_pays'
        const platformFeePercent = parseFloatString(metadata.platform_fee_percent)
        const paymentMethodType = pi.last_payment_error?.payment_method?.type ?? metadata.payment_method ?? metadata.payment_method_type ?? null
        const destinationAccountId = pi.transfer_data?.destination ?? null

        const metadataPayload: Record<string, unknown> = {
          ...metadata,
          last_payment_error_code: pi.last_payment_error?.code ?? null,
          last_payment_error_message: pi.last_payment_error?.message ?? null,
        }

        const { error: failedUpsertError } = await admin
          .from('payments')
          .upsert({
            payment_intent_id: pi.id,
            registry_id: registryId,
            gift_id: giftId || null,
            currency,
            amount,
            base_amount: parseInteger(metadata.base_amount_cents) > 0 ? parseInteger(metadata.base_amount_cents) / 100 : null,
            fee_amount: feeAmount,
            net_amount: 0,
            stripe_fee_amount: 0,
            stripe_fee_fixed_amount: 0,
            stripe_fee_percent: null,
            stripe_fee_percent_amount: 0,
            service_fee_mode: mode,
            platform_fee_percent: platformFeePercent,
            charge_id: null,
            application_fee_id: null,
            transfer_id: null,
            balance_transaction_id: null,
            transfer_group: null,
            destination_account_id: destinationAccountId,
            status: 'payment_failed',
            guest_name: metadata.guest_name ?? null,
            guest_email: metadata.guest_email ?? null,
            message: metadata.message ?? null,
            metadata: metadataPayload,
            payment_method: paymentMethodType ?? null,
          }, { onConflict: 'payment_intent_id', ignoreDuplicates: true })

        if (failedUpsertError) {
          throw new Error(`Failed to upsert failed payment record: ${failedUpsertError.message}`)
        }

        const claimed = await claimWebhookEvent(admin as unknown as WebhookEventClient, event.id, registryId)

        if (claimed) {
          const guestEmail = (metadata.guest_email ?? '').trim()
          if (guestEmail) {
            try {
              interface RegistryRow { partner1_name: string | null; partner2_name: string | null; slug: string | null }
              const { data: regRow } = await admin
                .from('registries')
                .select('partner1_name, partner2_name, slug')
                .eq('id', registryId)
                .single<RegistryRow>()
              const coupleNames = regRow
                ? `${regRow.partner1_name || ''} & ${regRow.partner2_name || ''}`.replace(/\s*&\s*&?\s*$/, '').trim() || 'het bruidspaar'
                : 'het bruidspaar'

              interface GiftShortRow { short_id: string | null }
              let giftShortId: string | null = null
              if (giftId) {
                try {
                  const { data: giftRow } = await admin
                    .from('gifts')
                    .select('short_id')
                    .eq('id', giftId)
                    .single<GiftShortRow>()
                  giftShortId = giftRow?.short_id ?? null
                } catch {}
              }

              const paymentMethodName = resolvePaymentMethodName(paymentMethodType)
              const baseAppUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://trouly.nl'
              const normalizedBaseUrl = baseAppUrl.endsWith('/') ? baseAppUrl.slice(0, -1) : baseAppUrl
              let retryUrl: string | null = null
              if (regRow?.slug) {
                const giftSegment = giftShortId
                  ? `/cadeaulijst/cadeau/${giftShortId}`
                  : giftId
                    ? `/cadeaulijst/cadeau/${giftId}`
                    : '/cadeaulijst'
                retryUrl = `${normalizedBaseUrl}/${regRow.slug}${giftSegment}`
              }

              await sendGuestPaymentFailedEmail({
                to: guestEmail,
                registryNames: coupleNames,
                contributorName: (metadata.guest_name ?? '').trim() || undefined,
                amount,
                paymentMethod: paymentMethodName || undefined,
                retryUrl,
              })
            } catch (notifyError) {
              console.error('Failed to send guest payment failed email', notifyError)
            }
          }
        }
        break
      }
      case 'payment_intent.canceled': {
        const pi = event.data.object as Stripe.PaymentIntent
        const metadata = sanitizeStripeMetadata(pi.metadata)
        const registryId = metadata.registry_id ?? ''
        if (!registryId) {
          break
        }

        await releaseActivationDiscountReservation(admin, metadata, pi.id)
        await releaseGiftPaymentReservation(admin, metadata, pi.id)

        const metadataPayload: Record<string, unknown> = {
          ...metadata,
          cancellation_reason: pi.cancellation_reason ?? null,
          canceled_at: typeof pi.canceled_at === 'number' ? new Date(pi.canceled_at * 1000).toISOString() : null,
        }

        const { error: canceledUpsertError } = await admin
          .from('payments')
          .upsert({
            payment_intent_id: pi.id,
            registry_id: registryId,
            gift_id: metadata.gift_id || null,
            currency: (pi.currency ?? 'eur').toString(),
            amount: (typeof pi.amount === 'number' ? pi.amount : parseInteger(String(pi.amount ?? 0))) / 100,
            base_amount: parseInteger(metadata.base_amount_cents) > 0 ? parseInteger(metadata.base_amount_cents) / 100 : null,
            fee_amount: parseInteger(metadata.application_fee_amount_cents) / 100,
            net_amount: 0,
            stripe_fee_amount: 0,
            stripe_fee_fixed_amount: 0,
            stripe_fee_percent: null,
            stripe_fee_percent_amount: 0,
            service_fee_mode: metadata.service_fee_mode === 'owner_pays' ? 'owner_pays' : 'guest_pays',
            platform_fee_percent: parseFloatString(metadata.platform_fee_percent),
            charge_id: null,
            application_fee_id: null,
            transfer_id: null,
            balance_transaction_id: null,
            transfer_group: null,
            destination_account_id: pi.transfer_data?.destination ?? null,
            status: 'canceled',
            guest_name: metadata.guest_name ?? null,
            guest_email: metadata.guest_email ?? null,
            message: metadata.message ?? null,
            metadata: metadataPayload,
            payment_method: metadata.payment_method_type ?? metadata.payment_method ?? null,
          }, { onConflict: 'payment_intent_id', ignoreDuplicates: true })

        if (canceledUpsertError) {
          throw new Error(`Failed to upsert canceled payment record: ${canceledUpsertError.message}`)
        }

        await claimWebhookEvent(admin as unknown as WebhookEventClient, event.id, registryId)
        break
      }
      case 'charge.refunded': {
        const charge = event.data.object as Stripe.Charge
        const paymentIntentId = typeof charge.payment_intent === 'string' ? charge.payment_intent : charge.payment_intent?.id ?? null
        const chargeId = charge.id

        let paymentRow: RefundPaymentRow | null = null

        if (paymentIntentId) {
          const { data, error } = await admin
            .from('payments')
            .select('id, registry_id, gift_id, guest_email, guest_name, amount, metadata')
            .eq('payment_intent_id', paymentIntentId)
            .maybeSingle<RefundPaymentRow>()
          if (error) {
            throw new Error(`Failed to load refunded payment by payment_intent_id: ${error.message}`)
          }
          paymentRow = data
        }

        if (!paymentRow) {
          const { data, error } = await admin
            .from('payments')
            .select('id, registry_id, gift_id, guest_email, guest_name, amount, metadata')
            .eq('charge_id', chargeId)
            .maybeSingle<RefundPaymentRow>()
          if (error) {
            throw new Error(`Failed to load refunded payment by charge_id: ${error.message}`)
          }
          paymentRow = data
        }

        if (!paymentRow?.registry_id) {
          throw new Error(`Refunded payment not found for charge ${chargeId}`)
        }

        const refundAmount = (typeof charge.amount_refunded === 'number' && charge.amount_refunded > 0)
          ? charge.amount_refunded / 100
          : (typeof paymentRow.amount === 'number' ? paymentRow.amount : 0)
        const isFullyRefunded = charge.refunded === true
        const metadataPayload: Record<string, unknown> = {
          ...(paymentRow.metadata ?? {}),
          refund_charge_id: chargeId,
          refund_amount_cents: charge.amount_refunded ?? null,
          refund_status: isFullyRefunded ? 'refunded' : 'partially_refunded',
          refunded_at: new Date(event.created * 1000).toISOString(),
        }
        const refundUpdate: { status?: 'refunded'; metadata: Record<string, unknown> } = {
          metadata: metadataPayload,
        }
        if (isFullyRefunded) {
          refundUpdate.status = 'refunded'
        }

        const { error: refundUpdateError } = await admin
          .from('payments')
          .update(refundUpdate)
          .eq('id', paymentRow.id)
        if (refundUpdateError) {
          throw new Error(`Failed to update refunded payment record: ${refundUpdateError.message}`)
        }

        const claimed = await claimWebhookEvent(admin as unknown as WebhookEventClient, event.id, paymentRow.registry_id)
        if (claimed && paymentRow.guest_email) {
          try {
            interface RegistryRow { partner1_name: string | null; partner2_name: string | null }
            const { data: regRow } = await admin
              .from('registries')
              .select('partner1_name, partner2_name')
              .eq('id', paymentRow.registry_id)
              .single<RegistryRow>()
            const registryNames = regRow
              ? `${regRow.partner1_name || ''} & ${regRow.partner2_name || ''}`.replace(/\s*&\s*&?\s*$/, '').trim() || 'het bruidspaar'
              : 'het bruidspaar'

            interface GiftTitleRow { title: string | null }
            let giftTitle: string | null = null
            if (paymentRow.gift_id) {
              const { data: giftRow } = await admin
                .from('gifts')
                .select('title')
                .eq('id', paymentRow.gift_id)
                .maybeSingle<GiftTitleRow>()
              giftTitle = giftRow?.title ?? null
            }

            await sendGuestRefundEmail({
              to: paymentRow.guest_email,
              registryNames,
              contributorName: paymentRow.guest_name,
              amount: refundAmount,
              refundReason: null,
              giftTitle,
            })
          } catch (notifyError) {
            console.error('Failed to send guest refund email', notifyError)
          }
        }
        break
      }
      case 'account.updated': {
        const account = event.data.object
        // Attempt to sync back to registries table
        const acctId = account.id as string
        const { data: updatedRegistries, error: accountUpdateError } = await admin
          .from('registries')
          .update({
            stripe_charges_enabled: !!account.charges_enabled,
            stripe_payouts_enabled: !!account.payouts_enabled,
            stripe_details_submitted: !!account.details_submitted,
            stripe_capabilities: account.capabilities || null,
            stripe_requirements: account.requirements || null,
            stripe_onboarded_at: account.details_submitted ? new Date().toISOString() : null,
          })
          .eq('stripe_account_id', acctId)
          .select('id')
          .returns<Array<{ id: string }>>()
        if (accountUpdateError) {
          throw new Error(`Failed to sync Stripe account status: ${accountUpdateError.message}`)
        }
        const registryId = updatedRegistries?.[0]?.id
        if (registryId) {
          await claimWebhookEvent(admin as unknown as WebhookEventClient, event.id, registryId)
        }
        break
      }
      default:
        break
    }
  } catch (err: unknown) {
    console.error('Webhook handler error', event.type, err)
    return new NextResponse('Webhook handler error', { status: 500 })
  }

  return NextResponse.json({ received: true })
}
