import 'server-only'
import { livePaystackKey, requestPaystack, walletAdminClient } from './paystack-config'

export async function settleCheckout(reference: string, owner?: string) {
  const db = walletAdminClient()
  const key = livePaystackKey()
  if (!key || !db || !/^SYP-FUND-[a-f0-9-]{36}$/.test(reference)) return false
  let query = db.from('wallet_checkout_requests').select('user_id,funding_account_id,amount_kobo').eq('reference', reference)
  if (owner) query = query.eq('user_id', owner)
  const {data: intent, error} = await query.maybeSingle()
  if (error || !intent) return false
  const verified = await requestPaystack(key, '/transaction/verify/' + encodeURIComponent(reference))
  const charge = verified.data
  if (!verified.ok || charge?.status !== 'success' || charge.domain !== 'live' ||
      charge.currency !== 'NGN' || charge.reference !== reference || charge.amount !== Number(intent.amount_kobo)) return false
  const credit = await db.from('live_wallet_deposits').upsert({
    user_id:intent.user_id, funding_account_id:intent.funding_account_id, provider:'paystack',
    provider_transaction_reference:reference, amount_kobo:intent.amount_kobo,
  }, {onConflict:'provider_transaction_reference',ignoreDuplicates:true})
  return !credit.error
}
