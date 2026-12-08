import { walletMode } from '@/lib/wallet/paystack-config'
import { InviteLink } from '@/components/dashboard/invite-link'
import { randomUUID } from 'node:crypto'
import { authClient } from '@/lib/auth/server'
import Link from 'next/link'
import { registeredProfile, onboardingState } from '@/lib/auth/profile'
import { submitMemberRequest } from '@/lib/platform/actions'
import { DashboardHeading } from '@/components/dashboard/dashboard-shell'

const panel = 'grid content-start gap-4 rounded-2xl border bg-card p-6'
const messages: Record<string,string> = { submitted:'Request received.', existing:'This request already exists. Check your request history.', failed:'We could not submit your request. Check the details and try again.' }

export default async function MemberAccount({ searchParams }: { searchParams: Promise<{notice?:string;order?:string;deposit?:string}> }) {
  await registeredProfile()
  const client = await authClient({ readOnly:true })
  if (!client) return <p>Account services are unavailable.</p>
  const [member, count, requests, terms] = await Promise.all([
    client.from('platform_members').select('code').single(),
    client.rpc('my_verified_referrals'),
    client.from('member_requests').select('id,category,details,status,response,quoted_fee,created_at').order('created_at',{ascending:false}).limit(50),
    client.from('programme_terms').select('*').single(),
  ])
  const needsActivation = process.env.VERCEL_ENV === 'production' && !(await onboardingState()).assigned
  const {notice,order,deposit} = await searchParams
  const receipt = deposit && /^[0-9a-f-]{36}$/i.test(deposit) ? await client.from(walletMode()+'_wallet_deposits').select('provider_transaction_reference').eq('id',deposit).maybeSingle() : null
  return <>
    <DashboardHeading title="Account centre" description="Invite customers, apply to sell on Syponex or contact support." />
    {notice && messages[notice] && <p role="status" className="rounded-xl border p-4">{messages[notice]}</p>}
    <div className="grid gap-4 lg:grid-cols-2">
      <section className={panel}><h2 className="text-xl font-semibold">Referrals</h2>
        {member.data ? <InviteLink code={member.data.code}/> : <p>Your referral code could not be loaded.</p>}
        <p>Verified signups · {count.error ? 'Unavailable' : count.data}</p>{terms.data && <p className="text-sm">Planned referral credit · ₦{terms.data.reward} after ₦{terms.data.threshold.toLocaleString()} in eligible purchases. Rewards are awaiting launch.</p>}</section>
      <form action={submitMemberRequest} className={panel}>
        <h2 className="text-xl font-semibold">New request</h2><input type="hidden" name="id" value={randomUUID()} />
        <label className="grid gap-1">Request type<select name="category" className="rounded-lg border bg-card p-2"><option>Support</option><option disabled={needsActivation} value="Agent">Agent application</option><option disabled={needsActivation} value="Merchant">Merchant application</option></select></label>
        {needsActivation && <p className="text-sm"><Link className="font-semibold text-primary" href="/complete-profile">Activate your wallet</Link> to apply for an agent or merchant account.</p>}
        <label className="grid gap-1">Details<textarea defaultValue={receipt?.data ? "Deposit reference "+receipt.data.provider_transaction_reference+" · " : typeof order==="string" && /^[0-9a-f]{44}$/.test(order) ? "Airtime reference "+order+" · " : undefined} name="details" required minLength={5} maxLength={1500} className="rounded-lg border p-3" placeholder="For support, include your transaction reference. For an application, describe your business." /></label>
        {terms.data && <p className="text-sm">One-time upgrade fees after launch · Agent ₦{terms.data.agent_fee.toLocaleString()} · Merchant ₦{terms.data.merchant_fee.toLocaleString()}. Applying is free. Approval records your application decision; billing and selling benefits await activation.</p>}
        <small>Keep passwords, BVN and NIN out of this form.</small>
        <button className="w-fit rounded-lg bg-primary px-4 py-2 text-primary-foreground">Submit request</button>
      </form>
    </div>
    <section className={panel}><h2 className="text-xl font-semibold">Your recent requests</h2>
      {requests.error ? <p>Request history could not be loaded.</p> : !requests.data?.length ? <p>You have no requests yet.</p> : requests.data.map(r=><article key={r.id} className="grid gap-2 border-t py-4">
        <h3 className="font-semibold">{r.category} · {r.status}</h3><p>{r.details}</p>{r.category!=='Support' && <p>Quoted upgrade fee · ₦{r.quoted_fee}</p>}{r.response && <p className="rounded-lg bg-muted p-3">Staff reply · {r.response}</p>}
        <small className="text-muted-foreground">Reference · {r.id}</small>
      </article>)}</section>
  </>
}
