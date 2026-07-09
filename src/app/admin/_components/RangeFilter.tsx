"use client";

import { usePathname, useRouter, useSearchParams } from 'next/navigation';

export function RangeFilter() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const current = Number(searchParams.get('range') || '30');

  const setRange = (n: number) => {
    const sp = new URLSearchParams(searchParams.toString());
    sp.set('range', String(n));
    router.replace(`${pathname}?${sp.toString()}`);
  };

  const opt = (n: number) => (
    <button
      key={n}
      type="button"
      onClick={() => setRange(n)}
      className={`px-3 py-1 rounded-full ${current === n ? 'bg-[#5E3C44] text-white' : 'text-gray-800 hover:bg-gray-50'}`}
      aria-pressed={current === n}
    >
      {n}d
    </button>
  );

  return (
    <div className="inline-flex rounded-full border border-gray-200 bg-white p-0.5 text-sm">
      {[7, 30, 90].map(opt)}
    </div>
  );
}

