'use client'
import { useState } from 'react'
import { Smartphone, ArrowRight } from 'lucide-react'
import { purchase } from '@/lib/airtime/actions'

export type AirtimePlan = { sku:string; label:string; price_kobo:number }
export const naira=(kobo:number)=>new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN'}).format(kobo/100)
export function AirtimeCheckout({plans,active,id,contacts,prior}:{contacts:{nickname:string;phone:string}[];prior?:{recipient:string;sku:string}|null;plans:AirtimePlan[];active:boolean;id:string}) {
  const [phone,setPhone]=useState(prior?.recipient ?? '')
  const [sku,setSku]=useState(prior ? (plans.some(p=>p.sku===prior.sku)?prior.sku:'') : plans[0]?.sku ?? '')
  const [review,setReview]=useState(false)
  const [sending,setSending]=useState(false)
  const plan=plans.find(p=>p.sku===sku)
  const available=active && plans.length>0
  return <section className="overflow-hidden rounded-3xl border bg-card">
    <header className="flex items-center gap-4 bg-[#10362d] p-6 text-white"><span className="rounded-xl bg-white/10 p-3"><Smartphone/></span><div><p className="text-sm text-emerald-100">MTN Nigeria</p><h2 className="text-2xl font-semibold">{review?'Review purchase':'Airtime top-up'}</h2></div></header>
    {!available ? <div className="grid gap-2 p-6"><h3 className="font-semibold">Airtime checkout is awaiting activation</h3><p className="text-sm text-muted-foreground">Available denominations will appear here when purchasing opens.</p></div> :
    review && plan ? <form action={purchase} onSubmit={()=>setSending(true)} className="grid gap-5 p-6">
      <input type="hidden" name="sku" value={sku}/><input type="hidden" name="phone" value={phone}/><input type="hidden" name="id" value={id}/><input type="hidden" name="quoted" value={plan.price_kobo}/>
      <dl className="grid gap-3 rounded-xl bg-muted p-4">{[['Recipient',phone],['MTN airtime','₦'+sku.split('-').pop()],['Wallet charge',naira(plan.price_kobo)]].map(([key,value])=><div key={key} className="flex justify-between gap-3"><dt>{key}</dt><dd className="font-semibold">{value}</dd></div>)}</dl>
      <div className="flex flex-wrap gap-3"><button disabled={sending} className="rounded-xl bg-primary px-5 py-3 font-semibold text-primary-foreground">{sending?'Submitting…':'Confirm and pay'}</button><button type="button" disabled={sending} onClick={()=>setReview(false)} className="px-3 underline">Edit details</button></div>
    </form> : <form onSubmit={e=>{e.preventDefault();setReview(true)}} className="grid max-w-xl gap-5 p-6">
      {contacts.length>0 && <label className="grid gap-2 text-sm font-medium">Saved MTN number<select className="rounded-xl border bg-background p-3" value={contacts.some(c=>c.phone===phone)?phone:''} onChange={e=>setPhone(e.target.value)}><option value="">Enter a number</option>{contacts.map(c=><option key={c.phone} value={c.phone}>{c.nickname} · {c.phone}</option>)}</select></label>}
      <label className="grid gap-2 text-sm font-medium">MTN phone number<input required type="tel" inputMode="tel" pattern="0[789][01][0-9]{8}" placeholder="0803 000 0000" value={phone} onChange={e=>setPhone(e.target.value.replace(/\s/g,''))} className="rounded-xl border bg-background px-4 py-3"/></label>
      <label className="grid gap-2 text-sm font-medium">Airtime amount<select required value={sku} onChange={e=>setSku(e.target.value)} className="rounded-xl border bg-background p-3">{!sku && <option value="">Choose a current denomination</option>}{plans.map(p=><option key={p.sku} value={p.sku}>₦{p.sku.split('-').pop()} airtime · Pay {naira(p.price_kobo)}</option>)}</select></label>
      <button className="inline-flex w-fit items-center gap-2 rounded-xl bg-primary px-5 py-3 font-semibold text-primary-foreground">Review purchase <ArrowRight size={16}/></button>
    </form>}
  </section>
}
