import 'server-only'
import { z } from 'zod'
import { identityMode } from '@/lib/wallet/assignment'
import { livePaystackKey, requestPaystack, walletAdminClient } from '@/lib/wallet/paystack-config'

const providers = z.array(z.object({ provider_slug: z.string(), bank_name: z.string() }))

async function loadBanks(key: string | null) {
  if (!key) return { message: 'Set PAYSTACK_SECRET_KEY to the live secret in Vercel Production.' }
  try {
    const response = await requestPaystack(key, '/dedicated_account/available_providers')
    if (!response.ok) return { message: `Paystack returned HTTP ${response.status}. Check live credentials and dedicated account access.` }
    const result = providers.safeParse(response.data)
    if (result.success) return { banks: result.data }
  } catch {
    return { message: 'Could not reach Paystack. Refresh to retry.' }
  }
  return { message: 'Paystack returned an unexpected provider list.' }
}

export async function PaystackConnection() {
  const result = await loadBanks(livePaystackKey())
  const bank = process.env.PAYSTACK_LIVE_BANK_SLUG
  const db = walletAdminClient()
  const deposits = db && await db.from('live_wallet_deposits').select('id', { count: 'exact', head: true }).eq('provider', 'paystack')
  const rows = [
    ['Account provider', bank ? (result.banks && !result.banks.some(item => item.provider_slug === bank) ? bank + ' (missing from Paystack list)' : bank) : 'Set PAYSTACK_LIVE_BANK_SLUG to an available provider slug.'],
    ['Identity checks', identityMode() ?? 'Set PAYSTACK_DVA_IDENTITY_MODE according to Paystack’s requirements for your business.'],
    ['New account issuance', process.env.PAYSTACK_LIVE_DVA_ENABLED === 'true' ? 'Enabled in configuration' : 'Disabled in configuration'],
    ['Recorded live deposits', deposits?.count?.toLocaleString('en-NG') ?? 'Unavailable. Check the Supabase server credentials and wallet migration.'],
  ]
  return <main className="min-h-svh bg-[#f4f7f5] px-5 py-10 text-[#122e28]">
    <div className="mx-auto grid max-w-3xl gap-6">
      <a href="/" className="text-sm font-semibold text-emerald-800">← Wallet operations</a>
      <h1 className="text-3xl font-semibold tracking-tight">Paystack connection</h1>
      <section className="rounded-2xl border bg-white p-6">
        <h2 className="mb-4 text-xl font-semibold">Available account providers</h2>
        {result.banks?.length ? <ul className="divide-y">{result.banks.map(item =>
          <li key={item.provider_slug} className="flex flex-wrap justify-between gap-2 py-3"><span>{item.bank_name}</span><code>{item.provider_slug}</code></li>
        )}</ul> : <p>{result.message ?? 'Paystack returned no providers. Ask Paystack to confirm dedicated account access for Kabyte.'}</p>}
      </section>
      <dl className="divide-y rounded-2xl border bg-white px-6">{rows.map(([label, value]) =>
        <div key={label} className="grid gap-2 py-4 sm:grid-cols-[1fr_2fr]"><dt className="font-semibold">{label}</dt><dd>{value}</dd></div>
      )}</dl>
    </div>
  </main>
}
