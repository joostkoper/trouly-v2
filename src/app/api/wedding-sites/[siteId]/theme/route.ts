import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase';
import { updateThemeForOwner } from '@/lib/wedding-sites';
import type { WeddingSiteTheme } from '@/types/wedding-site';

export async function PATCH(request: Request, ctx: { params: Promise<{ siteId: string }> }) {
  try {
    const { siteId } = await ctx.params;
    const supabase = await createSupabaseServerClient();
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return NextResponse.json({ error: 'Niet geautoriseerd' }, { status: 401 });
    }

    const patch = (await request.json()) as Partial<WeddingSiteTheme>;
    const theme = await updateThemeForOwner(siteId, user.id, patch);
    if (!theme) {
      return NextResponse.json({ error: 'Niet gevonden' }, { status: 404 });
    }

    return NextResponse.json({ theme });
  } catch (error) {
    console.error('Failed to update wedding theme', error);
    return NextResponse.json({ error: 'Onverwachte fout' }, { status: 500 });
  }
}
