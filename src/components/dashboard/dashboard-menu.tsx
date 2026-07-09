'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Globe, Settings, Image, Palette, X, EyeOff, Share2, Play, Mail, Lock, Unlock } from 'lucide-react';
import { createSupabaseClient } from '@/lib/supabase';
import { saveRegistryVisibility } from '@/lib/registry-visibility-client';
// Using canonical table name directly
import { ShareModal } from './share-modal';
import { VisibilityModal } from './visibility-modal';
import { PasswordModal } from './password-modal';
import { ImageSelectorModal } from './image-selector-modal';
import { Toast } from '@/components/ui/toast';
import { useToast } from '@/hooks/useToast';
import type { Couple } from '@/types';
import type { User } from '@supabase/supabase-js';

interface DashboardMenuProps {
  className?: string;
  couple?: Couple | null;
  onDetailsClick?: () => void;
  onImageUpdate?: (imageUrl: string) => Promise<void>;
  onCoupleUpdate?: (couple: Couple) => void;
  compact?: boolean;
  onDesignClick?: () => void;
  canMakePublic?: boolean;
}

export function DashboardMenu({ className = '', couple, onDetailsClick, onImageUpdate, onCoupleUpdate, compact = false, onDesignClick, canMakePublic }: DashboardMenuProps) {
  const [showVisibilityModal, setShowVisibilityModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [showImageModal, setShowImageModal] = useState(false);
  const [visibility, setVisibility] = useState<'public' | 'private'>('public');
  const [tempVisibility, setTempVisibility] = useState<'public' | 'private'>('public');
  const [updating, setUpdating] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isVerified, setIsVerified] = useState(false);
  const [showVerifyModal, setShowVerifyModal] = useState(false);
  const [resendingVerify, setResendingVerify] = useState(false);
  const { toast, showToast, hideToast } = useToast();
  const supabase = createSupabaseClient();
  const hasPassword = couple?.requiresPassword ?? Boolean(couple?.password_hash);

  const sendVerificationEmail = async () => {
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
        body: JSON.stringify({ redirect: '/auth/verified' }),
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

  // Initialize visibility state from couple data
  useEffect(() => {
    if (couple) {
      // Use the new is_public column
      const currentVisibility = couple.is_public === false ? 'private' : 'public';
      setVisibility(currentVisibility);
      setTempVisibility(currentVisibility);
    }
  }, [couple]);

  useEffect(() => {
    const loadUser = async () => {
      const { data } = await supabase.auth.getUser();
      const u = data.user as User | null;
      setUser(u);
      const verified = Boolean((u?.user_metadata as Record<string, unknown> | undefined)?.trouly_email_verified === true);
      setIsVerified(verified);
    };
    loadUser();
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      const u = session?.user as User | null;
      setUser(u || null);
      const verified = Boolean((u?.user_metadata as Record<string, unknown> | undefined)?.trouly_email_verified === true);
      setIsVerified(verified);
    });
    return () => {
      sub.subscription.unsubscribe();
    };
  }, [supabase]);

  const menuItems = [
    { id: 'details', label: 'Over ons', icon: Settings, active: true },
    { id: 'image', label: 'Omslagfoto', icon: Image, active: true },
    { id: 'design', label: 'Design', icon: Palette, active: true },
  ];

  const [activeTool, setActiveTool] = useState<string | null>(null);
  const handleMenuClick = (itemId: string) => {
    setActiveTool(itemId);
    if (itemId === 'details' && onDetailsClick) {
      onDetailsClick();
    } else if (itemId === 'image') {
      setShowImageModal(true);
    } else if (itemId === 'design' && onDesignClick) {
      onDesignClick();
    }
  };

  const handleVisibilityClick = () => {
    // Enforce prerequisites (7/8 steps) before making public
    if (canMakePublic === false) {
      showToast('Voltooi eerst alle stappen in de checklist.');
      return;
    }
    if (!isVerified) {
      setShowVerifyModal(true);
      return;
    }
    setTempVisibility(visibility);
    setShowVisibilityModal(true);
  };

  const handleSaveVisibility = async () => {
    if (!couple) {
      return;
    }

    setUpdating(true);
    try {
      const isPublic = tempVisibility === 'public';

      const result = await saveRegistryVisibility(couple.id, isPublic);

      if (!result.ok) {
        showToast(result.missing?.length ? `Rond eerst af: ${result.missing.join(', ')}` : 'Failed to update privacy setting');
        return;
      }

      setVisibility(tempVisibility);
      setShowVisibilityModal(false);

      // Show appropriate success message
      const message = tempVisibility === 'public' ? 'Jullie cadeaulijst is nu openbaar' : 'Jullie cadeaulijst is nu privé';
      showToast(message);
    } catch (error) {
      console.error('Error updating privacy:', error);
      showToast('Failed to update privacy setting');
    } finally {
      setUpdating(false);
    }
  };

  const handleCancelVisibility = () => {
    setTempVisibility(visibility);
    setShowVisibilityModal(false);
  };

  const handleShare = () => {
    if (!couple) return;
    setShowShareModal(true);
  };

  const handlePreview = () => {
    if (!couple) return;
    if (!couple.slug) return;
    const url = `${window.location.origin}/${couple.slug}/cadeaulijst?preview=true`;
    window.open(url, '_blank');
  };

  const renderDesktopMenu = () => (
    <div className="hidden lg:flex">
      <div className="mx-auto max-w-screen-2xl px-6 lg:px-12 w-full">
        <div className="rounded-2xl border border-gray-200 bg-gradient-to-r from-gray-100/70 to-white/80 backdrop-blur-md shadow-sm flex items-center justify-between gap-4 px-6 py-3">
          {/* Left: visibility */}
          <div className="flex items-center gap-3">
            <button
              onClick={handleVisibilityClick}
              className="px-3 py-2 text-sm font-medium rounded-full bg-white/80 border border-gray-200 hover:bg-white flex items-center gap-2 transition-colors"
            >
              {visibility === 'public' ? (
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

            {/* Password icon button */}
            <button
              type="button"
              onClick={() => setShowPasswordModal(true)}
              className={`inline-flex items-center justify-center rounded-full p-2 text-gray-700 transition-colors border ${
                hasPassword
                  ? 'bg-[#5E3C44]/10 border-[#5E3C44]/40 hover:bg-[#5E3C44]/15'
                  : 'bg-white/80 border-gray-200 hover:bg-white'
              }`}
              aria-label="Beheer wachtwoord"
            >
              {hasPassword ? (
                <Lock className="h-5 w-5 text-[#5E3C44]" />
              ) : (
                <Unlock className="h-5 w-5 text-gray-400" />
              )}
            </button>
          </div>

          {/* Middle: edit options */}
          <div className="flex items-center gap-2">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const disabled = !item.active;
              const isActive = activeTool === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleMenuClick(item.id)}
                  disabled={disabled}
                  className={`px-4 py-2 text-sm font-medium rounded-full bg-white/80 border border-gray-200 flex items-center gap-2 transition-colors ${
                    disabled
                      ? 'text-gray-400 cursor-not-allowed'
                      : `${isActive ? 'border-[#5E3C44] bg-white' : 'hover:bg-white'} text-gray-800`
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Right: share/preview */}
          <div className="flex items-center gap-3">
            <button
              onClick={handleShare}
              className="rounded-full px-4 py-2 text-sm border border-[#5E3C44]/30 text-[#5E3C44] hover:bg-[#5E3C44]/10 flex items-center gap-2 transition-colors"
            >
              <Share2 className="w-4 h-4" />
              <span>Delen</span>
            </button>

            <button
              onClick={handlePreview}
              className="bg-[#5E3C44] text-white rounded-full px-4 py-2 text-sm hover:bg-[#4A2D35] flex items-center gap-2 transition-colors"
            >
              <Play className="w-4 h-4" />
              <span>Voorbeeld</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  const renderMobileMenu = () => (
    <div className="block lg:hidden w-full bg-white shadow-sm border-b">
      {/* Top row: pill buttons */}
      <div className="flex justify-between items-center px-4 py-2 gap-2">
        <button
          onClick={handleVisibilityClick}
          className="flex-1 rounded-full border px-4 py-2 text-sm font-medium flex items-center justify-center gap-2"
        >
          {visibility === 'public' ? (
            <span className="h-2 w-2 rounded-full bg-green-500 animate-pulse"></span>
          ) : (
            <EyeOff className="h-4 w-4 text-gray-600" />
          )}
          <span>{visibility === 'public' ? 'Openbaar' : 'Privé'}</span>
        </button>
        <button
          onClick={handleShare}
          className="flex-1 rounded-full border px-4 py-2 text-sm font-medium flex items-center justify-center gap-2"
        >
          <Share2 className="h-4 w-4" />
          <span>Delen</span>
        </button>
        <button
          onClick={handlePreview}
          className="flex-1 rounded-full bg-black text-white px-4 py-2 text-sm font-medium flex items-center justify-center gap-2"
        >
          <Play className="h-4 w-4" />
          <span>Voorbeeld</span>
        </button>
      </div>

      {/* Bottom row: stretched text buttons with dividers */}
      <div className="flex justify-around border-t text-sm font-medium text-gray-600">
        <button
          onClick={() => handleMenuClick('details')}
          className="flex-1 py-2 text-center border-r"
        >
          Over ons
        </button>
        <button
          onClick={() => handleMenuClick('image')}
          className="flex-1 py-2 text-center border-r"
        >
          Omslagfoto
        </button>
        <button
          onClick={() => handleMenuClick('design')}
          className="flex-1 py-2 text-center"
        >
          Design
        </button>
      </div>
    </div>
  );

  return (
    <>
      {renderMobileMenu()}
      {renderDesktopMenu()}

      {/* Visibility Modal (Trouly style, like Delen) */}
      {couple && (
        <VisibilityModal
          open={showVisibilityModal}
          onOpenChange={setShowVisibilityModal}
          couple={couple}
          initialVisibility={visibility}
          onSaved={(isPublic) => {
            setVisibility(isPublic ? 'public' : 'private');
          }}
          onShowToast={showToast}
          canMakePublic={canMakePublic}
        />
      )}

      {/* Verify Email Modal */}
      {showVerifyModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-gray-900">Bevestig je e‑mail</h2>
              <button onClick={() => setShowVerifyModal(false)} className="text-gray-400 hover:text-gray-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex items-start gap-3 mb-4">
              <Mail className="h-5 w-5 text-gray-600 mt-0.5" />
              <p className="text-sm text-gray-700">
                Bevestig je e‑mail om je lijst te delen of openbaar te maken. Klik hieronder om de verificatie‑mail te sturen.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <button
                onClick={sendVerificationEmail}
                disabled={resendingVerify}
                className={`flex-1 rounded-full px-4 py-2 text-sm text-white ${resendingVerify ? 'bg-[#5E3C44]/60 cursor-not-allowed' : 'bg-[#5E3C44] hover:bg-[#4A2D35]'}`}
              >
                {resendingVerify ? 'Versturen…' : 'Stuur verificatie‑mail'}
              </button>
              <Link
                href="/account"
                className="flex-1 rounded-full border border-gray-300 bg-white px-4 py-2 text-sm text-gray-800 text-center hover:bg-gray-50"
                onClick={() => setShowVerifyModal(false)}
              >
                E‑mail wijzigen
              </Link>
            </div>
          </div>
        </div>
      )}


      {/* Share Modal */}
      {couple && (
        <ShareModal
          open={showShareModal}
          onOpenChange={setShowShareModal}
          couple={couple}
          onCoupleUpdated={onCoupleUpdate}
          onShowToast={showToast}
        />
      )}

      {/* Password Modal */}
      {couple && (
        <PasswordModal
          open={showPasswordModal}
          onOpenChange={setShowPasswordModal}
          couple={couple}
          onCoupleUpdated={(c) => onCoupleUpdate?.(c)}
          onShowToast={showToast}
        />
      )}


      {/* Image Selector Modal */}
      {couple && onImageUpdate && (
        <ImageSelectorModal
          isOpen={showImageModal}
          onClose={() => setShowImageModal(false)}
          couple={couple}
          onImageSelect={onImageUpdate}
        />
      )}

      {/* Toast Notification */}
      <Toast
        message={toast.message}
        isVisible={toast.isVisible}
        onClose={hideToast}
      />
    </>
  );
}
