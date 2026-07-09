import { NextResponse } from 'next/server'
import { createClient, SupabaseClient } from '@supabase/supabase-js'
import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs'
import { cookies } from 'next/headers'
import { getStripe } from '@/lib/stripe'
import type Stripe from 'stripe'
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
  const userId = await getAuthedUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const admin = await getAdmin()
  const { data: registry } = await admin
    .from('registries')
    .select('*, registry_members!inner(user_id, role)')
    .eq('registry_members.user_id', userId)
    .in('registry_members.role', ['owner','editor'])
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (!registry?.stripe_account_id) {
    return NextResponse.json({ connected: false })
  }

  const stripe = getStripe()
  let account
  try {
    account = await stripe.accounts.retrieve(registry.stripe_account_id as string)
  } catch (err: unknown) {
    // Stale or missing account: report as not connected so UI can prompt onboarding
    return NextResponse.json({ connected: false })
  }

  const payload = {
    connected: true,
    id: account.id,
    charges_enabled: account.charges_enabled,
    payouts_enabled: account.payouts_enabled,
    details_submitted: account.details_submitted,
    capabilities: (account.capabilities ?? null) as Stripe.Account['capabilities'] | null,
    requirements: (account.requirements ?? null) as Stripe.Account['requirements'] | null,
  }

  const sync = (new URL(req.url)).searchParams.get('sync') === '1'
  if (sync) {
    await admin
      .from('registries')
      .update({
        stripe_charges_enabled: payload.charges_enabled,
        stripe_payouts_enabled: payload.payouts_enabled,
        stripe_details_submitted: payload.details_submitted,
        stripe_capabilities: payload.capabilities as unknown as Record<string, unknown> | null,
        stripe_requirements: payload.requirements as unknown as Record<string, unknown> | null,
        stripe_onboarded_at: payload.details_submitted ? new Date().toISOString() : null,
      })
      .eq('id', registry.id)
  }

  return NextResponse.json(payload)
}
