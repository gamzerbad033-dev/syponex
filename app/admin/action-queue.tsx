import { authClient } from '@/lib/auth/server'

export async function ActionQueue() {
  const client=await authClient({readOnly:true})
  const result=await client?.rpc('staff_action_queue')
  const items:{kind:string;reference:string;opened_at:string}[]=result?.data ?? []
  return <section className="grid gap-3 rounded-2xl border bg-white p-5 sm:p-6">
    <h2 className="text-xl font-semibold">Needs attention</h2>
    {!result || result.error ? <p role="alert">Action queue unavailable.</p> : !items.length ? <p>No pending requests or airtime orders.</p> : <>
      <p className="text-sm text-slate-500">Oldest first · up to 20 pending items</p>
      {items.map(item=><a key={item.kind+item.reference} href={'/?view='+(item.kind==='Airtime'?'airtime':'members')+'&q='+encodeURIComponent(item.reference)} className="grid gap-1 border-t py-3 hover:text-emerald-800">
        <strong>{item.kind} {item.kind==='Airtime'?'order':'request'} →</strong>
        <span className="break-all text-sm">{item.reference}</span><small>{new Date(item.opened_at).toLocaleString('en-NG',{timeZone:'Africa/Lagos'})} WAT</small>
      </a>)}</>}
  </section>
}
