import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { cronAuthErrorResponse, isAuthorizedCronRequest } from '@/lib/cron-auth';

export const runtime = 'nodejs';

export async function GET(req: Request) {
  try {
    if (!isAuthorizedCronRequest(req)) {
      return cronAuthErrorResponse();
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL as string | undefined;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY as string | undefined;
    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json({ error: 'Server misconfigured' }, { status: 500 });
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });

    const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

    // Delete rows where expires_at is older than cutoff OR consumed_at older than cutoff
    const { error } = await admin
      .from('email_verification_tokens')
      .delete()
      .or(`expires_at.lt.${cutoff},and(consumed_at.not.is.null,consumed_at.lt.${cutoff})`);

    if (error) {
      return NextResponse.json({ error: 'Cleanup failed' }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: 'Unexpected error' }, { status: 500 });
  }
}
