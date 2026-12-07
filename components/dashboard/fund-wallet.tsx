import { PaystackAccount } from './paystack-account'
import { paystackSettings, walletMode } from '@/lib/wallet/paystack-config'
import type { FundingAccount } from '@/lib/wallet/server'

export async function FundWallet({ accounts }: { accounts: FundingAccount[] }) {
  const live = walletMode() === 'live'
  const paystackEnabled = Boolean(paystackSettings() && process.env.SUPABASE_SECRET_KEY &&
    (!live || process.env.PAYSTACK_LIVE_DVA_ENABLED === 'true'))

  return (
    <section aria-labelledby="fund" className="flex flex-col gap-5 rounded-2xl border bg-card p-6">
      <h2 id="fund" className="font-heading text-lg font-semibold">Bank transfer accounts</h2>
      <p className="text-sm leading-relaxed text-muted-foreground">
        {live ? 'Transfer to your assigned bank account to fund your wallet.' : 'Sandbox only. These account numbers are for simulated transfers.'}
      </p>
      {accounts.length > 0 && (
        <ul className="grid gap-3">
          {accounts.map((account) => (
            <li key={account.id} className="rounded-xl border p-4">
              <p className="font-semibold">{account.bank_name}</p>
              <p className="font-mono text-lg">{account.account_number}</p>
              <p className="text-sm text-muted-foreground">{account.account_name}</p>
            </li>
          ))}
        </ul>
      )}
      {(live ? accounts.length === 0 : !accounts.some(({ provider }) => provider === 'paystack')) && (
        !live && paystackEnabled ? <PaystackAccount live={false} />
          : <p className="text-sm text-muted-foreground">Paystack account creation is currently unavailable.</p>
      )}
    </section>
  )
}
