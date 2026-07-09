import { formatEuro } from '../_lib/types';

type Row = {
  id: string;
  createdAt: string;
  amountCents: number;
  registryNames: string;
  giftTitle: string | null;
  method: string | null;
};

export function RecentPayments({ items }: { items: Row[] }) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white/70 backdrop-blur p-4 shadow-sm">
      <h3 className="text-sm font-medium text-gray-900 mb-3">Recente betalingen</h3>
      {items.length === 0 ? (
        <div className="text-sm text-gray-500">Geen betalingen</div>
      ) : (
        <ul className="divide-y divide-gray-100">
          {items.map((it) => (
            <li key={it.id} className="py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-medium text-gray-900 truncate">{it.giftTitle || '—'}</div>
                <div className="text-xs text-gray-500 mt-0.5">{it.registryNames}</div>
              </div>
              <div className="text-right">
                <div className="text-sm text-gray-900">{formatEuro(it.amountCents)}</div>
                <div className="text-xs text-gray-500">{new Date(it.createdAt).toLocaleString('nl-NL')}</div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

