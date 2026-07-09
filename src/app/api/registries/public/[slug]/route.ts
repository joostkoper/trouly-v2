import { NextResponse } from 'next/server';
import { createSupabaseAdminClient } from '@/lib/supabase-admin';
import { createSupabaseServerClient } from '@/lib/supabase';
import { hashPasswordServer, verifyPasswordServer } from '@/lib/hashPasswordServer';
import {
  accessCookieName,
  accessCookieOptions,
  createAccessCookieValue,
  isValidAccessCookie,
} from '@/lib/access-cookie';
import { consumeDbRateLimit } from '@/lib/db-rate-limit';
import { getClientIp } from '@/lib/rate-limit';
import type { Couple } from '@/types';

type RegistryRow = Couple & {
  registry_password?: string | null;
  payment_methods_enabled?: unknown;
};

const registrySelect = [
  'id',
  'partner1_name',
  'partner2_name',
  'wedding_date',
  'is_wedding_undecided',
  'title',
  'slug',
  'description',
  'photo_url',
  'is_public',
  'greeting',
  'cover_image_url',
  'cover_image_focal_x',
  'cover_image_focal_y',
  'cover_image_focal_x_mobile',
  'cover_image_focal_y_mobile',
  'cover_image_focal_x_tablet',
  'cover_image_focal_y_tablet',
  'cover_layout',
  'cover_layout_base',
  'cover_layout_hpos',
  'cover_layout_talign',
  'cover_layout_vpos',
  'font_id',
  'overlay_opacity',
  'overlay_text_color',
  'stripe_account_id',
  'stripe_charges_enabled',
  'stripe_payouts_enabled',
  'stripe_details_submitted',
  'stripe_onboarded_at',
  'service_fee_mode',
  'service_fee_percent',
  'payment_methods_enabled',
  'thankyou_title',
  'thankyou_message',
  'thankyou_apply_to_all',
  'thankyou_updated_at',
  'thankyou_image_url',
  'thankyou_image_focal_x',
  'thankyou_image_focal_y',
  'activation_paid_at',
  'created_at',
  'updated_at',
].join(', ');

function stripSecrets(registry: RegistryRow) {
  const {
    password_hash: _passwordHash,
    registry_password: _registryPassword,
    ...safeRegistry
  } = registry;
  return safeRegistry;
}

async function getAuthUserId() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user?.id ?? null;
}

async function isOwnerOrEditor(registryId: string, userId: string | null) {
  if (!userId) return false;
  const admin = createSupabaseAdminClient();
  const { data } = await admin
    .from('registry_members')
    .select('role')
    .eq('registry_id', registryId)
    .eq('user_id', userId)
    .in('role', ['owner', 'editor'])
    .maybeSingle<{ role: string }>();
  return Boolean(data);
}

async function fetchRegistry(slug: string) {
  const admin = createSupabaseAdminClient();
  const { data } = await admin
    .from('registries')
    .select(`${registrySelect}, password_hash`)
    .eq('slug', slug)
    .maybeSingle<RegistryRow>();
  return data ?? null;
}

function rateLimitResponse(resetAt: number) {
  const retryAfter = Math.max(1, Math.ceil((resetAt - Date.now()) / 1000));
  return NextResponse.json(
    { error: 'Te veel pogingen. Probeer het later opnieuw.' },
    {
      status: 429,
      headers: { 'Retry-After': String(retryAfter) },
    },
  );
}

export async function GET(request: Request, ctx: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await ctx.params;
    const registry = await fetchRegistry(slug);
    if (!registry) return NextResponse.json({ error: 'Niet gevonden' }, { status: 404 });

    const userId = await getAuthUserId();
    const owner = await isOwnerOrEditor(registry.id, userId);
    const cookie = request.headers.get('cookie') ?? '';
    const cookieValue = cookie
      .split(';')
      .map((part) => part.trim())
      .find((part) => part.startsWith(`${accessCookieName('registry', registry.id)}=`))
      ?.split('=')
      .slice(1)
      .join('=');
    const hasPasswordAccess = isValidAccessCookie(cookieValue, 'registry', registry.id, registry.password_hash);
    const requiresPassword = Boolean(registry.password_hash);
    const isActivated = Boolean(registry.activation_paid_at);
    const isPublic = registry.is_public === true && isActivated;

    if (!owner && !isPublic) {
      return NextResponse.json({
        status: 'private',
        requiresPassword,
        registryId: registry.id,
        isOwner: false,
      });
    }

    if (requiresPassword && !owner && !hasPasswordAccess) {
      return NextResponse.json({
        status: 'private',
        requiresPassword,
        registryId: registry.id,
        isOwner: false,
      });
    }

    return NextResponse.json({
      registry: stripSecrets(registry),
      isOwner: owner,
      requiresPassword,
    });
  } catch (error) {
    console.error('Failed to load public registry', error);
    return NextResponse.json({ error: 'Onverwachte fout' }, { status: 500 });
  }
}

export async function POST(request: Request, ctx: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await ctx.params;
    const body = (await request.json().catch(() => ({}))) as { password?: string };
    const password = body.password?.trim() ?? '';
    if (!password) return NextResponse.json({ error: 'Wachtwoord ontbreekt' }, { status: 400 });

    const registry = await fetchRegistry(slug);
    if (!registry) return NextResponse.json({ error: 'Niet gevonden' }, { status: 404 });
    if (!registry.activation_paid_at || registry.is_public !== true) {
      return NextResponse.json({ error: 'Niet beschikbaar' }, { status: 403 });
    }
    if (!registry.password_hash) return NextResponse.json({ error: 'Geen wachtwoord ingesteld' }, { status: 403 });

    const admin = createSupabaseAdminClient();
    const ip = getClientIp(request);
    const ipLimit = await consumeDbRateLimit(admin, `registry-password:ip:${ip}:${registry.id}`, 10, 10 * 60);
    if (!ipLimit.allowed) return rateLimitResponse(ipLimit.resetAt);
    const registryLimit = await consumeDbRateLimit(admin, `registry-password:registry:${registry.id}`, 60, 10 * 60);
    if (!registryLimit.allowed) return rateLimitResponse(registryLimit.resetAt);

    const verification = verifyPasswordServer(password, registry.password_hash);
    if (!verification.valid) {
      return NextResponse.json({ error: 'Onjuist wachtwoord' }, { status: 401 });
    }

    let passwordHash = registry.password_hash;
    if (verification.needsRehash) {
      passwordHash = hashPasswordServer(password);
      await admin
        .from('registries')
        .update({ password_hash: passwordHash })
        .eq('id', registry.id);
    }

    const response = NextResponse.json({
      registry: stripSecrets({ ...registry, password_hash: passwordHash }),
      isOwner: false,
      requiresPassword: true,
    });
    response.cookies.set(
      accessCookieName('registry', registry.id),
      createAccessCookieValue('registry', registry.id, passwordHash),
      accessCookieOptions(),
    );
    return response;
  } catch (error) {
    console.error('Failed to verify registry password', error);
    return NextResponse.json({ error: 'Onverwachte fout' }, { status: 500 });
  }
}
