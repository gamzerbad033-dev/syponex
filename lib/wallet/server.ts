import { cache } from 'react'
import { authClient } from '@/lib/auth/server'
import { registeredProfile } from '@/lib/auth/profile'
import { walletMode } from './paystack-config'

export interface FundingAccount {
  id: string
  provider: string
  bank_name: string
  account_name: string
  account_number: string
}

export interface WalletDeposit {
  id: string
  provider: string
  provider_transaction_reference: string
  amount_kobo: number
  created_at: string
}

export function formatKobo(value: string | number) {
  const amount = BigInt(value)
  const whole = (amount / BigInt(100)).toLocaleString('en-NG')
  const fraction = (amount % BigInt(100)).toString().padStart(2, '0')
  return `₦${whole}.${fraction}`
}

export const getWallet = cache(async (create = false) => {
  const profile = await registeredProfile()
  const client = await authClient({ readOnly: true })
  if (!client) return null

  const mode = walletMode()
  if (create || mode !== 'live') {
    const created = await client.from(`${mode}_wallets`)
      .upsert({ user_id: profile.id }, { onConflict: 'user_id', ignoreDuplicates: true })
    if (created.error) return null
  }

  const [balance, accounts, deposits] = await Promise.all([
    client.rpc(`${mode}_wallet_balance`),
    client.from(`${mode}_funding_accounts`)
      .select('id,provider,bank_name,account_name,account_number').eq('user_id', profile.id).order('bank_name'),
    client.from(`${mode}_wallet_deposits`)
      .select('id,provider,provider_transaction_reference,amount_kobo,created_at').eq('user_id', profile.id)
      .order('created_at', { ascending: false }).order('id').limit(25),
  ])
  if (balance.error || accounts.error || deposits.error || typeof balance.data !== 'string') return null
  return {
    balanceKobo: balance.data,
    accounts: accounts.data as FundingAccount[],
    deposits: deposits.data as WalletDeposit[],
  }
})
