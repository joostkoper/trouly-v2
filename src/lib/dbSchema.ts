// Centralized DB table names to support environments where
// the REST-exposed relation is a view (e.g., `couples_v`).
// Override via env if needed without code changes.

// Canonical write/read table for registries
export const COUPLES_TABLE = process.env.NEXT_PUBLIC_COUPLES_TABLE || 'registries';
export const GIFTS_TABLE = process.env.NEXT_PUBLIC_GIFTS_TABLE || 'gifts';

// Foreign key column used by gifts to link to a registry/couple.
// Defaults to `registry_id` but some older schemas use `couple_id`.
export const GIFT_REGISTRY_FK = process.env.NEXT_PUBLIC_GIFTS_REGISTRY_FK || 'registry_id';

// Payments and Stripe events
export const PAYMENTS_TABLE = process.env.NEXT_PUBLIC_PAYMENTS_TABLE || 'payments';
export const STRIPE_EVENTS_TABLE = process.env.NEXT_PUBLIC_STRIPE_EVENTS_TABLE || 'stripe_webhook_events';
