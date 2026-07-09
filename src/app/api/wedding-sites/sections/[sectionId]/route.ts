import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase';
import { updateSectionForOwner } from '@/lib/wedding-sites';
import type { WeddingSiteSection } from '@/types/wedding-site';

export async function PATCH(request: Request, ctx: { params: Promise<{ sectionId: string }> }) {
  try {
    const { sectionId } = await ctx.params;
    const supabase = await createSupabaseServerClient();
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return NextResponse.json({ error: 'Niet geautoriseerd' }, { status: 401 });
    }

    const patch = (await request.json()) as Partial<WeddingSiteSection>;
    const section = await updateSectionForOwner(sectionId, user.id, patch);
    if (!section) {
      return NextResponse.json({ error: 'Niet gevonden' }, { status: 404 });
    }

    return NextResponse.json({ section });
  } catch (error) {
    console.error('Failed to update wedding section', error);
    return NextResponse.json({ error: 'Onverwachte fout' }, { status: 500 });
  }
}
