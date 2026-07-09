import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase';
import { setSiteVisibilityForOwner } from '@/lib/wedding-sites';
import type { WeddingSiteVisibility } from '@/types/wedding-site';

export async function PATCH(request: Request, ctx: { params: Promise<{ siteId: string }> }) {
  try {
    const { siteId } = await ctx.params;
    const supabase = await createSupabaseServerClient();
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return NextResponse.json({ error: 'Niet geautoriseerd' }, { status: 401 });
    }

    const body = (await request.json()) as { visibility?: WeddingSiteVisibility };
    if (!body.visibility) {
      return NextResponse.json({ error: 'Visibility ontbreekt' }, { status: 400 });
    }

    const site = await setSiteVisibilityForOwner(siteId, user.id, body.visibility);
    if (!site) {
      return NextResponse.json({ error: 'Niet gevonden' }, { status: 404 });
    }

    return NextResponse.json({ site });
  } catch (error) {
    console.error('Failed to update wedding visibility', error);
    return NextResponse.json({ error: 'Onverwachte fout' }, { status: 500 });
  }
}
