import { NextResponse } from 'next/server';
import { createSupabaseAdminClient } from '@/lib/supabase-admin';
import { createSupabaseServerClient } from '@/lib/supabase';

export const runtime = 'nodejs';

const DEFAULT_GREETING = 'Jullie persoonlijke bericht komt hier...';

type RegistryVisibilityRow = {
  id: string;
  activation_paid_at: string | null;
  greeting: string | null;
  stripe_account_id: string | null;
  stripe_charges_enabled: boolean | null;
  stripe_payouts_enabled: boolean | null;
  stripe_details_submitted: boolean | null;
};

async function getAuthedUserId() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error) return null;
  return data.user?.id ?? null;
}

async function canManageRegistry(registryId: string, userId: string) {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from('registry_members')
    .select('role')
    .eq('registry_id', registryId)
    .eq('user_id', userId)
    .in('role', ['owner', 'editor'])
    .maybeSingle<{ role: string }>();

  if (error) throw new Error(`Registry access lookup failed: ${error.message}`);
  return Boolean(data?.role);
}

async function getPublicationMissing(registryId: string): Promise<string[]> {
  const admin = createSupabaseAdminClient();
  const { data: registry, error: registryError } = await admin
    .from('registries')
    .select('id, activation_paid_at, greeting, stripe_account_id, stripe_charges_enabled, stripe_payouts_enabled, stripe_details_submitted')
    .eq('id', registryId)
    .maybeSingle<RegistryVisibilityRow>();

  if (registryError) throw new Error(`Registry lookup failed: ${registryError.message}`);
  if (!registry) return ['Cadeaulijst niet gevonden'];

  const { count, error: giftError } = await admin
    .from('gifts')
    .select('id', { count: 'exact', head: true })
    .eq('registry_id', registryId)
    .not('is_hidden', 'is', true);

  if (giftError) throw new Error(`Gift count lookup failed: ${giftError.message}`);

  const greeting = (registry.greeting ?? '').trim();
  const stripeReady = Boolean(
    registry.stripe_account_id &&
    registry.stripe_details_submitted &&
    registry.stripe_charges_enabled &&
    registry.stripe_payouts_enabled,
  );
  const paymentsConfigured = Boolean(registry.stripe_charges_enabled || stripeReady);

  const missing: string[] = [];
  if (!registry.activation_paid_at) missing.push('Activeer jullie Trouly-lijst');
  if ((count ?? 0) < 1) missing.push('Belevenissen toevoegen');
  if (!greeting || greeting === DEFAULT_GREETING) missing.push('Bedankpagina invullen');
  if (!paymentsConfigured) missing.push('Controleer betaalmethoden');
  return missing;
}

export async function PATCH(request: Request, ctx: { params: Promise<{ id?: string }> }) {
  try {
    const { id } = await ctx.params;
    const registryId = typeof id === 'string' ? id.trim() : '';
    const body = (await request.json().catch(() => ({}))) as { isPublic?: unknown };

    if (!registryId) return NextResponse.json({ ok: false, error: 'missing_registry_id' }, { status: 400 });
    if (typeof body.isPublic !== 'boolean') {
      return NextResponse.json({ ok: false, error: 'invalid_visibility' }, { status: 400 });
    }

    const userId = await getAuthedUserId();
    if (!userId) return NextResponse.json({ ok: false, error: 'unauthorized' }, { status: 401 });
    if (!(await canManageRegistry(registryId, userId))) {
      return NextResponse.json({ ok: false, error: 'not_found' }, { status: 404 });
    }

    if (body.isPublic) {
      const missing = await getPublicationMissing(registryId);
      if (missing.length > 0) {
        return NextResponse.json({ ok: false, error: 'publication_prerequisites_missing', missing }, { status: 409 });
      }
    }

    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from('registries')
      .update({ is_public: body.isPublic })
      .eq('id', registryId)
      .select('id, is_public')
      .single<{ id: string; is_public: boolean }>();

    if (error) throw new Error(error.message);
    return NextResponse.json({ ok: true, registry: data });
  } catch (error) {
    console.error('Failed to update registry visibility', error);
    return NextResponse.json({ ok: false, error: 'unexpected_error' }, { status: 500 });
  }
}
