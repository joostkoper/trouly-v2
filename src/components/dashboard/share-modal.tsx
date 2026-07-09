'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock';
import { motion, AnimatePresence } from 'framer-motion';
import { QRCodeCanvas } from 'qrcode.react';
import type { Couple } from '@/types';
import { Pencil, Download, X } from 'lucide-react';

interface ShareModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  couple: Couple;
  onCoupleUpdated?: (couple: Couple) => void;
  onShowToast: (message: string) => void;
  overrideUrl?: string;
  overrideQr?: string;
}

export function ShareModal({ open, onOpenChange, couple, onCoupleUpdated, onShowToast, overrideUrl, overrideQr }: ShareModalProps) {
  useBodyScrollLock(open);
  const [copied, setCopied] = useState(false);
  const qrCanvasRef = useRef<HTMLDivElement | null>(null);

  const registryUrl = useMemo(() => {
    if (overrideUrl) return overrideUrl;
    if (typeof window === 'undefined') {
      return '';
    }

    const baseUrl = window.location.origin;
    return couple.slug ? `${baseUrl}/${couple.slug}/cadeaulijst` : '';
  }, [couple, overrideUrl]);

  useEffect(() => {
    if (!open) {
      setCopied(false);
    }
  }, [open]);

  const handleCopy = async () => {
    if (!registryUrl) return;

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(registryUrl);
      } else {
        const textArea = document.createElement('textarea');
        textArea.value = registryUrl;
        textArea.style.position = 'fixed';
        textArea.style.opacity = '0';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      onShowToast('Link gekopieerd naar klembord.');
    } catch (error) {
      console.error('Failed to copy URL', error);
      onShowToast('Kopiëren mislukt. Probeer het opnieuw.');
    }
  };

  const handleEditUrl = () => {
    onOpenChange(false);
    window.location.href = '/account#registry-url';
  };

  const handleDownloadQr = () => {
    const canvas = qrCanvasRef.current?.querySelector('canvas');
    if (!canvas) {
      onShowToast('Kan QR-code niet downloaden.');
      return;
    }

    const dataUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = 'trouly-qr.png';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    onShowToast('QR-code gedownload.');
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
                className="fixed inset-0 z-[60] overflow-y-auto"
              >
                <div className="flex min-h-[100dvh] items-center justify-center p-4">
                  <div className="w-full max-w-4xl max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-3xl border border-gray-200 bg-white shadow-2xl">
                  <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
                    <Dialog.Title className="text-2xl font-semibold text-gray-900">Delen</Dialog.Title>
                    <Dialog.Close className="inline-flex h-10 w-10 items-center justify-center rounded-full text-gray-500 transition hover:bg-gray-100">
                      <X className="h-5 w-5" />
                    </Dialog.Close>
                  </div>

                  <div className="px-6 py-8">
                    <div className="grid gap-8 md:grid-cols-2">
                      {/* URL Section */}
                      <div className="flex flex-col gap-4">
                        <div className="space-y-2">
                          <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-gray-500">Trouly URL</h3>
                          <p className="text-sm text-gray-600">Kopieer jullie unieke adres en deel het met gasten.</p>
                        </div>

                        <div className="space-y-4">
                          <div className="rounded-2xl border border-gray-200 bg-gray-50/70 p-5">
                            <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Jullie link</p>
                            <div className="mt-3 flex flex-col gap-2">
                              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
                                <input
                                  type="text"
                                  value={registryUrl}
                                  readOnly
                                  className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-900 shadow-sm focus:border-[#5E3C44] focus:ring-[#5E3C44]"
                                />
                                <button
                                  type="button"
                                  onClick={handleCopy}
                                  className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-700 transition hover:border-gray-300 hover:bg-gray-50 hover:text-gray-900 sm:w-auto"
                                >
                                  {copied ? 'Gekopieerd!' : 'Kopiëren'}
                                </button>
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-4">
                            <button
                              type="button"
                              onClick={handleEditUrl}
                              className="flex items-center gap-2 text-sm font-medium text-gray-700 transition hover:text-gray-900"
                            >
                              <Pencil className="h-4 w-4" />
                              <span>URL aanpassen</span>
                            </button>
                          </div>

                          </div>
                      </div>

                      {/* QR Section */}
                      <div className="flex flex-col gap-4 border-t border-gray-200 pt-6 md:border-t-0 md:border-l md:border-gray-200 md:pl-8 md:pt-0">
                        <div className="space-y-2">
                          <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-gray-500">QR-code</h3>
                          <p className="text-sm text-gray-600">Perfect voor uitnodigingen – gasten kunnen jullie lijst direct scannen.</p>
                        </div>

                          <div className="flex flex-col items-start gap-4">
                            <div
                              ref={qrCanvasRef}
                              className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm"
                            >
                            <QRCodeCanvas
                              value={overrideQr || registryUrl || 'https://trouly.nl'}
                              size={200}
                              level="H"
                              includeMargin
                            />
                          </div>

                          <button
                            type="button"
                            onClick={handleDownloadQr}
                            className="flex items-center gap-2 text-sm font-medium text-gray-700 transition hover:text-gray-900"
                          >
                            <Download className="h-4 w-4" />
                            <span>Downloaden</span>
                          </button>
                        </div>
                      </div>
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
