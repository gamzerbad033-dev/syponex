import { notFound } from 'next/navigation'
import Link from 'next/link'
import { authClient } from '@/lib/auth/server'
import { formatKobo } from '@/lib/wallet/server'
import { refreshOrder } from '@/lib/airtime/actions'
export default async function AirtimeReceipt({params}:{params:Promise<{id:string}>}) {
  const {id}=await params
  const client=await authClient({readOnly:true})
  const {data:order,error}=await client!.from('airtime_orders').select('*').eq('id',id).maybeSingle()
  if(error) return <p role="alert">Receipt unavailable. Reopen it from Transactions.</p>
  if(!order) notFound()
  return <article className="mx-auto grid w-full max-w-xl gap-5 rounded-3xl border bg-card p-6 sm:p-8">
    <Link href="/dashboard/transactions" className="text-sm text-primary">← Transactions</Link>
    <header><p className="text-sm text-muted-foreground">MTN airtime receipt</p><h1 className="mt-1 text-3xl font-semibold capitalize">{order.status}</h1></header>
    <dl className="grid gap-4 border-y py-4">{[['Recipient',order.recipient],['Airtime value','₦'+order.face_naira],['Wallet charge',formatKobo(order.charge_kobo)],['Reference',order.reference],['Date (WAT)',new Date(order.created_at).toLocaleString('en-NG',{timeZone:'Africa/Lagos'})]].map(([k,v])=><div key={k} className="flex flex-wrap justify-between gap-2"><dt className="text-muted-foreground">{k}</dt><dd className="break-all font-medium">{v}</dd></div>)}</dl>
    {order.status==='pending' && <><p>The wallet amount is reserved while delivery is being confirmed.</p><form action={refreshOrder}><input type="hidden" name="id" value={id}/><button className="rounded-lg bg-primary px-4 py-2 text-primary-foreground">Check delivery</button></form></>}
    {order.status==='delivered' && <Link className="text-primary underline" href={'/dashboard/buy?service=airtime&repeat='+id}>Buy again</Link>}
    {order.status==='reversed' && <p>The reserved amount has been released to your wallet.</p>}
    <Link className="text-primary underline" href={'/dashboard/account?order='+order.reference}>Get help with this purchase</Link>
  </article>
}
