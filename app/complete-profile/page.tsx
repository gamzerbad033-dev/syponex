import Link from 'next/link'
import { BadgeCheck, LogOut } from 'lucide-react'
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
  const name = [profile.firstName === 'there' ? '' : profile.firstName, profile.lastName].filter(Boolean).join(' ')
  return <main className="min-h-svh bg-muted/40 text-foreground">
    <header className="border-b bg-card">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
        <BrandLogo /><form action={logout}><button type="submit" className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium hover:bg-muted"><LogOut size={16} />Sign out</button></form>
      </div>
    </header>
    <div className="mx-auto grid max-w-5xl items-start gap-5 px-4 py-6 sm:px-8 sm:py-12 lg:grid-cols-[0.85fr_1.25fr]">
      <aside className="rounded-2xl bg-surface-inverse p-6 text-surface-inverse-foreground sm:p-8">
        <div className="mb-4 inline-flex items-center gap-2 text-sm text-emerald-300"><BadgeCheck size={18}/>Email verified</div>
        <h2 className="break-words text-xl font-semibold">{name || 'Your registration details'}</h2>
        <p className="mt-1 break-all text-sm opacity-80">{profile.email}</p>
        {profile.phone && <p className="mt-1 text-sm opacity-80">{profile.phone}</p>}
      </aside>
      <section className="grid gap-6 rounded-2xl border bg-card p-5 shadow-sm sm:p-8">
        <div><h1 className="font-heading text-2xl font-semibold tracking-tight">{checking?'Preparing your wallet':'Activate your wallet'}</h1>
          {!checking && <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{assigned ? 'Complete your identity details to activate wallet funding.' : 'Confirm your identity to receive a personal account number for wallet transfers.'}</p>}
        </div>
      <LiveFundingForm flutterwave={flutterwave} status={checking?'pending':status==='retry'?'retry':null} verifyBank={verifyBank} banks={banks} missing={[
        ...(profile.firstName==='there'?['firstName']:[]), ...(!profile.lastName.trim()?['lastName']:[]),
        ...(!/^\+234[789][01]\d{8}$/.test(profile.phone)?['phone']:[]),
      ]} needNin={!hasNin}/>
      <Link className="text-sm font-medium text-primary" href="/dashboard">Back to dashboard</Link>
    </section></div></main>
}
