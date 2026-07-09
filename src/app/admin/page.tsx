import { createSupabaseServerClient } from '@/lib/supabase';
import { isAdminEmailServer } from '@/lib/admin';
import { KpiCard } from './_components/KpiCard';
import { DashboardCharts } from './_components/DashboardCharts';
import { UpcomingWeddings } from './_components/UpcomingWeddings';
import { TopGifts } from './_components/TopGifts';
import { RecentPayments } from './_components/RecentPayments';
import { TopRegistries } from './_components/TopRegistries';
import { PlatformHealth } from './_components/PlatformHealth';
import { getEngagementSummary, getGiftCategoryDistribution, getGrowthSeries, getKpis, getPlatformHealth, getTopGifts, getUpcomingWeddings, getRecentPayments, getTopRegistries } from './_lib/queries';
import type { CategorySlice, GrowthPoint, Kpis as KPIs, TopGiftItem, UpcomingWeddingRow, EngagementSummary as ES, PlatformHealth as PH, RecentPayment, TopRegistry } from './_lib/types';
import { formatEuro } from './_lib/types';
import { Gift, HandCoins, PiggyBank, Users, Calendar } from 'lucide-react';
import { RangeFilter } from './_components/RangeFilter';

export default async function AdminPage({ searchParams }: { searchParams?: Promise<Record<string, string | string[]>> }) {
  // Server-side guard: only admin users may access
  const supa = await createSupabaseServerClient();
  const { data: { user } } = await supa.auth.getUser();
  if (!user || !isAdminEmailServer(user.email)) {
    return (
      <div className="mx-auto max-w-3xl px-6 lg:px-8 py-16">
        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm text-center">
          <h1 className="text-xl font-semibold text-gray-900">Geen toegang</h1>
          <p className="mt-2 text-gray-600">Deze pagina is alleen beschikbaar voor admins.</p>
        </div>
      </div>
    );
  }
  // Final gating happens in /admin/layout.tsx client-side as well.
  const sp = (searchParams && await searchParams) || {};
  const range = Number((sp['range'] as string) || '30');
  const rangeDays = Number.isFinite(range) && range > 0 ? Math.min(range, 180) : 30;
  const USE_MOCK = process.env.USE_MOCK === 'true';

  let kpis: KPIs;
  let growth: GrowthPoint[];
  let categories: CategorySlice[];
  let upcoming: UpcomingWeddingRow[];
  let top: TopGiftItem[];
  let recentPays: RecentPayment[];
  let topRegs: TopRegistry[];
  let engage: ES;
  let health: PH;

  if (USE_MOCK) {
    kpis = {
      totalRegistries: 420,
      registriesRange: 25,
      totalGifts: 2100,
      giftsRange: 180,
      totalRaisedCents: 12345678,
      upcomingWeddings90d: 6,
      deltas: { registriesPct: 12.3, giftsPct: 8.1, raisedPct: 5.2 },
    };
    growth = Array.from({ length: 12 }).map((_, i) => ({
      week: `2025-W${String(12 + i).padStart(2, '0')}`,
      registries: Math.round(5 + Math.random() * 10),
      gifts: Math.round(12 + Math.random() * 20),
      purchases: Math.round(10 + Math.random() * 25),
    }));
    categories = [
      { name: 'Reis', value: 22 },
      { name: 'Huishoud', value: 15 },
      { name: 'Ervaringen', value: 10 },
    ];
    upcoming = [
      { date: new Date().toISOString(), names: 'Luca & Sienna', registryId: 'reg_1234', giftsCount: 18, purchasedCount: 9 },
      { date: new Date(Date.now() + 10 * 86400000).toISOString(), names: 'Milan & Noor', registryId: 'reg_2345', giftsCount: 22, purchasedCount: 11 },
    ];
    top = [
      { title: 'Huwelijksreis Bali', category: 'Reis', chosenCount: 14, avgPriceCents: 15000 },
      { title: 'Keukenmachine', category: 'Huishoud', chosenCount: 9, avgPriceCents: 8900 },
    ];
    // Ensure all variables used later are initialized in mock mode
    recentPays = [];
    topRegs = [];
    engage = { activeRegistries30d: 48, avgGiftsPerRegistry: 12.4, percentWithThankYou: 62 };
    health = { errors7d: 0, emailDeliverabilityPct: null, storageUsedGb: null, updatedAt: new Date().toISOString() };
  } else {
    // Fetch in parallel with sensible defaults when any query fails
    const results = await Promise.allSettled([
      getKpis(rangeDays),
      getGrowthSeries(12),
      getGiftCategoryDistribution(rangeDays),
      getUpcomingWeddings(10),
      getTopGifts(rangeDays, 8),
      getRecentPayments(10),
      getTopRegistries(rangeDays, 6),
      getEngagementSummary(30),
      getPlatformHealth(),
    ]);
    const pick = <T,>(idx: number, fallback: T): T =>
      results[idx].status === 'fulfilled' ? (results[idx] as PromiseFulfilledResult<T>).value : fallback;
    kpis = pick<KPIs>(0, { totalRegistries: 0, registriesRange: 0, totalGifts: 0, giftsRange: 0, totalRaisedCents: 0, upcomingWeddings90d: 0, deltas: { registriesPct: null, giftsPct: null, raisedPct: null } });
    growth = pick<GrowthPoint[]>(1, []);
    categories = pick<CategorySlice[]>(2, []);
    upcoming = pick<UpcomingWeddingRow[]>(3, []);
    top = pick<TopGiftItem[]>(4, []);
    recentPays = pick<RecentPayment[]>(5, []);
    topRegs = pick<TopRegistry[]>(6, []);
    engage = pick<ES>(7, { activeRegistries30d: 0, avgGiftsPerRegistry: 0, percentWithThankYou: null });
    health = pick<PH>(8, { errors7d: 0, emailDeliverabilityPct: null, storageUsedGb: null, updatedAt: new Date().toISOString() });
  }

  return (
    <div className="mx-auto max-w-7xl px-6 lg:px-8 py-8">
      <header className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-gray-900">Admin dashboard</h1>
          <p className="text-sm text-gray-600">Inzicht in platformprestaties en activiteiten.</p>
        </div>
        <div className="hidden sm:flex items-center gap-2"><span className="text-xs text-gray-600">Periode:</span><RangeFilter /></div>
      </header>

      {/* KPI cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4 mb-8">
        {(() => {
          const regSpark = (growth || []).map(g => g.registries);
          const giftSpark = (growth || []).map(g => g.gifts);
          const buySpark = (growth || []).map(g => g.purchases);
          return (
            <>
              <KpiCard label="Registraties" value={kpis.totalRegistries.toLocaleString('nl-NL')} deltaPct={kpis.deltas.registriesPct} icon={<Users className="h-5 w-5" />} spark={regSpark} />
              <KpiCard label={`Registraties (${rangeDays}d)`} value={kpis.registriesRange.toLocaleString('nl-NL')} deltaPct={kpis.deltas.registriesPct} icon={<Calendar className="h-5 w-5" />} spark={regSpark} />
              <KpiCard label="Cadeaus" value={kpis.totalGifts.toLocaleString('nl-NL')} deltaPct={kpis.deltas.giftsPct} icon={<Gift className="h-5 w-5" />} spark={giftSpark} />
              <KpiCard label={`Cadeaus (${rangeDays}d)`} value={kpis.giftsRange.toLocaleString('nl-NL')} deltaPct={kpis.deltas.giftsPct} icon={<PiggyBank className="h-5 w-5" />} spark={giftSpark} />
              <KpiCard label="Opgehaald" value={formatEuro(kpis.totalRaisedCents)} deltaPct={kpis.deltas.raisedPct} icon={<HandCoins className="h-5 w-5" />} spark={buySpark} />
            </>
          );
        })()}
      </section>

      {/* Charts (only when data is meaningful) */}
      {growth.length > 0 && categories.length > 0 && (
        <section className="mb-8">
          <DashboardCharts growth={growth} categories={categories} />
        </section>
      )}

      {/* Tables */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-8">
        <UpcomingWeddings rows={upcoming} />
        <TopGifts items={top} />
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-8">
        <TopRegistries items={topRegs} />
        <RecentPayments items={recentPays} />
      </section>

      {/* Engagement + Health */}
      <section className="grid grid-cols-1 gap-4">
        <div className="rounded-2xl border border-gray-200 bg-white/70 backdrop-blur p-4 shadow-sm">
          <h3 className="text-sm font-medium text-gray-900 mb-3">Engagement</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-xl border border-gray-200 bg-white p-3">
              <div className="text-sm text-gray-600">Actieve registries (30d)</div>
              <div className="mt-1 text-xl font-semibold text-gray-900">{engage.activeRegistries30d.toLocaleString('nl-NL')}</div>
            </div>
            <div className="rounded-xl border border-gray-200 bg-white p-3">
              <div className="text-sm text-gray-600">Gem. cadeaus per registry</div>
              <div className="mt-1 text-xl font-semibold text-gray-900">{engage.avgGiftsPerRegistry}</div>
            </div>
            <div className="rounded-xl border border-gray-200 bg-white p-3">
              <div className="text-sm text-gray-600">Met bedanktekst</div>
              <div className="mt-1 text-xl font-semibold text-gray-900">{engage.percentWithThankYou == null ? '—' : `${engage.percentWithThankYou}%`}</div>
            </div>
          </div>
        </div>
        <PlatformHealth {...health} />
      </section>
    </div>
  );
}
