import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  await req.body?.cancel().catch(() => {});
  return NextResponse.json(
    { ok: false, error: 'payment_notifications_are_sent_by_webhook' },
    { status: 410 },
  );
}
