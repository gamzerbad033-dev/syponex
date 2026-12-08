import { startCheckout } from '@/lib/wallet/start-checkout'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { walletMode } from '@/lib/wallet/paystack-config'
import type { Metadata } from 'next'
import { DashboardHeading } from '@/components/dashboard/dashboard-shell'
import { FundWallet } from '@/components/dashboard/fund-wallet'
import { WalletDeposits } from '@/components/dashboard/wallet-deposits'
import { formatKobo, getWallet } from '@/lib/wallet/server'

export const metadata: Metadata = { title: 'Wallet' }

export default async function WalletPage({searchParams}:{searchParams:Promise<{payment?:string}>}) {
  const { payment } = await searchParams
  const messages:Record<string,string> = {
    credited:'Payment confirmed. Your wallet has been credited.',
    unconfirmed:'Payment has not been confirmed. Check wallet activity before paying again.',
    amount:'Enter an amount of at least ₦100, with up to two decimal places.',
    unavailable:'Checkout could not be opened. Please try again.',
  }
  const live = walletMode() === 'live'
  const wallet = await getWallet()

  return (
    <>
      <DashboardHeading title="Wallet" description={live ? 'View your balance and bank transfers.' : 'View your sandbox balance and test bank transfers.'} />
      {wallet ? (
        <>
          <section className="flex flex-col gap-1 rounded-2xl bg-surface-inverse p-6 text-surface-inverse-foreground">
            <h2 className="text-sm text-surface-inverse-foreground/70">{live ? 'Available balance' : 'Sandbox balance'}</h2>
            <p className="font-mono text-4xl font-semibold">{formatKobo(wallet.balanceKobo)}</p>
          </section>
          {live && wallet.accounts.length === 0 && <section className="grid gap-3 rounded-2xl border bg-card p-6">
            <h2 className="font-heading text-lg font-semibold">Activate your wallet</h2>
            <p className="text-sm text-muted-foreground">Complete identity verification when you’re ready to fund your wallet and receive a personal transfer account.</p>
            <Link href="/complete-profile" className="w-fit rounded-lg bg-primary px-4 py-2 text-primary-foreground">Continue to verification</Link>
          </section>}
          {live && wallet.accounts.length > 0 && <section id="checkout" className="grid gap-4 rounded-2xl border bg-card p-6">
            <h2 className="font-heading text-lg font-semibold">Fund wallet</h2>
            {payment && messages[payment] && <p role="status">{messages[payment]}</p>}
            <form action={startCheckout} className="flex flex-wrap items-end gap-3">
              <label className="grid gap-2 text-sm font-medium">Amount (₦)
                <input className="rounded-lg border bg-background p-3" name="amount" required type="number" inputMode="decimal" min="100" max="10000000000" step="0.01" placeholder="1,000.00" />
              </label><Button type="submit">Continue to Paystack</Button>
            </form>
          </section>}
          <div className="grid gap-4 lg:grid-cols-2">
            {(!live || wallet.accounts.length > 0) && <FundWallet accounts={wallet.accounts} />}
            <section className="rounded-2xl border bg-card p-6">
              <h2 className="font-heading text-lg font-semibold">Wallet activity</h2>
              <WalletDeposits deposits={wallet.deposits} />
            </section>
          </div>
        </>
      ) : (
        <p role="alert" className="text-sm text-muted-foreground">The wallet is temporarily unavailable. Please try again later.</p>
      )}
    </>
  )
}
