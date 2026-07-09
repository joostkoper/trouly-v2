import 'server-only';

import { createHmac, timingSafeEqual } from 'crypto';

const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

function getCookieSecret() {
  if (process.env.NODE_ENV === 'production') {
    const secret = process.env.ACCESS_COOKIE_SECRET;
    if (secret) return secret;
    throw new Error('ACCESS_COOKIE_SECRET is required in production');
  }

  return process.env.ACCESS_COOKIE_SECRET
    || process.env.NEXTAUTH_SECRET
    || 'development-access-cookie-secret';
}

function signature(scope: string, id: string, passwordHash: string) {
  return createHmac('sha256', getCookieSecret())
    .update(`${scope}:${id}:${passwordHash}`)
    .digest('hex');
}

export function accessCookieName(scope: 'registry' | 'site', id: string) {
  return `trouly_${scope}_access_${id}`;
}

export function createAccessCookieValue(scope: 'registry' | 'site', id: string, passwordHash: string) {
  return `v1.${signature(scope, id, passwordHash)}`;
}

export function isValidAccessCookie(
  value: string | undefined | null,
  scope: 'registry' | 'site',
  id: string,
  passwordHash: string | null | undefined,
) {
  if (!value || !passwordHash) return false;
  const expected = createAccessCookieValue(scope, id, passwordHash);
  const left = Buffer.from(value);
  const right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function constantTimeEquals(leftValue: string | null | undefined, rightValue: string | null | undefined) {
  if (!leftValue || !rightValue) return false;
  const left = Buffer.from(leftValue);
  const right = Buffer.from(rightValue);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function accessCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: COOKIE_MAX_AGE_SECONDS,
  };
}
