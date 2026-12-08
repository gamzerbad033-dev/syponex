import Link from 'next/link'
import { authClient } from '@/lib/auth/server'
import { DashboardHeading } from '@/components/dashboard/dashboard-shell'
import { saveBudget } from './actions'

export default async function FamilyPage({searchParams}:{searchParams:Promise<{notice?:string}>}) {
  const client = await authClient({readOnly:true})
  const result = await client?.from('beneficiaries').select('id,nickname,network,phone,planned_naira').order('nickname')
  const {notice} = await searchParams
  const rows = result?.data ?? []
  const total = rows.reduce((sum,row)=>sum+(row.planned_naira ?? 0),0)
  return <><DashboardHeading title="Family top-ups" description="Plan how much to spend on each saved number. Saving a budget makes no charge."/>
    {notice && <p role="status">{notice==='saved'?'Budget updated.':notice==='invalid'?'Enter a whole naira amount between ₦1 and ₦1,000,000.':'Budget could not be saved.'}</p>}
    {!result || result.error ? <p role="alert">Family budgets are temporarily unavailable.</p> : <>
      <section className="rounded-2xl bg-surface-inverse p-6 text-surface-inverse-foreground"><p>Planned total</p><strong className="text-3xl">₦{total.toLocaleString('en-NG')}</strong></section>
      <section className="grid gap-4 rounded-2xl border bg-card p-5"><div className="flex flex-wrap justify-between gap-3"><h2 className="font-semibold">Family budget</h2><Link className="text-primary underline" href="/dashboard/beneficiaries">Manage beneficiaries</Link></div>
      {!rows.length && <p>Save your first beneficiary to start a family budget.</p>}
      {rows.map(row=><form key={row.id} action={saveBudget} className="flex flex-wrap items-end gap-3 border-t py-4">
        <input type="hidden" name="id" value={row.id}/><div className="grow"><strong>{row.nickname}</strong><p className="text-sm">{row.network} · {row.phone}</p></div>
        <label className="grid gap-1 text-sm">Budget (₦)<input className="w-32 rounded-lg border bg-background p-2" type="number" min="1" max="1000000" step="1" name="amount" defaultValue={row.planned_naira ?? ''}/></label>
        <button className="rounded-lg bg-primary px-4 py-2 text-primary-foreground">Save</button>
      </form>)}</section></>}
  </>
}
