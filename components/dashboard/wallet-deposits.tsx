import Link from 'next/link'
import { formatKobo, type WalletDeposit } from '@/lib/wallet/server'

const dateFormat = new Intl.DateTimeFormat('en-NG', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Lagos',
})
const providers: Record<string, string> = { flutterwave: 'Flutterwave', paystack: 'Paystack', monnify: 'Monnify', palmpay: 'PalmPay' }

export function WalletDeposits({ deposits }: { deposits: WalletDeposit[] }) {
  if (!deposits.length) return <p className="mt-3 text-sm text-muted-foreground">No wallet transfers yet.</p>

  return (
    <ul className="mt-3 divide-y">
      {deposits.map((deposit) => (
        <li key={deposit.id} className="flex flex-wrap items-start justify-between gap-2 py-3">
          <div className="min-w-0">
            <p className="text-sm font-medium">{providers[deposit.provider]} {deposit.provider_transaction_reference.startsWith('SYP-FUND-') ? 'checkout' : 'transfer'}</p>
            <p className="text-xs text-muted-foreground">{dateFormat.format(new Date(deposit.created_at))} WAT</p>
            <p className="break-all font-mono text-xs text-muted-foreground">{deposit.provider_transaction_reference}</p><Link className="text-xs font-semibold text-primary underline" href={'/dashboard/deposits/'+deposit.id}>View receipt</Link>
          </div>
          <p className="font-mono text-sm">+{formatKobo(deposit.amount_kobo)}</p>
        </li>
      ))}
    </ul>
  )
}
