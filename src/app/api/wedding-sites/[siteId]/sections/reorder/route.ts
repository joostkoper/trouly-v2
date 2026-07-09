import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase';
import { reorderSectionsForOwner } from '@/lib/wedding-sites';

export async function POST(request: Request, ctx: { params: Promise<{ siteId: string }> }) {
  try {
    const { siteId } = await ctx.params;
    const supabase = await createSupabaseServerClient();
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return NextResponse.json({ error: 'Niet geautoriseerd' }, { status: 401 });
    }

    const body = (await request.json()) as { orderedIds?: string[] };
    if (!Array.isArray(body.orderedIds)) {
      return NextResponse.json({ error: 'orderedIds ontbreekt' }, { status: 400 });
    }

    const sections = await reorderSectionsForOwner(siteId, user.id, body.orderedIds);
    return NextResponse.json({ sections });
  } catch (error) {
    console.error('Failed to reorder wedding sections', error);
    return NextResponse.json({ error: 'Onverwachte fout' }, { status: 500 });
  }
}
