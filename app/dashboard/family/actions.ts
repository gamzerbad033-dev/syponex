'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { registeredProfile } from '@/lib/auth/profile'
import { authClient } from '@/lib/auth/server'

export async function saveBudget(form:FormData) {
  const profile = await registeredProfile()
  const client = await authClient()
  const value = String(form.get('amount') ?? '').trim()
  if (value && (!/^\d{1,7}$/.test(value) || Number(value)<1 || Number(value)>1000000)) redirect('/dashboard/family?notice=invalid')
  const result = await client?.from('beneficiaries').update({planned_naira:value ? Number(value) : null})
    .eq('id',String(form.get('id'))).eq('user_id',profile.id).select('id').single()
  revalidatePath('/dashboard/family')
  redirect('/dashboard/family?notice='+(result && !result.error?'saved':'error'))
}
