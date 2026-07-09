import Link from 'next/link';
import type { UpcomingWeddingRow } from '../_lib/types';

export function UpcomingWeddings({ rows }: { rows: UpcomingWeddingRow[] }) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white/70 backdrop-blur p-4 shadow-sm">
      <h3 className="text-sm font-medium text-gray-900 mb-3">Upcoming weddings (90 dagen)</h3>
      {rows.length === 0 ? (
        <div className="text-sm text-gray-500">Geen komende trouwdagen gevonden.</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="text-left text-gray-600">
                <th scope="col" className="px-3 py-2">Datum</th>
                <th scope="col" className="px-3 py-2">Namen</th>
                <th scope="col" className="px-3 py-2">Registry</th>
                <th scope="col" className="px-3 py-2">Cadeaus</th>
                <th scope="col" className="px-3 py-2">Gekocht</th>
                <th scope="col" className="px-3 py-2">Actie</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map((r) => (
                <tr key={r.registryId}>
                  <td className="px-3 py-2 whitespace-nowrap">{new Date(r.date).toLocaleDateString('nl-NL', { day: '2-digit', month: 'long', year: 'numeric' })}</td>
                  <td className="px-3 py-2">{r.names}</td>
                  <td className="px-3 py-2 text-gray-500">{r.registryId.slice(0, 8)}…</td>
                  <td className="px-3 py-2">{r.giftsCount}</td>
                  <td className="px-3 py-2">{r.purchasedCount}</td>
                  <td className="px-3 py-2">
                    <Link href={`/admin/registries/${r.registryId}`} className="rounded-full border px-3 py-1 text-xs hover:bg-gray-50">Bekijken</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

