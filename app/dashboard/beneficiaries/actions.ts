'use server'
import { authClient } from '@/lib/auth/server'
import { registeredProfile } from '@/lib/auth/profile'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'

export async function changeBeneficiary(form:FormData) {
  const profile = await registeredProfile()
  const client = await authClient()
  if (!client) redirect('/login')
  const id = String(form.get('id') ?? '')
  const values = {
    nickname:String(form.get('nickname') ?? '').trim(),
    phone:String(form.get('phone') ?? '').replace(/[\s()-]/g,'').replace(/^\+234/,'0'),
    network:String(form.get('network') ?? ''),
  }
  const contacts = client.from('beneficiaries')
  const result = form.get('operation') === 'remove'
    ? await contacts.delete().eq('user_id',profile.id).eq('id',id).select('id').single()
    : id ? await contacts.update(values).eq('user_id',profile.id).eq('id',id).select('id').single()
    : await contacts.insert(values)
  if (result.error) redirect('/dashboard/beneficiaries?notice='+(result.error.code==='23505'?'duplicate':'error'))
  revalidatePath('/dashboard/buy')
  revalidatePath('/dashboard/beneficiaries')
  redirect('/dashboard/beneficiaries?notice=saved')
}
