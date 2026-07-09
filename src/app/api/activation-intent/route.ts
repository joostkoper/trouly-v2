import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { createStripeIdempotencyKey, getStripe } from '@/lib/stripe';
import { sendCoupleActivationConfirmedEmail } from '@/lib/email';

export const runtime = 'nodejs';

const stripe = getStripe();
const ACTIVATION_AMOUNT_CENTS = 5900;
const OWNER_ROLES = ['owner', 'editor'] as const;

type AuthedUser = {
  id: string;
  email: string | null;
};

type RegistryRow = {
  id: string;
  partner1_name: string | null;
  partner2_name: string | null;
  activation_paid_at: string | null;
};

type DiscountRow = {
  percent: number;
  active: boolean;
  max_uses: number | null;
  used_count: number;
  valid_from: string | null;
  valid_to: string | null;
};

function getSupabaseEnv() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
    throw new Error('Supabase activation env is not configured');
  }

  return { supabaseUrl, supabaseAnonKey, serviceRoleKey };
}

async function getAuthedUser(req: Request, supabaseUrl: string, supabaseAnonKey: string): Promise<AuthedUser | null> {
  const authHeader = req.headers.get('authorization') || req.headers.get('x-supabase-authorization') || '';
  const bearer = authHeader.replace(/^Bearer\s+/i, '').trim();

  if (bearer) {
    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false },
      global: { headers: { Authorization: `Bearer ${bearer}` } },
    });
    const { data, error } = await userClient.auth.getUser();
    if (!error && data?.user?.id) {
      return { id: data.user.id, email: data.user.email ?? null };
    }
  }

  const supabase = createRouteHandlerClient({ cookies: () => cookies() });
  const { data, error } = await supabase.auth.getUser();
  if (error || !data?.user?.id) return null;

  return { id: data.user.id, email: data.user.email ?? null };
}

async function getOwnedRegistry(admin: SupabaseClient, registryId: string, userId: string): Promise<RegistryRow | null> {
  const { data, error } = await admin
    .from('registries')
    .select('id, partner1_name, partner2_name, activation_paid_at, registry_members!inner(user_id, role)')
    .eq('id', registryId)
    .eq('registry_members.user_id', userId)
    .in('registry_members.role', [...OWNER_ROLES])
    .maybeSingle<RegistryRow>();

  if (error) {
    throw new Error(`Failed to verify registry ownership: ${error.message}`);
  }

  return data ?? null;
}

async function resolveDiscountPercent(admin: SupabaseClient, code: string): Promise<number> {
  if (!code) return 0;

  const now = new Date().toISOString();
  const { data, error } = await admin
    .from('activation_discounts')
    .select('percent, active, max_uses, used_count, valid_from, valid_to')
    .eq('code', code)
    .maybeSingle<DiscountRow>();

  if (error) {
    throw new Error(`Failed to resolve activation discount: ${error.message}`);
  }

  if (!data || data.active !== true) return 0;
  if (data.valid_from && data.valid_from > now) return 0;
  if (data.valid_to && data.valid_to < now) return 0;
  if (data.max_uses && data.used_count >= data.max_uses) return 0;

  return Math.min(100, Math.max(0, Number(data.percent) || 0));
}

async function activateWithFreeDiscount(admin: SupabaseClient, registryId: string, code: string) {
  type ActivationDiscountResult = {
    activated: boolean;
    already_activated: boolean;
    discount_percent: number;
  };

  const { data, error } = await admin
    .rpc('activate_registry_with_free_discount', {
      p_registry_id: registryId,
      p_code: code,
    })
    .returns<ActivationDiscountResult[]>();

  if (error) {
    throw new Error(`Failed to activate registry with discount: ${error.message}`);
  }

  const rows = Array.isArray(data) ? data : [];
  return rows[0] ?? { activated: false, already_activated: false, discount_percent: 0 };
}

async function reserveActivationDiscountForRequest(
  admin: SupabaseClient,
  registryId: string,
  code: string,
  requestId: string,
) {
  type ReservationResult = {
    reservation_id: string | null;
    percent: number;
    payment_intent_id: string | null;
  };

  const { data, error } = await admin
    .rpc('reserve_activation_discount_for_registry', {
      p_code: code,
      p_registry_id: registryId,
      p_client_request_id: requestId,
    })
    .returns<ReservationResult[]>();

  if (error) {
    throw new Error(`Failed to reserve activation discount: ${error.message}`);
  }

  const rows = Array.isArray(data) ? data : [];
  const row = rows[0];
  return {
    reservationId: row?.reservation_id ?? null,
    percent: Math.min(100, Math.max(0, Number(row?.percent) || 0)),
    paymentIntentId: row?.payment_intent_id ?? null,
  };
}

async function releaseActivationDiscountReservation(admin: SupabaseClient, reservationId: string | null, paymentIntentId?: string) {
  if (!reservationId) return;
  await admin.rpc('release_activation_discount_reservation', {
    p_reservation_id: reservationId,
    p_payment_intent_id: paymentIntentId ?? null,
  });
}

async function attachActivationDiscountReservation(admin: SupabaseClient, reservationId: string | null, paymentIntentId: string) {
  if (!reservationId) return;
  const { data, error } = await admin.rpc('attach_activation_discount_reservation', {
    p_reservation_id: reservationId,
    p_payment_intent_id: paymentIntentId,
  });

  if (error) {
    throw new Error(`Failed to attach activation discount reservation: ${error.message}`);
  }

  if (data !== true) {
    throw new Error('Activation discount reservation was not attached');
  }
}

async function notifyActivationOwners(admin: SupabaseClient, registry: RegistryRow, amount: number) {
  const { data: members, error } = await admin
    .from('registry_members')
    .select('user_id, role')
    .eq('registry_id', registry.id)
    .in('role', [...OWNER_ROLES])
    .returns<Array<{ user_id: string | null; role: string | null }>>();

  if (error) {
    throw new Error(`Failed to load activation recipients: ${error.message}`);
  }

  const userIds = (members ?? [])
    .map((member) => member.user_id)
    .filter((id): id is string => typeof id === 'string' && id.length > 0);

  const emails: string[] = [];
  for (const userId of userIds) {
    try {
      const { data } = await admin.auth.admin.getUserById(userId);
      const email = data?.user?.email?.trim();
      if (email) emails.push(email);
    } catch {
      // Email failures are handled at the send boundary; a stale member should not fail activation.
    }
  }

  if (emails.length === 0) return;

  const coupleNames = `${registry.partner1_name || ''} & ${registry.partner2_name || ''}`.replace(/\s*&\s*&?\s*$/, '').trim() || 'Jullie';
  const dashboardUrl = `${process.env.NEXT_PUBLIC_APP_URL || 'https://trouly.nl'}/dashboard`;
  await sendCoupleActivationConfirmedEmail({ to: emails, coupleNames, amount, dashboardUrl });
}

function normalizeActivationRequestId(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 120) return null;
  if (!/^[a-zA-Z0-9:_-]+$/.test(trimmed)) return null;
  return trimmed;
}

export async function POST(req: Request) {
  try {
    const { registryId, discountCode, activationRequestId } = (await req.json()) as {
      registryId?: string;
      userEmail?: string | null;
      discountCode?: string | null;
      activationRequestId?: string | null;
    };

    if (!registryId) {
      return NextResponse.json({ error: 'Missing registryId' }, { status: 400 });
    }

    const { supabaseUrl, supabaseAnonKey, serviceRoleKey } = getSupabaseEnv();
    const user = await getAuthedUser(req, supabaseUrl, supabaseAnonKey);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });
    const registry = await getOwnedRegistry(admin, registryId, user.id);
    if (!registry) {
      return NextResponse.json({ error: 'Registry not found' }, { status: 404 });
    }

    if (registry.activation_paid_at) {
      return NextResponse.json({ clientSecret: null, amount: 0, free: true, alreadyPaid: true });
    }

    const requestId = normalizeActivationRequestId(activationRequestId);
    if (!requestId) {
      return NextResponse.json({ error: 'Missing activation request id' }, { status: 400 });
    }

    const code = String(discountCode || '').trim().toUpperCase();
    let discountPercent = await resolveDiscountPercent(admin, code);
    let discountReservationId: string | null = null;
    let existingDiscountPaymentIntentId: string | null = null;

    if (code && discountPercent > 0 && discountPercent < 100) {
      const reservation = await reserveActivationDiscountForRequest(admin, registry.id, code, requestId);
      discountReservationId = reservation.reservationId;
      discountPercent = reservation.percent;
      existingDiscountPaymentIntentId = reservation.paymentIntentId;
      if (discountPercent <= 0) {
        return NextResponse.json({ error: 'Discount code is no longer available' }, { status: 409 });
      }
    }

    if (code && discountPercent <= 0) {
      const reservation = await reserveActivationDiscountForRequest(admin, registry.id, code, requestId);
      discountReservationId = reservation.reservationId;
      discountPercent = reservation.percent;
      existingDiscountPaymentIntentId = reservation.paymentIntentId;
      if (discountPercent <= 0) {
        return NextResponse.json({ error: 'Discount code is no longer available' }, { status: 409 });
      }
    }

    const amount = Math.max(0, Math.round(ACTIVATION_AMOUNT_CENTS * (1 - discountPercent / 100)));

    if (discountPercent > 0 && amount === 0 && code) {
      const result = await activateWithFreeDiscount(admin, registry.id, code);
      if (!result.activated && !result.already_activated) {
        return NextResponse.json({ error: 'Discount code is no longer available' }, { status: 409 });
      }

      if (result.activated) {
        try {
          await notifyActivationOwners(admin, registry, 0);
        } catch (mailError) {
          console.error('activation confirmation email failed', mailError);
        }
      }

      return NextResponse.json({ clientSecret: null, amount: 0, free: true, alreadyPaid: result.already_activated });
    }

    const reservedAmount = Math.max(0, Math.round(ACTIVATION_AMOUNT_CENTS * (1 - discountPercent / 100)));
    if (reservedAmount === 0) {
      await releaseActivationDiscountReservation(admin, discountReservationId);
      return NextResponse.json({ error: 'Discount code is no longer available' }, { status: 409 });
    }

    let intent: Awaited<ReturnType<typeof stripe.paymentIntents.create>> | null = null;
    try {
      if (existingDiscountPaymentIntentId) {
        intent = await stripe.paymentIntents.retrieve(existingDiscountPaymentIntentId);
        if (intent.status === 'canceled') {
          await releaseActivationDiscountReservation(admin, discountReservationId, intent.id);
          return NextResponse.json({ error: 'Previous activation checkout was canceled. Start again.' }, { status: 409 });
        }
      } else {
        intent = await stripe.paymentIntents.create(
          {
            amount: reservedAmount,
            currency: 'eur',
            receipt_email: user.email || undefined,
            automatic_payment_methods: { enabled: true },
            metadata: {
              registryId: registry.id,
              registry_id: registry.id,
              user_id: user.id,
              purpose: 'activation',
              activation: 'true',
              activation_request_id: requestId,
              discount_code: code || null,
              discount_pct: discountPercent ? String(discountPercent) : null,
              discount_reservation_id: discountReservationId,
            },
          },
          {
            idempotencyKey: createStripeIdempotencyKey('activation_intent', [
              registry.id,
              user.id,
              requestId,
              discountReservationId,
              reservedAmount,
              code,
            ]),
          },
        );
        await attachActivationDiscountReservation(admin, discountReservationId, intent.id);
      }
    } catch (stripeError) {
      if (intent) {
        try {
          const canceledIntent = await stripe.paymentIntents.cancel(intent.id);
          if (canceledIntent.status === 'canceled') {
            await releaseActivationDiscountReservation(admin, discountReservationId, intent.id);
          }
        } catch {}
      } else {
        await releaseActivationDiscountReservation(admin, discountReservationId);
      }
      throw stripeError;
    }

    return NextResponse.json({ clientSecret: intent.client_secret, amount: reservedAmount, free: false });
  } catch (err) {
    console.error('activation-intent error', err);
    return NextResponse.json({ error: 'Failed to create intent' }, { status: 500 });
  }
}
