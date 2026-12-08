import { authClient } from '@/lib/auth/server'
import { reviewMemberRequest, updateTerms, saveReferralCode } from '@/lib/platform/actions'

interface MemberRecord { id:string; email:string; code:string; phone:string; invitations:number }
interface MemberRequest { id:string; email:string; category:string; status:string; details:string; response:string|null }
interface Review { id:number; reviewer:string; outcome:string; request_id:string|null }
interface Operations { customers:MemberRecord[]; requests:MemberRequest[]; history:Review[] }
const panel='grid gap-4 rounded-2xl border bg-white p-6'
export async function MemberOperations({ query='', page=0, notice }: { query?:string; page?:number; notice?:string }) {
  const client=await authClient({readOnly:true})
  const result=await client?.rpc('member_operations',{lookup:query,page_number:page})
  const terms=(await client?.from('programme_terms').select('*').single())?.data
  const data:Operations|null=result?.data
  const href=(index:number)=>'/?view=members&q='+encodeURIComponent(query)+'&page='+index
  return <main className="min-h-svh bg-[#f4f7f5] text-[#122e28]"><div className="mx-auto grid max-w-6xl gap-5 p-5 lg:p-10">
    <a className="text-sm underline" href="/">Back to wallet operations</a>
    <h1 className="text-3xl font-semibold">Member operations</h1>
    {notice && <p role="status">{notice==='referral'?'Referral code saved.':notice==='taken'?'That code belongs to another member.':notice==='codefailed'?'Could not change the code. Check the current code and try again.':notice==='updated'?'Programme terms published.':notice==='saved'?'Review saved.':'Review could not be saved. Check the request status.'}</p>}
    <form action="/" className={panel}><input type="hidden" name="view" value="members"/><label className="grid gap-2">Find a customer or request
      <input className="rounded-lg border p-3" name="q" defaultValue={query} maxLength={160} placeholder="Email, phone, customer ID, funding account, referral code or request ID"/></label>
      <button className="w-fit rounded-lg bg-[#126341] px-4 py-2 text-white">Search</button></form>
    {!data ? <p role="alert">Member records could not be loaded.</p> : <>
      {query && <section className={panel}><h2 className="text-xl font-semibold">Customer matches</h2>{!data.customers.length && <p>No matching customer.</p>}{data.customers.map(c=><article key={c.id}><strong>{c.email}</strong><p>{c.phone} · {c.code} · {c.invitations} invitations</p><a className="underline" href={'/?view=members&q='+c.id}>View requests</a>
        <form action={saveReferralCode} className="mt-3 flex flex-wrap items-end gap-3">
          <input type="hidden" name="member" value={c.id}/><input type="hidden" name="previous" value={c.code}/>
          <label className="grid gap-1 text-sm">Custom referral code
            <input required name="code" minLength={3} maxLength={12} pattern="[A-Za-z0-9]{3,12}" placeholder="e.g. KHALIFA" className="rounded-lg border p-2 uppercase"/>
            <small>3–12 letters or numbers</small></label>
          <button className="rounded-lg bg-emerald-800 px-4 py-2 text-white">Save code</button>
        </form></article>)}</section>}
      <section className={panel}><h2 className="text-xl font-semibold">Applications and support</h2>{!data.requests.length && <p>No requests on this page.</p>}
      {data.requests.map(r=><article key={r.id} className="grid gap-3 border-t py-4"><h3 className="font-semibold">{r.category} · {r.status}</h3><p>{r.email}</p><p>{r.details}</p>
        {r.status==='Pending' ? <form action={reviewMemberRequest} className="grid gap-2"><input type="hidden" name="id" value={r.id}/>
          <label>Decision <select name="decision" className="rounded border p-2">{(r.category==='Support'?['Resolved']:['Approved','Declined']).map(s=><option key={s}>{s}</option>)}</select></label>
          <label className="grid gap-1">Reply to member<textarea required minLength={3} maxLength={800} name="reply" className="rounded-lg border p-2"/></label>
          <button className="w-fit rounded-lg bg-[#126341] px-4 py-2 text-white">Save review</button></form>:<p>{r.response}</p>}</article>)}
        <nav className="flex gap-4">{page>0 && <a href={href(page-1)}>Previous</a>}{data.requests.length===25 && <a href={href(page+1)}>Next</a>}</nav></section>
      {terms && <form action={updateTerms} className={panel}><h2 className="text-xl font-semibold">Programme settings</h2>
        <div className="grid gap-3 sm:grid-cols-2">{[
          ['agent','Agent fee',terms.agent_fee],['merchant','Merchant fee',terms.merchant_fee],
          ['bonus','Referral credit',terms.reward],['minimum_spend','Qualifying spend',terms.threshold]
        ].map(([name,label,value])=><label key={name} className="grid gap-1">{label} (₦)<input required min={name==='minimum_spend'?1:0} type="number" name={name} defaultValue={value} className="rounded-lg border p-2"/></label>)}</div>
        <label className="grid gap-1">Customer dashboard announcement<textarea name="announcement" maxLength={500} defaultValue={terms.announcement} className="rounded-lg border p-2"/></label>
        <button className="w-fit rounded-lg bg-[#126341] px-4 py-2 text-white">Publish settings</button></form>}
      <section className={panel}><h2 className="text-xl font-semibold">Recent staff decisions</h2>{!data.history.length && <p>No reviews recorded.</p>}{data.history.map(h=><p key={h.id}>{h.reviewer} · {h.outcome} · {h.request_id && <a href={'/?view=members&q='+h.request_id} className="underline">{h.request_id}</a>}</p>)}</section>
    </>}
  </div></main>
}
