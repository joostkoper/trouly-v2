import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { getStripe } from '@/lib/stripe';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      paymentIntentId?: string | null;
      reservationId?: string | null;
      clientSecret?: string | null;
    };

    const paymentIntentId = typeof body.paymentIntentId === 'string' ? body.paymentIntentId.trim() : '';
    const reservationId = typeof body.reservationId === 'string' ? body.reservationId.trim() : '';
    const clientSecret = typeof body.clientSecret === 'string' ? body.clientSecret.trim() : '';
    if (!paymentIntentId || !reservationId || !clientSecret) {
      return NextResponse.json({ ok: false, error: 'missing_release_credentials' }, { status: 400 });
    }

    const stripe = getStripe();
    const intent = await stripe.paymentIntents.retrieve(paymentIntentId);
    if (intent.client_secret !== clientSecret) {
      return NextResponse.json({ ok: false, error: 'client_secret_mismatch' }, { status: 403 });
    }

    if (intent.metadata?.gift_payment_reservation_id !== reservationId) {
      return NextResponse.json({ ok: false, error: 'reservation_mismatch' }, { status: 403 });
    }

    if (intent.status === 'succeeded' || intent.status === 'processing') {
      return NextResponse.json({ ok: false, error: 'payment_intent_not_cancelable', status: intent.status }, { status: 409 });
    }

    let releasable = intent.status === 'canceled';
    if (!releasable) {
      try {
        const canceledIntent = await stripe.paymentIntents.cancel(paymentIntentId);
        releasable = canceledIntent.status === 'canceled';
      } catch {
        const latest = await stripe.paymentIntents.retrieve(paymentIntentId);
        if (latest.status === 'succeeded' || latest.status === 'processing') {
          return NextResponse.json({ ok: false, error: 'payment_intent_not_cancelable', status: latest.status }, { status: 409 });
        }
        releasable = latest.status === 'canceled';
      }
    }

    if (!releasable) {
      return NextResponse.json({ ok: false, error: 'payment_intent_not_canceled' }, { status: 409 });
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL as string | undefined;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY as string | undefined;
    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json({ ok: false, error: 'server_misconfigured' }, { status: 500 });
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });
    const { error } = await admin.rpc('release_gift_payment_reservation', {
      p_reservation_id: reservationId,
      p_payment_intent_id: paymentIntentId,
    });

    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 409 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('checkout release error', err);
    return NextResponse.json({ ok: false, error: 'release_failed' }, { status: 500 });
  }
}
