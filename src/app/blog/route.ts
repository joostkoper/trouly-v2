export const dynamic = 'force-dynamic';

import { GET as ProxyGET, HEAD as ProxyHEAD } from './[...path]/route';

export async function GET(req: Request) {
  // Proxy the blog root to blog.trouly.nl/
  return ProxyGET(req, { params: Promise.resolve({ path: [] }) });
}

export async function HEAD(req: Request) {
  return ProxyHEAD(req, { params: Promise.resolve({ path: [] }) });
}
