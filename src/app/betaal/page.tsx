import { redirect } from 'next/navigation';

export default function BetaalRedirect() {
  redirect('/mijn-cadeaulijst/betaling');
}

