'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock';
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { Globe, EyeOff, X, Info, Shield } from 'lucide-react';
import type { WeddingSite, WeddingSiteVisibility } from '@/types/wedding-site';

interface WebsiteVisibilityModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  site: WeddingSite;
  initialVisibility: WeddingSiteVisibility;
  onSaved?: (site: WeddingSite) => void;
  onShowToast: (message: string) => void;
}

export function WebsiteVisibilityModal({
  open,
  onOpenChange,
  site,
  initialVisibility,
  onSaved,
  onShowToast,
}: WebsiteVisibilityModalProps) {
  useBodyScrollLock(open);
  const [tempVisibility, setTempVisibility] = useState<WeddingSiteVisibility>(initialVisibility);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setTempVisibility(initialVisibility);
      setSaving(false);
    }
  }, [open, initialVisibility]);

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/wedding-sites/${site.id}/visibility`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visibility: tempVisibility }),
      });
      if (!res.ok) {
        throw new Error('Failed to update website visibility');
      }
      const data = await res.json();
      onSaved?.(data.site as WeddingSite);
      onShowToast(tempVisibility === 'public' ? 'Jullie website is nu openbaar' : 'Jullie website is nu privé');
      onOpenChange(false);
    } catch (error) {
      console.error('Error updating website visibility', error);
      onShowToast('Bijwerken mislukt. Probeer het opnieuw.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm"
              />
            </Dialog.Overlay>

            <Dialog.Content asChild forceMount>
              <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="fixed inset-0 z-[60] flex items-center justify-center p-4"
              >
                <div className="w-full max-w-xl overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-2xl">
                  <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
                    <Dialog.Title className="text-2xl font-semibold text-gray-900">Zichtbaarheid</Dialog.Title>
                    <Dialog.Close className="inline-flex h-10 w-10 items-center justify-center rounded-full text-gray-500 transition hover:bg-gray-100">
                      <X className="h-5 w-5" />
                    </Dialog.Close>
                  </div>

                  <div className="px-6 py-6">
                    <div className="space-y-3 mb-6">
                      <button
                        onClick={() => setTempVisibility('public')}
                        className={`w-full flex items-center gap-3 p-4 rounded-2xl border-2 transition-all ${
                          tempVisibility === 'public' ? 'border-[#5E3C44] bg-[#5E3C44]/5' : 'border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        <Globe className="h-5 w-5 text-gray-700" />
                        <div className="flex-1 text-left">
                          <div className="font-medium text-gray-900">Openbaar</div>
                          <div className="text-sm text-gray-600">Iedereen met de link kan jullie website bekijken.</div>
                        </div>
                      </button>

                      <button
                        onClick={() => setTempVisibility('private')}
                        className={`w-full flex items-center gap-3 p-4 rounded-2xl border-2 transition-all ${
                          tempVisibility === 'private' ? 'border-[#5E3C44] bg-[#5E3C44]/5' : 'border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        <EyeOff className="h-5 w-5 text-gray-700" />
                        <div className="flex-1 text-left">
                          <div className="font-medium text-gray-900">Privé</div>
                          <div className="text-sm text-gray-600">Alleen zichtbaar voor jullie (of met wachtwoord).</div>
                        </div>
                      </button>
                    </div>

                    <button
                      onClick={handleSave}
                      disabled={saving}
                      className="w-full rounded-full bg-[#5E3C44] hover:bg-[#4A2D35] text-white font-medium py-3 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {saving ? 'Opslaan…' : 'Opslaan'}
                    </button>

                    <div className="mt-6 space-y-2">
                      <div className="flex items-start gap-2">
                        <Info className="h-4 w-4 text-gray-400 mt-0.5" />
                        <p className="text-sm text-gray-600">Alleen mensen met jullie link hebben toegang tot de website.</p>
                      </div>
                      <div className="flex items-start gap-2">
                        <Shield className="h-4 w-4 text-gray-400 mt-0.5" />
                        <p className="text-sm text-gray-600">De website is onzichtbaar voor zoekmachines wanneer deze privé is.</p>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}
