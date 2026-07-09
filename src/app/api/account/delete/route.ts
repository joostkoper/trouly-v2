import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { createSupabaseServerClient } from '@/lib/supabase';
// Using canonical table name directly

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

export async function POST() {
  if (!supabaseUrl || !serviceRoleKey) {
    return NextResponse.json(
      { error: 'Accountverwijdering is niet geconfigureerd.' },
      { status: 500 }
    );
  }

  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError) {
      console.error('Fout bij ophalen gebruiker voor verwijdering:', userError);
      return NextResponse.json(
        { error: 'Kan gebruiker niet verifiëren.' },
        { status: 500 }
      );
    }

    if (!user) {
      return NextResponse.json(
        { error: 'Niet ingelogd.' },
        { status: 401 }
      );
    }

    // Find registries owned/edited by this user via membership
    const { data: memberships, error: couplesError } = await supabase
      .from('registry_members')
      .select('registry_id')
      .eq('user_id', user.id);

    if (couplesError) {
      console.error('Fout bij ophalen koppels voor verwijdering:', couplesError);
      return NextResponse.json(
        { error: 'Kan gekoppelde gegevens niet ophalen.' },
        { status: 500 }
      );
    }

    const coupleIds = memberships?.map((m) => m.registry_id) ?? [];

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        persistSession: false,
      },
    });

    if (coupleIds.length > 0) {
      const { error: deleteGiftsError } = await adminClient
        .from('gifts')
        .delete()
        .in('registry_id', coupleIds);

      if (deleteGiftsError) {
        console.error('Fout bij verwijderen cadeaus:', deleteGiftsError);
        return NextResponse.json(
          { error: 'Kan gekoppelde cadeaus niet verwijderen.' },
          { status: 500 }
        );
      }

      const { error: deleteCouplesError } = await adminClient
        .from('registries')
        .delete()
        .in('id', coupleIds);

      if (deleteCouplesError) {
        console.error('Fout bij verwijderen koppels:', deleteCouplesError);
        return NextResponse.json(
          { error: 'Kan gekoppelde gegevens niet verwijderen.' },
          { status: 500 }
        );
      }
    }

    const { error: deleteUserError } = await adminClient.auth.admin.deleteUser(user.id);

    if (deleteUserError) {
      console.error('Fout bij verwijderen gebruiker:', deleteUserError);
      return NextResponse.json(
        { error: 'Kan account niet verwijderen.' },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Onverwachte fout bij accountverwijdering:', error);
    return NextResponse.json(
      { error: 'Er is een onverwachte fout opgetreden.' },
      { status: 500 }
    );
  }
}
