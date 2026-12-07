import { settleCheckout } from '@/lib/wallet/checkout'
import { reconcileAssignment } from '@/lib/wallet/assignment'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { z } from 'zod'
import { livePaystackKey, requestPaystack, walletAdminClient, walletMode } from '@/lib/wallet/paystack-config'

export const runtime = 'nodejs'

const charge = z.object({
  domain: z.literal('live'),
  status: z.literal('success'),
  currency: z.literal('NGN'),
  amount: z.number().int().positive().max(1_000_000_000_000),
  reference: z.string().regex(/^[A-Za-z0-9._=-]{1,160}$/),
  customer: z.object({ customer_code: z.string().regex(/^CUS_[A-Za-z0-9]+$/) }),
  authorization: z.object({
    channel: z.literal('dedicated_nuban'),
    receiver_bank_account_number: z.string().regex(/^\d{10}$/),
  }),
})

const verifiedCharge = charge.extend({
  authorization: charge.shape.authorization.partial({ receiver_bank_account_number: true }),
})

function authenticated(request: Request, body: Buffer, key: string) {
  const header = request.headers.get('paystack-signature')
  const signingSecret = process.env.PAYSTACK_WEBHOOK_SECRET
  const match = (expected: Buffer, signature: string) =>
    /^[a-f0-9]{128}$/.test(signature) && timingSafeEqual(expected, Buffer.from(signature, 'hex'))

  if (signingSecret || header) {
    if (!signingSecret?.startsWith('whsec_') || !header) return false
    const parts = header.split(',').map((part) => part.trim())
    const timestamps = parts.filter((part) => part.startsWith('t='))
    if (timestamps.length !== 1) return false
    const timestamp = timestamps[0].slice(2)
    if (!/^\d{1,12}$/.test(timestamp) || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false
    const expected = createHmac('sha512', signingSecret).update(`${timestamp}.`).update(body).digest()
    return parts.some((part) => {
      const signature = /^v1=whk_[A-Za-z0-9]+:([a-f0-9]{128})$/.exec(part)?.[1]
      return signature ? match(expected, signature) : false
    })
  }

  const signature = request.headers.get('x-paystack-signature') ?? ''
  return match(createHmac('sha512', key).update(body).digest(), signature)
}

export async function POST(request: Request) {
  if (walletMode() !== 'live') return new Response(null, { status: 404 })
  const key = livePaystackKey()
  const db = walletAdminClient()
  if (!key || !db) return new Response(null, { status: 503 })

  const raw = Buffer.from(await request.arrayBuffer())
  if (raw.length > 128 * 1024) return new Response(null, { status: 413 })
  if (!authenticated(request, raw, key)) return new Response(null, { status: 401 })

  try {
    const payload = JSON.parse(raw.toString('utf8'))
    const successEvents=['dedicatedaccount.assign.success','assigndedicatedaccount.success']
    const failedEvents=['customeridentification.failed','dedicatedaccount.assign.failed','assigndedicatedaccount.failed']
    if(successEvents.includes(payload.event) || failedEvents.includes(payload.event)) {
      const code=payload.data?.customer?.customer_code ?? payload.data?.customer_code
      if(typeof code!=='string' || !/^CUS_[a-zA-Z0-9]+$/.test(code)) return new Response(null,{status:422})
      if(successEvents.includes(payload.event)) {
        const linked=await reconcileAssignment(code)
        return new Response(null,{status:linked?200:503})
      }
      const failed=await db.from('live_account_requests').update({status:'retry'}).eq('customer_code',code).eq('status','pending')
      return new Response(null,{status:failed.error?503:200})
    }
    if (payload.event === 'charge.success' && typeof payload.data?.reference === 'string' && payload.data.reference.startsWith('SYP-FUND-')) {
      return new Response(null, {status: await settleCheckout(payload.data.reference) ? 200 : 503})
    }
    if (payload.event !== 'charge.success' || payload.data?.authorization?.channel !== 'dedicated_nuban') {
      return new Response(null, { status: 200 })
    }
    const event = charge.safeParse(payload.data)
    if (!event.success) return new Response(null, { status: 422 })
    const details = event.data

    const verified = await requestPaystack(key, `/transaction/verify/${encodeURIComponent(details.reference)}`)
    const transaction = verifiedCharge.safeParse(verified.data)
    if (!verified.ok || !transaction.success) return new Response(null, { status: 503 })
    const confirmed = transaction.data
    const receiverAccount = details.authorization.receiver_bank_account_number
    const verifiedReceiver = confirmed.authorization.receiver_bank_account_number
    if (confirmed.reference !== details.reference || confirmed.amount !== details.amount ||
        confirmed.customer.customer_code !== details.customer.customer_code ||
        (verifiedReceiver && verifiedReceiver !== receiverAccount)) {
      return new Response(null, { status: 422 })
    }

    const { data: account, error: lookupError } = await db.from('live_funding_accounts')
      .select('id,user_id').eq('provider', 'paystack')
      .eq('provider_account_reference', confirmed.customer.customer_code)
      .eq('account_number', receiverAccount).maybeSingle()
    if (lookupError || !account) return new Response(null, { status: 503 })

    const { error } = await db.from('live_wallet_deposits').upsert({
      user_id: account.user_id,
      funding_account_id: account.id,
      provider: 'paystack',
      provider_transaction_reference: confirmed.reference,
      amount_kobo: confirmed.amount,
    }, { onConflict: 'provider_transaction_reference', ignoreDuplicates: true })
    return new Response(null, { status: error ? 503 : 200 })
  } catch {
    return new Response(null, { status: 503 })
  }
}
