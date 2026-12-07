import { createClient } from '@supabase/supabase-js'

export function walletMode() {
  return process.env.VERCEL_ENV === 'production' ? 'live' : 'sandbox'
}

export function livePaystackKey() {
  const key = process.env.PAYSTACK_SECRET_KEY
  return walletMode() === 'live' && key?.startsWith('sk_live_') ? key : null
}

export function paystackSettings() {
  const live = walletMode() === 'live'
  const key = process.env.PAYSTACK_SECRET_KEY
  const bank = live ? process.env.PAYSTACK_LIVE_BANK_SLUG : 'test-bank'
  if (!key?.startsWith(live ? 'sk_live_' : 'sk_test_') ||
      !bank || !/^[a-z0-9-]+$/.test(bank) || (live && bank === 'test-bank')) return null
  return { key, bank, live }
}

export function walletAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const secret = process.env.SUPABASE_SECRET_KEY
  if (!url || !secret) return null
  return createClient(url, secret, { auth: { autoRefreshToken: false, persistSession: false } })
}

export async function requestPaystack(key: string, path: string, body?: object) {
  const response = await fetch(`https://api.paystack.co${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
    signal: AbortSignal.timeout(10000),
  })
  const payload = await response.json()
  return { ok: response.ok && payload.status === true, status: response.status, data: payload.data }
}
