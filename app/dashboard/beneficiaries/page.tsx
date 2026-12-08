import { authClient } from '@/lib/auth/server'
import { DashboardHeading } from '@/components/dashboard/dashboard-shell'
import { changeBeneficiary } from './actions'

type Contact = {id:string; nickname:string; phone:string; network:string}
function ContactForm({contact}:{contact?:Contact}) {
  const field='mt-1 block w-full rounded-lg border bg-background p-2'
  return <form action={changeBeneficiary} className="grid gap-3 py-3 sm:grid-cols-3">
    <input type="hidden" name="id" value={contact?.id ?? ''}/>
    <label>Nickname<input className={field} required maxLength={40} name="nickname" defaultValue={contact?.nickname} placeholder="Mum"/></label>
    <label>Phone number<input className={field} required type="tel" name="phone" defaultValue={contact?.phone} placeholder="0803 000 0000"/></label>
    <label>Network<select className={field} name="network" defaultValue={contact?.network}>{['MTN','Airtel','Glo','T2'].map(n=><option key={n}>{n}</option>)}</select></label>
    <button className="w-fit rounded-lg bg-primary px-4 py-2 text-primary-foreground">{contact?'Save changes':'Save beneficiary'}</button>
  </form>
}
export default async function Beneficiaries({searchParams}:{searchParams:Promise<{notice?:string}>}) {
  const client=await authClient({readOnly:true})
  const result=await client?.from('beneficiaries').select('id,nickname,phone,network').order('nickname')
  const {notice}=await searchParams
  return <><DashboardHeading title="Beneficiaries" description="Save the people you buy airtime and data for."/>
    {notice && <p role="status">{notice==='saved'?'Beneficiaries updated.':notice==='duplicate'?'You already saved this number.':'Check the phone number and try again.'}</p>}
    <section className="rounded-2xl border bg-card p-5"><h2 className="text-lg font-semibold">New beneficiary</h2><ContactForm/></section>
    <section className="rounded-2xl border bg-card p-5"><h2 className="text-lg font-semibold">Saved numbers</h2>
    {!result || result.error ? <p>Could not load saved numbers.</p> : result.data.length===0 ? <p>No saved numbers yet.</p> : result.data.map(c=><details key={c.id} className="border-b py-3"><summary className="cursor-pointer">{c.nickname} · {c.network} · {c.phone}</summary>
      <ContactForm contact={c}/><form action={changeBeneficiary}><input type="hidden" name="id" value={c.id}/><button name="operation" value="remove" className="text-sm text-destructive">Remove beneficiary</button></form></details>)}</section></>
}
