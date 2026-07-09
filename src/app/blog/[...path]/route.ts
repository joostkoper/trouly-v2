// Use standard Request type for route handlers

export const dynamic = 'force-dynamic';

const ORIGIN = 'https://blog.trouly.nl';
const BLOG_PREFIX = '/blog';

function getCanonicalHost() {
  return process.env.NEXT_PUBLIC_CANONICAL_HOST || 'www.trouly.nl';
}

function mapToBlogPath(subpath: string) {
  const clean = subpath.replace(/^\/+/, '');
  return `${ORIGIN}/${clean}`;
}

function mapToMainBlog(url: string) {
  // Map absolute blog.trouly.nl links back under /blog on main host
  // but keep admin/login on the subdomain
  return url.replace(/https?:\/\/blog\.trouly\.nl(\/[^\s"'>]*)/gi, (full, path: string) => {
    if (path.startsWith('/wp-admin') || path.startsWith('/wp-login.php')) return full; // keep on subdomain
    const host = getCanonicalHost();
    if (path.startsWith('/wp-content') || path.startsWith('/wp-includes') || path.startsWith('/wp-json') || path === '/xmlrpc.php') {
      return `https://${host}${path}`;
    }
    return `https://${host}${BLOG_PREFIX}${path}`;
  });
}

async function proxyUpstream(req: Request, subpathArr?: string[], method: 'GET' | 'HEAD' = 'GET') {
  const subpath = (subpathArr ?? []).join('/');
  const targetUrl = mapToBlogPath(subpath);

  const headersIn = {
    'host': 'blog.trouly.nl',
    'accept-language': req.headers.get('accept-language') ?? '',
    'user-agent': req.headers.get('user-agent') ?? '',
    'x-forwarded-for': req.headers.get('x-forwarded-for') ?? '',
    'accept': req.headers.get('accept') ?? '*/*',
  } as HeadersInit;

  const upstream = await fetch(targetUrl, {
    headers: headersIn,
    redirect: 'manual',
    cache: 'no-store',
    method,
  });

  // Handle redirects from WordPress and keep users under /blog (canonical host)
  const loc = upstream.headers.get('location');
  const currentUrl = new URL(req.url);
  const canonicalHost = getCanonicalHost();
  const currentAbsCanonical = `https://${canonicalHost}${currentUrl.pathname}${currentUrl.search}`;
  const remapped = loc ? mapToMainBlog(loc) : null;

  if ([301, 302, 303, 307, 308].includes(upstream.status) && remapped) {
    const norm = (s: string) => s.replace(/\/+$/, '');
    if (norm(remapped) === norm(currentAbsCanonical)) {
      // Prevent loop: follow upstream once and return the final content
      const followed = await fetch(targetUrl, {
        headers: headersIn,
        redirect: 'follow',
        cache: 'no-store',
        method,
      });

      const ftype = followed.headers.get('content-type') ?? '';
      if (method === 'HEAD') return new Response(null, { status: followed.status, headers: followed.headers });
      if (!ftype.includes('text/html')) {
        return new Response(followed.body, { status: followed.status, headers: followed.headers });
      }
      let fhtml = await followed.text();
      if (!/<base\b/i.test(fhtml)) {
        fhtml = fhtml.replace(/<head([^>]*)>/i, `<head$1><base href="${BLOG_PREFIX}/">`);
      }
      // Don’t prepend /blog to wp-content/wp-includes/wp-json/wp-admin/xmlrpc.php/wp-login.php
      fhtml = fhtml.replace(
        /(href|src|action)="\/(?!wp-(?:content|includes)|wp-json|wp-admin|xmlrpc\.php|wp-login\.php)([^"]*)"/g,
        `$1="${BLOG_PREFIX}/$2`
      );
      fhtml = mapToMainBlog(fhtml);
      return new Response(fhtml, {
        status: followed.status,
        headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
      });
    }

    // Normal case: send a single redirect to the browser
    return new Response(null, { status: upstream.status, headers: { location: remapped } });
  }

  const ctype = upstream.headers.get('content-type') ?? '';

  // HEAD responses: return headers only, no body modifications
  if (method === 'HEAD') {
    const headers = new Headers(upstream.headers);
    return new Response(null, { status: upstream.status, headers });
  }

  // XML sitemaps: rewrite hostnames inside <loc>
  if (/(application|text)\/xml/i.test(ctype) || /sitemap/i.test(subpath)) {
    const xml = mapToMainBlog(await upstream.text());
    return new Response(xml, {
      status: upstream.status,
      headers: { 'content-type': ctype, 'cache-control': 'public, max-age=600' },
    });
  }

  // robots.txt or other plain text
  if (/text\/plain/i.test(ctype) || /robots\.txt$/i.test(subpath)) {
    return new Response(upstream.body, {
      status: upstream.status,
      headers: { 'content-type': ctype, 'cache-control': 'public, max-age=300' },
    });
  }

  // Stream non-HTML assets directly
  if (!ctype.includes('text/html')) {
    const headers = new Headers(upstream.headers);
    // Sanitize encoding/length as the runtime may decompress
    headers.delete('content-encoding');
    headers.delete('content-length');
    // Encourage caching of static assets
    if (!headers.has('cache-control')) headers.set('cache-control', 'public, max-age=31536000, immutable');
    return new Response(upstream.body, { status: upstream.status, headers });
  }

  // HTML: ensure it works under /blog
  let html = await upstream.text();

  // Add <base> if missing
  if (!/<base\b/i.test(html)) {
    html = html.replace(/<head([^>]*)>/i, `<head$1><base href="${BLOG_PREFIX}/">`);
  }

  // Ensure admin/auth stay on subdomain
  html = html.replace(/(href|src|action)="\/(wp-admin\/[^"']*|wp-login\.php[^"']*)"/gi, `$1="${ORIGIN}/$2"`);

  // Rewrite root-relative href/src/action to include /blog, avoid double-prefix and protocol-relative
  // Keep wp-content/wp-includes/wp-json/wp-admin/xmlrpc.php/wp-login.php at root
  html = html.replace(
    /(href|src|action)="\/(?!blog\/|\/|wp-(?:content|includes)|wp-json|wp-admin|xmlrpc\.php|wp-login\.php)/gi,
    `$1="${BLOG_PREFIX}/`
  );

  // Normalize any remaining absolute blog.trouly.nl links back to /blog (skip admin and core assets)
  html = mapToMainBlog(html);

  return new Response(html, {
    status: upstream.status,
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
  });
}

export async function GET(req: Request, ctx: { params: Promise<{ path?: string[] }> }) {
  const { path } = await ctx.params;
  return proxyUpstream(req, path, 'GET');
}

export async function HEAD(req: Request, ctx: { params: Promise<{ path?: string[] }> }) {
  const { path } = await ctx.params;
  return proxyUpstream(req, path, 'HEAD');
}
