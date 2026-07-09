import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createClient } from '@supabase/supabase-js'
import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs'

export const runtime = 'nodejs'

type Body = {
  ids?: string[]
  all_open?: boolean
}

async function getAuthedUserId(req: Request): Promise<string | null> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  const authHeader = req.headers.get('authorization') || req.headers.get('x-supabase-authorization') || ''
  const bearer = authHeader.replace(/^Bearer\s+/i, '').trim()
  if (bearer) {
    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false },
      global: { headers: { Authorization: `Bearer ${bearer}` } },
    })
    const { data, error } = await userClient.auth.getUser()
    if (!error && data?.user?.id) return data.user.id
  }
  const supabase = createRouteHandlerClient({ cookies: () => cookies() })
  const { data, error } = await supabase.auth.getUser()
  if (!error && data?.user?.id) return data.user.id
  return null
}

export async function POST(req: Request) {
  try {
    const userId = await getAuthedUserId(req)
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const payload = (await req.json().catch(() => ({}))) as Body
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL as string
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY as string
    const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } })

    // Find registry for this user
    const { data: reg } = await admin
      .from('registries')
      .select('id, registry_members!inner(user_id, role)')
      .eq('registry_members.user_id', userId)
      .in('registry_members.role', ['owner','editor'])
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()
    if (!reg) return NextResponse.json({ error: 'No registry found' }, { status: 404 })

    if (payload.all_open) {
      const { data, error } = await admin
        .from('payments')
        .update({ thanked_at: new Date().toISOString() })
        .eq('registry_id', reg.id)
        .eq('status', 'succeeded')
        .is('thanked_at', null)
        .select('id')
      if (error) return NextResponse.json({ error: error.message }, { status: 400 })
      return NextResponse.json({ updated: data?.length || 0 })
    }

    const ids = Array.isArray(payload.ids) ? payload.ids.filter(Boolean) : []
    if (ids.length === 0) return NextResponse.json({ error: 'No ids' }, { status: 400 })
    const { data, error } = await admin
      .from('payments')
      .update({ thanked_at: new Date().toISOString() })
      .in('id', ids)
      .eq('registry_id', reg.id)
      .select('id')
    if (error) return NextResponse.json({ error: error.message }, { status: 400 })
    return NextResponse.json({ updated: data?.length || 0 })
  } catch (err: unknown) {
    console.error('mark-thanked error', err)
    const message = err instanceof Error ? err.message : 'Unexpected error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
