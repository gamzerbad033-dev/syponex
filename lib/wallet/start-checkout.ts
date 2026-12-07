'use server'
import { randomUUID } from 'node:crypto'
import { redirect } from 'next/navigation'
import { requireProfile } from '@/lib/auth/profile'
import { livePaystackKey, requestPaystack, walletAdminClient } from './paystack-config'

export async function startCheckout(form:FormData) {
  const profile = await requireProfile()
  const value = String(form.get('amount') ?? '').trim()
  const amount = Math.round(Number(value) * 100)
  if (!/^\d{1,11}(\.\d{1,2})?$/.test(value) || amount < 10000 || amount > 1e12) redirect('/dashboard/wallet?payment=amount#checkout')
  const db = walletAdminClient()
  const key = livePaystackKey()
  let checkoutUrl: string | undefined
  if (db && key) {
    const account = await db.from('live_funding_accounts').select('id').eq('user_id',profile.id).single()
    if (account.data) {
      const reference = 'SYP-FUND-' + randomUUID()
      const saved = await db.from('wallet_checkout_requests').insert({reference,user_id:profile.id,funding_account_id:account.data.id,amount_kobo:amount})
      if (!saved.error) {
        try {
          const result = await requestPaystack(key,'/transaction/initialize',{
            email:profile.email,amount,currency:'NGN',reference,
            callback_url:'https://www.syponex.com.ng/api/paystack/return',
          })
          if (result.ok && result.data?.reference === reference) {
            const url = new URL(result.data.authorization_url)
            if (url.origin === 'https://checkout.paystack.com') checkoutUrl = url.href
          }
        } catch { /* A fresh checkout can be started from the wallet. */ }
      }
    }
  }
  redirect(checkoutUrl ?? '/dashboard/wallet?payment=unavailable#checkout')
}
