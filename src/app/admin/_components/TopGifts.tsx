import { formatEuro, TopGiftItem } from '../_lib/types';

export function TopGifts({ items }: { items: TopGiftItem[] }) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white/70 backdrop-blur p-4 shadow-sm">
      <h3 className="text-sm font-medium text-gray-900 mb-3">Populairste gifts</h3>
      {items.length === 0 ? (
        <div className="text-sm text-gray-500">Geen resultaten</div>
      ) : (
        <ul className="divide-y divide-gray-100">
          {items.map((it, idx) => (
            <li key={idx} className="py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-medium text-gray-900 truncate">{it.title}</div>
                <div className="text-xs text-gray-500 mt-0.5">
                  <span className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5">{it.category || '—'}</span>
                </div>
              </div>
              <div className="text-right">
                <div className="text-sm text-gray-900">{it.chosenCount}× gekozen</div>
                <div className="text-xs text-gray-500">Gem. {formatEuro(it.avgPriceCents)}</div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

