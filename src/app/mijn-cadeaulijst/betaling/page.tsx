import { redirect } from 'next/navigation';

export default async function BetalingRedirect({ searchParams }: { searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = (searchParams && await searchParams) || {};
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === 'string') sp.set(k, v);
    else if (Array.isArray(v)) v.forEach((val) => { if (val != null) sp.append(k, String(val)); });
  }
  // Tag overlay intent and preserve Stripe return params for the intercept overlay
  sp.set('overlay', 'betaling');
  const qs = sp.toString();
  redirect(`/mijn-cadeaulijst${qs ? `?${qs}` : ''}`);
}
