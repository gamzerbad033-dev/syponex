import { ActionQueue } from './action-queue'
import { StaffConsole } from './console'
import { FundingTrend } from './funding-trend'
import { PaystackConnection } from './paystack'
import { StaffAirtime } from './airtime'
import { FundingReport } from './funding-report'
import { Rates } from './rates'
import { MemberOperations } from './member-operations'
import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { ArrowDownLeft, Landmark, Search, ShieldCheck, Wallet } from 'lucide-react'
import { BrandLogo } from '@/components/brand/brand-logo'
import { authClient } from '@/lib/auth/server'
import { formatKobo, type WalletDeposit } from '@/lib/wallet/server'
import { StaffAccess } from './access-form'

export const metadata: Metadata = { title: 'Staff operations', robots: { index: false } }

type Overview = {
  wallets: number
  accounts: number
  volume: string
  deposits: (WalletDeposit & { user_id: string })[]
}

const lagosTime = new Intl.DateTimeFormat('en-NG', {
  timeZone: 'Africa/Lagos', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
})

function AccessPanel({ mode }: { mode: 'login' | 'enrol' | 'verify' }) {
  const title = { login: 'Staff sign-in', enrol: 'Set up your authenticator', verify: 'Verify your sign-in' }[mode]
  return <main className="grid min-h-svh place-items-center bg-[#eff5f2] px-5 text-[#102c28]">
    <section className="w-full max-w-md overflow-hidden rounded-3xl border border-[#cdded5] bg-white shadow-xl shadow-emerald-950/5">
      <header className="flex items-center justify-between bg-[#102e29] px-8 py-7 text-emerald-100">
        <BrandLogo variant="dark" href={null} /><ShieldCheck size={23} aria-label="Secure staff access" />
      </header>
      <div className="grid gap-6 p-8">
        <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
        <StaffAccess mode={mode} />
        {mode !== 'login' && <StaffAccess mode="logout" />}
      </div>
    </section>
  </main>
}

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ reference?: string; view?:string; from?:string; to?:string; q?:string; page?:string; notice?:string }> }) {
  if ((await headers()).get('host') !== 'admin.syponex.com.ng') notFound()
  const client = await authClient({ readOnly: true })
  if (!client) notFound()
  const { data: { user } } = await client.auth.getUser()
  if (!user) return <AccessPanel mode="login" />
  if (user.app_metadata.role !== 'super_admin' || !user.email_confirmed_at) notFound()
  const { data: claims } = await client.auth.getClaims()
  if (claims?.claims.aal !== 'aal2') {
    const { data: factors } = await client.auth.mfa.listFactors()
    return <AccessPanel mode={factors?.totp.length ? 'verify' : 'enrol'} />
  }

  const params = await searchParams
  let content
  if (params.view === 'paystack') content = <PaystackConnection />
  else if (params.view === 'airtime') content = <StaffAirtime lookup={String(params.q ?? '').slice(0,160)} />
  else if (params.view === 'reports') content = <FundingReport from={params.from} to={params.to} />
  else if (params.view === 'rates') content = <Rates notice={params.notice} />
  else if (params.view === 'members') content = <MemberOperations query={String(params.q ?? '').slice(0,160)} page={Math.max(0,parseInt(params.page ?? '0')||0)} notice={params.notice} />
  else content = <OverviewPanel referenceInput={params.reference} />
  return <StaffConsole view={params.view}>{content}</StaffConsole>
}

async function OverviewPanel({referenceInput}:{referenceInput?:string}) {
  const client = await authClient({readOnly:true})
  if (!client) return <p role="alert">Wallet records unavailable.</p>
  const input = referenceInput
  const reference = typeof input === 'string' ? input.trim().slice(0, 200) : ''
  const { data, error } = await client.rpc('staff_wallet_overview', { deposit_reference: reference || null })
  const overview: Overview | null = error ? null : data
  if (error) console.error('Staff wallet overview query failed', error.code)
  const metrics = [
    { label: 'Confirmed funding', value: overview && formatKobo(overview.volume), icon: ArrowDownLeft },
    { label: 'Live wallets', value: overview?.wallets.toLocaleString('en-NG'), icon: Wallet },
    { label: 'Assigned bank accounts', value: overview?.accounts.toLocaleString('en-NG'), icon: Landmark },
  ]

  return <main><div className="mx-auto grid max-w-7xl gap-5 px-4 py-7 sm:px-8">
      <h1 className="text-3xl font-semibold tracking-tight">Admin overview</h1>
      <dl className="grid gap-3 md:grid-cols-3">
        {metrics.map(({label,value,icon:Icon}, index) => <div key={label} className={'rounded-2xl border p-5 '+(index===0?'border-teal-900 bg-teal-900 text-white':'bg-white')}>
          <dt className="flex items-center justify-between gap-2 text-sm">{label}<Icon size={18}/></dt>
          <dd className="mt-6 text-3xl font-semibold tracking-tight tabular-nums">{value ?? '—'}</dd>
        </div>)}
      </dl>
      <ActionQueue/><FundingTrend/>
      <section className="overflow-hidden rounded-2xl border border-[#d7e1da] bg-white">
        <div className="flex flex-wrap items-end justify-between gap-5 border-b border-[#d7e1da] p-5 sm:p-7">
          <div><h2 className="text-xl font-semibold">{reference ? 'Deposit search results' : 'Recent deposits'}</h2>
            <p className="mt-1 text-sm text-[#54675e]">{reference ? 'Exact Deposit reference match' : 'Latest 25 confirmed transfers'}</p></div>
          <form action="/" className="flex max-w-full flex-wrap items-center gap-2">
            <label className="flex min-w-0 items-center gap-2 rounded-lg border border-[#b8cabe] px-3 focus-within:ring-2 focus-within:ring-emerald-700">
              <Search size={16} /><input aria-label="Deposit reference" name="reference" defaultValue={reference} maxLength={200} placeholder="Deposit reference" className="w-40 py-2 text-sm outline-none" />
            </label>
            <button className="rounded-lg bg-[#126341] px-4 py-2 text-sm font-semibold text-white">Search</button>
            {reference && <a href="/" className="text-sm underline">Clear</a>}
          </form>
        </div>
        {!overview ? <div role="alert" className="p-7">Wallet records could not be loaded. <a className="underline" href={reference ? '/?reference=' + encodeURIComponent(reference) : '/'}>Retry</a></div> :
          overview.deposits.length ? <div className="overflow-x-auto"><table className="w-full whitespace-nowrap text-left text-sm">
            <thead className="bg-[#edf3ef] text-[#455f50]"><tr>{['Deposit reference','Wallet owner ID','Date (WAT)','Amount'].map(label => <th key={label} className="px-5 py-3 font-medium last:text-right">{label}</th>)}</tr></thead>
            <tbody>{overview.deposits.map(d => <tr key={d.id} className="border-t border-[#e3eae5]">
              <td className="px-5 py-4 font-mono">{d.provider_transaction_reference}</td><td className="px-5 py-4 font-mono">{d.user_id}</td>
              <td className="px-5 py-4">{lagosTime.format(new Date(d.created_at))}</td><td className="px-5 py-4 text-right font-semibold tabular-nums">{formatKobo(d.amount_kobo)}</td>
            </tr>)}</tbody>
          </table></div> : <div className="grid justify-items-center gap-3 px-5 py-14 text-center">
            <span className="rounded-2xl bg-[#e6f2eb] p-3 text-emerald-800"><ArrowDownLeft size={24} /></span>
            <p className="font-semibold">{reference ? 'No matching deposit' : 'No confirmed deposits yet'}</p>
            <p className="max-w-sm text-sm text-[#54675e]">{reference ? 'Check the full Deposit reference and search again.' : 'Incoming transfers appear here when Syponex confirms the deposit.'}</p>
          </div>}
      </section>
    </div>
  </main>
}
