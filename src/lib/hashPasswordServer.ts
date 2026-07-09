import 'server-only';

import { createHash, pbkdf2Sync, randomBytes, timingSafeEqual } from 'crypto';

const PBKDF2_PREFIX = 'pbkdf2_sha256';
const PBKDF2_ITERATIONS = 210_000;
const PBKDF2_KEY_LENGTH = 32;
const PBKDF2_DIGEST = 'sha256';

function legacySha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function safeEqualHex(leftHex: string, rightHex: string): boolean {
  const left = Buffer.from(leftHex, 'hex');
  const right = Buffer.from(rightHex, 'hex');
  return left.length === right.length && timingSafeEqual(left, right);
}

export function hashPasswordServer(value: string): string {
  const salt = randomBytes(16).toString('base64url');
  const derived = pbkdf2Sync(value, salt, PBKDF2_ITERATIONS, PBKDF2_KEY_LENGTH, PBKDF2_DIGEST).toString('base64url');
  return `${PBKDF2_PREFIX}$${PBKDF2_ITERATIONS}$${salt}$${derived}`;
}

export function verifyPasswordServer(value: string, storedHash: string | null | undefined) {
  if (!storedHash) return { valid: false, needsRehash: false };

  if (/^[a-f0-9]{64}$/i.test(storedHash)) {
    return {
      valid: safeEqualHex(legacySha256(value), storedHash),
      needsRehash: true,
    };
  }

  const [prefix, iterationsRaw, salt, expected] = storedHash.split('$');
  const iterations = Number(iterationsRaw);
  if (prefix !== PBKDF2_PREFIX || !Number.isInteger(iterations) || iterations < 100_000 || !salt || !expected) {
    return { valid: false, needsRehash: false };
  }

  const derived = pbkdf2Sync(value, salt, iterations, PBKDF2_KEY_LENGTH, PBKDF2_DIGEST).toString('base64url');
  const left = Buffer.from(derived);
  const right = Buffer.from(expected);
  return {
    valid: left.length === right.length && timingSafeEqual(left, right),
    needsRehash: iterations < PBKDF2_ITERATIONS,
  };
}
