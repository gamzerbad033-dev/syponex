import { timingSafeEqual } from 'node:crypto'
import { flutterwaveKey, flutterwaveRequest } from '@/lib/wallet/flutterwave'
import { walletAdminClient, walletMode } from '@/lib/wallet/paystack-config'

export async function POST(request:Request) {
  if (walletMode() !== 'live') return new Response(null,{status:404})
  const hash = process.env.FLUTTERWAVE_WEBHOOK_HASH
  const key = flutterwaveKey()
  const db = walletAdminClient()
  if (!key || !db || !hash) return new Response(null,{status:503})
  const received = Buffer.from(request.headers.get('verif-hash') ?? '')
  const expected = Buffer.from(hash)
  if (received.length !== expected.length || !timingSafeEqual(received,expected)) return new Response(null,{status:401})
  try {
    const payload = await request.json()
    const event = payload.data
    if (payload.event !== 'charge.completed' || event?.status !== 'successful' ||
        event?.payment_type !== 'bank_transfer' || !String(event.tx_ref).startsWith('SYP-VA-')) return new Response(null)
    if (!Number.isSafeInteger(event.id) || event.id < 1) return new Response(null,{status:422})
    const result = await flutterwaveRequest(key,'transactions/'+event.id+'/verify')
    if (!result.ok) return new Response(null,{status:503})
    const charge = result.data
    if (charge?.id !== event.id || charge.status !== 'successful' || charge.tx_ref !== event.tx_ref ||
      charge.currency !== 'NGN' || event.currency !== 'NGN' || charge.payment_type !== 'bank_transfer' ||
      !/^\d+(\.\d{1,2})?$/.test(String(charge.amount)) || Number(charge.amount)!==Number(event.amount)) return new Response(null,{status:422})
    const amount = Math.round(Number(charge.amount)*100)
    if (!Number.isSafeInteger(amount) || amount<=0 || amount>1e12) return new Response(null,{status:422})
    const {data:account} = await db.from('live_funding_accounts').select('id,user_id').eq('provider','flutterwave')
      .eq('provider_account_reference',charge.tx_ref).maybeSingle()
    if (!account) return new Response(null,{status:503})
    const credit = await db.from('live_wallet_deposits').upsert({
      user_id:account.user_id,funding_account_id:account.id,provider:'flutterwave',amount_kobo:amount,
      provider_transaction_reference:'FLW-'+charge.id,
    },{onConflict:'provider_transaction_reference',ignoreDuplicates:true})
    return new Response(null,{status:credit.error?503:200})
  } catch { return new Response(null,{status:503}) }
}
