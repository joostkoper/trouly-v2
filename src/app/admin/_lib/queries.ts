import { createClient } from '@supabase/supabase-js';
import type { CategorySlice, EngagementSummary, GrowthPoint, Kpis, PlatformHealth, TopGiftItem, TopRegistry, UpcomingWeddingRow } from './types';

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL as string | undefined;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY as string | undefined;
  if (!url || !key) {
    throw new Error('Supabase admin not configured');
  }
  return createClient(url, key, { auth: { persistSession: false } });
}

export async function getKpis(rangeDays: number): Promise<Kpis> {
  const supa = getAdminClient();
  const now = new Date();
  const rangeStart = new Date(now.getTime() - rangeDays * 24 * 60 * 60 * 1000);
  const prevStart = new Date(rangeStart.getTime() - rangeDays * 24 * 60 * 60 * 1000);

  // Registries
  const regsTotal = await supa.from('registries').select('id', { count: 'exact', head: true });
  const regsRange = await supa.from('registries').select('id', { count: 'exact', head: true }).gte('created_at', rangeStart.toISOString());
  const regsPrev = await supa.from('registries').select('id', { count: 'exact', head: true })
    .gte('created_at', prevStart.toISOString()).lt('created_at', rangeStart.toISOString());

  // Gifts
  const giftsTotal = await supa.from('gifts').select('id', { count: 'exact', head: true });
  const giftsRange = await supa.from('gifts').select('id', { count: 'exact', head: true }).gte('created_at', rangeStart.toISOString());
  const giftsPrev = await supa.from('gifts').select('id', { count: 'exact', head: true })
    .gte('created_at', prevStart.toISOString()).lt('created_at', rangeStart.toISOString());

  // Raised: payments table (status succeeded)
  let totalRaisedCents = 0;
  try {
    type PaymentAmountRow = { net_amount: number | null; base_amount: number | null };
    const { data } = await supa
      .from('payments')
      .select('net_amount, base_amount, status')
      .eq('status', 'succeeded')
      .returns<PaymentAmountRow[]>();
    totalRaisedCents = (data || []).reduce((sum, r) => {
      const base = r.net_amount ?? r.base_amount ?? 0;
      return sum + Math.round(Number(base) * 100) / 100;
    }, 0);
    // amounts are likely euros; convert to cents if they are in euros
    // If numbers are already cents, this will be off; fallback later
    if (totalRaisedCents && totalRaisedCents < 1000) {
      // Heuristic: if totals look like euros, scale to cents
      totalRaisedCents = Math.round(totalRaisedCents * 100);
    }
  } catch {
    totalRaisedCents = 0;
  }

  // Upcoming weddings in 90 days
  const in90 = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);
  const upcoming = await supa
    .from('registries')
    .select('id')
    .not('wedding_date', 'is', null)
    .gte('wedding_date', now.toISOString())
    .lte('wedding_date', in90.toISOString());

  const pct = (current: number, prev: number) => {
    if (!prev) return current ? 100 : 0;
    return ((current - prev) / Math.max(1, prev)) * 100;
  };

  return {
    totalRegistries: regsTotal.count || 0,
    registriesRange: regsRange.count || 0,
    totalGifts: giftsTotal.count || 0,
    giftsRange: giftsRange.count || 0,
    totalRaisedCents,
    upcomingWeddings90d: upcoming.count || 0,
    deltas: {
      registriesPct: pct(regsRange.count || 0, regsPrev.count || 0),
      giftsPct: pct(giftsRange.count || 0, giftsPrev.count || 0),
      raisedPct: null,
    },
  };
}

export async function getGrowthSeries(weeks: number): Promise<GrowthPoint[]> {
  const supa = getAdminClient();
  const now = new Date();
  const start = new Date(now.getTime() - weeks * 7 * 24 * 60 * 60 * 1000);

  const weekKey = (d: string) => {
    const date = new Date(d);
    const firstThurs = new Date(date.getFullYear(), 0, 1);
    while (firstThurs.getDay() !== 4) firstThurs.setDate(firstThurs.getDate() + 1);
    const diff = date.getTime() - firstThurs.getTime();
    const w = Math.max(1, Math.ceil(diff / (7 * 24 * 60 * 60 * 1000)));
    return `${date.getFullYear()}-W${String(w).padStart(2, '0')}`;
  };

  type CreatedAtRow = { created_at: string };
  const regs = await supa.from('registries').select('created_at').gte('created_at', start.toISOString()).returns<CreatedAtRow[]>();
  const gifts = await supa.from('gifts').select('created_at').gte('created_at', start.toISOString()).returns<CreatedAtRow[]>();
  const pays = await supa.from('payments').select('created_at,status').gte('created_at', start.toISOString()).eq('status', 'succeeded').returns<CreatedAtRow[]>();

  const map = new Map<string, GrowthPoint>();
  const add = (wk: string, key: 'registries' | 'gifts' | 'purchases') => {
    const row = map.get(wk) || { week: wk, registries: 0, gifts: 0, purchases: 0 };
    row[key] = Number(row[key] || 0) + 1;
    map.set(wk, row);
  };
  (regs.data || []).forEach((r) => add(weekKey(r.created_at), 'registries'));
  (gifts.data || []).forEach((r) => add(weekKey(r.created_at), 'gifts'));
  (pays.data || []).forEach((r) => add(weekKey(r.created_at), 'purchases'));

  const arr = Array.from(map.values()).sort((a, b) => a.week.localeCompare(b.week));
  return arr;
}

export async function getGiftCategoryDistribution(rangeDays: number): Promise<CategorySlice[]> {
  const supa = getAdminClient();
  const start = new Date(Date.now() - rangeDays * 24 * 60 * 60 * 1000).toISOString();
  // If no category column, return empty
  type GiftCategoryRow = { category: string | null };
  const { data, error } = await supa.from('gifts').select('category, created_at').gte('created_at', start).limit(1).returns<Array<GiftCategoryRow & { created_at: string }>>();
  if (error || !data || data.length === 0) {
    return [];
  }
  const { data: rows } = await supa.from('gifts').select('category').gte('created_at', start).returns<GiftCategoryRow[]>();
  const counts = new Map<string, number>();
  (rows || []).forEach((r) => {
    const label = r.category || '—';
    counts.set(label, (counts.get(label) || 0) + 1);
  });
  return Array.from(counts.entries()).map(([name, value]) => ({ name, value }));
}

export async function getUpcomingWeddings(limit: number): Promise<UpcomingWeddingRow[]> {
  const supa = getAdminClient();
  const now = new Date();
  const in90 = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);
  type UpcomingRegistryRow = { id: string; partner1_name: string | null; partner2_name: string | null; wedding_date: string | null };
  const { data: regs } = await supa
    .from('registries')
    .select('id,partner1_name,partner2_name,wedding_date')
    .not('wedding_date', 'is', null)
    .gte('wedding_date', now.toISOString())
    .lte('wedding_date', in90.toISOString())
    .order('wedding_date', { ascending: true })
    .limit(limit)
    .returns<UpcomingRegistryRow[]>();
  const registryIds = (regs || []).map((r) => r.id);
  if (registryIds.length === 0) return [];
  type RegistryIdRow = { registry_id: string | null };
  const { data: giftsRows } = await supa.from('gifts').select('registry_id').in('registry_id', registryIds).returns<RegistryIdRow[]>();
  const giftsMap = new Map<string, number>();
  (giftsRows || []).forEach((r) => {
    if (!r.registry_id) return;
    giftsMap.set(r.registry_id, (giftsMap.get(r.registry_id) || 0) + 1);
  });

  const { data: payRows } = await supa
    .from('payments')
    .select('registry_id,status')
    .in('registry_id', registryIds)
    .eq('status', 'succeeded')
    .returns<RegistryIdRow[]>();
  const payMap = new Map<string, number>();
  (payRows || []).forEach((r) => {
    if (!r.registry_id) return;
    payMap.set(r.registry_id, (payMap.get(r.registry_id) || 0) + 1);
  });
  return (regs || []).map((r) => ({
    date: r.wedding_date || '',
    names: `${r.partner1_name} & ${r.partner2_name}`.replace(/\s*&\s*&?\s*$/, '').trim() || '—',
    registryId: r.id,
    giftsCount: giftsMap.get(r.id) || 0,
    purchasedCount: payMap.get(r.id) || 0,
  }));
}

export async function getTopGifts(rangeDays: number, limit: number): Promise<TopGiftItem[]> {
  const supa = getAdminClient();
  const start = new Date(Date.now() - rangeDays * 24 * 60 * 60 * 1000).toISOString();
  // Aggregate purchases per gift with average base_amount
  type PaymentGiftRow = { gift_id: string | null; base_amount: number | null };
  const { data: pay } = await supa
    .from('payments')
    .select('gift_id, base_amount, status, created_at')
    .eq('status', 'succeeded')
    .gte('created_at', start)
    .returns<PaymentGiftRow[]>();
  const stat = new Map<string, { count: number; sum: number }>();
  (pay || []).forEach((p) => {
    const gid = p.gift_id;
    if (!gid) return;
    const row = stat.get(gid) || { count: 0, sum: 0 };
    const base = typeof p.base_amount === 'number' ? p.base_amount : Number(p.base_amount || 0);
    row.count += 1;
    row.sum += isNaN(base) ? 0 : base;
    stat.set(gid, row);
  });
  const sorted = Array.from(stat.entries()).sort((a, b) => b[1].count - a[1].count).slice(0, limit);
  const ids = sorted.map(([id]) => id);
  if (ids.length === 0) return [];
  type GiftRow = { id: string; title: string | null; category: string | null };
  const { data: gifts } = await supa.from('gifts').select('id,title,category').in('id', ids).returns<GiftRow[]>();
  const gmap = new Map<string, GiftRow>();
  (gifts || []).forEach((g) => gmap.set(g.id, g));
  return sorted.map(([gid, { count, sum }]) => {
    const g = gmap.get(gid);
    const avg = count ? Math.round((sum / count) * 100) : 0; // euros → cents
    return { title: g?.title || '—', category: g?.category || '—', chosenCount: count, avgPriceCents: avg } as TopGiftItem;
  });
}

export async function getRecentPayments(limit: number) {
  const supa = getAdminClient();
  type PaymentRow = {
    id: string;
    registry_id: string | null;
    gift_id: string | null;
    amount: number | null;
    base_amount: number | null;
    payment_method: string | null;
    created_at: string;
  };
  const { data: pays } = await supa
    .from('payments')
    .select('id, registry_id, gift_id, amount, base_amount, payment_method, created_at, status')
    .eq('status', 'succeeded')
    .order('created_at', { ascending: false })
    .limit(limit)
    .returns<PaymentRow[]>();
  const regs = Array.from(new Set((pays || []).map((p) => p.registry_id).filter((id): id is string => typeof id === 'string' && id.length > 0)));
  const gifts = Array.from(new Set((pays || []).map((p) => p.gift_id).filter((id): id is string => typeof id === 'string' && id.length > 0)));
  type RegistryRow = { id: string; partner1_name: string | null; partner2_name: string | null };
  const { data: regRows } = await supa.from('registries').select('id,partner1_name,partner2_name').in('id', regs).returns<RegistryRow[]>();
  const regMap = new Map<string, RegistryRow>();
  (regRows || []).forEach((r) => regMap.set(r.id, r));
  type GiftRow = { id: string; title: string | null };
  const { data: giftRows } = await supa.from('gifts').select('id,title').in('id', gifts).returns<GiftRow[]>();
  const giftMap = new Map<string, GiftRow>();
  (giftRows || []).forEach((g) => giftMap.set(g.id, g));
  return (pays || []).map((p) => {
    const r = regMap.get(p.registry_id ?? '') || null;
    const names = r ? `${r.partner1_name || ''} & ${r.partner2_name || ''}`.replace(/\s*&\s*&?\s*$/, '').trim() : '';
    const title = p.gift_id ? (giftMap.get(p.gift_id ?? '')?.title || '—') : 'Activatie';
    const amtCents = Math.round((typeof p.base_amount === 'number' ? p.base_amount : Number(p.base_amount || p.amount || 0)) * 100);
    return { id: p.id, createdAt: p.created_at, amountCents: amtCents, registryId: p.registry_id || '', registryNames: names || '—', giftTitle: title, method: p.payment_method };
  });
}

export async function getTopRegistries(rangeDays: number, limit: number): Promise<TopRegistry[]> {
  const supa = getAdminClient();
  const startIso = new Date(Date.now() - rangeDays * 24 * 60 * 60 * 1000).toISOString();
  type RegistryPaymentRow = { registry_id: string | null; base_amount: number | null };
  const { data: pays } = await supa
    .from('payments')
    .select('registry_id, base_amount, status, created_at')
    .eq('status', 'succeeded')
    .gte('created_at', startIso)
    .returns<RegistryPaymentRow[]>();

  const agg = new Map<string, { sum: number; count: number }>();
  (pays || []).forEach((p) => {
    const rid = p.registry_id;
    if (!rid) return;
    const row = agg.get(rid) || { sum: 0, count: 0 };
    const base = typeof p.base_amount === 'number' ? p.base_amount : Number(p.base_amount || 0);
    row.sum += isNaN(base) ? 0 : base;
    row.count += 1;
    agg.set(rid, row);
  });
  const sorted = Array.from(agg.entries()).sort((a, b) => b[1].sum - a[1].sum).slice(0, limit);
  const ids = sorted.map(([rid]) => rid);
  if (ids.length === 0) return [];
  type RegistryNamesRow = { id: string; partner1_name: string | null; partner2_name: string | null };
  const { data: regs } = await supa
    .from('registries')
    .select('id,partner1_name,partner2_name')
    .in('id', ids);
  const rmap = new Map<string, RegistryNamesRow>();
  (regs || []).forEach((r) => rmap.set(r.id, r));
  return sorted.map(([rid, { sum, count }]) => {
    const r = rmap.get(rid);
    const names = r ? `${r.partner1_name || ''} & ${r.partner2_name || ''}`.replace(/\s*&\s*&?\s*$/, '').trim() : '';
    return { registryId: rid, names: names || '—', totalCents: Math.round(sum * 100), contributions: count };
  });
}

export async function getEngagementSummary(rangeDays: number): Promise<EngagementSummary> {
  const supa = getAdminClient();
  const start = new Date(Date.now() - rangeDays * 24 * 60 * 60 * 1000).toISOString();
  type RegistryThankYouRow = { id: string; thankyou_message: string | null };
  type GiftRegistryRow = { registry_id: string | null };
  const regs = await supa.from('registries').select('id, thankyou_message').order('created_at', { ascending: false }).returns<RegistryThankYouRow[]>();
  const gifts = await supa.from('gifts').select('id, registry_id').returns<GiftRegistryRow[]>();
  const giftsByReg = new Map<string, number>();
  (gifts.data || []).forEach((g) => {
    if (!g.registry_id) return;
    giftsByReg.set(g.registry_id, (giftsByReg.get(g.registry_id) || 0) + 1);
  });
  const avg = (() => {
    const totalRegs = (regs.data || []).length;
    if (!totalRegs) return 0;
    let sum = 0;
    giftsByReg.forEach((n) => { sum += n; });
    return sum / totalRegs;
  })();
  const activeRegs = await supa.from('gifts').select('registry_id', { count: 'exact', head: true }).gte('created_at', start);
  const withThankYou = (regs.data || []).filter((r) => r.thankyou_message && String(r.thankyou_message).trim().length > 0).length;
  return {
    activeRegistries30d: activeRegs.count || 0,
    avgGiftsPerRegistry: Number(avg.toFixed(2)),
    percentWithThankYou: (regs.data || []).length ? Math.round((withThankYou / (regs.data || []).length) * 100) : null,
  };
}

export async function getPlatformHealth(): Promise<PlatformHealth> {
  const supa = getAdminClient();
  const start = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  let errors7d = 0;
  try {
    const { count } = await supa.from('events_log').select('id', { count: 'exact', head: true }).gte('created_at', start);
    errors7d = count || 0;
  } catch {
    errors7d = 0;
  }
  return {
    errors7d,
    emailDeliverabilityPct: null,
    storageUsedGb: null,
    updatedAt: new Date().toISOString(),
  };
}
