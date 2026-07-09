import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';

export type DbRateLimitResult = {
  allowed: boolean;
  remaining: number;
  resetAt: number;
};

export async function consumeDbRateLimit(
  admin: SupabaseClient,
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<DbRateLimitResult> {
  const { data, error } = await admin.rpc('consume_api_rate_limit', {
      p_key: key,
      p_limit: limit,
      p_window_seconds: windowSeconds,
    });

  if (error) {
    throw new Error(`Rate limit failed: ${error.message}`);
  }

  const rows = data as Array<{ allowed: boolean; remaining: number; reset_at: string }> | null;
  const row = rows?.[0];
  if (!row) {
    throw new Error('Rate limit failed');
  }

  return {
    allowed: row.allowed,
    remaining: row.remaining,
    resetAt: new Date(row.reset_at).getTime(),
  };
}
