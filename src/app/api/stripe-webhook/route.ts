import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  await req.body?.cancel().catch(() => {});
  return NextResponse.json(
    { error: 'deprecated_webhook_endpoint', use: '/api/stripe/webhook' },
    { status: 410 },
  );
}
