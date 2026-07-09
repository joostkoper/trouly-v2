import Stripe from 'stripe'
import { createHash } from 'crypto'

let stripeSingleton: Stripe | null = null

export function getStripe() {
  if (!stripeSingleton) {
    const key = process.env.STRIPE_SECRET_KEY
    if (!key) {
      throw new Error('Missing STRIPE_SECRET_KEY')
    }
    stripeSingleton = new Stripe(key, {
      apiVersion: '2023-10-16',
      appInfo: { name: 'Trouly', version: '0.1.0' },
    })
  }
  return stripeSingleton
}

export function getRequestOrigin(req: Request) {
  try {
    const url = new URL(req.url)
    const proto = (req.headers.get('x-forwarded-proto') || url.protocol.replace(':',''))
    const host = (req.headers.get('x-forwarded-host') || url.host)
    return `${proto}://${host}`
  } catch {
    return process.env.NEXT_PUBLIC_API_URL?.replace(/\/api$/, '') || 'http://localhost:3000'
  }
}

export function createStripeIdempotencyKey(scope: string, parts: Array<string | number | null | undefined>) {
  const normalizedScope = scope.replace(/[^a-zA-Z0-9:_-]/g, '_').slice(0, 48) || 'trouly'
  const raw = parts
    .map((part) => String(part ?? '').trim())
    .join(':')
  const digest = createHash('sha256').update(raw).digest('hex')
  return `${normalizedScope}:${digest}`.slice(0, 255)
}
