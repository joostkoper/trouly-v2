export type ServiceFeeMode = 'guest_pays' | 'owner_pays'

// Single, simplified service fee percentage (3.5%)
export const SERVICE_FEE_PCT = 0.035;

// Core calculation in cents for precision
export function calculateSimpleFees(opts: { baseAmountCents: number; mode: ServiceFeeMode }) {
  const { baseAmountCents, mode } = opts;
  const feeCents = Math.round(baseAmountCents * SERVICE_FEE_PCT);

  if (mode === 'guest_pays') {
    // Guest pays fee on top; couple receives full base amount
    const totalChargedCents = baseAmountCents + feeCents;
    const payoutToCoupleCents = baseAmountCents;
    const troulyRevenueCents = feeCents;
    return { totalChargedCents, payoutToCoupleCents, troulyRevenueCents, feeCents };
  }
  // owner_pays: guest pays the exact base amount; fee deducted from payout
  const totalChargedCents = baseAmountCents;
  const payoutToCoupleCents = Math.max(baseAmountCents - feeCents, 0);
  const troulyRevenueCents = feeCents;
  return { totalChargedCents, payoutToCoupleCents, troulyRevenueCents, feeCents };
}
