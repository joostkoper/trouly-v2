export const dynamic = 'force-dynamic';

const ORIGIN = 'https://blog.trouly.nl';

async function proxy(method: 'GET' | 'HEAD', req: Request, params?: { path?: string[] }) {
  const sub = (params?.path ?? []).join('/');
  const url = `${ORIGIN}/wp-includes/${sub}`;
  const res = await fetch(url, {
    headers: {
      'host': 'blog.trouly.nl',
      'accept-language': req.headers.get('accept-language') ?? '',
      'user-agent': req.headers.get('user-agent') ?? '',
      'accept': req.headers.get('accept') ?? '*/*',
    },
    redirect: 'follow',
    cache: 'no-store',
    method,
  });
  const headers = new Headers(res.headers);
  // Sanitize encoding/length as the runtime may decompress
  headers.delete('content-encoding');
  headers.delete('content-length');
  if (method === 'HEAD') return new Response(null, { status: res.status, headers });
  if (!headers.has('cache-control')) headers.set('cache-control', 'public, max-age=31536000, immutable');
  return new Response(res.body, { status: res.status, headers });
}

export async function GET(req: Request, ctx: { params: Promise<{ path?: string[] }> }) {
  const { path } = await ctx.params;
  return proxy('GET', req, { path });
}

export async function HEAD(req: Request, ctx: { params: Promise<{ path?: string[] }> }) {
  const { path } = await ctx.params;
  return proxy('HEAD', req, { path });
}
