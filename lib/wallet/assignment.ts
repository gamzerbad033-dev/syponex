import 'server-only'
import { livePaystackKey, requestPaystack, walletAdminClient } from './paystack-config'

export function identityMode() {
  const mode=process.env.PAYSTACK_DVA_IDENTITY_MODE
  return mode==='bank_validation' || mode==='basic' ? mode : null
}

// Always obtain bank details directly from Paystack before linking a wallet.
export async function reconcileAssignment(code:string) {
  const db=walletAdminClient(), key=livePaystackKey()
  if(!db || !key) throw new Error('Funding unavailable')
  const {data:req,error}=await db.from('live_account_requests').select('email,bank_slug,status').eq('customer_code',code).maybeSingle()
  if(error) throw new Error('Request lookup failed')
  if(!req || req.status==='assigned') return true
  const customer=await requestPaystack(key,'/customer/'+encodeURIComponent(code))
  if(!customer.ok) throw new Error('Customer lookup failed')
  const c=customer.data, a=c?.dedicated_account
  if(c?.domain!=='live' || c?.customer_code!==code || c?.email?.toLowerCase()!==req.email) throw new Error('Customer mismatch')
  if(!a) return false
  if(a.active!==true || a.assigned!==true || a.currency!=='NGN' || a.bank?.slug!==req.bank_slug || !a.bank.name || !a.account_name || !/^\d{10}$/.test(a.account_number)) throw new Error('Account mismatch')
  const linked=await db.rpc('link_assigned_account',{code,bank:a.bank.name,title:a.account_name,number_value:a.account_number})
  if(linked.error) throw new Error('Account link failed')
  return true
}
