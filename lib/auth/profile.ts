import { cache } from 'react'
import { redirect } from 'next/navigation'
import { authClient } from './server'

export type AccountProfile = {
  id: string
  firstName: string
  lastName: string
  email: string
  phone: string
}

export const registeredProfile = cache(async (): Promise<AccountProfile> => {
  const client = await authClient({ readOnly: true })
  const user = (await client?.auth.getUser())?.data.user

  if (!user?.email || !user.email_confirmed_at) redirect('/login')

  const { firstName, lastName, phone } = user.user_metadata
  return {
    id: user.id,
    firstName: typeof firstName === 'string' && firstName.trim() ? firstName : 'there',
    lastName: typeof lastName === 'string' ? lastName : '',
    email: user.email,
    phone: typeof phone === 'string' ? phone : '',
  }
})

export const onboardingState = cache(async () => {
  const profile = await registeredProfile()
  const client = await authClient({ readOnly: true })
  if (!client) throw new Error('Profile service unavailable')
  const [identity, account, request, flutterwave] = await Promise.all([
    client.from('identity_submissions').select('user_id').eq('user_id', profile.id).maybeSingle(),
    client.from('live_funding_accounts').select('id').eq('user_id', profile.id).maybeSingle(),
    client.from('live_account_requests').select('status').eq('user_id', profile.id).maybeSingle(),
    client.from('flutterwave_account_requests').select('status').eq('user_id', profile.id).maybeSingle(),
  ])
  if (identity.error || account.error || request.error || flutterwave.error) throw new Error('Could not load profile status')
  return { hasNin: !!identity.data, assigned: !!account.data, flutterwave: !!flutterwave.data, status: (flutterwave.data?.status ?? request.data?.status) as string | undefined }
})

export const requireProfile = cache(async () => {
  const profile = await registeredProfile()
  if (process.env.VERCEL_ENV === 'production') {
    const state = await onboardingState()
    if (!state.hasNin || !state.assigned) redirect('/complete-profile')
  }
  return profile
})
