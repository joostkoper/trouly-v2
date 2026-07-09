import type Stripe from 'stripe';
import type { SupabaseClient } from '@supabase/supabase-js';

export type FinalizedGiftPayment = {
  registryId: string;
  giftId: string | null;
  guestEmail: string | null;
  baseAmountCents: number;
  totalCents: number;
  netCents: number;
  amount: number;
  baseAmount: number;
  totalPaid: number;
  paymentMethodCode: string;
  paymentMethodLabel: string;
  contributorNames: string;
  message: string;
  otherContributors: string | null;
  chargeId: string | null;
  receiptUrl: string | null;
};

export const parseInteger = (value: string | null | undefined): number => {
  if (value == null || value === '') return 0;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

export const parseFloatString = (value: string | null | undefined): number | null => {
  if (value == null || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

export const sanitizeStripeMetadata = (metadata: Stripe.Metadata | null | undefined): Stripe.Metadata => metadata ?? {};

export const resolvePaymentMethodLabel = (code: string | null | undefined): string => {
  switch ((code ?? '').toLowerCase()) {
    case 'ideal':
      return 'via iDEAL';
    case 'bancontact':
      return 'via Bancontact';
    case 'card':
      return 'via Creditcard';
    default:
      return 'via Stripe';
  }
};

export const resolvePaymentMethodName = (code: string | null | undefined): string | null => {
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

export async function assertRegistryCanAcceptGuestPayment(
  admin: SupabaseClient,
  registryId: string,
  metadata: Stripe.Metadata,
) {
  const { data, error } = await admin
    .from('registries')
    .select('is_public, activation_paid_at, password_hash, stripe_account_id')
    .eq('id', registryId)
    .single<{
      is_public: boolean | null;
      activation_paid_at: string | null;
      password_hash: string | null;
      stripe_account_id: string | null;
    }>();

  if (error || !data) {
    throw new Error('registry_not_found');
  }

  if (!data.activation_paid_at || data.is_public !== true) {
    throw new Error('registry_not_available_for_payments');
  }

  const access = metadata.registry_access ?? '';
  if (data.password_hash && access !== 'password' && access !== 'owner') {
    throw new Error('registry_password_access_required');
  }

  return data;
}

async function completeGiftPaymentReservation(
  admin: SupabaseClient,
  giftId: string | null,
  metadata: Stripe.Metadata,
  paymentIntentId: string,
) {
  if (!giftId) return;

  const reservationId = metadata.gift_payment_reservation_id;
  if (!reservationId) {
    throw new Error('missing_payment_reservation');
  }

  const { data, error } = await admin.rpc('complete_gift_payment_reservation', {
    p_reservation_id: reservationId,
    p_payment_intent_id: paymentIntentId,
  });

  if (error) {
    throw new Error(`payment_reservation_failed: ${error.message}`);
  }

  if (data !== true) {
    throw new Error('payment_reservation_failed');
  }
}

async function resolveCharge(
  stripe: Stripe,
  paymentIntent: Stripe.PaymentIntent,
  connectedAccountId: string | null,
) {
  const latestChargeId = typeof paymentIntent.latest_charge === 'string' ? paymentIntent.latest_charge : null;
  if (!latestChargeId) return { charge: null as Stripe.Charge | null, latestChargeId: null as string | null };

  try {
    return { charge: await stripe.charges.retrieve(latestChargeId), latestChargeId };
  } catch {
    if (!connectedAccountId) return { charge: null as Stripe.Charge | null, latestChargeId };
    try {
      return { charge: await stripe.charges.retrieve(latestChargeId, { stripeAccount: connectedAccountId }), latestChargeId };
    } catch {
      return { charge: null as Stripe.Charge | null, latestChargeId };
    }
  }
}

async function resolveBalanceTransaction(
  stripe: Stripe,
  balanceTransactionId: string | null,
  connectedAccountId: string | null,
) {
  if (!balanceTransactionId) return null;
  try {
    return await stripe.balanceTransactions.retrieve(balanceTransactionId);
  } catch {
    if (!connectedAccountId) return null;
    try {
      return await stripe.balanceTransactions.retrieve(balanceTransactionId, { stripeAccount: connectedAccountId });
    } catch {
      return null;
    }
  }
}

export async function finalizeSucceededGiftPayment(params: {
  admin: SupabaseClient;
  stripe: Stripe;
  paymentIntent: Stripe.PaymentIntent;
  metadata: Stripe.Metadata;
  connectedAccountId?: string | null;
}): Promise<FinalizedGiftPayment> {
  const { admin, stripe, paymentIntent, metadata } = params;
  const registryId = metadata.registry_id ?? '';
  if (!registryId) throw new Error('missing_registry_id');

  const giftId = metadata.gift_id ?? null;
  const registryAccess = await assertRegistryCanAcceptGuestPayment(admin, registryId, metadata);
  const connectedAccountId = params.connectedAccountId ?? registryAccess.stripe_account_id ?? null;

  const { charge } = await resolveCharge(stripe, paymentIntent, connectedAccountId);
  let chargeId: string | null = null;
  let balanceTransactionId: string | null = null;
  let transferGroup: string | null = null;
  let confirmedPaymentMethod: string | null = null;
  let receiptUrl: string | null = null;

  if (charge) {
    chargeId = charge.id;
    transferGroup = charge.transfer_group ?? null;
    receiptUrl = charge.receipt_url ?? null;
    if (typeof charge.balance_transaction === 'string') {
      balanceTransactionId = charge.balance_transaction;
    } else if (charge.balance_transaction && typeof (charge.balance_transaction as Stripe.BalanceTransaction).id === 'string') {
      balanceTransactionId = (charge.balance_transaction as Stripe.BalanceTransaction).id;
    }
    confirmedPaymentMethod = charge.payment_method_details?.type ?? null;
    if (!confirmedPaymentMethod) {
      if (charge.payment_method_details?.card) confirmedPaymentMethod = 'card';
      else if (charge.payment_method_details?.ideal) confirmedPaymentMethod = 'ideal';
      else if (charge.payment_method_details?.bancontact) confirmedPaymentMethod = 'bancontact';
    }
  }

  const amountTotalCents = typeof paymentIntent.amount === 'number' ? paymentIntent.amount : 0;
  const amount = amountTotalCents / 100;
  const feeAmountCentsMeta = parseInteger(metadata.application_fee_amount_cents);
  const feeAmount = feeAmountCentsMeta / 100;
  const currency = (paymentIntent.currency ?? 'eur').toString();
  const mode = metadata.service_fee_mode === 'owner_pays' ? 'owner_pays' : 'guest_pays';
  const platformFeePercent = parseFloatString(metadata.platform_fee_percent);

  let baseAmountCents = parseInteger(metadata.base_amount_cents);
  if (!baseAmountCents || baseAmountCents <= 0) {
    const toCouple = parseInteger(metadata.amount_to_couple_cents);
    if (toCouple > 0) {
      baseAmountCents = mode === 'guest_pays' ? toCouple : toCouple + feeAmountCentsMeta;
    }
  }

  let destinationAccountId: string | null = connectedAccountId;
  if (paymentIntent.transfer_data?.destination) {
    const dest = paymentIntent.transfer_data.destination;
    destinationAccountId = typeof dest === 'string' ? dest : (dest && typeof dest.id === 'string' ? dest.id : null);
  }

  let stripeFeeCents = 0;
  let stripeFixedFeeCents = 0;
  let stripePercentRate = 0;
  let stripePercentAmountCents = 0;

  const balanceTransaction = await resolveBalanceTransaction(stripe, balanceTransactionId, connectedAccountId);
  if (typeof balanceTransaction?.fee === 'number') {
    stripeFeeCents = balanceTransaction.fee;
  }

  const paymentMethodCode = (metadata.payment_method ?? metadata.payment_method_type ?? confirmedPaymentMethod ?? '').toLowerCase();
  if (paymentMethodCode === 'ideal') {
    stripeFixedFeeCents = 29;
  } else if (paymentMethodCode === 'bancontact' || paymentMethodCode === 'card') {
    stripeFixedFeeCents = 25;
    stripePercentRate = 1.5;
  }

  if (!stripeFeeCents || stripeFeeCents <= 0) {
    const pct = stripePercentRate > 0 ? stripePercentRate / 100 : 0;
    stripePercentAmountCents = pct > 0 ? Math.ceil(amountTotalCents * pct) : 0;
    stripeFeeCents = stripeFixedFeeCents + stripePercentAmountCents;
  }

  if (!stripePercentAmountCents && stripeFeeCents > stripeFixedFeeCents) {
    stripePercentAmountCents = stripeFeeCents - stripeFixedFeeCents;
  }

  const amountToCoupleCents = parseInteger(metadata.amount_to_couple_cents);
  const netCents = amountToCoupleCents > 0 ? amountToCoupleCents : baseAmountCents;
  const netAmount = netCents / 100;
  const metadataPayload: Record<string, unknown> = {
    ...metadata,
    stripe_fee_cents: stripeFeeCents,
    confirmed_payment_method: confirmedPaymentMethod,
  };

  await completeGiftPaymentReservation(admin, giftId, metadata, paymentIntent.id);

  const { error } = await admin
    .from('payments')
    .upsert({
      payment_intent_id: paymentIntent.id,
      registry_id: registryId,
      gift_id: giftId || null,
      currency,
      amount,
      base_amount: baseAmountCents > 0 ? baseAmountCents / 100 : null,
      fee_amount: feeAmount,
      net_amount: netAmount,
      stripe_fee_amount: stripeFeeCents / 100,
      stripe_fee_fixed_amount: stripeFixedFeeCents / 100,
      stripe_fee_percent: stripePercentRate || null,
      stripe_fee_percent_amount: stripePercentAmountCents / 100,
      service_fee_mode: mode,
      platform_fee_percent: platformFeePercent,
      charge_id: chargeId,
      application_fee_id: null,
      transfer_id: null,
      balance_transaction_id: balanceTransactionId,
      transfer_group: transferGroup,
      destination_account_id: destinationAccountId,
      status: 'succeeded',
      guest_name: metadata.guest_name ?? null,
      guest_email: metadata.guest_email ?? null,
      message: metadata.message ?? null,
      metadata: metadataPayload,
      payment_method: confirmedPaymentMethod ?? metadata.payment_method ?? metadata.payment_method_type ?? null,
    }, { onConflict: 'payment_intent_id' });

  if (error) {
    throw new Error(`payment_record_write_failed: ${error.message}`);
  }

  return {
    registryId,
    giftId,
    guestEmail: metadata.guest_email ?? null,
    baseAmountCents,
    totalCents: amountTotalCents,
    netCents,
    amount,
    baseAmount: baseAmountCents > 0 ? baseAmountCents / 100 : amount,
    totalPaid: amount,
    paymentMethodCode,
    paymentMethodLabel: resolvePaymentMethodLabel(paymentMethodCode),
    contributorNames: (metadata.guest_name ?? '').trim() || 'Anoniem',
    message: metadata.message ?? '',
    otherContributors: (metadata.other_contributors ?? '').toString().trim() || null,
    chargeId,
    receiptUrl,
  };
}
