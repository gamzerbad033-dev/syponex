'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox, Field, FormAlert, PasswordField } from '@/components/forms/field'
import { register } from '@/lib/auth/actions'
import { registerSchema } from '@/lib/auth/validation'
import { cn } from '@/lib/utils'

type Key = 'firstName' | 'lastName' | 'email' | 'phone' | 'password' | 'confirm' | 'referral' | 'terms'
type Errors = Partial<Record<Key, string>>

function strength(password: string) {
  let score = 0
  if (password.length >= 8) score++
  if (/[A-Z]/.test(password)) score++
  if (/[0-9]/.test(password)) score++
  if (/[^A-Za-z0-9]/.test(password)) score++
  return score
}

const strengthLabel = ['Too short', 'Weak', 'Fair', 'Good', 'Strong']

export function RegisterForm({ referral = '' }: { referral?:string }) {
  const router = useRouter()
  const [errors, setErrors] = useState<Errors>({})
  const [pending, setPending] = useState(false)
  const [password, setPassword] = useState('')
  const score = strength(password)

  const [error, setError] = useState('')

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    const data = Object.fromEntries(new FormData(event.currentTarget))
    const result = registerSchema.safeParse(data)
    if (!result.success) {
      const next: Errors = {}
      for (const issue of result.error.issues) next[issue.path[0] as Key] ??= issue.message
      setErrors(next)
      return
    }
    setErrors({})
    setPending(true)
    try {
      const result = await register(data)
      if (result.error) setError(result.error)
      else router.push('/verify')
    } catch {
      setError('Registration is temporarily unavailable. Please try again.')
    } finally {
      setPending(false)
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      {error && <FormAlert>{error}</FormAlert>}
      {Object.keys(errors).length > 1 && <FormAlert>Please fix the highlighted fields.</FormAlert>}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="First name" name="firstName" autoComplete="given-name" error={errors.firstName} />
        <Field label="Last name" name="lastName" autoComplete="family-name" error={errors.lastName} />
      </div>
      <Field label="Email address" name="email" type="email" autoComplete="email" placeholder="you@email.com" error={errors.email} />
      <Field
        label="Phone number"
        name="phone"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        placeholder="0803 000 0000"
        error={errors.phone}
        hint="We’ll send your verification code by email."
      />
      <div className="flex flex-col gap-2">
        <PasswordField
          label="Password"
          name="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
        />
        <div className="flex items-center gap-3" aria-live="polite">
          <div className="grid flex-1 grid-cols-4 gap-1" aria-hidden="true">
            {[1, 2, 3, 4].map((i) => (
              <span
                key={i}
                className={cn('h-1 rounded-full bg-muted', score >= i && (score <= 2 ? 'bg-warning' : 'bg-primary'))}
              />
            ))}
          </div>
          <span className="w-16 text-right text-xs text-muted-foreground">{password ? strengthLabel[score] : ''}</span>
        </div>
      </div>
      <PasswordField label="Confirm password" name="confirm" autoComplete="new-password" error={errors.confirm} />
      <Field label="Referral code (optional)" name="referral" defaultValue={referral} autoComplete="off" placeholder="e.g. ADAM24" error={errors.referral} />
      <div className="flex flex-col gap-1.5">
        <Checkbox
          name="terms"
          aria-invalid={Boolean(errors.terms)}
          label={
            <>
              I agree to the{' '}
              <Link href="/terms" className="font-medium text-primary hover:underline">
                Terms of Service
              </Link>{' '}
              and{' '}
              <Link href="/privacy" className="font-medium text-primary hover:underline">
                Privacy Policy
              </Link>
              .
            </>
          }
        />
        {errors.terms && <p className="text-xs text-destructive">{errors.terms}</p>}
      </div>
      <Button type="submit" size="xl" disabled={pending} className="w-full">
        {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
        {pending ? 'Creating account…' : 'Create account'}
      </Button>
    </form>
  )
}
