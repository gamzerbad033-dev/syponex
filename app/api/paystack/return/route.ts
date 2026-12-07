import { NextResponse } from 'next/server'
import { authClient } from '@/lib/auth/server'
import { settleCheckout } from '@/lib/wallet/checkout'

export async function GET(request:Request) {
  const reference = new URL(request.url).searchParams.get('reference') ?? ''
  const client = await authClient({readOnly:true})
  const user = (await client?.auth.getUser())?.data.user
  let credited = false
  if (user) {
    try { credited = await settleCheckout(reference,user.id) } catch { /* The webhook can still settle the payment. */ }
  }
  return NextResponse.redirect(new URL('/dashboard/wallet?payment=' + (credited?'credited':'unconfirmed'), request.url))
}
