import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  await req.body?.cancel().catch(() => {});
  return NextResponse.json(
    { error: 'deprecated_checkout_adjust_endpoint' },
    { status: 410 },
  );
}
