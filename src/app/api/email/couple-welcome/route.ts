import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs';
import { createClient } from '@supabase/supabase-js';

import { sendCoupleWelcomeEmail } from '@/lib/email';

export async function POST(req: Request) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!supabaseUrl || !supabaseAnonKey) {
      return NextResponse.json({ error: 'Server misconfigured: missing Supabase env' }, { status: 500 });
    }

    const cookieStore = cookies();
    const supabase = createRouteHandlerClient({ cookies: () => cookies() });

    const authHeader =
      req.headers.get('authorization') ||
      req.headers.get('x-supabase-authorization') ||
      '';
    const bearer = authHeader.replace(/^Bearer\s+/i, '').trim();

    let sessionUser = null;
    if (bearer) {
      const userClient = createClient(supabaseUrl, supabaseAnonKey, {
        auth: { persistSession: false },
        global: { headers: { Authorization: `Bearer ${bearer}` } },
      });
      const { data, error } = await userClient.auth.getUser();
      if (!error && data?.user) {
        sessionUser = data.user;
      }
    }

    if (!sessionUser) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      sessionUser = user ?? null;
    }

    if (!sessionUser?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Attempt to resolve couple names from the latest registry the user owns or edits
    let coupleNames: string | undefined;
    try {
      const { data: registry } = await supabase
        .from('registries')
        .select('partner1_name, partner2_name, registry_members!inner(user_id, role)')
        .eq('registry_members.user_id', sessionUser.id)
        .in('registry_members.role', ['owner', 'editor'])
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (registry) {
        const nameParts = [registry.partner1_name, registry.partner2_name].filter(Boolean) as string[];
        if (nameParts.length === 2) coupleNames = `${nameParts[0]} & ${nameParts[1]}`;
        else if (nameParts.length === 1) coupleNames = nameParts[0];
      }
    } catch (err) {
      console.error('Failed to look up couple names for welcome email', err);
    }

    await sendCoupleWelcomeEmail({ to: sessionUser.email, coupleNames });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Failed to send couple welcome email', error);
    return NextResponse.json({ error: 'Failed to send welcome email' }, { status: 500 });
  }
}
