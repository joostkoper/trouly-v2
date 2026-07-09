'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { createSupabaseClient } from '@/lib/supabase';
// Using canonical table name directly
import { EditDetailsDrawer } from '@/components/couples/edit-details-drawer';
import { CoverImageUpload } from '@/components/couples/cover-image-upload';
import { DashboardMenu } from '@/components/dashboard/dashboard-menu';
import { GiftGrid } from '@/components/gifts/gift-grid';
import { useGiftSubscription } from '@/hooks/useGiftSubscription';
import { AnimatePresence, motion } from 'framer-motion';
import { Toast } from '@/components/ui/toast';
import { useToast } from '@/hooks/useToast';
import type { RealtimeChannel, User } from '@supabase/supabase-js';
import type { Couple, Gift } from '@/types';
import { getFontById } from '@/lib/fonts';
import { slugify } from '@/lib/utils';
import { DesignDrawer } from '@/components/dashboard/design-drawer';
import type { CoverBaseLayout, CoverHPos } from '@/lib/cover-layouts';
import { DEFAULT_COVER_BASE } from '@/lib/cover-layouts';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import SetupGuideFloating from '@/components/checklist/SetupGuideFloating';
import RegistryActivation from '@/components/RegistryActivation';
import { VisibilityModal } from '@/components/dashboard/visibility-modal';

type PaymentMethods = {
  ideal?: boolean | null;
  card?: boolean | null;
  bancontact?: boolean | null;
} | null;

type DashboardCouple = Couple & {
  payment_methods_enabled?: PaymentMethods;
};

type RegistryMember = {
  user_id: string;
  role: string;
};

type RegistryRow = DashboardCouple & {
  registry_members: RegistryMember[];
};

export default function DashboardPage() {
  const [user, setUser] = useState<User | null>(null);
  const [couple, setCouple] = useState<DashboardCouple | null>(null);
  const [loading, setLoading] = useState(true);
  const [isDetailsDrawerOpen, setIsDetailsDrawerOpen] = useState(false);
  const [orderedGifts, setOrderedGifts] = useState<Gift[]>([]);
  const [selectedGiftIds, setSelectedGiftIds] = useState<string[]>([]);
  const [confirmHideGiftId, setConfirmHideGiftId] = useState<string | null>(null);
  const [confirmBulkOpen, setConfirmBulkOpen] = useState(false);
  const [pendingHideIds, setPendingHideIds] = useState<string[]>([]);
  const [pendingDeleteIds, setPendingDeleteIds] = useState<string[]>([]);
  const [confirmDeleteGiftId, setConfirmDeleteGiftId] = useState<string | null>(null);
  const [confirmBulkDeleteOpen, setConfirmBulkDeleteOpen] = useState(false);
  const [isDesignDrawerOpen, setIsDesignDrawerOpen] = useState(false);
  const [selectedFontId, setSelectedFontId] = useState<string | undefined>(undefined);
  const [selectedColor, setSelectedColor] = useState<string | undefined>(undefined);
  const [selectedOverlayOpacity, setSelectedOverlayOpacity] = useState<number | undefined>(undefined);
  const [selectedBase, setSelectedBase] = useState<CoverBaseLayout | undefined>(undefined);
  const [selectedHPos, setSelectedHPos] = useState<CoverHPos | undefined>(undefined);
  const [selectedLayoutVPos, setSelectedLayoutVPos] = useState<string | undefined>(undefined);
  const [selectedTextAlign, setSelectedTextAlign] = useState<string | undefined>(undefined);
  const [shouldRefetchAfterAdd, setShouldRefetchAfterAdd] = useState(false);
  const [resendingVerify, setResendingVerify] = useState(false);
  const [showVisibilityModal, setShowVisibilityModal] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const supabase = useMemo(() => createSupabaseClient(), []);
  const { toast, showToast, hideToast } = useToast();
  const searchParams = useSearchParams();
  const debugMode = (searchParams?.get('debug') === '1');

  // Use the real-time gift subscription hook
  const { gifts: liveGifts, removeGift, refetch } = useGiftSubscription(couple?.id || null);

  useEffect(() => {
    let canceled = false;
    let rtChannel: RealtimeChannel | null = null;

    const bootstrap = async () => {
      const { data } = await supabase.auth.getUser();
      if (canceled) return;
      let authUser = data.user ?? null;
      // Ensure we have fresh claims so email verification reflects after clicking link in another browser
      try {
        const verifiedFlag = Boolean((authUser?.user_metadata as Record<string, unknown> | undefined)?.trouly_email_verified === true);
        if (authUser && !verifiedFlag) {
          await supabase.auth.refreshSession();
          const { data: again } = await supabase.auth.getUser();
          authUser = again.user ?? authUser;
        }
      } catch {}
      setUser(authUser);

      if (!authUser) {
        router.push('/auth');
        return;
      }

      const { data: coupleData, error: coupleError } = await supabase
        .from('registries')
        .select('*, registry_members!inner(user_id, role)')
        .eq('registry_members.user_id', authUser.id)
        .in('registry_members.role', ['owner','editor'])
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle<RegistryRow>();

      if (canceled) return;

      if (coupleError || !coupleData) {
        router.push('/onboarding');
        return;
      }

      setCouple(coupleData);
      setSelectedFontId(coupleData.font_id ?? undefined);
      setSelectedColor(coupleData.overlay_text_color ?? undefined);
      setSelectedOverlayOpacity(coupleData.overlay_opacity ?? 0);
      setSelectedBase((coupleData.cover_layout_base ?? DEFAULT_COVER_BASE) as CoverBaseLayout);
      setSelectedHPos((coupleData.cover_layout_hpos ?? 'left') as CoverHPos);
      setSelectedLayoutVPos(coupleData.cover_layout_vpos ?? 'middle');
      setSelectedTextAlign(coupleData.cover_layout_talign ?? coupleData.cover_layout_hpos ?? 'left');
      setLoading(false);

      const open = searchParams?.get('open');
      if (open === 'details') {
        setIsDetailsDrawerOpen(true);
        // Clean the URL so this param doesn't re-trigger after overlay navigation
        try { router.replace('/mijn-cadeaulijst', { scroll: false }); } catch {}
      } else if (open === 'add-gift') {
        router.push('/cadeaus/inspiratie');
      }

      rtChannel = supabase
        .channel(`registry:${coupleData.id}`)
        .on(
          'postgres_changes',
          { event: 'UPDATE', schema: 'public', table: 'registries', filter: `id=eq.${coupleData.id}` },
          (payload) => {
            if (canceled) return;
            setCouple((prev) => (prev ? { ...prev, ...(payload.new as Partial<DashboardCouple>) } : prev));
          },
        )
        .subscribe();
    };

    void bootstrap();

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!canceled) {
        setUser(session?.user ?? null);
      }
    });

    return () => {
      canceled = true;
      sub.subscription.unsubscribe();
      if (rtChannel) {
        supabase.removeChannel(rtChannel);
      }
    };
  }, [router, searchParams, supabase]);

  // Refresh couple after Stripe onboarding sync from PaymentMethodsCard
  useEffect(() => {
    const onStripeSynced = async () => {
      try {
        const { data } = await supabase.auth.getUser();
        const authUser = data.user;
        if (!authUser) return;
        const { data: coupleData } = await supabase
          .from('registries')
          .select('*, registry_members!inner(user_id, role)')
          .eq('registry_members.user_id', authUser.id)
          .in('registry_members.role', ['owner','editor'])
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle<RegistryRow>();
        if (coupleData) setCouple(coupleData);
      } catch {}
    };
    window.addEventListener('trouly:stripe-synced', onStripeSynced as EventListener);
    return () => window.removeEventListener('trouly:stripe-synced', onStripeSynced as EventListener);
  }, [supabase]);

  // Show toast based on query parameter (e.g., ?t=updated, ?t=added, ?t=hidden)
  useEffect(() => {
    const toastParam = searchParams?.get('t');
    if (!toastParam) return;

    if (toastParam === 'updated') {
      showToast('Cadeau bijgewerkt.');
    } else if (toastParam === 'added') {
      showToast('Cadeau toegevoegd.');
      setShouldRefetchAfterAdd(true);
    } else if (toastParam === 'deleted') {
      showToast('Cadeau verwijderd.');
    } else if (toastParam === 'hidden') {
      showToast('Dit cadeau is verborgen, maar er zijn wel bijdragen op gedaan. Je kunt het niet volledig verwijderen vanwege bestaande betalingen.');
    }

    const nextParams = new URLSearchParams(searchParams.toString());
    nextParams.delete('t');
    const nextQuery = nextParams.toString();
    router.replace(`${pathname}${nextQuery ? `?${nextQuery}` : ''}`);
  }, [pathname, router, searchParams, showToast]);

  // Auto-remediation: if list is marked public but prerequisites are not complete,
  // immediately revert to private to avoid exposing an incomplete page for guests.
  // This effect is placed before any early returns to keep hook order stable.
  useEffect(() => {
    let cancelled = false;
    const remediate = async () => {
      try {
        if (!couple || couple.is_public !== true) return;
        // Minimal checks based on current couple state + gift count
        const defaultGreeting = 'Jullie persoonlijke bericht komt hier...';
        const greetingSet = Boolean(couple.greeting && couple.greeting.trim() && couple.greeting.trim() !== defaultGreeting);
        const charges = Boolean(couple?.stripe_charges_enabled);
        const payouts = Boolean(couple?.stripe_payouts_enabled);
        const details = Boolean(couple?.stripe_details_submitted);
        const connected = Boolean(couple?.stripe_account_id);
        const stripeReady = connected && charges && payouts && details;
        const paymentsConfigured = charges;
        const activationPaid = Boolean(couple?.activation_paid_at);
        const { count: giftCount } = await supabase
          .from('gifts')
          .select('id', { count: 'exact', head: true })
          .eq('registry_id', couple.id);
        const hasGift = (giftCount ?? 0) > 0;
        const ok = hasGift && greetingSet && (paymentsConfigured || stripeReady) && activationPaid;
        if (!ok) {
          await supabase.from('registries').update({ is_public: false }).eq('id', couple.id);
          if (!cancelled) {
            setCouple((prev) => (prev ? { ...prev, is_public: false } : prev));
            showToast('We hebben je lijst tijdelijk privé gezet totdat de checklist klaar is.');
          }
        }
      } catch {
        // ignore
      }
    };
    void remediate();
    return () => { cancelled = true; };
  }, [couple, supabase, showToast]);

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
        router.replace('/mijn-cadeaulijst');
      }
    };

    void syncVerification();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  // If opened with ?overlay=... from another page, route into intercepting modal over the dashboard.
  // Handle each distinct overlay value once; reset when overlay param is absent.
  const lastOverlayRef = useRef<string | null>(null);
  useEffect(() => {
    if (loading) return;
    const currentOverlay = ((searchParams?.get('overlay') || '').toLowerCase() || null) as string | null;
    if (!currentOverlay) {
      // Allow handling a future overlay again
      lastOverlayRef.current = null;
      return;
    }
    if (lastOverlayRef.current === currentOverlay) return;
    const to = currentOverlay === 'betaalmethoden'
      ? '/mijn-cadeaulijst/betaalmethoden'
      : currentOverlay === 'betaling'
        ? '/mijn-cadeaulijst/betaling'
        : '';
    if (!to) return;
    lastOverlayRef.current = currentOverlay;
    // Two-step navigation to preserve background entry for back():
    // 1) replace to clean background
    router.replace('/mijn-cadeaulijst', { scroll: false });
    // 2) push overlay route so back() returns to background
    setTimeout(() => {
      const params = new URLSearchParams(searchParams ?? undefined);
      params.delete('overlay');
      const qs = params.toString();
      router.push(qs ? `${to}?${qs}` : to, { scroll: false });
    }, 0);
  }, [loading, router, searchParams]);

  useEffect(() => {
    if (!shouldRefetchAfterAdd) return;
    if (!couple) return;
    refetch?.();
    setShouldRefetchAfterAdd(false);
  }, [shouldRefetchAfterAdd, couple, refetch]);

  const handleAddGift = () => {
    // Keep URL clean; templates page resolves current registry via membership
    router.push('/cadeaus/inspiratie');
  };

  const sendVerificationEmail = async (redirect = '/mijn-cadeaulijst') => {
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
      if (!res.ok) throw new Error(`Status ${res.status}`);
      showToast('Verificatie‑mail verzonden.');
    } catch (err) {
      console.error('Failed to send verification email', err);
      showToast('Verzenden mislukt. Probeer opnieuw.');
    } finally {
      setResendingVerify(false);
    }
  };

  const handleEditGift = (gift: Gift) => {
    const slug = slugify(gift.title || 'cadeau');
    const sid = gift.short_id ?? undefined;
    if (sid) {
      router.push(`/cadeau/${sid}/${slug}/bewerken`);
    } else {
      router.push(`/gifts/${gift.id}/${slug}/edit`);
    }
  };

  const handleDeleteGift = async (gift: Gift) => {
    try {
      const { count } = await supabase
        .from('payments')
        .select('id', { count: 'exact', head: true })
        .eq('gift_id', gift.id);
      const hasContribs = typeof count === 'number' && count > 0;
      if (hasContribs) {
        setConfirmHideGiftId(gift.id);
        return;
      }
      setConfirmDeleteGiftId(gift.id);
    } catch (e) {
      console.error('Error deleting gift:', e);
      showToast('Verwijderen mislukt. Probeer het opnieuw.');
    }
  };

  const refreshCouple = useCallback(async () => {
    if (!couple) return;

    const { data, error } = await supabase
      .from('registries')
      .select('*')
      .eq('id', couple.id)
      .maybeSingle<DashboardCouple>();

    if (!error && data) {
      setCouple(data);
      setSelectedFontId(data.font_id ?? undefined);
      setSelectedColor(data.overlay_text_color ?? undefined);
      setSelectedOverlayOpacity(data.overlay_opacity ?? 0);
    }
  }, [couple, supabase]);

  const handleSaveDetails = async (updatedData: Partial<Couple>) => {
    if (!couple) return;

    // Whitelist fields to avoid sending unknown keys (e.g., __storedWeddingDate)
    const allowedKeys: Array<keyof Couple> = [
      'partner1_name',
      'partner2_name',
      'wedding_date',
      'is_wedding_undecided',
      'greeting',
    ];
    const payload = Object.fromEntries(
      Object.entries(updatedData)
        .filter(([k, v]) => (allowedKeys as string[]).includes(k) && v !== undefined)
    );

    const { error } = await supabase
      .from('registries')
      .update(payload)
      .eq('id', couple.id);

    if (error) {
      console.error('Database error:', error);
      throw new Error(`Failed to update details: ${error.message}`);
    }

    await refreshCouple();
  };


  useEffect(() => {
    if (!isDetailsDrawerOpen) {
      return;
    }

    void refreshCouple();
  }, [isDetailsDrawerOpen, refreshCouple]);

  useEffect(() => {
    setOrderedGifts((prev) => {
      if (liveGifts.length === 0) {
        return prev.length === 0 ? prev : [];
      }

      if (prev.length === 0) {
        const visible = liveGifts.filter((g) => !g.is_hidden);
        const hidden = liveGifts.filter((g) => g.is_hidden);
        return [...visible, ...hidden];
      }

      const prevIds = prev.map((gift) => gift.id);
      const liveMap = new Map(liveGifts.map((gift) => [gift.id, gift]));
      const preserved = prevIds
        .map((id) => liveMap.get(id))
        .filter((gift): gift is Gift => Boolean(gift));
      const newOnes = liveGifts.filter((gift) => !prevIds.includes(gift.id));
      // Put newly added gifts first, sorted by created_at desc when available
      const parseCreatedAt = (value?: string | null) => (value ? Date.parse(value) : 0);
      const newOnesSorted = [...newOnes].sort((a, b) => parseCreatedAt(b.created_at) - parseCreatedAt(a.created_at));
      let next = [...newOnesSorted, ...preserved];
      // Push soft-hidden gifts to the end for owner view
      const visible = next.filter((g) => !g.is_hidden);
      const hidden = next.filter((g) => g.is_hidden);
      next = [...visible, ...hidden];

      if (
        next.length === prev.length &&
        next.every((gift, index) => gift.id === prev[index].id && gift === prev[index])
      ) {
        return prev;
      }

      return next;
    });
  }, [liveGifts]);

  useEffect(() => {
    setSelectedGiftIds((prev) => prev.filter((id) => liveGifts.some((gift) => gift.id === id)));
  }, [liveGifts]);


  const handleCoverImageUpdate = async (imageUrl: string | null) => {
    if (!couple) {
      console.error('No couple data available');
      return;
    }

    try {
      const { error } = await supabase
        .from('registries')
        .update({ cover_image_url: imageUrl })
        .eq('id', couple.id)
        .select();

      if (error) {
        console.error('Database error:', error);
        throw new Error('Failed to update cover image');
      }

      // Update local state
      setCouple(prev => {
        if (!prev) {
          console.error('No previous couple state');
          return null;
        }
        return { ...prev, cover_image_url: imageUrl || undefined };
      });
    } catch (error) {
      console.error('Error in handleCoverImageUpdate:', error);
      showToast('Failed to update cover image. Please try again.');
    }
  };

  const selectionMode = selectedGiftIds.length > 0;

  const handleReorderGifts = async (reordered: Gift[]) => {
    // Enforce hidden gifts at the end regardless of drag result
    const visible = reordered.filter((g) => !g.is_hidden);
    const hidden = reordered.filter((g) => g.is_hidden);
    const nextOrder = [...visible, ...hidden];
    setOrderedGifts(nextOrder);
    try {
      const base = Math.floor(Date.now() / 1000) + nextOrder.length;
      const updates = nextOrder.map((g, idx) => ({ id: g.id, sort_index: base - idx }));
      // Try bulk upsert first (fast path)
      const { error } = await supabase.from('gifts').upsert(updates, { onConflict: 'id' });
      if (error) {
        // Fallback: some RLS setups require explicit UPDATE; perform per-row updates
        let failCount = 0;
        for (const u of updates) {
          const { error: e2 } = await supabase.from('gifts').update({ sort_index: u.sort_index }).eq('id', u.id);
          if (e2) failCount++;
        }
        if (failCount > 0) {
          console.error('Reorder persist error (fallback failed):', error);
          showToast('Volgorde opslaan mislukt. Probeer opnieuw.');
        }
      }
    } catch (e) {
      console.error('Unexpected reorder error', e);
      showToast('Volgorde opslaan mislukt.');
    }
  };

  const handleToggleSelect = (giftId: string, selected: boolean) => {
    setSelectedGiftIds((prev) => {
      if (selected) {
        if (prev.includes(giftId)) {
          return prev;
        }
        return [...prev, giftId];
      }
      return prev.filter((id) => id !== giftId);
    });
  };

  const handleSelectAll = () => {
    setSelectedGiftIds(orderedGifts.map((gift) => gift.id));
  };

  const handleDeselectAll = () => {
    setSelectedGiftIds([]);
  };

  const handleDeleteSelected = async () => {
    if (selectedGiftIds.length === 0) {
      return;
    }
    try {
      // Identify gifts with contributions to soft-hide instead of delete
      const { data: contrib, error: contribErr } = await supabase
        .from('payments')
        .select('gift_id')
        .in('gift_id', selectedGiftIds);
      if (contribErr) throw contribErr;
      const contribIds = new Set((contrib || []).map((r: { gift_id: string | null }) => r.gift_id).filter(Boolean) as string[]);
      const toHide = selectedGiftIds.filter((id) => contribIds.has(id));
      const toDelete = selectedGiftIds.filter((id) => !contribIds.has(id));

      if (toHide.length > 0) {
        setPendingHideIds(toHide);
        setPendingDeleteIds(toDelete);
        setConfirmBulkOpen(true);
        return;
      }

      if (toDelete.length > 0) {
        setPendingHideIds([]);
        setPendingDeleteIds(toDelete);
        setConfirmBulkDeleteOpen(true);
        return;
      }
    } catch (e) {
      console.error('Error deleting gifts:', e);
      showToast('Verwijderen mislukt. Probeer het opnieuw.');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#5E3C44]"></div>
      </div>
    );
  }

  if (!user || !couple) {
    return null;
  }

  // Checklist logic (legacy prerequisites retained for visibility controls; activation uses Stripe Checkout)
  const metadataFlag = (user?.user_metadata as Record<string, unknown> | undefined)?.trouly_email_verified;
  const emailConfirmed = metadataFlag === true;
  const hasAtLeastOneGift = orderedGifts.length > 0;
  const defaultGreeting = 'Jullie persoonlijke bericht komt hier...';
  const greetingSet = Boolean(couple?.greeting && couple.greeting.trim() && couple.greeting.trim() !== defaultGreeting);
  const thankyouConfigured = Boolean(couple?.thankyou_updated_at);
  const stripeConnected = Boolean(couple?.stripe_account_id);
  const stripeChargesEnabled = Boolean(couple?.stripe_charges_enabled);
  const stripePayoutsEnabled = Boolean(couple?.stripe_payouts_enabled);
  const stripeDetailsSubmitted = Boolean(couple?.stripe_details_submitted);
  const stripeReady = stripeConnected && stripeChargesEnabled && stripePayoutsEnabled && stripeDetailsSubmitted;
  const paymentsConfigured = stripeChargesEnabled;
  const serviceFeeConfigured = Boolean(couple?.service_fee_mode);
  const activationPaid = Boolean(couple?.activation_paid_at);
  const isPublic = Boolean(couple && couple.is_public === true && activationPaid);

  // New gating for going live/activation (first 3 of 4 steps)
  const prerequisitesDone = hasAtLeastOneGift && greetingSet && (paymentsConfigured || stripeReady) && activationPaid;

  // (moved) auto-remediation effect placed earlier to preserve hook order

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Dashboard Menu - sits directly under navbar with no gap (original placement) */}
      <DashboardMenu
        className="mt-0 pt-0 -mt-px"
        couple={couple}
        onDetailsClick={() => setIsDetailsDrawerOpen(true)}
        onImageUpdate={handleCoverImageUpdate}
        onCoupleUpdate={(nextCouple) => setCouple(nextCouple)}
        onDesignClick={() => setIsDesignDrawerOpen(true)}
        canMakePublic={prerequisitesDone}
      />

      {/* No global verify banner. Verification enforced only when making public. */}

      {/* Cover Image full-bleed; overlay text aligns via its own inner container */}
      <div>
        <CoverImageUpload
          couple={couple}
          onImageUpdate={handleCoverImageUpdate}
          nameFontClassName={getFontById(selectedFontId)?.className}
          overlayTextColor={selectedColor}
          overlayOpacityPct={selectedOverlayOpacity}
          baseId={selectedBase}
          hposKey={selectedHPos}
          vposKey={selectedLayoutVPos}
          talignKey={selectedTextAlign}
          onCoupleUpdated={(updated) => setCouple(updated)}
        />
      </div>

      {/* Shared container for section heading + grid to align with cover text */}
      <div className="mx-auto max-w-screen-2xl px-6 lg:px-12">
        {/* Toolbar is rendered above the cover (original placement) */}
        {/* Main content */}
        <div>

        {/* Gifts Section - directly after cover image */}
        <div className={`bg-gray-50 py-12 ${selectionMode ? 'pb-32 md:pb-28' : ''} pb-20 md:pb-28`}>
          <div className="space-y-6">
            {/* Removed example gifts CTA when list is empty — users can add via grid */}

            {/* No automatic or one-click example gifts. Users add gifts themselves. */}
          {/* Section heading + grid inside grey section to carry background and spacing */}
          <section className="mt-12">
            <h2 className="text-2xl font-semibold mb-8 text-left text-gray-900">
              Jullie Cadeaulijst ({orderedGifts.length})
            </h2>
            {debugMode && (
              <div className="mb-4 rounded-lg border border-gray-300 bg-white p-3 text-xs text-gray-700">
                <div className="font-semibold mb-1">DEBUG</div>
                <div>User: {user?.id ?? 'n/a'}</div>
                <div>Couple: {couple?.id ?? 'n/a'}</div>
                <div>Live gifts: {liveGifts.length} | Ordered: {orderedGifts.length}</div>
                <div className="mt-1">
                  Top items: {orderedGifts.slice(0, 3).map((gift) => {
                    const idFragment = gift.id.slice(0, 6);
                    const timestamp = gift.created_at ? new Date(gift.created_at).toISOString() : '-';
                    return `${idFragment}…@${timestamp}`;
                  }).join(', ')}
                </div>
                <button
                  type="button"
                  onClick={() => refetch?.()}
                  className="mt-2 inline-flex items-center rounded-full border border-gray-300 bg-white px-3 py-1 text-xs font-medium hover:bg-gray-50"
                >Refetch</button>
              </div>
            )}
            <GiftGrid
              gifts={orderedGifts}
              isOwner
              onAddGift={handleAddGift}
              onEditGift={handleEditGift}
              onDeleteGift={handleDeleteGift}
              showClaimButton={false}
              onReorder={handleReorderGifts}
              selectedGiftIds={selectedGiftIds}
              onToggleSelect={handleToggleSelect}
              selectionMode={selectionMode}
              wrapWithContainer={false}
              titleClassName={getFontById(selectedFontId)?.className}
            />
          </section>
          </div>
        </div>

        </div>
      </div>

      <AnimatePresence>
        {selectionMode && (
          <motion.div
            initial={{ y: 120, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 120, opacity: 0 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className="fixed bottom-0 left-0 right-0 z-40 px-4 pb-6"
          >
            <div className="mx-auto max-w-4xl rounded-t-3xl bg-gray-900 text-white px-6 py-4 shadow-2xl flex flex-wrap items-center gap-3 justify-between">
              <span className="text-sm font-medium">{selectedGiftIds.length} geselecteerd</span>
              <div className="flex flex-wrap items-center gap-4 text-sm font-medium">
                <button type="button" onClick={handleSelectAll} className="text-white/80 transition hover:text-white">Alles selecteren</button>
                <span className="hidden h-4 w-px bg-white/30 sm:inline-block" />
                <button type="button" onClick={handleDeselectAll} className="text-white/80 transition hover:text-white">Deselecteren</button>
                <span className="hidden h-4 w-px bg-white/30 sm:inline-block" />
                <button type="button" onClick={handleDeleteSelected} className="text-red-300 transition hover:text-red-200">Verwijderen</button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <EditDetailsDrawer
        isOpen={isDetailsDrawerOpen}
        onClose={() => setIsDetailsDrawerOpen(false)}
        couple={couple}
        onSave={handleSaveDetails}
      />

      <DesignDrawer
        isOpen={isDesignDrawerOpen}
        onClose={() => {
          setSelectedFontId(couple?.font_id ?? undefined);
          setSelectedColor(couple?.overlay_text_color ?? undefined);
          setSelectedOverlayOpacity(couple?.overlay_opacity ?? 0);
          setSelectedBase((couple?.cover_layout_base ?? DEFAULT_COVER_BASE) as CoverBaseLayout);
          setSelectedHPos((couple?.cover_layout_hpos ?? 'left') as CoverHPos);
          setSelectedLayoutVPos(couple?.cover_layout_vpos ?? 'middle');
          setSelectedTextAlign(couple?.cover_layout_talign ?? couple?.cover_layout_hpos ?? 'left');
          setIsDesignDrawerOpen(false);
        }}
        currentFontId={selectedFontId}
        savedFontId={couple?.font_id ?? undefined}
        onSelectFont={setSelectedFontId}
        currentColor={selectedColor}
        savedColor={couple?.overlay_text_color ?? undefined}
        onSelectColor={setSelectedColor}
        currentOverlayPct={selectedOverlayOpacity}
        savedOverlayPct={couple?.overlay_opacity ?? 0}
        onSelectOverlay={setSelectedOverlayOpacity}
        currentBaseId={selectedBase}
        savedBaseId={(couple?.cover_layout_base ?? DEFAULT_COVER_BASE) as CoverBaseLayout}
        onSelectBase={setSelectedBase}
        currentHPos={selectedHPos}
        savedHPos={(couple?.cover_layout_hpos ?? 'left') as CoverHPos}
        onSelectHPos={setSelectedHPos}
        currentVPos={selectedLayoutVPos}
        savedVPos={couple?.cover_layout_vpos ?? 'middle'}
        onSelectVPos={setSelectedLayoutVPos}
        currentTAlign={selectedTextAlign}
        savedTAlign={couple?.cover_layout_talign ?? couple?.cover_layout_hpos ?? 'left'}
        onSelectTAlign={setSelectedTextAlign}
        onApply={async ({ fontId, color, overlayPct, base, hpos, vpos, talign }) => {
          try {
            if (!couple) { setIsDesignDrawerOpen(false); return; }
            const normalizeHex = (v: string) => {
              let s = v.trim().toUpperCase();
              if (/^#([A-F0-9]{3})$/.test(s)) {
                s = '#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3];
              }
              return s;
            };
            const normalized = color ? normalizeHex(color) : undefined;
            const savedColorNorm = couple.overlay_text_color ? normalizeHex(couple.overlay_text_color) : '#FFFFFF';
            const colorChanged = normalized !== savedColorNorm;

            const clampPct = (value: unknown) => {
              const numeric = Number(value);
              if (!Number.isFinite(numeric)) {
                return 0;
              }
              return Math.max(0, Math.min(100, numeric));
            };
            const nextPct = clampPct(overlayPct);
            const savedPct = clampPct(couple.overlay_opacity ?? 0);
            const opacityChanged = nextPct !== savedPct;

            const fontChanged = Boolean(fontId && fontId !== couple.font_id);

            const baseChanged = Boolean(base && base !== (couple.cover_layout_base ?? DEFAULT_COVER_BASE));
            const hChanged = Boolean(hpos && hpos !== (couple.cover_layout_hpos ?? 'left'));
            const vChanged = Boolean(vpos && vpos !== (couple.cover_layout_vpos ?? 'middle'));
            const tChanged = Boolean(talign && talign !== (couple.cover_layout_talign ?? couple.cover_layout_hpos ?? 'left'));

            if (!colorChanged && !opacityChanged && !fontChanged && !baseChanged && !hChanged && !vChanged && !tChanged) {
              setIsDesignDrawerOpen(false);
              return;
            }

            const payloadColor = normalized === '#FFFFFF' ? null : normalized;
            const update: Record<string, unknown> = {};
            if (fontChanged) update.font_id = fontId;
            if (colorChanged) update.overlay_text_color = payloadColor;
            if (opacityChanged) update.overlay_opacity = nextPct;
            if (baseChanged) update.cover_layout_base = base;
            if (hChanged) update.cover_layout_hpos = hpos;
            if (vChanged) update.cover_layout_vpos = vpos;
            if (tChanged) update.cover_layout_talign = talign;
            const { error } = await supabase
              .from('registries')
              .update(update)
              .eq('id', couple.id);
            if (error) {
              console.error('Error updating design:', error);
              showToast(`Opslaan mislukt: ${error.message || 'Probeer opnieuw.'}`);
            } else {
              setCouple((prev) => {
                if (!prev) return prev;
                return {
                  ...prev,
                  font_id: fontChanged ? fontId : prev.font_id,
                  overlay_text_color: colorChanged ? payloadColor ?? undefined : prev.overlay_text_color,
                  overlay_opacity: opacityChanged ? nextPct : prev.overlay_opacity,
                  cover_layout_base: baseChanged ? base : prev.cover_layout_base,
                  cover_layout_hpos: hChanged ? hpos : prev.cover_layout_hpos,
                  cover_layout_vpos: vChanged ? vpos : prev.cover_layout_vpos,
                  cover_layout_talign: tChanged ? talign : prev.cover_layout_talign,
                };
              });
              showToast('Instellingen opgeslagen.');
            }
          } catch (e) {
            console.error(e);
            showToast('Onverwachte fout bij opslaan.');
          } finally {
            setIsDesignDrawerOpen(false);
          }
        }}
      />

      {/* Confirm hide (single) */}
      <ConfirmDialog
        open={Boolean(confirmHideGiftId)}
        onOpenChange={(open) => { if (!open) setConfirmHideGiftId(null); }}
        title="Cadeau verbergen?"
        message={'Dit cadeau heeft al bijdragen ontvangen.\nAls je het verbergt, is het niet meer zichtbaar voor jullie gasten, maar blijft het in jullie overzicht bewaard als “Verwijderd” — zodat jullie bijdragen en herinneringen intact blijven. Deze actie kan niet meer worden teruggedraaid.'}
        confirmLabel="Verbergen"
        cancelLabel="Annuleren"
        onConfirm={async () => {
          const gid = confirmHideGiftId;
          setConfirmHideGiftId(null);
          if (!gid) return;
          try {
            await supabase.from('gifts').update({ is_hidden: true }).eq('id', gid);
            // Optimistically update local state and push to end
            setOrderedGifts((prev) => {
              const next = prev.map((g) => (g.id === gid ? { ...g, is_hidden: true } : g));
              const visible = next.filter((g) => !g.is_hidden);
              const hidden = next.filter((g) => g.is_hidden);
              return [...visible, ...hidden];
            });
            showToast('Cadeau verborgen voor gasten.');
          } catch {
            showToast('Kon cadeau niet verbergen. Probeer opnieuw.');
          }
        }}
      />

      {/* Confirm bulk hide */}
      <ConfirmDialog
        open={confirmBulkOpen}
        onOpenChange={setConfirmBulkOpen}
        title="Geselecteerde cadeaus verbergen?"
        message={'Sommige geselecteerde cadeaus hebben bijdragen. Als je doorgaat worden deze verborgen voor gasten en als “Verwijderd” weergegeven voor jullie. Deze actie kan niet meer worden teruggedraaid.'}
        confirmLabel="Doorgaan"
        cancelLabel="Annuleren"
        onConfirm={async () => {
          setConfirmBulkOpen(false);
          try {
            if (pendingHideIds.length > 0) {
              await supabase.from('gifts').update({ is_hidden: true }).in('id', pendingHideIds);
              setOrderedGifts((prev) => {
                const next = prev.map((g) => (pendingHideIds.includes(g.id) ? { ...g, is_hidden: true } : g));
                const visible = next.filter((g) => !g.is_hidden);
                const hidden = next.filter((g) => g.is_hidden);
                return [...visible, ...hidden];
              });
            }
            if (pendingDeleteIds.length > 0) {
              const { error: delErr } = await supabase.from('gifts').delete().in('id', pendingDeleteIds);
              if (delErr) throw delErr;
              pendingDeleteIds.forEach(removeGift);
              setOrderedGifts((prev) => prev.filter((g) => !pendingDeleteIds.includes(g.id)));
            }
            setSelectedGiftIds([]);
            if (pendingHideIds.length > 0 && pendingDeleteIds.length > 0) {
              showToast('Sommige cadeaus zijn verborgen; overige verwijderd.');
            } else if (pendingHideIds.length > 0) {
              showToast('Cadeaus met bijdragen zijn verborgen.');
            } else {
              showToast('Geselecteerde cadeaus verwijderd.');
            }
          } catch {
            showToast('Verwijderen mislukt. Probeer het opnieuw.');
          } finally {
            setPendingHideIds([]);
            setPendingDeleteIds([]);
          }
        }}
      />

      {/* Confirm single delete (no contributions) */}
      <ConfirmDialog
        open={Boolean(confirmDeleteGiftId)}
        onOpenChange={(open) => { if (!open) setConfirmDeleteGiftId(null); }}
        title="Cadeau verwijderen?"
        message={'Weet je zeker dat je dit cadeau wilt verwijderen? Dit kan niet ongedaan worden gemaakt.'}
        confirmLabel="Verwijderen"
        cancelLabel="Annuleren"
        onConfirm={async () => {
          const gid = confirmDeleteGiftId;
          setConfirmDeleteGiftId(null);
          if (!gid) return;
          try {
            const { error } = await supabase.from('gifts').delete().eq('id', gid);
            if (error) throw error;
            removeGift(gid);
            setOrderedGifts((prev) => prev.filter((g) => g.id !== gid));
            setSelectedGiftIds((prev) => prev.filter((id) => id !== gid));
            showToast('Cadeau verwijderd.');
          } catch {
            showToast('Verwijderen mislukt. Probeer het opnieuw.');
          }
        }}
      />

      {/* Confirm bulk delete (no contributions) */}
      <ConfirmDialog
        open={confirmBulkDeleteOpen}
        onOpenChange={setConfirmBulkDeleteOpen}
        title="Geselecteerde cadeaus verwijderen?"
        message={'Weet je zeker dat je deze cadeaus wilt verwijderen? Dit kan niet ongedaan worden gemaakt.'}
        confirmLabel="Verwijderen"
        cancelLabel="Annuleren"
        onConfirm={async () => {
          setConfirmBulkDeleteOpen(false);
          try {
            if (pendingDeleteIds.length > 0) {
              const { error: delErr } = await supabase.from('gifts').delete().in('id', pendingDeleteIds);
              if (delErr) throw delErr;
              pendingDeleteIds.forEach(removeGift);
              setOrderedGifts((prev) => prev.filter((g) => !pendingDeleteIds.includes(g.id)));
            }
            setSelectedGiftIds([]);
            showToast('Geselecteerde cadeaus verwijderd.');
          } catch {
            showToast('Verwijderen mislukt. Probeer het opnieuw.');
          } finally {
            setPendingDeleteIds([]);
          }
        }}
      />
      {/* LayoutDrawer removed: integrated into Design drawer */}
      <Toast
        message={toast.message}
        isVisible={toast.isVisible}
        onClose={hideToast}
      />

      {/* Floating Setup Guide with updated 4 steps */}
      <SetupGuideFloating
        emailConfirmed={emailConfirmed}
        hasAtLeastOneGift={hasAtLeastOneGift}
        greetingSet={greetingSet}
        thankyouConfigured={thankyouConfigured}
        stripeReady={stripeReady}
        paymentsConfigured={paymentsConfigured}
        serviceFeeConfigured={serviceFeeConfigured}
        isPublic={isPublic}
        activationPaid={Boolean(couple?.activation_paid_at)}
        onSendVerify={() => sendVerificationEmail('/mijn-cadeaulijst')}
        onAddGift={() => router.push('/cadeaus/inspiratie')}
        onOpenDetails={() => setIsDetailsDrawerOpen(true)}
        onOpenThankYou={() => router.push('/mijn-cadeaulijst/bedankt')}
        onOpenPayments={() => router.push('/mijn-cadeaulijst?overlay=betaalmethoden', { scroll: false })}
        onOpenServiceFee={() => router.push('/dashboard/servicekosten')}
        onOpenVisibility={() => {
          if (!prerequisitesDone) { showToast('Voltooi eerst alle stappen in de checklist.'); return; }
          setShowVisibilityModal(true);
        }}
        onOpenActivation={() => router.push('/mijn-cadeaulijst/betaling', { scroll: false })}
      />

      {/* Visibility modal for making list public/private */}
      {couple && (
        <VisibilityModal
          open={showVisibilityModal}
          onOpenChange={setShowVisibilityModal}
          couple={couple}
          initialVisibility={couple.is_public === false ? 'private' : 'public'}
          onSaved={(isPublicValue) => setCouple(prev => prev ? { ...prev, is_public: isPublicValue } : prev)}
          onShowToast={showToast}
          canMakePublic={prerequisitesDone}
        />
      )}
    </div>
  );
}
