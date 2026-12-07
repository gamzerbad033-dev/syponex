'use client'
import { useState, useEffect } from 'react'
import { ArrowRight, LoaderCircle } from 'lucide-react'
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
      const result = await (checking ? checkFundingRequest() : submitFundingRequest(form))
      setMessage(result || 'Request received. Updating your profile…')
      router.refresh()
    } catch {setMessage('Could not confirm your request. Refresh the wallet to see its current status.')}
    finally {setBusy(false)}
  }
  const input='mt-2 block w-full rounded-lg border border-input bg-background px-3 py-3 font-normal outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/25'
  return <form aria-busy={busy} onInvalid={event => {
    const field = event.target as HTMLInputElement
    if (field.validity.valid) return
    const errors: Record<string,string> = {
      nin:'Enter your 11-digit NIN.', consent:'Review and tick the consent box to continue.',
      bank:'Select the bank linked to your BVN.', bvn:'Enter your 11-digit BVN.', account:'Enter your 10-digit account number.',
    }
    if (field === event.currentTarget.querySelector(':invalid')) setMessage(errors[field.name] ?? 'Complete the highlighted field.')
  }} onSubmit={event => { event.preventDefault(); if (!busy) void send(new FormData(event.currentTarget)) }} className="grid gap-5 text-sm font-medium">
    <input type="hidden" name="provider" value={flutterwave ? "flutterwave" : "paystack"} />
    {checking ? <div className="rounded-xl bg-accent p-4"><h3 className="font-semibold">Account assignment in progress</h3><p className="mt-1 text-sm">Your bank name and transfer account will appear here after confirmation.</p></div> : <>
      {status==='retry' && <p className="text-sm">The previous request was unsuccessful. Check your details before resubmitting.</p>}
      {missing.map(field => <label key={field}>{field === 'phone' ? 'Nigerian phone number' : field === 'firstName' ? 'First name' : 'Last name'}<input required name={field} type={field === 'phone' ? 'tel' : 'text'} className={input}/></label>)}
      {needNin && <label>National Identification Number (NIN)<input required name="nin" autoComplete="off" pattern="[0-9]{11}" maxLength={11} inputMode="numeric" className={input}/><span className="text-xs text-muted-foreground">Syponex keeps this encrypted in your identity profile.</span></label>}
      {verifyBank && <><p className="text-sm">Paystack uses your existing bank account to verify your BVN. Syponex will assign your wallet account automatically.</p>
        <label>Bank linked to your BVN<select required name="bank" className={input} defaultValue=""><option value="" disabled>Select bank</option>{banks.map(b=><option key={b.code} value={b.code}>{b.name}</option>)}</select></label>
        <label>Your existing bank account number<input required name="account" autoComplete="off" pattern="[0-9]{10}" maxLength={10} inputMode="numeric" className={input}/></label>
        <label>BVN<input required name="bvn" type="text" style={{WebkitTextSecurity:"disc"} as React.CSSProperties} autoComplete="off" pattern="[0-9]{11}" maxLength={11} inputMode="numeric" className={input}/></label></>}
      <label className="flex items-start gap-3 rounded-xl border bg-muted/40 p-4 text-sm font-normal leading-relaxed"><input required name="consent" type="checkbox" className="mt-1 size-4 shrink-0 accent-primary"/>{flutterwave ? 'I consent to Syponex storing my NIN securely and sharing my NIN, name, email and phone with Flutterwave to create my permanent transfer account.' : <>I consent to Syponex storing my submitted NIN and authorise Syponex to send my name, email, phone{verifyBank?' and bank verification details':''} to Paystack to create my wallet funding account.</>}</label>
    </>}
    {message && <p role="status" className="rounded-lg border bg-muted/50 px-4 py-3 text-sm">{message}</p>}
    <Button type="submit" size="xl" disabled={busy || (!checking && verifyBank && !banks.length)}>{busy && <LoaderCircle className="animate-spin" aria-hidden="true"/>}{busy?'Submitting…':checking?'Check account status':'Complete profile'}{!busy && <ArrowRight aria-hidden="true"/>}</Button>
    {!checking && verifyBank && !banks.length && <p className="text-sm">The bank list could not be loaded. Refresh the wallet to try again.</p>}
  </form>
}
