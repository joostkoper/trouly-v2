"use client";

import { useSearchParams } from 'next/navigation';
import GiftPayment from '@/components/payments/GiftPayment';

export default function BetalenPage() {
  const params = useSearchParams();
  const registryId = params.get('rid') || '';
  const giftId = params.get('gid') || '';
  const amountCentsRaw = params.get('amount_cents') || '0';
  const guestName = params.get('name') || '';
  const guestEmail = params.get('email') || '';
  const message = params.get('msg') || '';

  const baseAmountCents = Math.max(1, parseInt(amountCentsRaw, 10) || 0);

  const missing = !registryId || !giftId || !baseAmountCents;

  return (
    <div className="min-h-screen bg-gray-50 py-10">
      <div className="mx-auto max-w-2xl px-4">
        <h1 className="text-2xl md:text-3xl font-bold text-gray-900 mb-4">Betaling</h1>
        <p className="text-sm text-gray-600 mb-6">Rond je bijdrage veilig af.</p>

        {missing ? (
          <div className="rounded-lg border border-gray-200 bg-white p-6 text-sm text-red-600">
            Ontbrekende of ongeldige betaalgegevens. Ga terug en probeer opnieuw.
          </div>
        ) : (
          <GiftPayment
            registryId={registryId}
            giftId={giftId}
            baseAmountCents={baseAmountCents}
            guestName={guestName}
            guestEmail={guestEmail}
            message={message}
            autoCreate
          />
        )}
      </div>
    </div>
  );
}
