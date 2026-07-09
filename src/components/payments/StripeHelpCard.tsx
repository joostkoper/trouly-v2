"use client";

import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Info, User, Banknote, Globe, Lock, X } from 'lucide-react';

export function StripeHelpCard() {
  const [openDetails, setOpenDetails] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);

  return (
    <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-4 space-y-3 text-sm text-gray-700 dark:text-gray-300">
      <div className="flex items-start gap-2">
        <Info className="h-4 w-4 text-gray-500 dark:text-gray-400 mt-0.5" />
        <div className="flex-1">
          <h3 className="text-base font-medium text-gray-900 dark:text-gray-100">Wat Stripe vraagt (en waarom)</h3>
          <p className="mt-2">
            Stripe vraagt enkele basisgegevens om betalingen veilig te verwerken.
            Heb je geen bedrijf? Kies <strong>Natuurlijke persoon</strong>.
            Bij ‘Website’ vul je gewoon jullie Trouly-link in — bijvoorbeeld:
          </p>
          <code className="mt-2 block rounded bg-white/70 dark:bg-gray-900/50 px-2 py-1 text-xs text-gray-800 dark:text-gray-200 border border-gray-200 dark:border-gray-700 select-all overflow-x-auto">https://trouly.nl/jullie-naam</code>
        </div>
      </div>

      {/* Collapsible details */}
      <div className="pt-1">
        <button
          type="button"
          onClick={() => setOpenDetails(v => !v)}
          className="text-xs font-medium text-gray-600 dark:text-gray-300 hover:underline"
          aria-expanded={openDetails}
        >
          Meer info
        </button>
        {openDetails && (
          <div className="mt-2 space-y-2">
            <ol className="list-decimal pl-4 space-y-1">
              <li>
                <span className="font-medium">Branche:</span> Kies <em>Andere persoonlijke diensten</em>. Dat is de juiste categorie voor Trouly-gebruikers zonder bedrijf.
              </li>
              <li>
                <span className="font-medium">Website:</span> Vul altijd je Trouly-pagina in, bijvoorbeeld
                <code className="ml-1 rounded bg-white/70 dark:bg-gray-900/50 px-1 py-0.5 text-[11px] text-gray-800 dark:text-gray-200 border border-gray-200 dark:border-gray-700">https://trouly.nl/jullie-naam</code>.
                Dat voldoet aan de Stripe-vereiste voor een website.
              </li>
              <li>
                <span className="font-medium">Persoonlijke gegevens:</span> Naam, geboortedatum en adres zijn wettelijk verplicht om betalingen uit te keren.
              </li>
              <li>
                <span className="font-medium">Bankrekening:</span> Stripe betaalt veilig uit naar je eigen IBAN.
              </li>
              <li>
                <span className="font-medium">Veiligheid:</span> Stripe is wereldwijd toonaangevend in betaalbeveiliging.
              </li>
            </ol>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between pt-1">
        <button
          type="button"
          onClick={() => setDialogOpen(true)}
          className="text-xs font-medium text-gray-600 dark:text-gray-300 hover:underline"
        >
          [Bekijk voorbeeld]
        </button>
        <a
          href="https://stripe.com/nl/connect"
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs text-gray-600 dark:text-gray-300 hover:underline"
        >
          Meer over Stripe en veiligheid
        </a>
      </div>

      {/* Example dialog */}
      <Dialog.Root open={dialogOpen} onOpenChange={setDialogOpen}>
        <Dialog.Portal>
          <Dialog.Overlay asChild>
            <div className="fixed inset-0 z-[70] bg-black/40" />
          </Dialog.Overlay>
          <Dialog.Content asChild>
            <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
              <div className="w-full max-w-sm rounded-2xl border border-gray-200 bg-white shadow-2xl p-6">
                <div className="flex items-center justify-between">
                  <Dialog.Title className="text-lg font-semibold text-gray-900">Voorbeeld stappen</Dialog.Title>
                  <Dialog.Close asChild>
                    <button className="inline-flex h-8 w-8 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100"><X className="h-4 w-4" /></button>
                  </Dialog.Close>
                </div>
                <div className="mt-4 grid grid-cols-3 gap-4 text-center">
                  <div className="flex flex-col items-center gap-2">
                    <User className="h-6 w-6 text-gray-500" />
                    <span className="text-xs text-gray-600">E-mailadres bevestigen</span>
                  </div>
                  <div className="flex flex-col items-center gap-2">
                    <Globe className="h-6 w-6 text-gray-500" />
                    <span className="text-xs text-gray-600">Gegevens invullen</span>
                  </div>
                  <div className="flex flex-col items-center gap-2">
                    <Banknote className="h-6 w-6 text-gray-500" />
                    <span className="text-xs text-gray-600">Bankrekening koppelen</span>
                  </div>
                </div>
                <div className="mt-5 flex items-center justify-center gap-2 text-xs text-gray-600">
                  <Lock className="h-4 w-4" />
                  <span>Beveiligd door Stripe</span>
                </div>
              </div>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}

