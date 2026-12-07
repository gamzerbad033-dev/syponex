'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { submitFundingRequest, checkFundingRequest } from '@/lib/wallet/onboarding'
import { Button } from '@/components/ui/button'

export function LiveFundingForm({status,verifyBank,banks,needNin,missing,flutterwave}:{flutterwave:boolean;missing:string[];needNin:boolean;status:string|null;verifyBank:boolean;banks:{code:string;name:string}[]}) {
  const router=useRouter()
  const [busy,setBusy]=useState(false), [message,setMessage]=useState('')
  const checking=status==='pending' || status==='assigned'
  useEffect(() => {
    if (!checking) return
    const timer = setInterval(() => router.refresh(), 12000)
    return () => clearInterval(timer)
  }, [checking,router])
  async function send(form:FormData) {
    setBusy(true)
    setMessage('')
    try {
      setMessage(await (checking?checkFundingRequest():submitFundingRequest(form)))
      router.refresh()
    } catch {setMessage('Could not confirm your request. Refresh the wallet to see its current status.')}
    finally {setBusy(false)}
  }
  const input='mt-1 block w-full rounded-lg border bg-background p-3'
  return <form onSubmit={event => { event.preventDefault(); if (!busy) void send(new FormData(event.currentTarget)) }} className="grid gap-4">
    <input type="hidden" name="provider" value={flutterwave ? "flutterwave" : "paystack"} />
    {checking ? <div className="rounded-xl bg-accent p-4"><h3 className="font-semibold">Account assignment in progress</h3><p className="mt-1 text-sm">Your bank name and transfer account will appear here after confirmation.</p></div> : <>
      {status==='retry' && <p className="text-sm">The previous request was unsuccessful. Check your details before resubmitting.</p>}
      {missing.map(field => <label key={field}>{field === 'phone' ? 'Nigerian phone number' : field === 'firstName' ? 'First name' : 'Last name'}<input required name={field} type={field === 'phone' ? 'tel' : 'text'} className={input}/></label>)}
      {needNin && <label>National Identification Number (NIN)<input required name="nin" autoComplete="off" pattern="[0-9]{11}" maxLength={11} inputMode="numeric" className={input}/><span className="text-xs text-muted-foreground">Syponex keeps this encrypted in your identity profile.</span></label>}
      {verifyBank && <><p className="text-sm">Paystack uses your existing bank account to verify your BVN. Syponex will assign your wallet account automatically.</p>
        <label>Bank linked to your BVN<select required name="bank" className={input} defaultValue=""><option value="" disabled>Select bank</option>{banks.map(b=><option key={b.code} value={b.code}>{b.name}</option>)}</select></label>
        <label>Your existing bank account number<input required name="account" autoComplete="off" pattern="[0-9]{10}" maxLength={10} inputMode="numeric" className={input}/></label>
        <label>BVN<input required name="bvn" type="text" style={{WebkitTextSecurity:"disc"} as React.CSSProperties} autoComplete="off" pattern="[0-9]{11}" maxLength={11} inputMode="numeric" className={input}/></label></>}
      <label className="flex items-start gap-3 text-sm"><input required name="consent" type="checkbox" className="mt-1"/>{flutterwave ? 'I consent to Syponex storing my NIN securely and sharing my NIN, name, email and phone with Flutterwave to create my permanent transfer account.' : <>I consent to Syponex storing my submitted NIN and authorise Syponex to send my name, email, phone{verifyBank?' and bank verification details':''} to Paystack to create my wallet funding account.</>}</label>
    </>}
    {message && <p role="status" className="text-sm">{message}</p>}
    <Button disabled={busy || (!checking && verifyBank && !banks.length)}>{busy?'Please wait…':checking?'Check account status':'Complete profile'}</Button>
    {!checking && verifyBank && !banks.length && <p className="text-sm">The bank list could not be loaded. Refresh the wallet to try again.</p>}
  </form>
}
