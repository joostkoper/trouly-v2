export type Kpis = {
  totalRegistries: number;
  registriesRange: number;
  totalGifts: number;
  giftsRange: number;
  totalRaisedCents: number;
  upcomingWeddings90d: number;
  deltas: {
    registriesPct?: number | null;
    giftsPct?: number | null;
    raisedPct?: number | null;
  };
};

export type GrowthPoint = {
  week: string; // e.g., 2025-W42
  registries: number;
  gifts: number;
  purchases: number;
};

export type CategorySlice = { name: string; value: number };

export type UpcomingWeddingRow = {
  date: string; // ISO
  names: string;
  registryId: string;
  giftsCount: number;
  purchasedCount: number;
};

export type TopGiftItem = {
  title: string;
  category: string;
  chosenCount: number;
  avgPriceCents: number;
};

export type RecentPayment = {
  id: string;
  createdAt: string;
  amountCents: number;
  registryId: string;
  registryNames: string;
  giftTitle: string | null;
  method: string | null;
};

export type TopRegistry = {
  registryId: string;
  names: string;
  totalCents: number;
  contributions: number;
};

export type EngagementSummary = {
  activeRegistries30d: number;
  avgGiftsPerRegistry: number;
  percentWithThankYou: number | null;
};

export type PlatformHealth = {
  errors7d: number;
  emailDeliverabilityPct: number | null;
  storageUsedGb: number | null;
  updatedAt: string;
};

export const formatEuro = (cents: number) =>
  new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR' }).format((cents || 0) / 100);
