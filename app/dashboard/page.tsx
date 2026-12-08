import { walletMode } from '@/lib/wallet/paystack-config'
import Link from 'next/link'
import { ArrowRight, Gift, Plus } from 'lucide-react'
import { DashboardHeading } from '@/components/dashboard/dashboard-shell'
import { WalletDeposits } from '@/components/dashboard/wallet-deposits'
import { ServiceIcon } from '@/components/marketing/service-icon'
import { buttonVariants } from '@/components/ui/button'
import { serviceNav } from '@/config/navigation'
import { authClient } from '@/lib/auth/server'
import { formatKobo, getWallet } from '@/lib/wallet/server'
import { cn } from '@/lib/utils'

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ signout?: string }> }) {
  const live = walletMode() === 'live'
  const wallet = await getWallet()
  const { signout } = await searchParams
  const client = await authClient({readOnly:true})
  const member = (await client?.from('platform_members').select('code').single())?.data
  const notice = (await client?.from('programme_terms').select('announcement').single())?.data?.announcement

  return (
    <>
      {signout === 'failed' && <p role="alert" className="text-sm text-destructive">Sign-out failed. Please try again.</p>}
      <DashboardHeading title="Overview" description="Your wallet, recent activity and quick actions." />

      {notice && <p className="rounded-xl border bg-accent p-4">{notice}</p>}
      <div className="grid gap-4 lg:grid-cols-3">
        <section aria-label="Wallet balance" className="flex flex-col justify-between gap-6 rounded-2xl bg-surface-inverse p-6 text-surface-inverse-foreground lg:col-span-2">
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-col gap-1">
              <p className="text-sm text-surface-inverse-foreground/70">{live ? 'Wallet balance' : 'Sandbox wallet balance'}</p>
              <p className="font-mono text-4xl font-semibold tracking-tight">{wallet ? formatKobo(wallet.balanceKobo) : 'Unavailable'}</p>
            </div>
            <span className="rounded-full bg-brand-green/15 px-3 py-1 text-xs font-medium text-brand-green">{live && wallet && !wallet.accounts.length ? 'Lite' : 'Personal'}</span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-xs text-surface-inverse-foreground/70">
              {live && wallet?.accounts[0] ? <><span className="block">{wallet.accounts[0].bank_name}</span><strong className="text-xl text-white tabular-nums">{wallet.accounts[0].account_number}</strong><span className="block">{wallet.accounts[0].account_name}</span></> : live ? 'Activate your wallet to receive a personal transfer account.' : 'Test transfers only.'}
            </p>
            <div className="flex flex-wrap gap-2">
              {live && wallet && !wallet.accounts.length ? <Link href="/complete-profile" className={buttonVariants({ size: 'lg' })}>Activate wallet</Link> : <><Link href={live ? "/dashboard/wallet#checkout" : "/dashboard/wallet"} className={buttonVariants({ size: 'lg' })}>
                <Plus aria-hidden="true" /> Fund wallet
              </Link>
              <Link href={live ? "/dashboard/wallet#fund" : "/dashboard/buy"} className={cn(buttonVariants({ size: 'lg', variant: 'outline' }), 'border-surface-inverse-foreground/20 bg-transparent text-surface-inverse-foreground hover:bg-surface-inverse-foreground/10')}>
                {live ? "Bank transfer" : "Buy"}
              </Link></>}
            </div>
          </div>
        </section>
        <section aria-label="Referral programme" className="flex flex-col justify-between gap-4 rounded-2xl border bg-card p-6">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Gift className="size-4 text-primary" aria-hidden="true" /> Referral programme
          </div>
          <p className="break-all font-mono text-lg font-semibold">{member?.code ?? 'Code unavailable'}</p>
          <p className="text-xs text-muted-foreground">
            <Link href="/dashboard/account" className="font-semibold text-primary">View invitation link and referrals →</Link>
          </p>
        </section>
      </div>

      <section aria-labelledby="quick-actions" className="flex flex-col gap-4">
        <h2 id="quick-actions" className="font-heading text-lg font-semibold">Quick actions</h2>
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          {serviceNav.map((s) => (
            <li key={s.href}>
              <Link
                href={`/dashboard/buy?service=${s.href.split('/').pop()}`}
                className="flex flex-col items-center gap-2 rounded-xl border bg-card p-4 text-center text-xs font-medium transition-colors hover:border-primary hover:bg-accent/40"
              >
                <ServiceIcon slug={s.href.split('/').pop() ?? 'data'} className="size-10" />
                {s.label}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <section aria-labelledby="recent" className="flex flex-col rounded-2xl border bg-card p-6 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 id="recent" className="font-heading text-lg font-semibold">Recent transactions</h2>
            <Link href="/dashboard/transactions" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
              View all <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
          {wallet ? <WalletDeposits deposits={wallet.deposits.slice(0, 5)} /> : <p className="mt-3 text-sm text-muted-foreground">Wallet activity is temporarily unavailable.</p>}
        </section>
      </div>
    </>
  )
}
