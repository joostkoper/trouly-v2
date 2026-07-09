// Server component: exports metadata and renders client component
export const metadata = { robots: { index: false, follow: false } };

import { VerifiedClient } from './verified-client';

export default function VerifiedPage() {
  return <VerifiedClient />;
}
