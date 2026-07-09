import { NextResponse } from 'next/server'
import { createClient, SupabaseClient } from '@supabase/supabase-js'
import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs'
import { cookies } from 'next/headers'
import { getStripe, getRequestOrigin } from '@/lib/stripe'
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

export async function POST(req: Request) {
  try {
    const userId = await getAuthedUserId(req)
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const admin = await getAdmin()
    // Find the most recent registry owned/edited by this user
    type RegistryRow = { id: string; stripe_account_id: string | null }
    let registry: RegistryRow | null = null
    try {
      const { data, error } = await admin
        .from('registries')
        .select('id, stripe_account_id, registry_members!inner(user_id, role)')
        .eq('registry_members.user_id', userId)
        .in('registry_members.role', ['owner','editor'])
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle<RegistryRow>()
      if (!error && data) registry = data
    } catch {}

    // Fallback: resolve via membership first, then fetch registry by id
    if (!registry) {
      try {
        const { data: mem } = await admin
          .from('registry_members')
          .select('registry_id, role')
          .eq('user_id', userId)
          .in('role', ['owner','editor'])
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle()
        if (mem?.registry_id) {
          const { data: regRow } = await admin
            .from('registries')
            .select('id, stripe_account_id')
            .eq('id', mem.registry_id)
            .maybeSingle<RegistryRow>()
          if (regRow) registry = regRow
        }
      } catch {}
    }

    if (!registry) {
      return NextResponse.json({ error: 'No registry found for user' }, { status: 404 })
    }

    const stripe = getStripe()
    let accountId = registry.stripe_account_id as string | null

    // If we have a stored account, verify it exists; otherwise create a fresh one
    if (accountId) {
      try {
        await stripe.accounts.retrieve(accountId)
      } catch (e: unknown) {
        // Stale or invalid account id; create a new account and replace
        const account = await stripe.accounts.create({ type: 'express' })
        accountId = account.id
        await admin.from('registries').update({ stripe_account_id: accountId }).eq('id', registry.id)
      }
    } else {
      const account = await stripe.accounts.create({ type: 'express' })
      accountId = account.id
      await admin.from('registries').update({ stripe_account_id: accountId }).eq('id', registry.id)
    }

    const origin = getRequestOrigin(req)
    // Use overlay flow so the payment methods open over the dashboard background after onboarding
    const returnUrl = `${origin}/mijn-cadeaulijst?overlay=betaalmethoden&onboarding_return=1`
    const refreshUrl = `${origin}/mijn-cadeaulijst?overlay=betaalmethoden&onboarding_refresh=1`

    let link
    try {
      link = await stripe.accountLinks.create({
        account: accountId!,
        refresh_url: refreshUrl,
        return_url: returnUrl,
        type: 'account_onboarding',
      })
    } catch (e: unknown) {
      // If link creation fails due to missing account, create a new one and retry once
      const account = await stripe.accounts.create({ type: 'express' })
      accountId = account.id
      await admin.from('registries').update({ stripe_account_id: accountId }).eq('id', registry.id)
      link = await stripe.accountLinks.create({
        account: accountId!,
        refresh_url: refreshUrl,
        return_url: returnUrl,
        type: 'account_onboarding',
      })
    }

    return NextResponse.json({ url: link.url, accountId })
  } catch (err: unknown) {
    console.error('stripe onboard start error', err)
    const message = err instanceof Error ? err.message : 'Unexpected error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
