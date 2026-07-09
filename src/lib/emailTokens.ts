import { createHmac, randomBytes, timingSafeEqual as nodeTimingSafeEqual } from 'crypto';

const DEFAULT_TTL_MS = 1000 * 60 * 60 * 24; // 24 uur

const getSigningSecret = () => {
  const secret = process.env.EMAIL_VERIFICATION_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) {
    throw new Error('Missing EMAIL_VERIFICATION_SECRET or SUPABASE_SERVICE_ROLE_KEY for email verification tokens');
  }
  return secret;
};

type TokenPayload = {
  uid: string;
  email: string;
  exp: number;
  nonce: string;
};

const encode = (payload: TokenPayload) => Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
const decode = (segment: string) => JSON.parse(Buffer.from(segment, 'base64url').toString('utf8')) as TokenPayload;

const sign = (data: string) => {
  const secret = getSigningSecret();
  return createHmac('sha256', secret).update(data).digest('base64url');
};

export function createEmailVerificationToken(userId: string, email: string, ttlMs: number = DEFAULT_TTL_MS) {
  const payload: TokenPayload = {
    uid: userId,
    email,
    exp: Date.now() + ttlMs,
    nonce: randomBytes(6).toString('base64url'),
  };
  const body = encode(payload);
  const signature = sign(body);
  return `${body}.${signature}`;
}

export function verifyEmailVerificationToken(token: string) {
  const [body, signature] = token.split('.');
  if (!body || !signature) {
    throw new Error('Invalid token format');
  }
  const expectedSignature = sign(body);
  if (!safeCompare(signature, expectedSignature)) {
    throw new Error('Invalid token signature');
  }
  const payload = decode(body);
  if (!payload.uid || !payload.email || !payload.exp) {
    throw new Error('Token payload incomplete');
  }
  if (Date.now() > payload.exp) {
    throw new Error('Token expired');
  }
  return { userId: payload.uid, email: payload.email };
}

function safeCompare(a: string, b: string) {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    return false;
  }
  return nodeTimingSafeEqual(bufA, bufB);
}
