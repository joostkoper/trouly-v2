import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getStripe } from '@/lib/stripe';

export const runtime = 'nodejs';

const OWNER_ROLES = ['owner', 'editor'] as const;

type AuthedUser = {
  id: string;
  email: string | null;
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

async function canManageRegistry(admin: SupabaseClient, registryId: string, userId: string): Promise<boolean> {
  const { data, error } = await admin
    .from('registries')
    .select('id, registry_members!inner(user_id, role)')
    .eq('id', registryId)
    .eq('registry_members.user_id', userId)
    .in('registry_members.role', [...OWNER_ROLES])
    .maybeSingle<{ id: string }>();

  if (error) {
    throw new Error(`Failed to verify registry ownership: ${error.message}`);
  }

  return Boolean(data?.id);
}

async function markRegistryActivated(admin: SupabaseClient, registryId: string): Promise<boolean> {
  const { data, error } = await admin
    .from('registries')
    .update({ activation_paid_at: new Date().toISOString() })
    .eq('id', registryId)
    .is('activation_paid_at', null)
    .select('id')
    .maybeSingle<{ id: string }>();

  if (error) {
    throw new Error(`Failed to activate registry: ${error.message}`);
  }

  return Boolean(data?.id);
}

async function completeActivationDiscountReservation(
  admin: SupabaseClient,
  reservationId: string | undefined,
  paymentIntentId: string,
): Promise<void> {
  if (!reservationId) return;

  const { data, error } = await admin.rpc('complete_activation_discount_reservation', {
    p_reservation_id: reservationId,
    p_payment_intent_id: paymentIntentId,
  });

  if (error) {
    throw new Error(`Failed to complete activation discount reservation: ${error.message}`);
  }

  if (data !== true) {
    throw new Error('Activation discount reservation was not completed');
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      registryId?: string;
      paymentIntentId?: string;
    };

    const registryId = typeof body.registryId === 'string' ? body.registryId.trim() : '';
    const paymentIntentId = typeof body.paymentIntentId === 'string' ? body.paymentIntentId.trim() : '';

    if (!registryId || !paymentIntentId) {
      return NextResponse.json({ error: 'Missing registryId or paymentIntentId' }, { status: 400 });
    }

    const { supabaseUrl, supabaseAnonKey, serviceRoleKey } = getSupabaseEnv();
    const user = await getAuthedUser(req, supabaseUrl, supabaseAnonKey);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });
    const canManage = await canManageRegistry(admin, registryId, user.id);
    if (!canManage) {
      return NextResponse.json({ error: 'Registry not found' }, { status: 404 });
    }

    const stripe = getStripe();
    const intent = await stripe.paymentIntents.retrieve(paymentIntentId);
    const metadata = intent.metadata ?? {};
    const intentRegistryId = metadata.registry_id || metadata.registryId || '';

    if (metadata.purpose !== 'activation' || intentRegistryId !== registryId) {
      return NextResponse.json({ error: 'Payment intent does not belong to this activation' }, { status: 403 });
    }

    if (intent.status !== 'succeeded') {
      return NextResponse.json({ error: 'Payment is not completed', status: intent.status }, { status: 409 });
    }

    await completeActivationDiscountReservation(admin, metadata.discount_reservation_id, paymentIntentId);
    const activated = await markRegistryActivated(admin, registryId);
    return NextResponse.json({ activated });
  } catch (err) {
    console.error('activation-finalize error', err);
    return NextResponse.json({ error: 'Failed to finalize activation' }, { status: 500 });
  }
}
