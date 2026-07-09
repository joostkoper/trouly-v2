import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs';
import { createClient } from '@supabase/supabase-js';
import { createHash } from 'crypto';

import { sendCoupleVerifyEmail } from '@/lib/email';
import { createEmailVerificationToken } from '@/lib/emailTokens';

type BodyPayload = {
  userId?: string;
  email?: string;
  redirect?: string;
};

export const runtime = 'nodejs';

export async function POST(req: Request) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
      return NextResponse.json({ error: 'Server misconfigured: missing Supabase env' }, { status: 500 });
    }

    const supabase = createRouteHandlerClient({ cookies: () => cookies() });

    const body = await req
      .json()
      .catch(() => ({}) as BodyPayload) as BodyPayload;

    const authHeader =
      req.headers.get('authorization') ||
      req.headers.get('x-supabase-authorization') ||
      '';
    const bearer = authHeader.replace(/^Bearer\s+/i, '').trim();

    let sessionUser = null;
    if (bearer) {
      const userClient = createClient(supabaseUrl, supabaseAnonKey, {
        auth: { persistSession: false },
        global: { headers: { Authorization: `Bearer ${bearer}` } },
      });
      const { data, error } = await userClient.auth.getUser();
      if (!error && data?.user) {
        sessionUser = data.user;
      }
    }

    if (!sessionUser) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      sessionUser = user ?? null;
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });

    const targetUserId = sessionUser?.id ?? body.userId;
    const targetEmail = sessionUser?.email ?? body.email;

    if (!targetUserId || !targetEmail) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: userResp, error: userLookupError } = await admin.auth.admin.getUserById(targetUserId);
    if (userLookupError || !userResp?.user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const supabaseUser = userResp.user;
    const existingMetadata = (supabaseUser.user_metadata || {}) as Record<string, import('@/types').Json>;
    const alreadyVerified = Boolean(existingMetadata.trouly_email_verified);
    const normalizedTargetEmail = targetEmail.toLowerCase();
    const normalizedStoredEmail = (supabaseUser.email || '').toLowerCase();
    if (!supabaseUser.email || normalizedTargetEmail !== normalizedStoredEmail) {
      return NextResponse.json({ error: 'Email mismatch' }, { status: 400 });
    }

    if (!alreadyVerified && existingMetadata.trouly_email_verified !== false) {
      await admin.auth.admin.updateUserById(targetUserId, {
        user_metadata: { ...existingMetadata, trouly_email_verified: false },
      });
    }

    // Basic rate limit: one verification email per minute per user
    try {
      const oneMinuteAgo = new Date(Date.now() - 60 * 1000).toISOString();
      const { data: recent } = await admin
        .from('email_verification_tokens')
        .select('created_at')
        .eq('user_id', targetUserId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (recent?.created_at && new Date(recent.created_at) > new Date(oneMinuteAgo)) {
        return NextResponse.json({ error: 'Too many requests. Please wait a moment before trying again.' }, { status: 429 });
      }
    } catch (rateErr) {
      // Non-fatal; proceed if rate check fails
    }

    let coupleNames: string | undefined;
    try {
      const { data: registry } = await admin
        .from('registries')
        .select('partner1_name, partner2_name, registry_members!inner(user_id, role)')
        .eq('registry_members.user_id', targetUserId)
        .in('registry_members.role', ['owner', 'editor'])
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (registry) {
        const parts = [registry.partner1_name, registry.partner2_name].filter(Boolean) as string[];
        if (parts.length >= 2) {
          coupleNames = `${parts[0]} & ${parts[1]}`;
        } else if (parts.length === 1) {
          coupleNames = parts[0];
        }
      }
    } catch (err) {
      console.error('Failed to resolve couple names for verify email', err);
    }

    const token = createEmailVerificationToken(targetUserId, supabaseUser.email);
    const requestUrl = new URL(req.url);
    const envAppUrl = process.env.NEXT_PUBLIC_APP_URL;
    const baseUrl = envAppUrl && !/localhost|127\.0\.0\.1/.test(envAppUrl)
      ? envAppUrl
      : requestUrl.origin;
    const redirectParam = body.redirect && body.redirect.startsWith('/') ? body.redirect : '/dashboard';
    const verifyUrl = `${baseUrl}/auth/verify-email?token=${encodeURIComponent(token)}&redirect=${encodeURIComponent(redirectParam)}`;

    // Persist single-use token hash for enforcement (best effort)
    try {
      const ttlMs = 1000 * 60 * 60 * 24; // mirror DEFAULT_TTL_MS
      const expiresAt = new Date(Date.now() + ttlMs).toISOString();
      const tokenHash = createHash('sha256').update(token).digest('base64');
      await admin.from('email_verification_tokens').upsert({
        token_hash: tokenHash,
        user_id: targetUserId,
        email: supabaseUser.email,
        expires_at: expiresAt,
      }, { onConflict: 'token_hash' });
    } catch (persistErr) {
      console.error('Failed to persist verification token', persistErr);
      // Non-fatal: still send the email
    }

    await sendCoupleVerifyEmail({ to: supabaseUser.email, verifyUrl, coupleNames });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Failed to send verification email', error);
    return NextResponse.json({ error: 'Failed to send verification email' }, { status: 500 });
  }
}
