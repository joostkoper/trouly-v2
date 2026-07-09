'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter, useParams, useSearchParams } from 'next/navigation';
// Using canonical table name directly
import { SharedCoverSection } from '@/components/couples/shared-cover-section';
import { getFontById } from '@/lib/fonts';
import { GiftGrid } from '@/components/gifts/gift-grid';
import { GuestFooter } from '@/components/layout/guest-footer';
import { ExitPreviewButton } from '@/components/layout/exit-preview-button';
import { RegistryPreviewBanner } from '@/components/registry/registry-preview-banner';
import { PrivateRegistryNotice } from '@/components/registry/private-registry-notice';
import { useGiftSubscription } from '@/hooks/useGiftSubscription';
import { useRegistryRoute } from '@/hooks/useRegistryRoute';
import { Heart, Lock } from 'lucide-react';
import type { Couple, Gift } from '@/types';

type RegistryApiResponse =
  | { registry: Couple; isOwner: boolean; requiresPassword: boolean }
  | { status: 'private'; requiresPassword: boolean; registryId: string; isOwner: false };

export default function PublicRegistryPage() {
  const [couple, setCouple] = useState<Couple | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [blockedPublic, setBlockedPublic] = useState(false);
  // Use the registry route hook for consistent detection
  const { shouldShowPreviewBanner } = useRegistryRoute();
  const [isOwner, setIsOwner] = useState(false);
  const [requiresPassword, setRequiresPassword] = useState(false);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [verifyingPassword, setVerifyingPassword] = useState(false);

  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const slug = params.slug as string;
  const [resetHandled, setResetHandled] = useState(false);

  // Note: route guarding for known top-level app paths is handled by explicit pages (e.g. /hulp)


  // Use the real-time gift subscription hook
  const subscriptionCoupleId = isAuthorized ? couple?.id || null : null;
  const { gifts } = useGiftSubscription(subscriptionCoupleId);

  const visibleGifts = useMemo<Gift[]>(
    () => (isAuthorized ? (gifts || []).filter((g) => !g.is_hidden) : []),
    [gifts, isAuthorized]
  );

  // Prefetch gift detail routes for a snappier transition (top items)
  useEffect(() => {
    try {
      if (!visibleGifts.length) return;
      const top = visibleGifts.slice(0, 8);
      for (const g of top) {
        const sid = g.short_id ?? undefined;
        const href = sid ? `/${slug}/cadeaulijst/cadeau/${sid}` : `/${slug}/cadeaulijst/cadeau/${g.id}`;
        router.prefetch(href);
      }
    } catch {}
  }, [visibleGifts, router, slug]);

  useEffect(() => {
    if (resetHandled) return;
    if (searchParams?.get('reset') === '1') {
      setResetHandled(true);
      try {
        if (typeof window !== 'undefined') {
          window.scrollTo({ top: 0, behavior: 'auto' });
        }
      } catch {}
      router.replace(`/${slug}/cadeaulijst`, { scroll: true });
    }
  }, [searchParams, resetHandled, router, slug]);

  useEffect(() => {
    const loadData = async () => {
      if (!slug) return;

      try {
        const registryRes = await fetch(`/api/registries/public/${slug}`, { credentials: 'include' });
        if (registryRes.status === 404) {
          setNotFound(true);
          return;
        }
        if (!registryRes.ok) throw new Error('Registry laden mislukt');

        const registryData = (await registryRes.json()) as RegistryApiResponse;
        if (!('registry' in registryData)) {
          setRequiresPassword(Boolean(registryData.requiresPassword));
          setIsAuthorized(false);
          return;
        }

        const coupleData = registryData.registry;

        setCouple(coupleData);
        setIsOwner(Boolean(registryData.isOwner));
        setRequiresPassword(false);
        setIsAuthorized(true);

        // Enforce public gating: if registry is marked public but prerequisites are not met,
        // treat it as private for all viewers to avoid exposure via loopholes.
        try {
          if (coupleData.is_public === true) {
            // Check minimal prerequisites: at least one gift, greeting set (not default), and payments configured
            const giftRes = await fetch(`/api/registries/${coupleData.id}/gifts`, { credentials: 'include' });
            const giftJson = (await giftRes.json().catch(() => ({}))) as { gifts?: Gift[] };
            const hasGift = (giftJson.gifts ?? []).length > 0;
            const defaultGreeting = 'Jullie persoonlijke bericht komt hier...';
            const greeting = (coupleData.greeting || '').trim();
            const greetingSet = Boolean(greeting && greeting !== defaultGreeting);
            const charges = Boolean(coupleData?.stripe_charges_enabled);
            const payouts = Boolean(coupleData?.stripe_payouts_enabled);
            const details = Boolean(coupleData?.stripe_details_submitted);
            const connected = Boolean(coupleData?.stripe_account_id);
            const stripeReady = connected && charges && payouts && details;
            const paymentsConfigured = charges;
            const ok = hasGift && greetingSet && (paymentsConfigured || stripeReady);
            if (!ok) {
              setBlockedPublic(true);
            }
          }
        } catch {
          // If we cannot verify, be conservative and block
          if (coupleData.is_public === true) setBlockedPublic(true);
        }
      } catch (error) {
        console.warn('Error loading public registry data', error);
        setNotFound(true);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [slug]);
const handlePasswordSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
  event.preventDefault();

  if (!passwordInput.trim()) {
    setPasswordError('Voer jullie wachtwoord in.');
    return;
  }

  setVerifyingPassword(true);
  setPasswordError('');

  try {
    const res = await fetch(`/api/registries/public/${slug}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ password: passwordInput.trim() }),
    });
    if (!res.ok) {
      setPasswordError('Onjuist wachtwoord. Probeer het opnieuw.');
      return;
    }
    const data = (await res.json()) as { registry: Couple };
    setCouple(data.registry);
    setIsAuthorized(true);
    setRequiresPassword(false);
    setPasswordInput('');
  } catch (error) {
    console.warn('Error verifying registry password', error);
    setPasswordError('Er ging iets mis. Probeer het opnieuw.');
  } finally {
    setVerifyingPassword(false);
  }
};



  // Loading state
  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#5E3C44]"></div>
      </div>
    );
  }

  // Not found or inaccessible (e.g., private via RLS) → show private-style holding page
  if (notFound || (!couple && !requiresPassword)) {
    return <PrivateRegistryNotice />;
  }

  if (requiresPassword && !isAuthorized) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-gray-100 via-white to-white flex items-center justify-center px-4">
        <div className="w-full max-w-md rounded-3xl border border-gray-200 bg-white/90 p-8 shadow-xl backdrop-blur">
          <div className="mx-auto mb-6 flex h-12 w-12 items-center justify-center rounded-full bg-[#5E3C44]/10 text-[#5E3C44]">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="text-2xl font-semibold text-gray-900 text-center">Deze Trouly-lijst is privé.</h1>
          <p className="mt-2 text-center text-sm text-gray-600">Vraag het wachtwoord om de lijst te bekijken.</p>

          <form onSubmit={handlePasswordSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="registry-password" className="text-sm font-medium text-gray-700">
                Wachtwoord
              </label>
              <input
                id="registry-password"
                type="password"
                value={passwordInput}
                onChange={(event) => setPasswordInput(event.target.value)}
                className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 text-sm focus:border-[#5E3C44] focus:ring-[#5E3C44]"
                placeholder="Wachtwoord"
                autoComplete="off"
              />
              {passwordError && (
                <p className="mt-2 text-sm text-red-500">{passwordError}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={verifyingPassword}
              className="w-full rounded-full bg-[#5E3C44] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#4A2D35] disabled:cursor-not-allowed disabled:bg-gray-300"
            >
              {verifyingPassword ? 'Controleren…' : 'Ontgrendel lijst'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Privacy logic
  if (couple && (couple.is_public === false || blockedPublic)) {
    // Private registry - only owner can see it
    if (!isOwner) {
      return <PrivateRegistryNotice />;
    }
  }

  const handleGoLive = (updatedCouple: Couple) => {
    setCouple(updatedCouple);
  };

  const selectedCouple = couple as Couple;

  // Registry Display - Full guest experience
  return (
    <div className="min-h-screen">
      {/* Preview Banner for preview mode */}
      {shouldShowPreviewBanner && isOwner && (
        <RegistryPreviewBanner couple={selectedCouple} onGoLive={handleGoLive} />
      )}

      {/* Full-width Cover Image - Hitchd style */}
      <SharedCoverSection
        couple={selectedCouple}
        className="min-h-[70vh]"
        nameFontClassName={getFontById(selectedCouple.font_id ?? undefined)?.className}
        overlayTextColor={selectedCouple.overlay_text_color ?? undefined}
      />

      {/* Main Content */}
      <div className="bg-white py-12">
        <div className="mx-auto max-w-screen-2xl px-6 lg:px-12">
          <div>

            {/* Filter removed for guest view */}

            {/* Gifts Grid */}
            <section className="mt-12">
              <h2 className="text-2xl font-semibold mb-8 text-left text-gray-900">
              Cadeaulijst ({visibleGifts.length})
            </h2>

              {visibleGifts.length === 0 ? (
                <div className="text-center py-12 bg-white rounded-lg shadow-sm">
                  <Heart className="h-16 w-16 mx-auto mb-4 text-gray-400" />
                  <h3 className="text-xl font-semibold text-gray-900 mb-2">
                    {gifts.length === 0 ? 'Nog geen cadeaus' : 'Geen cadeaus gevonden.'}
                  </h3>
                  <p className="text-gray-600">
                    {gifts.length === 0
                      ? 'Het bruidspaar heeft nog geen cadeaus toegevoegd aan de lijst.'
                      : 'Geen cadeaus beschikbaar om te tonen.'
                    }
                  </p>
                </div>
              ) : (
                <GiftGrid
                  gifts={visibleGifts}
                  isOwner={false}
                  showClaimButton={false}
                  wrapWithContainer={false}
                  titleClassName={getFontById(selectedCouple.font_id ?? undefined)?.className}
                  onGiftClick={(gift) => {
                    const sid = gift.short_id ?? undefined;
                    const href = sid ? `/${slug}/cadeaulijst/cadeau/${sid}` : `/${slug}/cadeaulijst/cadeau/${gift.id}`;
                    router.push(href);
                  }}
                />
              )}
            </section>
          </div>
        </div>
      </div>

      {/* Guest Footer with extra spacing */}
      <div className="mt-20">
        <GuestFooter couple={selectedCouple} />
      </div>

      {/* Preview Mode Exit Button - only for owners in preview mode */}
      {shouldShowPreviewBanner && isOwner && <ExitPreviewButton />}
    </div>
  );
}
