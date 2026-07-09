"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock';
import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";

type ConfirmDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void | Promise<void>;
};

export function ConfirmDialog({ open, onOpenChange, title = "Bevestigen", message, confirmLabel = "Doorgaan", cancelLabel = "Annuleren", onConfirm }: ConfirmDialogProps) {
  useBodyScrollLock(open);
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
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="fixed inset-0 z-[60] flex items-center justify-center p-4"
              >
                <div className="w-full max-w-md overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl">
                  <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
                    <Dialog.Title className="text-lg font-semibold text-gray-900">{title}</Dialog.Title>
                    <Dialog.Close asChild>
                      <button
                        type="button"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-full text-gray-500 transition hover:bg-gray-100"
                        aria-label="Sluiten"
                        title="Sluiten"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </Dialog.Close>
                  </div>

                  <div className="px-5 py-4 text-sm text-gray-700 whitespace-pre-line">
                    {message}
                  </div>

                  <div className="flex items-center justify-end gap-2 border-t border-gray-200 px-5 py-3">
                    <Dialog.Close asChild>
                      <button
                        type="button"
                        className="rounded-full border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-800 hover:bg-gray-50"
                      >
                        {cancelLabel}
                      </button>
                    </Dialog.Close>
                    <Dialog.Close asChild>
                      <button
                        type="button"
                        className="rounded-full bg-[#5E3C44] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4A2D35]"
                        onClick={() => onConfirm()}
                      >
                        {confirmLabel}
                      </button>
                    </Dialog.Close>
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
