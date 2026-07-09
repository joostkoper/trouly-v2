'use client';

import Image from 'next/image';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createSupabaseClient } from '@/lib/supabase';
// Using canonical table name directly
import { formatDate, formatPrice } from '@/lib/utils';
import { DEFAULT_COVER_IMAGE } from '@/lib/defaults';
import { Mail, Globe, Eye, EyeOff, Lock, Unlock, Share2, CheckCircle2, Circle, ChevronDown, Gift as GiftIcon, CreditCard, Percent, MessageCircleHeart, Paintbrush, Layout, Image as ImageIcon, Link2 } from 'lucide-react';
import DashboardCard from '@/components/dashboard/DashboardCard';
import type { User } from '@supabase/supabase-js';
import type { Couple } from '@/types';
import type { WeddingSite, WeddingSiteSection } from '@/types/wedding-site';
import { ShareModal } from '@/components/dashboard/share-modal';
import { VisibilityModal } from '@/components/dashboard/visibility-modal';
import { PasswordModal } from '@/components/dashboard/password-modal';
import { Toast } from '@/components/ui/toast';
import { useToast } from '@/hooks/useToast';

export default function DashboardPage() {
  const supabase = useMemo(() => createSupabaseClient(), []);
  const router = useRouter();
  const searchParams = useSearchParams();

  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [resendingVerify, setResendingVerify] = useState(false);
  const [showVerifyModal, setShowVerifyModal] = useState(false);

  const [couple, setCouple] = useState<DashboardRegistry | null>(null);
  const [giftCount, setGiftCount] = useState(0);
  const [payments, setPayments] = useState<PaymentSummary[]>([]);
  const [stripeStatus, setStripeStatus] = useState<StripeStatus | null>(null);
  const [weddingSite, setWeddingSite] = useState<WeddingSite | null>(null);
  const [weddingSections, setWeddingSections] = useState<WeddingSiteSection[]>([]);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showVisibilityModal, setShowVisibilityModal] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const { toast, showToast, hideToast } = useToast();
  const stripeSyncedRef = useRef<boolean>(false);

type StripeStatus = {
  connected: boolean;
  charges_enabled: boolean;
  payouts_enabled: boolean;
  details_submitted: boolean;
  requirements?: { currently_due?: string[] } | null;
};

type PaymentSummary = {
  createdAt: string;
  amount: number;
  declaredBaseAmount: number | null;
  metadata: Record<string, unknown> | null;
};

type DashboardRegistry = Couple & {
  payment_methods_enabled?: Record<string, boolean> | null;
  stripe_charges_enabled?: boolean | null;
  stripe_payouts_enabled?: boolean | null;
  stripe_details_submitted?: boolean | null;
};

const toNumber = (value: unknown): number | null => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};

const sendVerificationEmail = async (redirect = '/auth/verified') => {
    if (resendingVerify) return;
    try {
      setResendingVerify(true);
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch('/api/email/couple-verify', {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({ redirect }),
      });
      if (!res.ok) {
        throw new Error(`Request failed with status ${res.status}`);
      }
      showToast('Verificatie‑mail verzonden.');
    } catch (error) {
      console.error('Failed to send verification email', error);
      showToast('Verzenden mislukt. Probeer opnieuw.');
    } finally {
      setResendingVerify(false);
    }
  };

  const applyCoupleUpdate = useCallback((updated: Partial<DashboardRegistry>) => {
    setCouple((prev) => {
      if (!prev) {
        return updated && 'id' in updated ? (updated as DashboardRegistry) : prev;
      }
      return { ...prev, ...updated };
    });
  }, [setCouple]);

  const copyWeddingLink = useCallback(async () => {
    const slug = couple?.slug;
    if (!slug) return;
    const url = `${window.location.origin}/${slug}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast('Wedding website link gekopieerd.');
    } catch {
      showToast('Kon link niet kopieren.');
    }
  }, [showToast, couple?.slug]);

  const openWeddingPreview = useCallback(() => {
    const slug = couple?.slug;
    if (!slug) return;
    const url = `${window.location.origin}/${slug}?preview=true`;
    window.open(url, '_blank');
  }, [couple?.slug]);

  const getBaseAmount = useCallback((payment: PaymentSummary) => {
    if (payment.declaredBaseAmount != null && Number.isFinite(payment.declaredBaseAmount)) {
      return payment.declaredBaseAmount;
    }

    const metaBaseRaw = payment.metadata ? (payment.metadata['base_amount_cents'] as unknown) : undefined;
    const metaNumber = toNumber(metaBaseRaw);
    if (metaNumber != null) {
      return metaNumber / 100;
    }

    return payment.amount;
  }, []);

  useEffect(() => {
    const verifyStatus = searchParams?.get('verify');
    if (!verifyStatus) return;

    const syncVerification = async () => {
      try {
        if (verifyStatus === 'success') {
          const { data } = await supabase.auth.refreshSession();
          const refreshedUser = (data.session?.user ?? data.user ?? null) as User | null;
          if (refreshedUser) {
            setUser(refreshedUser);
            const metadataFlag = (refreshedUser.user_metadata as Record<string, unknown> | undefined)?.trouly_email_verified;
            if (metadataFlag === true) {
              showToast('E‑mailadres bevestigd.');
            } else {
              showToast('Kon verificatie niet bevestigen. Probeer opnieuw.');
            }
          } else {
            showToast('Kon verificatie niet bevestigen. Probeer opnieuw.');
          }
        } else if (verifyStatus === 'failed') {
          showToast('Verificatie mislukt. Probeer het opnieuw.');
        }
      } finally {
        router.replace('/dashboard');
      }
    };

    syncVerification();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  // Load user, couple and gifts
  useEffect(() => {
    let rtChannel: ReturnType<typeof supabase.channel> | null = null;
    const bootstrap = async () => {
      const { data: { user: rawUser } } = await supabase.auth.getUser();
      let user = rawUser;
      try {
        const flag = Boolean((rawUser?.user_metadata as Record<string, unknown> | undefined)?.trouly_email_verified === true);
        if (rawUser && !flag) {
          await supabase.auth.refreshSession();
          const { data: { user: refUser } } = await supabase.auth.getUser();
          user = refUser ?? rawUser;
        }
      } catch {}
      setUser(user);

      if (!user) {
        router.push('/auth');
        return;
      }

      // Load registry via membership (owner/editor)
      const { data: coupleData, error: coupleErr } = await supabase
        .from('registries')
        .select('*, registry_members!inner(user_id, role)')
        .eq('registry_members.user_id', user.id)
        .in('registry_members.role', ['owner','editor'])
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (coupleErr || !coupleData) {
        router.push('/onboarding');
        return;
      }

      const registry = coupleData as DashboardRegistry;
      setCouple(registry);

      try {
        const weddingRes = await fetch('/api/wedding-sites/current', { credentials: 'include' });
        if (weddingRes.ok) {
          const weddingData = await weddingRes.json();
          setWeddingSite(weddingData.site ?? null);
          setWeddingSections(weddingData.sections ?? []);
        }
      } catch {}

      // Load minimal gifts data (only id) to determine if at least one gift exists
      interface GiftRow { id: string }
      const { data: giftsData } = await supabase
        .from('gifts')
        .select('id')
        .eq('registry_id', registry.id)
        .order('updated_at', { ascending: false })
        .returns<GiftRow[]>();
      setGiftCount((giftsData ?? []).length);

      // Load payments for contributions widgets
      interface PaymentRow {
        created_at: string;
        amount: number | string | null;
        base_amount: number | string | null;
        metadata: Record<string, unknown> | null;
      }

      const { data: paymentsData } = await supabase
        .from('payments')
        .select('created_at, amount, base_amount, metadata')
        .eq('registry_id', registry.id)
        .eq('status', 'succeeded')
        .order('created_at', { ascending: false })
        .returns<PaymentRow[]>();
      const normalizedPayments: PaymentSummary[] = (paymentsData ?? []).map((row) => ({
        createdAt: row.created_at,
        amount: toNumber(row.amount) ?? 0,
        declaredBaseAmount: toNumber(row.base_amount),
        metadata: row.metadata ?? null,
      }));
      setPayments(normalizedPayments);

      // Derive Stripe status from cached registry fields to avoid slow remote calls
      setStripeStatus({
        connected: Boolean(registry.stripe_account_id),
        charges_enabled: Boolean(registry.stripe_charges_enabled),
        payouts_enabled: Boolean(registry.stripe_payouts_enabled),
        details_submitted: Boolean(registry.stripe_details_submitted),
        requirements: null,
      });

      setLoading(false);

      // Realtime: react to couple updates (cover image, privacy, password)
      rtChannel = supabase
        .channel(`registry:${registry.id}`)
        .on(
          'postgres_changes',
          { event: 'UPDATE', schema: 'public', table: 'registries', filter: `id=eq.${registry.id}` },
          (payload) => {
            setCouple((prev) => (prev ? { ...prev, ...(payload.new as Partial<DashboardRegistry>) } : prev));
          }
        )
        .subscribe();
    };

    bootstrap();

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user || null);
    });
    return () => {
      sub.subscription.unsubscribe();
      if (rtChannel) {
        supabase.removeChannel(rtChannel);
      }
    };
  }, [router, supabase]);

  const contributionsTodayAmount = useMemo(() => {
    const today = new Date();
    return payments.reduce((acc, payment) => {
      const created = new Date(payment.createdAt);
      const isToday = created.getFullYear() === today.getFullYear()
        && created.getMonth() === today.getMonth()
        && created.getDate() === today.getDate();
      if (!isToday) return acc;
      return acc + getBaseAmount(payment);
    }, 0);
  }, [payments, getBaseAmount]);

  const totalReceived = useMemo(() => {
    return payments.reduce((sum, payment) => sum + getBaseAmount(payment), 0);
  }, [payments, getBaseAmount]);

  const averageContribution = useMemo(() => {
    if (payments.length === 0) return 0;
    return totalReceived / payments.length;
  }, [payments, totalReceived]);

  const contributionsCount = payments.length;

  // Payment methods summary (driven by registry settings when available)
  const enabledMap = useMemo(() => {
    const raw = couple?.payment_methods_enabled;
    return {
      ideal: raw?.ideal ?? true,
      card: raw?.card ?? true,
      bancontact: raw?.bancontact ?? false,
    };
  }, [couple]);
  const idealEnabled = enabledMap.ideal;
  const cardEnabled = enabledMap.card;
  const bancontactEnabled = enabledMap.bancontact;

  // Checklist derived state
  const metadataFlag = (user?.user_metadata as Record<string, unknown> | undefined)?.trouly_email_verified;
  const emailConfirmed = metadataFlag === true;
  // Stripe readiness
  const stripeConnected = Boolean(stripeStatus?.connected);
  const stripeChargesEnabled = Boolean(stripeStatus?.charges_enabled);
  const stripePayoutsEnabled = Boolean(stripeStatus?.payouts_enabled);
  const stripeDetailsSubmitted = Boolean(stripeStatus?.details_submitted);
  const stripeReady = stripeConnected && stripeChargesEnabled && stripePayoutsEnabled && stripeDetailsSubmitted;
  const stripeIsReady = stripeReady;

  // Keep stripeStatus in sync with latest couple fields (from realtime updates)
  useEffect(() => {
    if (!couple) return;
    setStripeStatus((prev) => ({
      connected: Boolean(couple.stripe_account_id),
      charges_enabled: Boolean(couple.stripe_charges_enabled),
      payouts_enabled: Boolean(couple.stripe_payouts_enabled),
      details_submitted: Boolean(couple.stripe_details_submitted),
      requirements: prev?.requirements ?? null,
    }));
  }, [couple]);

  // Background refresh Stripe status (non-blocking) when not fully ready
  useEffect(() => {
    if (!couple) return;
    const needSync = !(couple.stripe_details_submitted && couple.stripe_charges_enabled && couple.stripe_payouts_enabled);
    if (!needSync || stripeSyncedRef.current) return;
    let canceled = false;
    const doSync = async () => {
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData?.session?.access_token;
        const res = await fetch('/api/stripe/account/status?sync=1', {
          method: 'GET',
          credentials: 'include',
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });
        if (!res.ok) return;
        const json = await res.json().catch(() => null) as Partial<StripeStatus> | null;
        if (canceled || !json) return;
        setStripeStatus({
          connected: Boolean(json.connected),
          charges_enabled: Boolean(json.charges_enabled),
          payouts_enabled: Boolean(json.payouts_enabled),
          details_submitted: Boolean(json.details_submitted),
          requirements: json.requirements ?? null,
        });
        stripeSyncedRef.current = true;
      } catch {}
    };
    // Schedule after first paint to keep initial load snappy
    const t = setTimeout(doSync, 0);
    return () => { canceled = true; clearTimeout(t); };
  }, [couple, supabase]);

  // Treat charges_enabled as payment methods configured for now
  const paymentsConfigured = stripeChargesEnabled;
  // Consider service fee configured when a mode is set on couple
  const serviceFeeConfigured = Boolean(couple?.service_fee_mode);
  const hasAtLeastOneGift = giftCount > 0;
  const defaultGreeting = 'Jullie persoonlijke bericht komt hier...';
  const greetingSet = Boolean(couple?.greeting && couple.greeting.trim() && couple.greeting.trim() !== defaultGreeting);
  // Thank-you page configured when seen/saved at least once
  const thankyouConfigured = Boolean(couple?.thankyou_updated_at);
  const activationPaid = Boolean(couple?.activation_paid_at);
  const canPublishRegistry = hasAtLeastOneGift && greetingSet && (paymentsConfigured || stripeReady) && activationPaid;
  const isPublic = Boolean(couple && couple.is_public === true && activationPaid);

  // Derive a single display status for Stripe
  let stripeDisplay: { label: string; color: 'green' | 'yellow' | 'red' | 'gray'; icon: 'check' | 'clock' | 'alert' | 'dot'; helper?: string } = { label: 'Niet gekoppeld', color: 'gray', icon: 'dot' };
  const needsActionCount = stripeStatus?.requirements?.currently_due?.length ?? 0;
  if (!stripeConnected) {
    stripeDisplay = { label: 'Niet gekoppeld', color: 'gray', icon: 'dot' };
  } else if (!stripeDetailsSubmitted) {
    stripeDisplay = { label: 'Onboarding niet voltooid', color: 'yellow', icon: 'clock' };
  } else if (needsActionCount > 0) {
    stripeDisplay = { label: 'Actie vereist in Stripe', color: 'red', icon: 'alert', helper: `${needsActionCount} open punt${needsActionCount > 1 ? 'en' : ''}` };
  } else if (!stripeChargesEnabled || !stripePayoutsEnabled) {
    stripeDisplay = { label: 'In beoordeling', color: 'yellow', icon: 'clock' };
  } else {
    stripeDisplay = { label: 'Verbonden', color: 'green', icon: 'check' };
  }

  const stripeDotClass = stripeDisplay.color === 'green'
    ? 'bg-green-500'
    : (stripeDisplay.color === 'yellow' || stripeDisplay.color === 'red')
      ? 'bg-yellow-500'
      : 'bg-gray-400';

  // Removed legacy in-dashboard checklist UI; prerequisites are still computed above

  // Visibility handled via modal now

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#5E3C44]" />
      </div>
    );
  }

  if (!user || !couple) {
    return null;
  }

  const coverUrl = couple.cover_image_url || DEFAULT_COVER_IMAGE;
  const hasPassword = couple.requiresPassword ?? Boolean(couple.password_hash);
  const weddingIsPublic = Boolean(weddingSite?.visibility === 'public' && weddingSite?.published_at);
  const weddingStatusLabel = weddingIsPublic ? 'Public' : 'Privé';
  const welcomeSectionId = weddingSections.find((section) => section.type === 'welcome')?.id ?? '';

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-100 via-white to-white py-8">
      <div className="mx-auto w-full max-w-7xl px-6 lg:px-8 2xl:max-w-[1600px]">
        {/* No verify banner here. We'll gate only when making public. */}

        {/* Header */}
        <div className="w-full max-w-6xl mx-auto mb-12">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="text-left">
              <h1 className="text-2xl sm:text-3xl font-semibold text-gray-900">Jullie dashboard</h1>
              <p className="text-gray-600">Snel overzicht van cadeaus en instellingen</p>
            </div>
            <div className="mt-0 flex items-center justify-start lg:justify-end gap-3 flex-wrap">
            <button
              onClick={() => {
                if (!canPublishRegistry) { showToast('Voltooi eerst alle stappen in de checklist, inclusief activatie.'); return; }
                setShowVisibilityModal(true);
              }}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium border transition ${
                isPublic
                  ? 'border-green-300 bg-white text-gray-800 hover:bg-green-50'
                  : 'border-gray-300 bg-white text-gray-800 hover:bg-gray-50'
              }`}
            >
              {isPublic ? (
                <>
                  <Globe className="h-5 w-5 text-gray-600" />
                  <div className="relative">
                    <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                    <div className="absolute inset-0 w-2 h-2 bg-green-400 rounded-full animate-ping opacity-75"></div>
                  </div>
                  <span>Openbaar</span>
                </>
              ) : (
                <>
                  <EyeOff className="h-5 w-5 text-gray-600" />
                  <div className="w-2 h-2 bg-gray-400 rounded-full"></div>
                  <span>Privé</span>
                </>
              )}
            </button>
            <button
              onClick={() => setShowShareModal(true)}
              className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium border border-gray-300 bg-white text-gray-800 transition hover:bg-gray-50"
            >
              <Share2 className="h-4 w-4 text-gray-700" />
              <span>Delen</span>
            </button>
            <button
              type="button"
              onClick={() => setShowPasswordModal(true)}
              className={`inline-flex items-center justify-center rounded-full p-2 text-sm text-gray-700 transition-colors border ${
                hasPassword
                  ? 'bg-[#5E3C44]/10 border-[#5E3C44]/40 hover:bg-[#5E3C44]/15'
                  : 'bg-white border-gray-300 hover:bg-gray-50'
              }`}
              aria-label="Beheer wachtwoord"
            >
              {hasPassword ? (
                <Lock className="h-4 w-4 text-[#5E3C44]" />
              ) : (
                <Unlock className="h-4 w-4 text-gray-400" />
              )}
            </button>
            </div>
          </div>
        </div>

        {/* Wedding website */}
        <section className="w-full max-w-6xl mx-auto mb-12">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Wedding website</h2>
              <p className="text-sm text-gray-600">Bouw jullie complete trouwsite met alle details en jullie cadeaulijst.</p>
            </div>
            <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${weddingIsPublic ? 'border-green-200 bg-green-50 text-green-700' : 'border-gray-200 bg-gray-50 text-gray-600'}`}>
              <span className={`h-2 w-2 rounded-full ${weddingIsPublic ? 'bg-green-500' : 'bg-gray-400'}`} />
              {weddingStatusLabel}
            </span>
          </div>
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[55fr_45fr]">
            <div className="relative overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
              <div className="relative h-48 sm:h-56">
                <Image src={coverUrl} alt="Wedding website preview" fill className="object-cover" sizes="(min-width: 1024px) 60vw, 100vw" />
                <div className="absolute inset-0 bg-gradient-to-r from-black/40 via-black/20 to-transparent" />
                <div className="absolute bottom-4 left-4 rounded-2xl bg-white/90 px-4 py-3 backdrop-blur">
                  <div className="text-xs uppercase tracking-[0.3em] text-gray-500">Website</div>
                  <div className="mt-1 text-sm font-semibold text-gray-900">{couple.partner1_name} & {couple.partner2_name}</div>
                  {couple.wedding_date && (
                    <div className="text-xs text-gray-600 mt-1">{formatDate(couple.wedding_date)}</div>
                  )}
                </div>
              </div>
              <div className="flex items-center justify-between border-t border-gray-200 px-4 py-3 text-xs text-gray-600">
                <span>Publieke URL</span>
                <span className="font-semibold">{couple?.slug ? `/${couple.slug}` : 'Nog geen URL'}</span>
              </div>
            </div>
            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <button
                  type="button"
                  onClick={() => router.push('/website/builder')}
                  className="flex items-center gap-2 rounded-xl border border-gray-200 px-3 py-2 font-semibold text-gray-700 hover:bg-gray-50"
                >
                  <Globe className="h-4 w-4" />
                  Website bewerken
                </button>
                <button
                  type="button"
                  onClick={() => router.push('/website/builder?tab=design')}
                  className="flex items-center gap-2 rounded-xl border border-gray-200 px-3 py-2 font-semibold text-gray-700 hover:bg-gray-50"
                >
                  <Paintbrush className="h-4 w-4" />
                  Design
                </button>
                <button
                  type="button"
                  onClick={() => router.push('/website/builder?tab=content')}
                  className="flex items-center gap-2 rounded-xl border border-gray-200 px-3 py-2 font-semibold text-gray-700 hover:bg-gray-50"
                >
                  <Layout className="h-4 w-4" />
                  Content
                </button>
                <button
                  type="button"
                  onClick={() => router.push(`/website/builder?tab=content${welcomeSectionId ? `&section=${welcomeSectionId}` : ''}`)}
                  className="flex items-center gap-2 rounded-xl border border-gray-200 px-3 py-2 font-semibold text-gray-700 hover:bg-gray-50"
                >
                  <ImageIcon className="h-4 w-4" />
                  Omslagfoto
                </button>
                <button
                  type="button"
                  onClick={copyWeddingLink}
                  className="flex items-center gap-2 rounded-xl border border-gray-200 px-3 py-2 font-semibold text-gray-700 hover:bg-gray-50"
                >
                  <Link2 className="h-4 w-4" />
                  URL & delen
                </button>
                <button
                  type="button"
                  onClick={openWeddingPreview}
                  className="flex items-center gap-2 rounded-xl border border-gray-900 bg-black px-3 py-2 font-semibold text-white hover:bg-gray-900"
                >
                  <Eye className="h-4 w-4" />
                  Voorbeeld
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Hero (cover + knoppen) */}
        <section className="grid grid-cols-1 lg:grid-cols-[60fr_40fr] gap-12 items-center w-full max-w-6xl mx-auto">
          {/* Left: grote cover (±58%) */}
          <div>
            <div className="relative rounded-2xl overflow-hidden shadow-md hover:shadow-lg transition-shadow duration-300 w-full h-[360px]">
              <Image src={coverUrl} alt="Omslagfoto" fill className="object-cover rounded-2xl" sizes="(min-width: 1024px) 60vw, 100vw" />
            </div>
          </div>

          {/* Right: 2x2 cards (±42%) */}
          <div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-8 content-center">
              <DashboardCard
                title="Cadeaus toevoegen"
                description="Voeg cadeaus toe die echt bij jullie verhaal passen."
                icon={<GiftIcon className="h-6 w-6 text-[#5E3C44]" />}
                href="/cadeaus/inspiratie"
              />
              <DashboardCard
                title="Betaalmethoden"
                description="Laat gasten veilig bijdragen via hun favoriete betaalwijze."
                icon={<CreditCard className="h-6 w-6 text-[#5E3C44]" />}
                href="/mijn-cadeaulijst?overlay=betaalmethoden"
              />
              <DashboardCard
                title="Servicekosten"
                description="Bekijk de verwerkingskosten voor bijdragen."
                icon={<Percent className="h-6 w-6 text-[#5E3C44]" />}
                href="/dashboard/servicekosten"
              />
              <DashboardCard
                title="Bedanktekst"
                description="Laat gasten een warm bericht zien na hun bijdrage."
                icon={<MessageCircleHeart className="h-6 w-6 text-[#5E3C44]" />}
                href="/dashboard/bedankjes"
              />
            </div>
          </div>
        </section>

        {/* Ontvangen bijdragen */}
        <section className="w-full max-w-6xl mx-auto py-10 border-t border-gray-100 mt-8">
          <div className="flex flex-col sm:flex-row sm:items-start sm:gap-8">
            <div className="shrink-0">
              <h3 className="text-lg font-semibold text-gray-900">Ontvangen bijdragen</h3>
              <p className="text-sm text-gray-600">Alle bijdragen in één overzicht</p>
            </div>
            {/* Vertical divider on desktop */}
            <div className="hidden sm:block w-px bg-gray-200 self-stretch" />

            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mt-4 sm:mt-0 text-left">
              <div>
                <p className="text-2xl font-bold text-black">{formatPrice(totalReceived)}</p>
                <p className="mt-1 text-xs text-gray-500">Totaal Ontvangen</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-black">{formatPrice(contributionsTodayAmount)}</p>
                <p className="mt-1 text-xs text-gray-500">Ontvangen Vandaag</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-black">{formatPrice(averageContribution)}</p>
                <p className="mt-1 text-xs text-gray-500">Gemiddelde Bijdrage</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-black">{contributionsCount}</p>
                <p className="mt-1 text-xs text-gray-500">Aantal Bijdragen</p>
              </div>
            </div>
          </div>
        </section>

        {/* Vereenvoudigde bijdrage‑samenvatting hierboven toont kerncijfers */}

        {/* Legacy checklist removed; replaced by floating Setup Guide on /mijn-cadeaulijst */}

        {/* Quick actions removed per request */}

        {/* Modals */}
        {couple && (
          <ShareModal
            open={showShareModal}
            onOpenChange={setShowShareModal}
            couple={couple}
            onCoupleUpdated={applyCoupleUpdate}
            onShowToast={showToast}
          />
        )}

        {couple && (
          <VisibilityModal
            open={showVisibilityModal}
            onOpenChange={setShowVisibilityModal}
            couple={couple}
            initialVisibility={couple.is_public === false ? 'private' : 'public'}
            onSaved={(isPublicValue) => applyCoupleUpdate({ is_public: isPublicValue })}
            onShowToast={showToast}
            canMakePublic={canPublishRegistry}
          />
        )}

        {/* Verify Email Modal (only when attempting to change visibility while unverified) */}
        {showVerifyModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-gray-900">Bevestig je e‑mail</h2>
                <button onClick={() => setShowVerifyModal(false)} className="text-gray-400 hover:text-gray-600">
                  ×
                </button>
              </div>
              <div className="flex items-start gap-3 mb-4">
                <Mail className="h-5 w-5 text-gray-600 mt-0.5" />
                <p className="text-sm text-gray-700">
                  Bevestig je e‑mail om je lijst openbaar te maken. Klik hieronder om de verificatie‑mail te sturen.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  onClick={() => sendVerificationEmail('/dashboard')}
                  disabled={resendingVerify}
                  className={`flex-1 rounded-full px-4 py-2 text-sm text-white ${resendingVerify ? 'bg-[#5E3C44]/60 cursor-not-allowed' : 'bg-[#5E3C44] hover:bg-[#4A2D35]'}`}
                >
                  {resendingVerify ? 'Versturen…' : 'Stuur verificatie‑mail'}
                </button>
                <button
                  onClick={() => {
                    setShowVerifyModal(false);
                    router.push('/account');
                  }}
                  className="flex-1 rounded-full border border-gray-300 bg-white px-4 py-2 text-sm text-gray-800 text-center hover:bg-gray-50"
                >
                  E‑mail wijzigen
                </button>
              </div>
            </div>
          </div>
        )}

        {couple && (
          <PasswordModal
            open={showPasswordModal}
            onOpenChange={setShowPasswordModal}
            couple={couple}
            onCoupleUpdated={applyCoupleUpdate}
            onShowToast={showToast}
          />
        )}

        {/* Toast notifications */}
        <Toast message={toast.message} isVisible={toast.isVisible} onClose={hideToast} />
      </div>
    </div>
  );
}
