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
  if (params.view === 'paystack') return <PaystackConnection />
  if (params.view === 'airtime') return <StaffAirtime lookup={String(params.q ?? '').slice(0,160)} />
  if (params.view === 'reports') return <FundingReport from={params.from} to={params.to} />
  if (params.view === 'rates') return <Rates notice={params.notice} />
  if (params.view === 'members') return <MemberOperations query={String(params.q ?? '').slice(0,160)} page={Math.max(0,parseInt(params.page ?? '0')||0)} notice={params.notice} />
  const input = params.reference
  const reference = typeof input === 'string' ? input.trim().slice(0, 200) : ''
  const { data, error } = await client.rpc('staff_wallet_overview', { deposit_reference: reference || null })
  const overview: Overview | null = error ? null : data
  if (error) console.error('Staff wallet overview query failed', error.code)
  const metrics = [
    { label: 'Confirmed funding', value: overview && formatKobo(overview.volume), icon: ArrowDownLeft },
    { label: 'Live wallets', value: overview?.wallets.toLocaleString('en-NG'), icon: Wallet },
    { label: 'Assigned bank accounts', value: overview?.accounts.toLocaleString('en-NG'), icon: Landmark },
  ]

  return <main className="min-h-svh bg-[#f4f7f5] text-[#122e28]">
    <header className="border-b border-[#d7e1da] bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-4 lg:px-10">
        <div className="flex items-center gap-4"><BrandLogo variant="light" /><span className="border-l border-[#d7e1da] pl-4 text-sm font-medium">Staff portal</span></div>
        <div className="flex flex-wrap items-center gap-4"><a href="/?view=paystack" className="font-semibold text-emerald-800">Paystack connection</a><a href="/?view=airtime" className="font-semibold text-emerald-800">Airtime orders</a><a href="/?view=reports" className="font-semibold text-emerald-800">Funding reports</a><a href="/?view=rates" className="font-semibold text-emerald-800">Service catalogue</a><a href="/?view=members" className="font-semibold text-emerald-800">Member operations</a><StaffAccess mode="logout" /></div>
      </div>
    </header>
    <div className="mx-auto grid max-w-6xl gap-7 px-5 py-8 sm:py-12 lg:px-10">
      <section className="overflow-hidden rounded-3xl bg-[#10362d] p-6 text-white sm:p-9">
        <div className="mb-7 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Wallet operations</h1>
          <span className="inline-flex items-center gap-2 text-sm text-emerald-100"><ShieldCheck size={17} />Super admin</span>
        </div>
        <dl className="grid gap-5 border-t border-white/20 pt-6 sm:grid-cols-[1.35fr_1fr_1fr]">
          {metrics.map(({ label, value, icon: Icon }) => <div key={label}>
            <dt className="flex items-center gap-2 text-sm text-emerald-100"><Icon size={16} />{label}</dt>
            <dd className="mt-2 break-words text-3xl font-medium tracking-tight tabular-nums">{value ?? '—'}</dd>
          </div>)}
        </dl>
      </section>
      <section className="overflow-hidden rounded-2xl border border-[#d7e1da] bg-white">
        <div className="flex flex-wrap items-end justify-between gap-5 border-b border-[#d7e1da] p-5 sm:p-7">
          <div><h2 className="text-xl font-semibold">{reference ? 'Deposit search results' : 'Recent deposits'}</h2>
            <p className="mt-1 text-sm text-[#54675e]">{reference ? 'Exact Paystack reference match' : 'Latest 25 confirmed transfers'}</p></div>
          <form action="/" className="flex max-w-full flex-wrap items-center gap-2">
            <label className="flex min-w-0 items-center gap-2 rounded-lg border border-[#b8cabe] px-3 focus-within:ring-2 focus-within:ring-emerald-700">
              <Search size={16} /><input aria-label="Paystack reference" name="reference" defaultValue={reference} maxLength={200} placeholder="Paystack reference" className="w-40 py-2 text-sm outline-none" />
            </label>
            <button className="rounded-lg bg-[#126341] px-4 py-2 text-sm font-semibold text-white">Search</button>
            {reference && <a href="/" className="text-sm underline">Clear</a>}
          </form>
        </div>
        {!overview ? <div role="alert" className="p-7">Wallet records could not be loaded. <a className="underline" href={reference ? '/?reference=' + encodeURIComponent(reference) : '/'}>Retry</a></div> :
          overview.deposits.length ? <div className="overflow-x-auto"><table className="w-full whitespace-nowrap text-left text-sm">
            <thead className="bg-[#edf3ef] text-[#455f50]"><tr>{['Paystack reference','Wallet owner ID','Date (WAT)','Amount'].map(label => <th key={label} className="px-5 py-3 font-medium last:text-right">{label}</th>)}</tr></thead>
            <tbody>{overview.deposits.map(d => <tr key={d.id} className="border-t border-[#e3eae5]">
              <td className="px-5 py-4 font-mono">{d.provider_transaction_reference}</td><td className="px-5 py-4 font-mono">{d.user_id}</td>
              <td className="px-5 py-4">{lagosTime.format(new Date(d.created_at))}</td><td className="px-5 py-4 text-right font-semibold tabular-nums">{formatKobo(d.amount_kobo)}</td>
            </tr>)}</tbody>
          </table></div> : <div className="grid justify-items-center gap-3 px-5 py-14 text-center">
            <span className="rounded-2xl bg-[#e6f2eb] p-3 text-emerald-800"><ArrowDownLeft size={24} /></span>
            <p className="font-semibold">{reference ? 'No matching deposit' : 'No confirmed deposits yet'}</p>
            <p className="max-w-sm text-sm text-[#54675e]">{reference ? 'Check the full Paystack reference and search again.' : 'Incoming transfers appear here once Paystack confirms them and Syponex credits the wallet.'}</p>
          </div>}
      </section>
    </div>
  </main>
}
