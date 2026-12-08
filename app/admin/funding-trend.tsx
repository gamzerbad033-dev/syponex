import { authClient } from '@/lib/auth/server'
import { formatKobo } from '@/lib/wallet/server'

export async function FundingTrend() {
  const client = await authClient({readOnly:true})
  const date = new Intl.DateTimeFormat('sv-SE', { timeZone:'Africa/Lagos' })
  const now = Date.now()
  const days = Array.from({length:7}, (_, index) => date.format(now - (6-index)*86400000))
  const result = await client?.rpc('staff_funding_report', {start_day:days[0], end_day:days[6]})
  const rows: {day:string;amount_kobo:string}[] = result?.data ?? []
  const peak = Math.max(1,...rows.map(row => Number(row.amount_kobo)))
  return <section className="rounded-2xl border bg-white p-5 sm:p-6">
    <div className="flex items-start justify-between gap-3"><div><h2 className="text-xl font-semibold">Funding trend</h2><p className="text-sm text-slate-500">Last 7 days · Lagos time</p></div><a className="text-sm font-semibold text-emerald-800" href="/?view=reports">View report →</a></div>
    {!result || result.error ? <p role="alert">Funding report unavailable.</p> : <div className="mt-5 grid grid-cols-7 gap-2">
      {days.map(day => {
        const amount = rows.find(row => row.day === day)?.amount_kobo ?? '0'
        const label = day.slice(8)+'/'+day.slice(5,7)
        return <div key={day} className="grid gap-2 text-center" title={label+' · '+formatKobo(amount)}>
          <div className="flex h-24 items-end justify-center border-b border-slate-200"><div className="w-3/5 max-w-14 rounded-t-md bg-emerald-600" style={{height:Number(amount)/peak*100+'%'}}/></div>
          <span className="text-xs text-slate-600">{label}<span className="sr-only"> · {formatKobo(amount)}</span></span>
        </div>
      })}
    </div>}
  </section>
}
