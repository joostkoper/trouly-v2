import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';
import { accessCookieName, isValidAccessCookie } from '@/lib/access-cookie';
import { createSupabaseServerClient } from '@/lib/supabase';

export type RegistryAccess = 'owner' | 'public' | 'password';

export type RegistryAccessRow = {
  id: string;
  is_public: boolean | null;
  activation_paid_at: string | null;
  password_hash: string | null;
};

export function getCookieValue(header: string | null, name: string): string | undefined {
  return (header ?? '')
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`))
    ?.split('=')
    .slice(1)
    .join('=');
}

export async function getRequestUserId(): Promise<string | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error) return null;
  return data.user?.id ?? null;
}

export async function isRegistryOwnerOrEditor(
  admin: SupabaseClient,
  registryId: string,
  userId: string | null,
): Promise<boolean> {
  if (!userId) return false;

  const { data, error } = await admin
    .from('registry_members')
    .select('role')
    .eq('registry_id', registryId)
    .eq('user_id', userId)
    .in('role', ['owner', 'editor'])
    .maybeSingle<{ role: string }>();

  if (error) {
    throw new Error(`Registry access lookup failed: ${error.message}`);
  }

  return Boolean(data?.role);
}

export async function resolveRegistryAccess(
  admin: SupabaseClient,
  request: Request,
  registry: RegistryAccessRow,
): Promise<RegistryAccess | null> {
  const userId = await getRequestUserId();
  if (await isRegistryOwnerOrEditor(admin, registry.id, userId)) {
    return 'owner';
  }

  if (!registry.activation_paid_at || registry.is_public !== true) {
    return null;
  }

  if (!registry.password_hash) {
    return 'public';
  }

  const cookieValue = getCookieValue(
    request.headers.get('cookie'),
    accessCookieName('registry', registry.id),
  );

  return isValidAccessCookie(cookieValue, 'registry', registry.id, registry.password_hash)
    ? 'password'
    : null;
}
