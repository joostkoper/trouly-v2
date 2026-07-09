"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { CheckCircle, ListChecks, Circle, Minimize2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

type SetupGuideProps = {
  // Retained legacy props to avoid breaking callers
  emailConfirmed: boolean;
  hasAtLeastOneGift: boolean;
  greetingSet: boolean;
  thankyouConfigured: boolean;
  stripeReady: boolean;
  paymentsConfigured: boolean;
  serviceFeeConfigured: boolean;
  isPublic: boolean;
  onSendVerify: () => void;
  onAddGift: () => void;
  onOpenDetails: () => void;
  onOpenThankYou: () => void;
  onOpenPayments: () => void;
  onOpenServiceFee: () => void;
  onOpenVisibility: () => void;
  // New: activation entry to trigger Stripe Checkout flow
  onOpenActivation?: () => void;
  // Activation paid flag (from DB)
  activationPaid?: boolean;
};

const SetupGuideFloating = ({
  emailConfirmed,
  hasAtLeastOneGift,
  greetingSet,
  thankyouConfigured,
  stripeReady,
  paymentsConfigured,
  serviceFeeConfigured,
  isPublic,
  onSendVerify,
  onAddGift,
  onOpenDetails,
  onOpenThankYou,
  onOpenPayments,
  onOpenServiceFee,
  onOpenVisibility,
  onOpenActivation,
  activationPaid,
}: SetupGuideProps) => {
  const [open, setOpen] = useState(false);
  const [suppressed, setSuppressed] = useState(false);
  const [portalNode, setPortalNode] = useState<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const el = document.createElement('div');
    el.dataset.setupGuideFloating = 'true';
    document.body.appendChild(el);
    setPortalNode(el);
    return () => {
      document.body.removeChild(el);
    };
  }, []);

  // Hide FAB when other full-screen overlays/menus are open (mobile menu, dialogs, etc.)
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const check = () => {
      const otherOverlay = document.querySelector('.fixed.inset-0.z-50');
      const highZ = document.querySelector('.fixed.inset-0[class*="z-["]');
      setSuppressed(Boolean(otherOverlay || highZ));
    };
    check();
    const mo = new MutationObserver(check);
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] });
    return () => mo.disconnect();
  }, []);

  useEffect(() => {
    try {
      const saved = typeof window !== 'undefined' ? localStorage.getItem("setupGuideState") : null;
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed?.open === 'boolean') setOpen(parsed.open);
      }
    } catch {}
  }, []);

  // Sync with external changes (e.g., overlay route requests minimize)
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== 'setupGuideState' || !e.newValue) return;
      try {
        const parsed = JSON.parse(e.newValue);
        if (typeof parsed?.open === 'boolean') setOpen(parsed.open);
      } catch {}
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("setupGuideState", JSON.stringify({ open }));
    } catch {}
  }, [open]);

  // If a full-screen/high-z overlay is detected, auto-minimize the guide
  useEffect(() => {
    if (suppressed && open) {
      setOpen(false);
      try { localStorage.setItem('setupGuideState', JSON.stringify({ open: false })); } catch {}
    }
  }, [suppressed, open]);

  // Simplified modern flow: 4 steps
  const tasks = [
    {
      key: 'firstgift',
      label: 'Voeg jullie eerste cadeau toe',
      description: 'Kies uit inspirerende ideeën of voeg een persoonlijk cadeau toe dat bij jullie past.',
      done: hasAtLeastOneGift,
      action: onAddGift,
    },
    {
      key: 'greeting',
      label: 'Stel jullie welkomsttekst in',
      description: 'Schrijf een warme boodschap waarmee gasten zich direct betrokken voelen.',
      done: greetingSet,
      action: onOpenDetails,
    },
    {
      key: 'payments',
      label: 'Verbind betaalmethoden',
      description: 'Koppel veilige betaalopties om bijdragen moeiteloos te ontvangen.',
      done: Boolean(paymentsConfigured || stripeReady),
      action: onOpenPayments,
    },
    {
      key: 'activate',
      label: 'Maak jullie Trouly-lijst zichtbaar',
      description: 'Rond jullie lijst af en deel ‘m met familie en vrienden.',
      done: Boolean(activationPaid),
      action: onOpenActivation ?? onOpenVisibility,
    },
  ];

  const progress = Math.round((tasks.filter(t => t.done).length / tasks.length) * 100);

  if (!portalNode) return null;

  return createPortal(
    <div className="fixed bottom-6 right-6 z-50 md:bottom-8 md:right-8 pointer-events-none">
      {/* Floating button */}
      {!open && !suppressed && (
        <button
          onClick={() => setOpen(true)}
          aria-label="Open setup guide"
          className="relative h-14 w-14 rounded-full bg-[#5E3C44] flex items-center justify-center shadow-lg hover:opacity-90 transition pointer-events-auto"
          style={{ touchAction: 'manipulation' }}
        >
          {progress < 100 && (
            <span className="absolute inset-0 rounded-full bg-[#5E3C44]/40 animate-ping" />
          )}
          <ListChecks className="h-6 w-6 text-white relative z-10" />
        </button>
      )}

      {/* Expanded bottom sheet */}
      <AnimatePresence>
        {open && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.3 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setOpen(false)}
              className="fixed inset-0 bg-black z-40 pointer-events-auto"
            />

            {/* Slide-up sheet / floating card */}
            <motion.div
              initial={{ scale: 0.6, opacity: 0, x: 80, y: 80 }}
              animate={{ scale: 1, opacity: 1, x: 0, y: 0 }}
              exit={{ scale: 0.6, opacity: 0, x: 80, y: 80 }}
              transition={{ type: "spring", stiffness: 200, damping: 25 }}
              className="fixed z-50 bottom-4 right-4 w-[calc(100vw-2rem)] max-w-sm md:bottom-6 md:right-6 md:w-96
                         bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl shadow-[0_8px_32px_rgba(0,0,0,0.12)]
                         pb-[env(safe-area-inset-bottom)] overflow-hidden overflow-y-auto max-h-[52vh] md:max-h-[80vh] pointer-events-auto"
              style={{ transformOrigin: 'bottom right' }}
            >
              <div className="relative p-6">
                <button
                  onClick={() => setOpen(false)}
                  className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"
                  aria-label="Minimaliseer setup gids"
                  title="Minimaliseer"
                >
                  <Minimize2 className="h-5 w-5" />
                </button>

                <div className="flex items-center gap-2 mb-1">
                  <ListChecks className="h-5 w-5 text-[#5E3C44]" />
                  <h3 className="text-lg font-semibold text-gray-900">Setup Gids</h3>
                </div>
                <hr className="my-3 w-full border-t border-gray-200" />
                <p className="text-sm text-gray-600 mb-4">
                  Maak jullie Trouly‑lijst compleet in 4 eenvoudige stappen.
                  Je kunt deze gids op elk moment openen om verder te gaan.
                </p>

                <p className="text-xs text-gray-500 mb-1">{`${tasks.filter(t=>t.done).length}/${tasks.length} stappen voltooid`}</p>
                <div className="w-full h-2 bg-gray-200 rounded-full mb-4">
                  <div
                    className="h-2 bg-[#5E3C44] rounded-full transition-all"
                    style={{ width: `${progress}%` }}
                  />
                </div>

                <ul className="divide-y divide-gray-100">
                  {tasks.map((t) => {
                    // Keep items clickable when done for quick navigation (greeting, payments)
                    const clickable = typeof t.action === 'function' && (t.key === 'greeting' || t.key === 'payments' || !t.done);
                    return (
                      <li
                        key={t.key}
                        className={`py-4 flex items-start gap-3 transition-colors ${clickable ? 'hover:bg-gray-50 cursor-pointer' : ''}`}
                        onClick={clickable ? t.action : undefined}
                      >
                        {t.done ? (
                          <CheckCircle className="h-5 w-5 text-gray-400 shrink-0 mt-0.5" />
                        ) : (
                          <Circle className="h-5 w-5 text-gray-300 shrink-0 mt-0.5" />
                        )}
                        <div className="pr-3">
                          <div className={`text-sm font-medium ${t.done ? 'text-gray-400 line-through' : 'text-gray-900'}`}>{t.label}</div>
                          <div className={`text-xs mt-0.5 ${t.done ? 'text-gray-400 line-through' : 'text-gray-500'}`}>{t.description}</div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>,
    portalNode
  );
};

export default SetupGuideFloating;
