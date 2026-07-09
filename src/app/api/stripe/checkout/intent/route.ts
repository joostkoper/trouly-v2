import { NextResponse } from 'next/server'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { createSupabaseServerClient } from '@/lib/supabase'
import { createStripeIdempotencyKey, getStripe } from '@/lib/stripe'
import { calculateSimpleFees, SERVICE_FEE_PCT } from '@/lib/fees'
import { accessCookieName, isValidAccessCookie } from '@/lib/access-cookie'

export const runtime = 'nodejs'

type Body = {
  registryId?: string
  giftId?: string | null
  baseAmountCents: number
  currency?: string
  guestName?: string | null
  guestEmail?: string | null
  message?: string | null
  otherContributors?: string | null
  paymentMethodType?: string | null
  checkoutRequestId?: string | null
}

type PaymentType = 'fixed_full' | 'flexible' | 'split' | 'all_or_nothing'

type RegistrySettingsRow = {
  id: string
  stripe_account_id: string | null
  service_fee_mode: 'guest_pays' | 'owner_pays' | null
  service_fee_percent: number | null
  payment_methods_enabled: Record<string, boolean> | null
  is_public: boolean | null
  activation_paid_at: string | null
  password_hash: string | null
}

type GiftRow = {
  id: string
  registry_id: string
  price: number | string | null
  payment_type: PaymentType | null
  max_contribution: number | string | null
  portion_count: number | null
  portion_amount: number | string | null
  is_hidden: boolean | null
  is_claimed: boolean | null
}

const SUPPORTED_PAYMENT_METHODS = ['ideal', 'card', 'bancontact'] as const
const MIN_AMOUNT_CENTS = 5
const MAX_OPEN_CONTRIBUTION_CENTS = 100_000_00

function toPositiveCents(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null
  const parsed = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(parsed) || parsed <= 0) return null
  return Math.round(parsed * 100)
}

function parseRequestedAmount(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  const cents = Math.round(value)
  if (cents !== value || cents < MIN_AMOUNT_CENTS) return null
  return cents
}

function resolvePaymentType(gift: GiftRow): PaymentType {
  if (gift.payment_type) return gift.payment_type
  return toPositiveCents(gift.price) ? 'fixed_full' : 'flexible'
}

function getAllowedPaymentMethods(settings: Record<string, boolean> | null): string[] {
  if (!settings) return ['ideal', 'card']
  const configured = SUPPORTED_PAYMENT_METHODS.filter((method) => Boolean(settings?.[method]))
  return configured
}

async function resolveRegistryId(admin: SupabaseClient, payloadRegistryId: string | undefined, userId: string | undefined) {
  if (payloadRegistryId) return payloadRegistryId
  if (!userId) return null

  const { data, error } = await admin
    .from('registries')
    .select('id, registry_members!inner(user_id, role)')
    .eq('registry_members.user_id', userId)
    .in('registry_members.role', ['owner', 'editor'])
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle<{ id: string }>()

  if (error) throw new Error(`Registry lookup failed: ${error.message}`)
  return data?.id ?? null
}

async function getPaidTotalCents(admin: SupabaseClient, giftId: string): Promise<number> {
  const { data, error } = await admin
    .from('payments')
    .select('base_amount')
    .eq('gift_id', giftId)
    .eq('status', 'succeeded')

  if (error) throw new Error(`Paid total lookup failed: ${error.message}`)

  return (data ?? []).reduce((total, row: { base_amount: number | string | null }) => {
    const cents = toPositiveCents(row.base_amount)
    return total + (cents ?? 0)
  }, 0)
}

async function reserveGiftPayment(admin: SupabaseClient, registryId: string, giftId: string, baseAmountCents: number, checkoutRequestId: string): Promise<string> {
  type ReservationRow = {
    reservation_id: string
    paid_total_cents: number
    reserved_total_cents: number
  }

  const { data, error } = await admin
    .rpc('reserve_gift_payment', {
      p_registry_id: registryId,
      p_gift_id: giftId,
      p_base_amount_cents: baseAmountCents,
      p_client_request_id: checkoutRequestId,
    })
    .returns<ReservationRow[]>()

  if (error) throw new Error(error.message || 'Gift payment reservation failed')
  const rows = Array.isArray(data) ? data : []
  const reservationId = rows[0]?.reservation_id
  if (!reservationId) throw new Error('Gift payment reservation failed')
  return reservationId
}

async function releaseGiftPaymentReservation(admin: SupabaseClient, reservationId: string | null, paymentIntentId?: string) {
  if (!reservationId) return
  await admin.rpc('release_gift_payment_reservation', {
    p_reservation_id: reservationId,
    p_payment_intent_id: paymentIntentId ?? null,
  })
}

async function attachGiftPaymentReservation(admin: SupabaseClient, reservationId: string, paymentIntentId: string) {
  const { data, error } = await admin.rpc('attach_gift_payment_reservation', {
    p_reservation_id: reservationId,
    p_payment_intent_id: paymentIntentId,
  })

  if (error) {
    throw new Error(error.message || 'Gift payment reservation attach failed')
  }

  if (data !== true) {
    throw new Error('Gift payment reservation attach failed')
  }
}

function getCookieValue(header: string | null, name: string): string | undefined {
  return (header ?? '')
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`))
    ?.split('=')
    .slice(1)
    .join('=')
}

function normalizeCheckoutRequestId(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!trimmed || trimmed.length > 120) return null
  if (!/^[a-zA-Z0-9:_-]+$/.test(trimmed)) return null
  return trimmed
}

async function getRegistryAccess(
  admin: SupabaseClient,
  registry: RegistrySettingsRow,
  userId: string | undefined,
  cookieHeader: string | null,
): Promise<'owner' | 'public' | 'password' | null> {
  if (!registry.activation_paid_at || registry.is_public !== true) return null

  if (userId) {
    const { data, error } = await admin
      .from('registry_members')
      .select('role')
      .eq('registry_id', registry.id)
      .eq('user_id', userId)
      .in('role', ['owner', 'editor'])
      .maybeSingle<{ role: string }>()

    if (error) throw new Error(`Registry access lookup failed: ${error.message}`)
    if (data?.role) return 'owner'
  }

  if (!registry.password_hash) return 'public'

  const cookieValue = getCookieValue(cookieHeader, accessCookieName('registry', registry.id))
  return isValidAccessCookie(cookieValue, 'registry', registry.id, registry.password_hash) ? 'password' : null
}

function validateGiftAmount(gift: GiftRow, requestedCents: number, paidTotalCents: number): { ok: true; baseCents: number } | { ok: false; error: string } {
  if (gift.is_hidden) return { ok: false, error: 'Gift is not available' }
  if (gift.is_claimed) return { ok: false, error: 'Gift is already claimed' }

  const priceCents = toPositiveCents(gift.price)
  const mode = resolvePaymentType(gift)

  if (mode === 'fixed_full' || mode === 'all_or_nothing') {
    if (!priceCents) return { ok: false, error: 'Gift price is required' }
    if (paidTotalCents > 0) return { ok: false, error: 'Gift has already been funded' }
    if (requestedCents !== priceCents) return { ok: false, error: 'Amount must equal the full gift price' }
    return { ok: true, baseCents: requestedCents }
  }

  if (mode === 'split') {
    const portionCount = Number(gift.portion_count || 0)
    const configuredPortionCents = toPositiveCents(gift.portion_amount)
    const derivedPortionCents = priceCents && portionCount > 0 ? Math.round(priceCents / portionCount) : null
    const portionCents = configuredPortionCents ?? derivedPortionCents

    if (!priceCents || !portionCents || portionCount <= 0) {
      return { ok: false, error: 'Split gift is not configured correctly' }
    }

    if (requestedCents % portionCents !== 0) {
      return { ok: false, error: 'Amount must be a whole number of portions' }
    }

    const requestedPortions = requestedCents / portionCents
    const paidPortions = Math.floor(paidTotalCents / portionCents)
    const remainingPortions = Math.max(portionCount - paidPortions, 0)

    if (requestedPortions < 1 || requestedPortions > remainingPortions) {
      return { ok: false, error: 'Requested portions are no longer available' }
    }

    const remainingCents = Math.max(priceCents - paidTotalCents, 0)
    if (requestedCents > remainingCents) {
      return { ok: false, error: 'Amount exceeds remaining gift total' }
    }

    return { ok: true, baseCents: requestedCents }
  }

  const maxContributionCents = toPositiveCents(gift.max_contribution)
  const openCapCents = priceCents ? Math.max(priceCents - paidTotalCents, 0) : MAX_OPEN_CONTRIBUTION_CENTS
  const allowedMaxCents = Math.min(maxContributionCents ?? openCapCents, openCapCents)

  if (allowedMaxCents < MIN_AMOUNT_CENTS) {
    return { ok: false, error: 'Gift is already fully funded' }
  }

  if (requestedCents > allowedMaxCents) {
    return { ok: false, error: 'Amount exceeds the allowed contribution' }
  }

  return { ok: true, baseCents: requestedCents }
}

export async function POST(req: Request) {
  try {
    const payload = (await req.json()) as Body
    const requestedBaseCents = parseRequestedAmount(payload?.baseAmountCents)
    if (!requestedBaseCents) {
      return NextResponse.json({ error: 'Invalid amount' }, { status: 400 })
    }

    const requestedCurrency = (payload.currency || 'eur').toLowerCase()
    if (requestedCurrency !== 'eur') {
      return NextResponse.json({ error: 'Unsupported currency' }, { status: 400 })
    }

    const giftId = String(payload.giftId || '').trim()
    if (!giftId) {
      return NextResponse.json({ error: 'Missing gift' }, { status: 400 })
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL as string | undefined
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY as string | undefined
    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json({ error: 'Server misconfigured' }, { status: 500 })
    }

    const userClient = await createSupabaseServerClient()
    const { data: session } = await userClient.auth.getUser()
    const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } })

    const registryId = await resolveRegistryId(admin, payload.registryId, session?.user?.id)
    if (!registryId) return NextResponse.json({ error: 'Missing registry' }, { status: 400 })

    const { data: regRow, error: regErr } = await admin
      .from('registries')
      .select('id, stripe_account_id, service_fee_mode, service_fee_percent, payment_methods_enabled, is_public, activation_paid_at, password_hash')
      .eq('id', registryId)
      .single<RegistrySettingsRow>()

    if (regErr || !regRow) return NextResponse.json({ error: 'Registry not found' }, { status: 404 })
    const registryAccess = await getRegistryAccess(admin, regRow, session?.user?.id, req.headers.get('cookie'))
    if (!registryAccess) return NextResponse.json({ error: 'Registry is not available for guest payments' }, { status: 403 })
    if (!regRow.stripe_account_id) return NextResponse.json({ error: 'Registry not connected to Stripe' }, { status: 400 })

    const { data: gift, error: giftError } = await admin
      .from('gifts')
      .select('id, registry_id, price, payment_type, max_contribution, portion_count, portion_amount, is_hidden, is_claimed')
      .eq('id', giftId)
      .maybeSingle<GiftRow>()

    if (giftError) return NextResponse.json({ error: 'Gift lookup failed' }, { status: 500 })
    if (!gift || gift.registry_id !== regRow.id) return NextResponse.json({ error: 'Gift not found' }, { status: 404 })

    const paidTotalCents = await getPaidTotalCents(admin, gift.id)
    const amountValidation = validateGiftAmount(gift, requestedBaseCents, paidTotalCents)
    if (!amountValidation.ok) {
      return NextResponse.json({ error: amountValidation.error }, { status: 400 })
    }

    const selectedPm = (payload.paymentMethodType || '').toLowerCase()
    const allowList = getAllowedPaymentMethods(regRow.payment_methods_enabled)
    if (!selectedPm || !allowList.includes(selectedPm)) {
      return NextResponse.json({ error: 'Payment method not enabled' }, { status: 400 })
    }

    const checkoutRequestId = normalizeCheckoutRequestId(payload.checkoutRequestId)
    if (!checkoutRequestId) {
      return NextResponse.json({ error: 'Missing checkout request id' }, { status: 400 })
    }

    let reservationId: string | null = null
    try {
      reservationId = await reserveGiftPayment(admin, regRow.id, gift.id, amountValidation.baseCents, checkoutRequestId)
    } catch (reservationError) {
      const message = reservationError instanceof Error ? reservationError.message : 'Gift is no longer available'
      return NextResponse.json({ error: message }, { status: 409 })
    }

    const mode = (regRow.service_fee_mode || 'guest_pays') as 'guest_pays' | 'owner_pays'
    const { totalChargedCents, payoutToCoupleCents, troulyRevenueCents } = calculateSimpleFees({
      baseAmountCents: amountValidation.baseCents,
      mode,
    })

    try {
      const stripe = getStripe()
      const intent = await stripe.paymentIntents.create(
        {
          amount: totalChargedCents,
          currency: 'eur',
          payment_method_types: [selectedPm],
          transfer_data: {
            destination: regRow.stripe_account_id,
          },
          application_fee_amount: troulyRevenueCents,
          metadata: {
            registry_id: regRow.id,
            gift_id: gift.id,
            registry_access: registryAccess,
            gift_payment_reservation_id: reservationId,
            gift_payment_type: resolvePaymentType(gift),
            checkout_request_id: checkoutRequestId,
            scenario: mode === 'guest_pays' ? 'guest_pays_fees' : 'couple_pays_fees',
            service_fee_mode: mode,
            payment_method: selectedPm,
            base_amount_cents: String(amountValidation.baseCents),
            application_fee_amount_cents: String(troulyRevenueCents),
            platform_fee_percent: String(Math.round(SERVICE_FEE_PCT * 10000) / 100),
            amount_to_couple_cents: String(payoutToCoupleCents),
            total_amount_cents: String(totalChargedCents),
            paid_total_before_cents: String(paidTotalCents),
            guest_name: payload.guestName || '',
            guest_email: payload.guestEmail || '',
            message: payload.message || '',
            other_contributors: payload.otherContributors || '',
          },
        },
        {
          idempotencyKey: createStripeIdempotencyKey('gift_payment_intent', [
            regRow.id,
            gift.id,
            reservationId,
            checkoutRequestId,
            amountValidation.baseCents,
            selectedPm,
          ]),
        },
      )

      try {
        await attachGiftPaymentReservation(admin, reservationId, intent.id)
      } catch (attachError) {
        try {
          const canceledIntent = await stripe.paymentIntents.cancel(intent.id)
          if (canceledIntent.status === 'canceled') {
            await releaseGiftPaymentReservation(admin, reservationId)
          }
        } catch {}
        throw attachError
      }

      return NextResponse.json({
        clientSecret: intent.client_secret,
        paymentIntentId: intent.id,
        reservationId,
        amountCents: totalChargedCents,
        currency: 'eur',
        applicationFeeAmountCents: troulyRevenueCents,
      })
    } catch (e: unknown) {
      await releaseGiftPaymentReservation(admin, reservationId)
      console.error('stripe intent create failed', e)
      const err = e as { message?: string; error?: { message?: string } } | null
      const msg = (err && (err.message || err.error?.message)) || 'Stripe intent create failed'
      return NextResponse.json({ error: msg }, { status: 400 })
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unexpected error'
    console.error('create intent error', err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
