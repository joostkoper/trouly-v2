import { NextResponse } from 'next/server'
import { createClient, SupabaseClient } from '@supabase/supabase-js'
import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs'
import { cookies } from 'next/headers'
import { getStripe } from '@/lib/stripe'
export const runtime = 'nodejs'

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
  const cookieStore = cookies()
  const supabase = createRouteHandlerClient({ cookies: () => cookies() })
  const { data, error } = await supabase.auth.getUser()
  if (!error && data?.user?.id) return data.user.id
  return null
}

async function getAdmin(): Promise<SupabaseClient> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL as string
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY as string
  return createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } })
}

export async function GET(req: Request) {
  try {
    const userId = await getAuthedUserId(req)
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const admin = await getAdmin()
    const { data: registry } = await admin
      .from('registries')
      .select('id, stripe_account_id, registry_members!inner(user_id, role)')
      .eq('registry_members.user_id', userId)
      .in('registry_members.role', ['owner','editor'])
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    const accountId = registry?.stripe_account_id as string | undefined
    if (!accountId) return NextResponse.json({ error: 'Not connected' }, { status: 400 })

    const stripe = getStripe()
    const link = await stripe.accounts.createLoginLink(accountId)
    return NextResponse.json({ url: link.url })
  } catch (err: unknown) {
    console.error('stripe login link error', err)
    const message = err instanceof Error ? err.message : 'Unexpected error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
