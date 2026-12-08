import Link from 'next/link'
import { notFound } from 'next/navigation'
import { registeredProfile } from '@/lib/auth/profile'
import { authClient } from '@/lib/auth/server'
import { walletMode } from '@/lib/wallet/paystack-config'
import { formatKobo } from '@/lib/wallet/server'

export default async function DepositReceipt({params}:{params:Promise<{id:string}>}) {
  const {id}=await params
  if (!/^[a-f0-9-]{36}$/i.test(id)) notFound()
  const profile=await registeredProfile()
  const client=await authClient({readOnly:true})
  const result=await client?.from(walletMode()+'_wallet_deposits').select('amount_kobo,created_at,provider,provider_transaction_reference').eq('id',id).eq('user_id',profile.id).maybeSingle()
  if (!result || result.error) return <p role="alert">Receipt temporarily unavailable.</p>
  const deposit=result.data
  if (!deposit) notFound()
  return <article className="mx-auto grid w-full max-w-xl gap-5 rounded-3xl border bg-card p-6">
    <Link href="/dashboard/transactions" className="text-sm text-primary">← Transactions</Link>
    <header><p>Wallet deposit receipt</p><h1 className="mt-2 text-3xl font-semibold">{formatKobo(deposit.amount_kobo)}</h1></header>
    <p className="rounded-lg bg-accent p-3 font-medium">Credited to your wallet</p>
    <dl className="grid gap-3">{[['Recorded (WAT)',new Date(deposit.created_at).toLocaleString('en-NG',{timeZone:'Africa/Lagos'})],['Provider',deposit.provider],['Reference',deposit.provider_transaction_reference]].map(([key,value])=><div key={key}><dt className="text-sm text-muted-foreground">{key}</dt><dd className="break-all">{value}</dd></div>)}</dl>
    <Link href={'/dashboard/account?deposit='+id} className="text-primary underline">Get help with this deposit</Link>
  </article>
}
