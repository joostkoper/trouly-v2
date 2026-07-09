import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { createHash } from 'crypto';

import { verifyEmailVerificationToken } from '@/lib/emailTokens';

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const token = searchParams.get('token');
  const redirectParam = searchParams.get('redirect') || '/auth/verified';

  const redirectUrl = buildRedirectUrl(origin, redirectParam);
  if (!token) {
    redirectUrl.searchParams.set('verify', 'missing-token');
    return NextResponse.redirect(redirectUrl);
  }

  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !serviceRoleKey) {
      throw new Error('Missing Supabase env vars');
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });

    // Optional strong path: prefer single-use token record if present
    let userId: string | null = null;
    let email: string | null = null;
    let recordValidated = false;

    try {
      const tokenHash = createHash('sha256').update(token).digest('base64');
      const { data: row, error: rowErr } = await admin
        .from('email_verification_tokens')
        .select('user_id, email, expires_at, consumed_at')
        .eq('token_hash', tokenHash)
        .maybeSingle();

      if (!rowErr && row) {
        const now = new Date();
        const expired = row.expires_at ? new Date(row.expires_at) < now : true;
        const consumed = Boolean(row.consumed_at);
        if (!expired && !consumed) {
          userId = row.user_id as string;
          email = row.email as string;
          recordValidated = true;
          // Mark as consumed
          await admin
            .from('email_verification_tokens')
            .update({ consumed_at: new Date().toISOString() })
            .eq('token_hash', tokenHash)
            .throwOnError();
        }
      }
    } catch (tokenDbErr) {
      // Fall back to stateless verification if DB lookup fails
    }

    // Fallback for legacy tokens (without DB row)
    if (!recordValidated) {
      const parsed = verifyEmailVerificationToken(token);
      userId = parsed.userId;
      email = parsed.email;
    }

    const { data: userResp, error: userError } = await admin.auth.admin.getUserById(userId!);
    if (userError || !userResp?.user) {
      throw new Error('User not found');
    }

    const storedEmail = userResp.user.email || '';
    if (!email || storedEmail.toLowerCase() !== email.toLowerCase()) {
      throw new Error('Email mismatch');
    }

    const existingMetadata = (userResp.user.user_metadata || {}) as Record<string, import('@/types').Json>;
    if (!existingMetadata.trouly_email_verified) {
      const { error: updateMetadataError } = await admin.auth.admin.updateUserById(userId!, {
        user_metadata: { ...existingMetadata, trouly_email_verified: true },
      });
      if (updateMetadataError) {
        throw updateMetadataError;
      }
    }

    if (!userResp.user.email_confirmed_at) {
      const { error: updateError } = await admin.auth.admin.updateUserById(userId!, { email_confirm: true });
      if (updateError) {
        throw updateError;
      }
    }

    redirectUrl.searchParams.set('verify', 'success');
    return NextResponse.redirect(redirectUrl);
  } catch (error) {
    console.error('Email verification failed', error);
    redirectUrl.searchParams.set('verify', 'failed');
    return NextResponse.redirect(redirectUrl);
  }
}

function buildRedirectUrl(origin: string, path: string) {
  const safePath = path.startsWith('/') ? path : '/dashboard';
  return new URL(safePath, origin);
}
