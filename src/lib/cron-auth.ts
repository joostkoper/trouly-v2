import 'server-only';

import { timingSafeEqual } from 'crypto';

function constantTimeEqual(a: string, b: string): boolean {
  const aBuffer = Buffer.from(a);
  const bBuffer = Buffer.from(b);
  if (aBuffer.length !== bBuffer.length) return false;
  return timingSafeEqual(aBuffer, bBuffer);
}

export function isAuthorizedCronRequest(req: Request): boolean {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) return false;

  const authorization = req.headers.get('authorization') ?? '';
  const explicitSecret = req.headers.get('x-cron-secret') ?? '';
  const bearer = authorization.startsWith('Bearer ') ? authorization.slice('Bearer '.length) : '';

  return constantTimeEqual(bearer, cronSecret) || constantTimeEqual(explicitSecret, cronSecret);
}

export function cronAuthErrorResponse() {
  if (!process.env.CRON_SECRET) {
    return Response.json({ error: 'Server misconfigured' }, { status: 500 });
  }
  return Response.json({ error: 'Unauthorized' }, { status: 401 });
}
