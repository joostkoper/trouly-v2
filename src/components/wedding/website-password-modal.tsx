'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock';
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { Lock, Unlock, X } from 'lucide-react';
import type { WeddingSite } from '@/types/wedding-site';

interface WebsitePasswordModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  site: WeddingSite;
  onSiteUpdated?: (site: WeddingSite) => void;
  onShowToast: (message: string) => void;
}

export function WebsitePasswordModal({
  open,
  onOpenChange,
  site,
  onSiteUpdated,
  onShowToast,
}: WebsitePasswordModalProps) {
  useBodyScrollLock(open);
  const [passwordInput, setPasswordInput] = useState('');
  const [saving, setSaving] = useState(false);

  const hasPassword = site.requiresPassword ?? Boolean(site.password_hash);

  useEffect(() => {
    if (!open) {
      setPasswordInput('');
      setSaving(false);
    }
  }, [open]);

  const handleSave = async () => {
    if (saving) return;
    const trimmed = passwordInput.trim();
    if (trimmed.length < 8) {
      onShowToast('Wachtwoord moet minimaal 8 tekens bevatten.');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/wedding-sites/${site.id}/password`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: trimmed }),
      });
      const data = (await res.json().catch(() => ({}))) as { site?: WeddingSite; error?: string };
      if (!res.ok || !data.site) throw new Error(data.error || 'save_failed');
      if (onSiteUpdated) onSiteUpdated(data.site);
      onShowToast('Wachtwoord ingesteld.');
      onOpenChange(false);
    } catch (error) {
      console.error('Error saving website password', error);
      onShowToast('Opslaan mislukt. Probeer opnieuw.');
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/wedding-sites/${site.id}/password`, { method: 'DELETE' });
      const data = (await res.json().catch(() => ({}))) as { site?: WeddingSite; error?: string };
      if (!res.ok || !data.site) throw new Error(data.error || 'delete_failed');
      if (onSiteUpdated) onSiteUpdated(data.site);
      onShowToast('Wachtwoord verwijderd.');
      onOpenChange(false);
    } catch (error) {
      console.error('Error removing website password', error);
      onShowToast('Verwijderen mislukt. Probeer opnieuw.');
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
                    <Dialog.Title className="text-2xl font-semibold text-gray-900">Wachtwoord</Dialog.Title>
                    <Dialog.Close className="inline-flex h-10 w-10 items-center justify-center rounded-full text-gray-500 transition hover:bg-gray-100">
                      <X className="h-5 w-5" />
                    </Dialog.Close>
                  </div>

                  <div className="px-6 py-6">
                    <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
                      <div className="flex items-center gap-3">
                        {hasPassword ? (
                          <Lock className="h-5 w-5 text-[#5E3C44]" />
                        ) : (
                          <Unlock className="h-5 w-5 text-gray-500" />
                        )}
                        <div className="text-sm text-gray-700">
                          {hasPassword ? 'Er is momenteel een wachtwoord ingesteld voor jullie website.' : 'Stel een wachtwoord in om jullie website te beveiligen.'}
                        </div>
                      </div>
                      <div className="mt-4 space-y-2">
                        <label className="text-sm font-medium text-gray-700">Nieuw wachtwoord</label>
                        <input
                          type="password"
                          value={passwordInput}
                          onChange={(event) => setPasswordInput(event.target.value)}
                          placeholder="Minimaal 8 tekens"
                          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-[#5E3C44] focus:ring-[#5E3C44]"
                          minLength={8}
                        />
                      </div>
                      <div className="mt-5 flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={handleSave}
                          disabled={saving}
                          className="rounded-full bg-[#5E3C44] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#4A2D35] disabled:cursor-not-allowed disabled:bg-gray-300"
                        >
                          {saving ? 'Opslaan…' : 'Opslaan'}
                        </button>
                        {hasPassword && (
                          <button
                            type="button"
                            onClick={handleRemove}
                            disabled={saving}
                            className="rounded-full border border-gray-200 px-4 py-2 text-sm font-medium text-gray-600 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            Wachtwoord verwijderen
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onOpenChange(false)}
                          className="text-sm font-medium text-gray-500 hover:text-gray-700"
                        >
                          Annuleren
                        </button>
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
