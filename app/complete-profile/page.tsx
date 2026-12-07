import { redirect } from 'next/navigation'
import { registeredProfile, onboardingState } from '@/lib/auth/profile'
import { paystackSettings, requestPaystack, walletMode } from '@/lib/wallet/paystack-config'
import { useFlutterwave } from '@/lib/wallet/flutterwave'
import { identityMode } from '@/lib/wallet/assignment'
import { LiveFundingForm } from '@/components/dashboard/live-funding-form'
import { BrandLogo } from '@/components/brand/brand-logo'
import { logout } from '@/lib/auth/actions'

export default async function CompleteProfile() {
  const profile = await registeredProfile()
  if (walletMode() !== 'live') redirect('/dashboard')
  const {hasNin,assigned,status,flutterwave:existingRequest} = await onboardingState()
  if (hasNin && assigned) redirect('/dashboard')
  const checking = hasNin && status === 'pending'
  const settings = paystackSettings()
  const flutterwave = existingRequest || (!assigned && status !== 'pending' && useFlutterwave(profile.email))
  const verifyBank = !flutterwave && !assigned && status !== 'pending' && identityMode() === 'bank_validation'
  let banks: {name:string;code:string}[] = []
  if(settings && verifyBank) {
      try {
        const list=await requestPaystack(settings.key,'/bank?country=nigeria&currency=NGN&perPage=100')
        if(list.ok && Array.isArray(list.data)) {
          const bankMap=new Map<string,string>()
          for(const b of list.data) if(b.active!==false && /^\d{2,9}$/.test(b.code) && typeof b.name==='string') bankMap.set(b.code,b.name)
          banks=Array.from(bankMap,([code,name])=>({code,name})).sort((a,b)=>a.name.localeCompare(b.name))
        }
      } catch { /* The form offers a retry when the bank list is unavailable. */ }
  }
  return <main className="mx-auto grid min-h-svh max-w-xl content-center gap-5 px-5 py-10">
    <header className="flex items-center justify-between"><BrandLogo variant="light" /><form action={logout}><button className="text-sm underline">Sign out</button></form></header>
    <section className="grid gap-5 rounded-2xl border bg-card p-6 sm:p-8">
      <h1 className="font-heading text-2xl font-semibold">{checking?'Preparing your wallet':'Complete your profile'}</h1>
      <p className="text-sm text-muted-foreground">{profile.firstName} {profile.lastName} · {profile.email} · {profile.phone}</p>
      <LiveFundingForm flutterwave={flutterwave} status={checking?'pending':status==='retry'?'retry':null} verifyBank={verifyBank} banks={banks} missing={[
        ...(profile.firstName==='there'?['firstName']:[]), ...(!profile.lastName.trim()?['lastName']:[]),
        ...(!/^\+234[789][01]\d{8}$/.test(profile.phone)?['phone']:[]),
      ]} needNin={!hasNin}/>
    </section></main>
}
