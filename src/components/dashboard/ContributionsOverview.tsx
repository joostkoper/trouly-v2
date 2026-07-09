"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { createSupabaseClient } from "@/lib/supabase";
import { formatPrice } from "@/lib/utils";
import {
  Download,
  User as UserIcon,
  Mail,
  MessageSquareText,
  Users,
  Calendar,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";

type PaymentMetadata = {
  base_amount_cents?: number | null;
  message?: string | null;
  other_contributors?: string | null;
  stripe_fee_cents?: number | null;
  payment_method_type?: string | null;
  confirmed_payment_method?: string | null;
  service_fee_mode?: string | null;
  [key: string]: unknown;
} | null;

type PaymentRow = {
  id: string;
  registry_id: string;
  gift_id: string | null;
  currency: string;
  amount: number | string;
  base_amount: number | null;
  fee_amount: number | string;
  net_amount: number | string | null;
  guest_name: string | null;
  guest_email: string | null;
  message: string | null;
  status: string;
  created_at: string;
  payment_method: string | null;
  metadata: PaymentMetadata;
  payment_intent_id?: string | null;
  service_fee_mode?: string | null;
  platform_fee_percent?: number | null;
  stripe_fee_amount?: number | null;
  stripe_fee_fixed_amount?: number | null;
  stripe_fee_percent?: number | null;
  stripe_fee_percent_amount?: number | null;
};

type RegistryRow = {
  id: string;
  registry_members?: { user_id: string; role: string }[];
};

type GiftMetaRow = {
  id: string;
  title: string | null;
  image_url: string | null;
};

const parseCurrencyAmount = (value: number | string | null | undefined): number => {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string") {
    const parsed = parseFloat(value);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
};

const getBaseAmount = (row: PaymentRow): number => {
  if (typeof row.base_amount === "number" && Number.isFinite(row.base_amount)) {
    return row.base_amount;
  }
  if (row.metadata?.base_amount_cents != null) {
    return Number(row.metadata.base_amount_cents) / 100;
  }
  return parseCurrencyAmount(row.amount);
};

const normaliseString = (value: unknown): string => (typeof value === "string" ? value : "");

const formatCsvValue = (value: unknown): string => {
  const str = String(value ?? "");
  return str.includes(",") || str.includes("\"") || str.includes("\n")
    ? `"${str.replace(/"/g, '""')}"`
    : str;
};

const computeFeeBreakdown = (row: PaymentRow) => {
  const base = getBaseAmount(row);
  const charge = parseCurrencyAmount(row.amount);
  const appFee = parseCurrencyAmount(row.fee_amount);
  // Stripe fee is no longer shown separately; it's included within our 3.5% platform fee
  const netRaw = row.net_amount;
  const net = netRaw == null ? (charge - appFee) : parseCurrencyAmount(netRaw);
  return { base, charge, appFee, net };
};

export default function ContributionsOverview() {
  const supabase = createSupabaseClient();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [rows, setRows] = useState<PaymentRow[]>([]);
  const [registryId, setRegistryId] = useState<string>("");
  const [giftMeta, setGiftMeta] = useState<Record<string, { title: string; image_url: string | null }>>({});
  const [exporting, setExporting] = useState(false);

  // Details modal state
  const [showDetails, setShowDetails] = useState(false);
  const [selected, setSelected] = useState<PaymentRow | null>(null);

  const short = (s: string, max = 72) => (s && s.length > max ? s.slice(0, max) + "…" : s);

  const GiftThumb = ({ src, alt, width, height, className }: { src: string; alt: string; width: number; height: number; className: string }) => {
    const [failed, setFailed] = useState(false);
    if (!src || failed) {
      return <div className={className.replace(/object-cover/g, '').trim() + ' bg-gray-200'} aria-hidden />;
    }
    return (
      <Image
        src={src}
        alt={alt}
        width={width}
        height={height}
        className={className}
        onError={() => setFailed(true)}
        unoptimized
      />
    );
  };

  useEffect(() => {
    const load = async () => {
      setError(null);
      setLoading(true);
      try {
        const { data: auth } = await supabase.auth.getUser();
        const user = auth.user;
        if (!user) { setError("Niet ingelogd"); setLoading(false); return; }

        const { data: reg, error: regErr } = await supabase
          .from("registries")
          .select("id, registry_members!inner(user_id, role)")
          .eq("registry_members.user_id", user.id)
          .in("registry_members.role", ["owner", "editor"])
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle<RegistryRow>();
        if (regErr || !reg?.id) { setError("Geen lijst gevonden"); setLoading(false); return; }
        const regId = reg.id;
        setRegistryId(regId);

        const { data: payments, error: payErr } = await supabase
          .from("payments")
          .select("id, registry_id, gift_id, currency, amount, base_amount, fee_amount, net_amount, guest_name, guest_email, message, status, created_at, metadata, payment_method, payment_intent_id, service_fee_mode, platform_fee_percent, stripe_fee_amount, stripe_fee_fixed_amount, stripe_fee_percent, stripe_fee_percent_amount")
          .eq("registry_id", regId)
          .order("created_at", { ascending: false })
          .limit(150);
        if (payErr) throw payErr;
        const payRows = payments ?? [];
        setRows(payRows);

        // Preload gifts meta
        const giftIds = Array.from(
          new Set(
            payRows
              .map((payment) => payment.gift_id)
              .filter((giftId): giftId is string => typeof giftId === "string" && giftId.length > 0),
          ),
        );
        if (giftIds.length > 0) {
          const { data: gifts } = await supabase
            .from("gifts")
            .select("id,title,image_url")
            .in("id", giftIds);
          const meta: Record<string, { title: string; image_url: string | null }> = {};
          (gifts ?? []).forEach((gift) => {
            if (gift?.id) {
              meta[gift.id] = { title: gift.title ?? "", image_url: gift.image_url };
            }
          });
          setGiftMeta(meta);
        }
      } catch (error: unknown) {
        if (error instanceof Error) {
          setError(error.message || "Kon gegevens niet laden");
        } else {
          setError("Kon gegevens niet laden");
        }
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [supabase]);

  const total = useMemo(
    () => rows.reduce((sum, row) => sum + getBaseAmount(row), 0),
    [rows],
  );

  const onExportCsv = async () => {
    if (!registryId || exporting) return;
    setExporting(true);
    try {
      const { data, error } = await supabase
        .from("payments")
        .select("id, registry_id, gift_id, currency, amount, base_amount, fee_amount, net_amount, guest_name, guest_email, message, status, created_at, metadata, payment_method, payment_intent_id, service_fee_mode, stripe_fee_amount")
        .eq("registry_id", registryId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      const items = data ?? [];
      const giftIds = Array.from(
        new Set(
          items
            .map((item) => item.gift_id)
            .filter((giftId): giftId is string => typeof giftId === "string" && giftId.length > 0),
        ),
      );
      const giftTitleMap = new Map<string, string>();
      if (giftIds.length > 0) {
        const { data: giftsRows } = await supabase
          .from("gifts")
          .select("id,title")
          .in("id", giftIds);
        (giftsRows ?? []).forEach((gift) => {
          if (gift?.id) giftTitleMap.set(gift.id, gift.title ?? "");
        });
      }
      const header = ["Gift","Naam","E-mail","Bedrag","Valuta","Servicekosten","Totaal","Naar bruidspaar","Servicekosten","Status","Datum","Bericht","Bijdragers","Betaalmethode"];
      const lines = [header.join(",")];
      for (const r of items) {
        const { base, charge, appFee, net } = computeFeeBreakdown(r);
        const giftTitle = r.gift_id ? giftTitleMap.get(r.gift_id) ?? "" : "";
        const msg = short(normaliseString(r.message ?? r.metadata?.message), 200) || "";
        const others = short(normaliseString(r.metadata?.other_contributors), 200) || "";
        const serviceModeRaw = normaliseString(r.service_fee_mode ?? r.metadata?.service_fee_mode);
        const serviceModeLc = serviceModeRaw.toLowerCase();
        const serviceMode = serviceModeLc === 'owner_pays' ? 'Jullie betalen' : serviceModeLc === 'guest_pays' ? 'Gasten betalen' : '';
        const csvValues: Array<string | number> = [
          giftTitle,
          normaliseString(r.guest_name) || 'Anoniem',
          normaliseString(r.guest_email),
          base,
          (r.currency || 'eur').toUpperCase(),
          appFee,
          charge,
          Math.max(net, 0),
          serviceMode,
          r.status || '',
          new Date(r.created_at).toISOString(),
          msg,
          others,
          normaliseString(r.payment_method ?? r.metadata?.confirmed_payment_method),
        ];
        const cols = csvValues.map(formatCsvValue);
        lines.push(cols.join(','));
      }
      const csv = lines.join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const ts = new Date().toISOString().slice(0,19).replace(/[:T]/g,'-');
      a.href = url;
      a.download = `ontvangen-bijdragen-${ts}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('CSV export failed:', error);
      setError('Export mislukt. Probeer opnieuw.');
    } finally {
      setExporting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#5E3C44]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-center sm:text-left">
          <div className="w-full">
            <h1 className="text-3xl font-semibold text-gray-900">Ontvangen bijdragen</h1>
            <p className="mt-2 text-gray-600">Overzicht van recente betalingen</p>
            <div className="mt-2 text-sm text-gray-700">Totaal ontvangen: <span className="font-semibold">{formatPrice(total)}</span></div>
          </div>
          <div className="sm:mt-0 flex justify-center sm:justify-end">
            <button
              type="button"
              onClick={onExportCsv}
              disabled={exporting || !registryId}
              className="inline-flex items-center gap-2 rounded-full border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-800 hover:bg-gray-50 disabled:opacity-50 transition-colors"
            >
              <Download className="h-4 w-4" />
              Export CSV
            </button>
          </div>
        </div>

        {error && <p className="text-sm text-red-600 mb-4">{error}</p>}

        {/* List */}
        <div className="rounded-2xl bg-white overflow-hidden border border-gray-100">
          <div className="divide-y divide-gray-100">
            {rows.length === 0 && (
              <div className="px-6 py-10 text-sm text-gray-500 text-center">Nog geen betalingen</div>
            )}
            {rows.map((r) => {
              const name = normaliseString(r.guest_name) || 'Anoniem';
              const amount = getBaseAmount(r);
              const date = new Date(r.created_at).toLocaleDateString('nl-NL', { year: 'numeric', month: 'short', day: '2-digit' });
              const pmType = normaliseString(r.payment_method ?? r.metadata?.confirmed_payment_method ?? r.metadata?.payment_method_type).toLowerCase();
              const method = pmType === 'ideal' ? 'via iDEAL' : pmType === 'bancontact' ? 'via Bancontact' : pmType === 'card' ? 'via Creditcard' : 'via Stripe';
              const gift = r.gift_id ? giftMeta[r.gift_id] : undefined;
              const img = gift?.image_url ?? '';
              return (
                <div key={r.id} className="px-4 sm:px-6 py-4 hover:bg-gray-50 transition-colors">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 sm:gap-4">
                      <GiftThumb src={img} alt={gift?.title || 'Gift'} width={100} height={60} className="h-[56px] w-[92px] sm:h-[60px] sm:w-[100px] rounded-xl object-cover" />
                      <div className="min-w-0">
                        <div className="font-medium text-gray-900 truncate">{name}</div>
                        <div className="text-gray-500 text-sm truncate">{method}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 sm:gap-6">
                      <div className="text-left sm:text-right">
                        <div className="font-semibold text-lg text-gray-900">{formatPrice(amount)}</div>
                        <div className="text-gray-500 text-sm">{date}</div>
                      </div>
                      <button
                        type="button"
                        className="inline-flex items-center rounded-full border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-800 hover:bg-gray-50 transition-colors"
                        onClick={() => { setSelected(r); setShowDetails(true); }}
                      >
                        Details
                      </button>
                    </div>
                  </div>
                </div>
            );
          })}
         </div>
       </div>

        {/* Details Modal */}
        {showDetails && selected && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/40" onClick={() => { setShowDetails(false); setSelected(null); }} />
            <div className="relative mx-auto w-full max-w-2xl sm:rounded-3xl rounded-2xl border border-gray-200 bg-white shadow-2xl overflow-hidden max-h-[calc(100vh-2rem)] sm:max-h-[calc(100vh-4rem)] flex flex-col">
              {/* Header */}
              <div className="flex-shrink-0 flex items-center justify-between px-4 sm:px-6 py-4 bg-gradient-to-r from-[#5E3C44]/5 to-transparent">
                <div className="min-w-0">
                  <h2 className="text-xl font-semibold text-gray-900">Bijdrage details</h2>
                  <p className="text-xs text-gray-500">Overzicht van deze betaling</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center rounded-full border border-gray-200 bg-white px-3 py-1 text-sm font-semibold text-gray-900">
                    {formatPrice(getBaseAmount(selected))}
                  </span>
                  <button onClick={() => { setShowDetails(false); setSelected(null); }} className="h-9 w-9 inline-flex items-center justify-center rounded-full border border-gray-200 text-gray-600 hover:bg-gray-50">×</button>
                </div>
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 sm:py-5">
                {/* Gift preview */}
                {(() => {
                  const gift = selected?.gift_id ? giftMeta[selected.gift_id] ?? null : null;
                  const src = gift?.image_url || '';
                  const title = gift?.title || '';
                  return (
                    <div className="mb-5 flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4">
                      <GiftThumb src={src} alt={title || 'Gift'} width={220} height={130} className="w-full sm:w-[220px] h-40 sm:h-[130px] rounded-xl object-cover" />
                      <div className="min-w-0">
                        <div className="mt-1 text-lg font-semibold text-gray-900 break-words">
                          {title || 'Onbekend cadeau'}
                        </div>
                      </div>
                    </div>
                  );
                })()}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-2xl border border-gray-200 bg-white p-4">
                    <div className="flex items-center gap-2 text-gray-500 text-xs font-medium uppercase tracking-wide"><UserIcon className="h-4 w-4" /> Naam</div>
                    <div className="mt-1 text-sm font-semibold text-gray-900">{selected.guest_name || 'Anoniem'}</div>
                  </div>
                  <div className="rounded-2xl border border-gray-200 bg-white p-4">
                    <div className="flex items-center gap-2 text-gray-500 text-xs font-medium uppercase tracking-wide"><Mail className="h-4 w-4" /> E‑mail</div>
                    <div className="mt-1 text-sm font-semibold text-gray-900 break-all">{selected.guest_email || '–'}</div>
                  </div>
                  <div className="rounded-2xl border border-gray-200 bg-white p-4">
                    <div className="flex items-center gap-2 text-gray-500 text-xs font-medium uppercase tracking-wide"><Calendar className="h-4 w-4" /> Datum</div>
                    <div className="mt-1 text-sm font-semibold text-gray-900">{new Date(selected.created_at).toLocaleString('nl-NL')}</div>
                  </div>
                  <div className="rounded-2xl border border-gray-200 bg-white p-4">
                    <div className="flex items-center gap-2 text-gray-500 text-xs font-medium uppercase tracking-wide">Status</div>
                    <div className="mt-2">
                      {normaliseString(selected.status).toLowerCase() === 'succeeded' ? (
                        <span className="inline-flex items-center gap-2 rounded-full bg-green-50 px-3 py-1 text-sm font-semibold text-green-700"><CheckCircle2 className="h-4 w-4" /> Geslaagd</span>
                      ) : (
                        <span className="inline-flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1 text-sm font-semibold text-amber-700"><AlertTriangle className="h-4 w-4" /> {selected.status || ''}</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Cost breakdown */}
                {(() => {
                  const breakdown = computeFeeBreakdown(selected);
                  const serviceMode = normaliseString(
                    selected.service_fee_mode ?? selected.metadata?.service_fee_mode,
                  ).toLowerCase();
                  const serviceModeLabel = serviceMode === 'owner_pays' ? 'Jullie betalen'
                    : serviceMode === 'guest_pays' ? 'Gasten betalen'
                    : 'Onbekend';
                  const netDisplay = Math.max(breakdown.net, 0);
                  return (
                    <div className="mt-5 rounded-2xl border border-gray-200 bg-gray-50 p-4">
                      <div className="mb-2 text-xs font-medium uppercase tracking-wide text-gray-500">Kostenoverzicht</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-sm text-gray-800">
                        <div className="flex items-center justify-between sm:block">
                          <span className="text-gray-500 block text-xs uppercase tracking-wide whitespace-nowrap">Bedrag</span>
                          <span className="font-semibold">{formatPrice(breakdown.base)}</span>
                        </div>
                        <div className="flex items-center justify-between sm:block">
                          <span className="text-gray-500 block text-xs uppercase tracking-wide whitespace-nowrap">Servicekosten</span>
                          <span className="font-semibold">{formatPrice(breakdown.appFee)}</span>
                        </div>
                        {/* Stripe kosten removed: covered by Trouly kosten */}
                        <div className="flex items-center justify-between sm:block">
                          <span className="text-gray-500 block text-xs uppercase tracking-wide whitespace-nowrap">Totaal</span>
                          <span className="font-semibold">{formatPrice(breakdown.charge)}</span>
                        </div>
                        <div className="flex items-center justify-between sm:block">
                          <span className="text-gray-500 block text-xs uppercase tracking-wide whitespace-nowrap">Te ontvangen</span>
                          <span className="font-semibold">{formatPrice(netDisplay)}</span>
                        </div>
                      </div>
                      <div className="mt-3 text-xs text-gray-500">
                        Servicekosten: <span className="font-medium text-gray-700">{serviceModeLabel}</span>
                      </div>
                    </div>
                  );
                })()}

                {/* Long fields */}
                <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4">
                    <div className="flex items-center gap-2 text-gray-500 text-xs font-medium uppercase tracking-wide"><MessageSquareText className="h-4 w-4" /> Bericht</div>
                    <div className="mt-2 text-sm text-gray-800 whitespace-pre-wrap break-words min-h-[2rem]">{normaliseString(selected.message ?? selected.metadata?.message) || '–'}</div>
                  </div>
                  <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4">
                    <div className="flex items-center gap-2 text-gray-500 text-xs font-medium uppercase tracking-wide"><Users className="h-4 w-4" /> Andere bijdragers</div>
                    <div className="mt-2 text-sm text-gray-800 whitespace-pre-wrap break-words min-h-[2rem]">{normaliseString(selected.metadata?.other_contributors) || '–'}</div>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="px-6 pb-5 text-right">
                <button onClick={() => { setShowDetails(false); setSelected(null); }} className="inline-flex items-center rounded-full border border-gray-300 bg-white px-5 py-2 text-sm font-semibold text-gray-800 hover:bg-gray-50">Sluiten</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
