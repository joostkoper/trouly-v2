import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { createSupabaseServerClient } from '@/lib/supabase';
import { getOrCreateWeddingSiteForOwner } from '@/lib/wedding-sites';

const parseCookieNames = (cookieHeader: string | null) => {
  if (!cookieHeader) return [];
  return cookieHeader
    .split(';')
    .map((part) => part.trim().split('=')[0])
    .filter(Boolean);
};

type RegistryRow = {
  id: string;
  slug?: string | null;
  partner1_name?: string | null;
  partner2_name?: string | null;
  wedding_date?: string | null;
  cover_image_url?: string | null;
  title?: string | null;
  registry_members?: Array<{ user_id: string; role: string }>;
};

export async function GET(request: Request) {
  try {
    const supabase = await createSupabaseServerClient();
    const url = new URL(request.url);
    const debug = url.searchParams.get('debug') === '1' && process.env.NODE_ENV !== 'production';
    const debugInfo: {
      auth: Record<string, unknown>;
      env: Record<string, unknown>;
      attempts: Array<Record<string, unknown>>;
    } = { auth: {}, env: {}, attempts: [] };
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL as string | undefined;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string | undefined;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY as string | undefined;

    const authHeader = request.headers.get('authorization')
      || request.headers.get('x-supabase-authorization')
      || '';
    const bearer = authHeader.replace(/^Bearer\s+/i, '').trim();

    let userId: string | null = null;
    let userMeta: Record<string, unknown> | null = null;

    debugInfo.env = {
      hasSupabaseUrl: Boolean(supabaseUrl),
      hasAnonKey: Boolean(anonKey),
      hasServiceRoleKey: Boolean(serviceRoleKey),
    };
    debugInfo.auth = {
      hasBearer: Boolean(bearer),
      hasCookieHeader: Boolean(request.headers.get('cookie')),
      cookieNames: debug ? parseCookieNames(request.headers.get('cookie')) : undefined,
    };

    if (bearer && supabaseUrl && anonKey) {
      const userClient = createClient(supabaseUrl, anonKey, {
        auth: { persistSession: false },
        global: { headers: { Authorization: `Bearer ${bearer}` } },
      });
      const { data, error } = await userClient.auth.getUser();
      if (!error && data?.user?.id) {
        userId = data.user.id;
        userMeta = (data.user.user_metadata as Record<string, unknown> | undefined) ?? null;
        debugInfo.auth = { ...debugInfo.auth, source: 'bearer', userId };
      } else if (debug) {
        debugInfo.attempts.push({
          step: 'auth_bearer',
          ok: false,
          error: error?.message ?? null,
        });
      }
    }

    if (!userId) {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) {
        return NextResponse.json(
          { error: 'Niet geautoriseerd', debug: debug ? debugInfo : undefined },
          { status: 401 }
        );
      }
      userId = user.id;
      userMeta = (user.user_metadata as Record<string, unknown> | undefined) ?? null;
      debugInfo.auth = { ...debugInfo.auth, source: 'cookie', userId };
    }

    const admin = (supabaseUrl && serviceRoleKey)
      ? createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } })
      : null;
    const authedClient = (supabaseUrl && anonKey && bearer)
      ? createClient(supabaseUrl, anonKey, {
        auth: { persistSession: false },
        global: { headers: { Authorization: `Bearer ${bearer}` } },
      })
      : null;

    let registry: RegistryRow | null = null;

    const baseSelect = 'id, slug, partner1_name, partner2_name, wedding_date, cover_image_url, title';

    const loadByMembership = async (client: typeof supabase | null, registryId?: string) => {
      if (!client) return;
      let query = client
        .from('registries')
        .select(`${baseSelect}, registry_members!inner(user_id, role)`)
        .eq('registry_members.user_id', userId)
        .in('registry_members.role', ['owner', 'editor'])

      if (registryId) {
        query = query.eq('id', registryId);
      } else {
        query = query.order('created_at', { ascending: false }).limit(1);
      }

      const resp = await query.maybeSingle();

      if (!resp.error && resp.data) {
        registry = resp.data;
        return;
      }
      if (debug) {
        debugInfo.attempts.push({
          step: 'loadByMembership',
          ok: false,
          error: resp.error?.message ?? null,
        });
      }
    };

    const loadByRegistryMembers = async (client: typeof supabase | null) => {
      if (!client || registry) return;
      const memResp = await client
        .from('registry_members')
        .select('registry_id, role')
        .eq('user_id', userId)
        .in('role', ['owner', 'editor'])
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (!memResp.error && memResp.data?.registry_id) {
        const regResp = await client
          .from('registries')
          .select(baseSelect)
          .eq('id', memResp.data.registry_id)
          .maybeSingle();
        if (!regResp.error && regResp.data) {
          registry = regResp.data;
          return;
        }
        if (debug) {
          debugInfo.attempts.push({
            step: 'loadByRegistryMembers_registry',
            ok: false,
            error: regResp.error?.message ?? null,
          });
        }
      } else if (debug) {
        debugInfo.attempts.push({
          step: 'loadByRegistryMembers_membership',
          ok: false,
          error: memResp.error?.message ?? null,
        });
      }
    };

    const metaRegistryId = userMeta?.registry_id
      || userMeta?.registryId
      || userMeta?.couple_id
      || userMeta?.coupleId;

    if (typeof metaRegistryId === 'string' && metaRegistryId.trim()) {
      const hintedRegistryId = metaRegistryId.trim();
      const client = admin ?? authedClient ?? supabase;
      await loadByMembership(client, hintedRegistryId);
      if (debug && !registry) {
        debugInfo.attempts.push({
          step: 'loadByMetadataRegistryIdWithMembership',
          ok: false,
          registryId: hintedRegistryId,
        });
      }
    }

    if (admin && !registry) {
      await loadByMembership(admin);
      await loadByRegistryMembers(admin);
    }

    if (!registry && authedClient) {
      await loadByMembership(authedClient);
      await loadByRegistryMembers(authedClient);
    }

    if (!registry) {
      await loadByMembership(supabase);
      await loadByRegistryMembers(supabase);
    }

    if (!registry) {
      if (debug && admin && userId) {
        try {
          const { data: memRows } = await admin
            .from('registry_members')
            .select('registry_id, role')
            .eq('user_id', userId)
            .returns<Array<{ registry_id: string; role: string }>>();
          debugInfo.attempts.push({
            step: 'debug_memberships_admin',
            ok: Boolean(memRows?.length),
            memberships: memRows ?? [],
          });
        } catch {}
      }
      return NextResponse.json(
        { error: 'Geen registry gevonden', debug: debug ? debugInfo : undefined },
        { status: 404 }
      );
    }

    const selectedRegistry = registry as RegistryRow;
    const { site, theme, sections } = await getOrCreateWeddingSiteForOwner(userId, selectedRegistry.id);

    return NextResponse.json({ site, theme, sections, registry: selectedRegistry, debug: debug ? debugInfo : undefined });
  } catch (error) {
    console.error('Failed to load wedding site', error);
    return NextResponse.json({ error: 'Onverwachte fout' }, { status: 500 });
  }
}
