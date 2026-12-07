import 'server-only'
import type { AccountProfile } from '@/lib/auth/profile'
import { walletAdminClient, walletMode } from './paystack-config'

export function useFlutterwave(email:string) {
  return walletMode() === 'live' && (process.env.FLUTTERWAVE_ISSUANCE === 'enabled' ||
    process.env.FLUTTERWAVE_PILOT_EMAIL?.trim().toLowerCase() === email.toLowerCase())
}

export function flutterwaveKey() {
  const key = process.env.FLUTTERWAVE_SECRET_KEY
  return walletMode() === 'live' && key?.startsWith('FLWSECK-') && !key.startsWith('FLWSECK_TEST') ? key : null
}

export async function flutterwaveRequest(key:string, path:string, body?:object) {
  const response = await fetch('https://api.flutterwave.com/v3/' + path, {
    method:body ? 'POST' : 'GET', headers:{Authorization:'Bearer ' + key,'Content-Type':'application/json'},
    body:body ? JSON.stringify(body) : undefined,cache:'no-store',signal:AbortSignal.timeout(12000),
  })
  const payload = await response.json()
  return {ok:response.ok && payload.status==='success',status:response.status,data:payload.data}
}

export async function issueFlutterwaveAccount(profile:AccountProfile) {
  const db = walletAdminClient()
  const key = flutterwaveKey()
  if (!db || !key || !process.env.FLUTTERWAVE_WEBHOOK_HASH) return 'Transfer account setup is temporarily unavailable.'
  const claim = await db.rpc('claim_flutterwave_request',{owner_id:profile.id}).maybeSingle()
  if (claim.error) return 'We could not start your account request.'
  if (!claim.data) return ''
  const request = claim.data as {tx_ref:string;identity_number:string}
  const pending = 'Your request is awaiting confirmation. Contact support if your account number does not appear.'
  try {
    const result = await flutterwaveRequest(key,'virtual-account-numbers',{
      email:profile.email,firstname:profile.firstName,lastname:profile.lastName,
      phonenumber:profile.phone.replace(/^\+234/,'0'),nin:request.identity_number,
      tx_ref:request.tx_ref,is_permanent:true,bank_code:'090567',narration:'Syponex '+profile.firstName+' '+profile.lastName,
    })
    if (!result.ok) {
      if ([400,401,403,422].includes(result.status)) {
        await db.from('flutterwave_account_requests').update({status:'retry'}).eq('user_id',profile.id).eq('status','pending')
        return 'Flutterwave could not issue the account. Contact Syponex support for help with your profile.'
      }
      return pending
    }
    const account = result.data
    if (!account?.order_ref) return pending
    await db.from('flutterwave_account_requests').update({order_ref:account.order_ref}).eq('user_id',profile.id)
    return await linkAccount(profile, request.tx_ref, account.order_ref, account) ? '' : pending
  } catch { return pending }
}

async function linkAccount(profile:AccountProfile, ref:string, order:string, account:Record<string,unknown>) {
  if (!/^\d{10}$/.test(String(account.account_number)) || typeof account.bank_name!=='string' ||
    !account.bank_name || account.order_ref!==order) return false
  const beneficiary = typeof account.account_name === 'string' ? account.account_name :
    typeof account.note === 'string' ? /^Please make a bank transfer to (.+)$/i.exec(account.note)?.[1] : undefined
  const db = walletAdminClient()
  const result = await db?.rpc('finish_flutterwave_request',{
    owner_id:profile.id,ref,provider_order:order,bank:account.bank_name,
    title:beneficiary ?? '',number_value:account.account_number,
  })
  return !!result && !result.error
}

export async function refreshFlutterwaveAccount(profile:AccountProfile) {
  const db = walletAdminClient(), key = flutterwaveKey()
  if (!db || !key) return false
  const {data} = await db.from('flutterwave_account_requests').select('reference,order_ref').eq('user_id',profile.id).maybeSingle()
  if (!data?.order_ref) return false
  const result = await flutterwaveRequest(key,'virtual-account-numbers/'+encodeURIComponent(data.order_ref))
  return result.ok && !!result.data && await linkAccount(profile,data.reference,data.order_ref,result.data)
}
