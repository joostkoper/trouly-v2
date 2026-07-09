import { NextResponse } from 'next/server';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getStripe } from '@/lib/stripe';
import { cronAuthErrorResponse, isAuthorizedCronRequest } from '@/lib/cron-auth';

export const runtime = 'nodejs';

type ReservationRow = {
  id: string;
  payment_intent_id: string | null;
};

async function cancelIfSafe(paymentIntentId: string): Promise<boolean> {
  const stripe = getStripe();
  const intent = await stripe.paymentIntents.retrieve(paymentIntentId);

  if (intent.status === 'canceled') return true;
  if (intent.status === 'succeeded' || intent.status === 'processing') return false;

  try {
    const canceled = await stripe.paymentIntents.cancel(paymentIntentId);
    return canceled.status === 'canceled';
  } catch {
    const latest = await stripe.paymentIntents.retrieve(paymentIntentId);
    return latest.status === 'canceled';
  }
}

async function releaseGiftReservation(
  admin: SupabaseClient,
  reservation: ReservationRow,
): Promise<'released' | 'skipped' | 'error'> {
  try {
    if (reservation.payment_intent_id && !(await cancelIfSafe(reservation.payment_intent_id))) {
      return 'skipped';
    }

    const { data, error } = await admin.rpc('release_gift_payment_reservation', {
      p_reservation_id: reservation.id,
      p_payment_intent_id: reservation.payment_intent_id,
    });

    if (error) return 'error';
    return data === true ? 'released' : 'skipped';
  } catch {
    return 'error';
  }
}

async function releaseActivationReservation(
  admin: SupabaseClient,
  reservation: ReservationRow,
): Promise<'released' | 'skipped' | 'error'> {
  try {
    if (reservation.payment_intent_id && !(await cancelIfSafe(reservation.payment_intent_id))) {
      return 'skipped';
    }

    const { data, error } = await admin.rpc('release_activation_discount_reservation', {
      p_reservation_id: reservation.id,
      p_payment_intent_id: reservation.payment_intent_id,
    });

    if (error) return 'error';
    return data === true ? 'released' : 'skipped';
  } catch {
    return 'error';
  }
}

export async function GET(req: Request) {
  if (!isAuthorizedCronRequest(req)) {
    return cronAuthErrorResponse();
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL as string | undefined;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY as string | undefined;
  if (!supabaseUrl || !serviceRoleKey) {
    return NextResponse.json({ error: 'Server misconfigured' }, { status: 500 });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });
  const nowIso = new Date().toISOString();
  const result = {
    gift: { released: 0, skipped: 0, errors: 0 },
    activationDiscount: { released: 0, skipped: 0, errors: 0 },
  };

  const { data: giftRows, error: giftError } = await admin
    .from('gift_payment_reservations')
    .select('id, payment_intent_id')
    .eq('status', 'reserved')
    .lt('expires_at', nowIso)
    .order('expires_at', { ascending: true })
    .limit(50)
    .returns<ReservationRow[]>();

  if (giftError) {
    return NextResponse.json({ error: 'Gift reservation lookup failed' }, { status: 500 });
  }

  for (const reservation of giftRows ?? []) {
    const status = await releaseGiftReservation(admin, reservation);
    if (status === 'released') result.gift.released += 1;
    else if (status === 'skipped') result.gift.skipped += 1;
    else result.gift.errors += 1;
  }

  const { data: activationRows, error: activationError } = await admin
    .from('activation_discount_reservations')
    .select('id, payment_intent_id')
    .eq('status', 'reserved')
    .lt('expires_at', nowIso)
    .order('expires_at', { ascending: true })
    .limit(50)
    .returns<ReservationRow[]>();

  if (activationError) {
    return NextResponse.json({ error: 'Activation reservation lookup failed' }, { status: 500 });
  }

  for (const reservation of activationRows ?? []) {
    const status = await releaseActivationReservation(admin, reservation);
    if (status === 'released') result.activationDiscount.released += 1;
    else if (status === 'skipped') result.activationDiscount.skipped += 1;
    else result.activationDiscount.errors += 1;
  }

  return NextResponse.json({ ok: true, ...result });
}
