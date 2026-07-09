import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder-key';

const protectedPrefixes = [
  '/account',
  '/admin',
  '/dashboard',
  '/mijn-cadeaulijst',
  '/website',
  '/gifts',
  '/cadeau',
  '/g',
];

function isProtectedPath(pathname: string) {
  return protectedPrefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

function getSupabaseAccessToken(req: NextRequest) {
  const authCookiePattern = /^sb-.+-auth-token(?:\.(\d+))?$/;
  const chunks = new Map<string, Array<{ index: number; value: string }>>();
  const wholeCookies: string[] = [];

  for (const cookie of req.cookies.getAll()) {
    const match = cookie.name.match(authCookiePattern);
    if (!match) continue;
    if (typeof match[1] === 'string') {
      const baseName = cookie.name.replace(/\.\d+$/, '');
      const group = chunks.get(baseName) ?? [];
      group.push({ index: Number(match[1]), value: cookie.value });
      chunks.set(baseName, group);
    } else {
      wholeCookies.push(cookie.value);
    }
  }

  for (const group of chunks.values()) {
    wholeCookies.push(group.sort((a, b) => a.index - b.index).map((chunk) => chunk.value).join(''));
  }

  for (const value of wholeCookies) {
    try {
      let decoded = decodeURIComponent(value);
      if (decoded.startsWith('base64-')) {
        const base64 = decoded.slice('base64-'.length).replace(/-/g, '+').replace(/_/g, '/');
        decoded = atob(base64);
      }
      if (decoded.startsWith('eyJ')) return decoded;
      const parsed = JSON.parse(decoded) as unknown;
      if (Array.isArray(parsed) && typeof parsed[0] === 'string') return parsed[0];
      if (parsed && typeof parsed === 'object' && typeof (parsed as { access_token?: unknown }).access_token === 'string') {
        return (parsed as { access_token: string }).access_token;
      }
    } catch {}
  }
  return null;
}

async function hasAuthenticatedUser(req: NextRequest) {
  const token = getSupabaseAccessToken(req);
  if (!token || supabaseUrl.includes('placeholder') || supabaseAnonKey === 'placeholder-key') return false;

  try {
    const response = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: {
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${token}`,
      },
      cache: 'no-store',
    });
    return response.ok;
  } catch {
    return false;
  }
}

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Rewrite default /favicon.ico for legacy crawlers
  if (pathname === '/favicon.ico') {
    const url = req.nextUrl.clone();
    url.pathname = '/favicon-32x32.png';
    return NextResponse.rewrite(url);
  }

  const res = NextResponse.next();

  // Apply X-Robots-Tag to legal pages automatically (and any subpaths)
  const noindexPrefixes = [
    '/privacybeleid',
    '/cookiebeleid',
    '/disclaimer',
    '/algemene-voorwaarden',
    '/cookie-instellingen',
  ];
  if (noindexPrefixes.some((p) => pathname === p || pathname.startsWith(p + '/'))) {
    res.headers.set('X-Robots-Tag', 'noindex, nofollow');
  }

  if (isProtectedPath(pathname)) {
    if (!(await hasAuthenticatedUser(req))) {
      const url = req.nextUrl.clone();
      const nextPath = `${pathname}${req.nextUrl.search}`;
      url.pathname = '/inloggen';
      url.search = `?next=${encodeURIComponent(nextPath)}`;
      return NextResponse.redirect(url);
    }
  }

  return res;
}

export const config = {
  matcher: [
    '/favicon.ico',
    '/account/:path*',
    '/admin/:path*',
    '/dashboard/:path*',
    '/mijn-cadeaulijst/:path*',
    '/website/:path*',
    '/gifts/:path*',
    '/cadeau/:path*',
    '/g/:path*',
    '/privacybeleid/:path*',
    '/cookiebeleid/:path*',
    '/disclaimer/:path*',
    '/algemene-voorwaarden/:path*',
    '/cookie-instellingen/:path*',
  ],
};
