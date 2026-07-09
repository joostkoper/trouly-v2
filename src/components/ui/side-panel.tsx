'use client';

import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import clsx from 'clsx';

interface SidePanelProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}

const overlayVariants = {
  hidden: { opacity: 0 },
  show: { opacity: 1 },
};

const panelVariants = {
  hidden: { x: '100%' },
  show: {
    x: 0,
    transition: {
      duration: 0.3,
      ease: [0.4, 0, 0.2, 1],
    },
  },
  exit: {
    x: '100%',
    transition: {
      duration: 0.25,
      ease: [0.4, 0, 0.2, 1],
    },
  },
};

export function SidePanel({
  isOpen,
  onClose,
  title,
  description,
  children,
  footer,
  className,
}: SidePanelProps) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isOpen) {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const { body } = document;
    const previousOverflow = body.style.overflow;
    body.style.overflow = 'hidden';

    return () => {
      body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  if (typeof window === 'undefined') {
    return null;
  }

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            key="sidepanel-overlay"
            initial="hidden"
            animate="show"
            exit="hidden"
            variants={overlayVariants}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[60] bg-black/25"
            onClick={onClose}
          />

          <motion.div
            key="sidepanel-content"
            initial="hidden"
            animate="show"
            exit="exit"
            variants={panelVariants}
            className="fixed inset-y-0 right-0 z-[70] flex w-full max-w-full sm:max-w-[450px]" 
          >
            <div
              className={clsx(
                'flex h-full w-full flex-col bg-white shadow-2xl',
                className
              )}
            >
              <div className="flex items-start justify-between gap-4 border-b border-gray-200 px-6 py-5">
                <div className="space-y-1">
                  {title && <h2 className="text-xl font-semibold text-gray-900">{title}</h2>}
                  {description && (
                    <p className="text-sm text-gray-500">{description}</p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Sluiten"
                  className="rounded-md p-2 text-gray-500 transition hover:bg-gray-100 hover:text-gray-700"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-6 py-5">
                {children}
              </div>

              {footer && (
                <div className="border-t border-gray-200 px-6 py-5">
                  {footer}
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>,
    document.body
  );
}
