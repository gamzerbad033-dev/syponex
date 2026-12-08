'use server'

import { requireProfile } from '@/lib/auth/profile'
import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { authClient } from '@/lib/auth/server'

export async function submitMemberRequest(form: FormData) {
  const client = await authClient()
  const user = (await client?.auth.getUser())?.data.user
  if (!client || !user?.email_confirmed_at) redirect('/login')
  const id = String(form.get('id') ?? '')
  const category = String(form.get('category') ?? '')
  if (category === 'Agent' || category === 'Merchant') await requireProfile()
  const details = String(form.get('details') ?? '').trim()
  const { error } = await client.from('member_requests').insert({ id, user_id: user.id, category, details })
  if (error?.code === '23505') redirect('/dashboard/account?notice=existing')
  redirect('/dashboard/account?notice=' + (error ? 'failed' : 'submitted'))
}

export async function reviewMemberRequest(form: FormData) {
  if ((await headers()).get('host') !== 'admin.syponex.com.ng') redirect('/')
  const client = await authClient()
  const result = await client?.rpc('review_member_request', {
    request_id: form.get('id'), decision: form.get('decision'), reply: form.get('reply'),
  })
  redirect('/?view=members&notice=' + (result && !result.error ? 'saved' : 'failed'))
}

export async function updateTerms(form: FormData) {
  if ((await headers()).get('host') !== 'admin.syponex.com.ng') redirect('/')
  const client = await authClient()
  const result = await client?.rpc('save_programme_terms', {
    agent: Number(form.get('agent')), merchant: Number(form.get('merchant')),
    bonus: Number(form.get('bonus')), minimum_spend: Number(form.get('minimum_spend')),
    notice: String(form.get('announcement') ?? ''),
  })
  redirect('/?view=members&notice=' + (result && !result.error ? 'updated' : 'failed'))
}

export async function saveRate(form: FormData) {
  if ((await headers()).get('host') !== 'admin.syponex.com.ng') redirect('/')
  const kobo = (key:string) => Math.round(Number(form.get(key)) * 100)
  const client = await authClient()
  const result = await client?.rpc('save_rate_card', {
    product: form.get('sku'), group_name: form.get('category'), title: form.get('label'),
    cost:kobo('cost'), retail:kobo('retail'), agent:kobo('agent'), merchant:kobo('merchant'),
    enabled:form.has('published'), show_public:form.has('public_price'),
  })
  redirect('/?view=rates&notice=' + (result && !result.error ? 'saved' : 'failed'))
}

export async function saveReferralCode(form: FormData) {
  if ((await headers()).get('host') !== 'admin.syponex.com.ng') redirect('/')
  const member = String(form.get('member') ?? '')
  const client = await authClient()
  const result = await client?.rpc('set_member_referral', {
    member_id: member, requested_code: form.get('code'), expected_code: form.get('previous'),
  })
  const notice = result?.error?.code === '23505' ? 'taken' : result && !result.error ? 'referral' : 'codefailed'
  redirect('/?view=members&q=' + encodeURIComponent(member) + '&notice=' + notice)
}
