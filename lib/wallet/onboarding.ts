'use server'
import { useFlutterwave, issueFlutterwaveAccount, refreshFlutterwaveAccount } from './flutterwave'
import { authClient } from '@/lib/auth/server'
import { revalidatePath } from 'next/cache'
import { registeredProfile, onboardingState } from '@/lib/auth/profile'
import { getWallet } from './server'
import { paystackSettings, requestPaystack, walletAdminClient } from './paystack-config'
import { identityMode, reconcileAssignment } from './assignment'

export async function submitFundingRequest(form:FormData) {
  const p={...await registeredProfile()}
  const db=walletAdminClient(), settings=paystackSettings(), mode=identityMode()
  const state = await onboardingState()
  const flutterwave = state.flutterwave || (!state.assigned && state.status !== 'pending' && useFlutterwave(p.email))
  if(!db || (!flutterwave && (!settings?.live || !mode || process.env.PAYSTACK_LIVE_DVA_ENABLED!=='true'))) return 'Bank account activation is unavailable.'
  if ((form.get('provider') === 'flutterwave') !== flutterwave) return 'Account setup changed. Refresh and review the consent text.'
  if(form.get('consent')!=='on') return 'Please confirm your consent.'
  const missingName = !p.lastName.trim() || p.firstName === 'there'
  const validPhone = /^\+234[789][01]\d{8}$/
  if (missingName || !validPhone.test(p.phone)) {
    if (!p.lastName.trim()) p.lastName = String(form.get('lastName') ?? '').trim()
    if (p.firstName === 'there') p.firstName = String(form.get('firstName') ?? '').trim()
    if (!validPhone.test(p.phone)) p.phone = String(form.get('phone') ?? '').trim().replace(/^0/, '+234')
    if (!p.firstName || !p.lastName || p.firstName.length > 100 || p.lastName.length > 100 || !validPhone.test(p.phone)) return 'Check your name and Nigerian phone number.'
    const client = await authClient()
    const update = await client?.auth.updateUser({data:{firstName:p.firstName,lastName:p.lastName,phone:p.phone}})
    if (!update || update.error) return 'Your contact details could not be saved.'
  }
  const wallet=await getWallet(true)
  if(!wallet) return 'Wallet unavailable. Please try again.'
  if (!state.hasNin) {
    const nin = String(form.get('nin') ?? '')
    if (!/^[0-9]{11}$/.test(nin)) return 'Enter your 11-digit NIN.'
    const saved = await db.rpc('record_nin', {owner_id:p.id, nin_value:nin})
    if (saved.error) return 'Your identity details could not be saved. Please try again.'
  }
  if(state.assigned || state.status === 'pending') return ''
  if (flutterwave) return issueFlutterwaveAccount(p)
  if (!settings?.live) return 'Account setup is unavailable.'
  const identity:Record<string,string>={}
  if(mode==='bank_validation') {
    identity.bvn=String(form.get('bvn')??'')
    identity.account_number=String(form.get('account')??'')
    identity.bank_code=String(form.get('bank')??'')
    if(!/^\d{11}$/.test(identity.bvn)||!/^\d{10}$/.test(identity.account_number)||!/^\d{2,9}$/.test(identity.bank_code)) return 'Check your bank, account number and BVN.'
  }
  try {
    const profile={email:p.email,first_name:p.firstName,last_name:p.lastName,phone:p.phone}
    let customer=await requestPaystack(settings.key,'/customer/'+encodeURIComponent(p.email))
    if(!customer.ok && [400,404].includes(customer.status)) customer=await requestPaystack(settings.key,'/customer',profile)
    const code=customer.data?.customer_code
    if(!customer.ok || !/^CUS_[a-zA-Z0-9]+$/.test(code??'') || customer.data.email?.toLowerCase()!==p.email.toLowerCase()) return 'Could not confirm your Paystack profile.'
    const claim=await db.rpc('claim_account_request',{owner_id:p.id,code,address:p.email,bank:settings.bank})
    if(claim.error) return 'Could not start verification. Please contact support.'
    if(claim.data===true) {
      const submitted=await requestPaystack(settings.key,'/dedicated_account/assign',{...profile,...identity,country:'NG',preferred_bank:settings.bank})
      if(!submitted.ok && [400,422].includes(submitted.status)) {
        await db.from('live_account_requests').update({status:'retry'}).eq('customer_code',code).eq('status','pending')
        revalidatePath('/dashboard/wallet')
        return 'Paystack could not accept these details. Check the information or contact support.'
      }
    }
  } catch {
    revalidatePath('/dashboard/wallet')
    return 'Confirmation is delayed. Refresh your wallet to check the request before trying again.'
  }
  revalidatePath('/dashboard/wallet')
  return ''
}

export async function checkFundingRequest() {
  const p=await registeredProfile()
  const db=walletAdminClient()
  if(!db) return 'Wallet unavailable.'
  try {
    if ((await onboardingState()).flutterwave) return await refreshFlutterwaveAccount(p) ? '' : 'Still awaiting confirmation from Flutterwave. Contact support if this persists.'
    const {data}=await db.from('live_account_requests').select('customer_code').eq('user_id',p.id).single()
    if(!data) return 'Could not find the request.'
    if(!await reconcileAssignment(data.customer_code)) return 'Paystack is still processing your request.'
    revalidatePath('/dashboard/wallet')
    return ''
  } catch { return 'Could not check the request. Please try again later.' }
}
