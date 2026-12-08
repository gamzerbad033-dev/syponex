import { PublishedRates } from '@/components/marketing/published-rates'
import { walletMode } from '@/lib/wallet/paystack-config'
import { randomUUID } from 'node:crypto'
import { AirtimeCheckout, type AirtimePlan } from '@/components/dashboard/airtime-checkout'
import { canPurchase } from '@/lib/airtime/provider'
import { authClient } from '@/lib/auth/server'
import type { Metadata } from 'next'
import { DashboardHeading } from '@/components/dashboard/dashboard-shell'
import { BuyFlow } from '@/components/dashboard/buy-flow'
import { accountWallet } from '@/lib/mock/account'
import { formatNaira } from '@/lib/format'

export const metadata: Metadata = { title: 'Buy services' }

export default async function BuyPage({ searchParams }: { searchParams: Promise<{ service?: string; notice?:string; repeat?:string }> }) {
  if (walletMode() === 'live') {
    const client=await authClient({readOnly:true})
    const result=await client?.rpc('published_rates')
    const plans=(result?.data ?? []).filter((p:AirtimePlan & {category:string})=>p.category==='airtime' && /^mtn-airtime-[1-9][0-9]{1,4}$/.test(p.sku) && Number(p.sku.slice(11))>=50 && Number(p.sku.slice(11))<=50000 && p.price_kobo>0)
    const {notice,service,repeat}=await searchParams
    const contacts=await client?.from('beneficiaries').select('nickname,phone').eq('network','MTN').order('nickname')
    const prior=repeat && /^[a-f0-9-]{36}$/i.test(repeat) ? (await client?.from('airtime_orders').select('recipient,sku').eq('id',repeat).eq('status','delivered').maybeSingle())?.data : null
    return <><DashboardHeading title="Buy services" description="Review the recipient and wallet charge before you pay."/>
      {notice && <p role="alert">{notice==='balance'?'Your wallet balance is too low for this purchase.':notice==='changed'?'Could not reserve this order. Check the latest rate and your wallet.':'Checkout is unavailable. Check your details and try again.'}</p>}
      {service && service!=='airtime' && <p>Purchasing for this service is awaiting activation.</p>}
      <AirtimeCheckout contacts={contacts?.data ?? []} prior={prior} plans={plans} active={canPurchase()} id={randomUUID()} /><PublishedRates /></>
  }
  const { service } = await searchParams
  return (
    <>
      <DashboardHeading title="Buy services" description={`Paying from wallet · Balance ${formatNaira(accountWallet.balance)}`} />
      <BuyFlow initialService={service} />
    </>
  )
}
