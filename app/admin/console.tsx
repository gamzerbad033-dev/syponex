import { BarChart3, Cable, LayoutDashboard, ListChecks, PanelsTopLeft, Search, ShieldCheck, Users } from 'lucide-react'
import { BrandLogo } from '@/components/brand/brand-logo'
import { StaffAccess } from './access-form'

const sections = [
  { id: '', label: 'Overview', icon: LayoutDashboard },
  { id: 'members', label: 'Members & referrals', icon: Users },
  { id: 'airtime', label: 'Airtime orders', icon: ListChecks },
  { id: 'reports', label: 'Funding reports', icon: BarChart3 },
  { id: 'rates', label: 'Service catalogue', icon: PanelsTopLeft },
  { id: 'paystack', label: 'Paystack connection', icon: Cable },
]

export function StaffConsole({ view, children }: { view?: string; children: React.ReactNode }) {
  const current = sections.find(section => section.id === view) ?? sections[0]
  return <div className="grid min-h-svh bg-[#f4f6fa] text-[#142638] lg:grid-cols-[235px_minmax(0,1fr)]">
    <aside className="bg-[#0c2533] text-white lg:sticky lg:top-0 lg:flex lg:h-svh lg:flex-col">
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-5 lg:py-7">
        <BrandLogo variant="dark" /><span className="text-xs text-teal-200">Staff</span>
      </div>
      <nav aria-label="Staff navigation" className="flex gap-1 overflow-x-auto p-3 lg:grid lg:gap-2 lg:p-4">
        {sections.map(({id,label,icon:Icon}) => <a key={label} href={id ? '/?view='+id : '/'} aria-current={current.id===id?'page':undefined}
          className={'flex shrink-0 items-center gap-3 whitespace-nowrap rounded-xl px-3 py-3 text-sm font-medium '+(current.id===id?'bg-[#cbf5de] text-[#12362b]':'text-slate-200 hover:bg-white/10')}>
          <Icon size={17} aria-hidden="true" />{label}</a>)}
      </nav>
      <div className="mt-auto hidden items-center gap-2 p-6 text-sm text-teal-100 lg:flex"><ShieldCheck size={17}/>Super admin</div>
    </aside>
    <div className="min-w-0">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b bg-white px-4 py-3 sm:px-8">
        <form action="/" className="flex min-w-0 flex-1 items-center gap-2 rounded-lg bg-slate-100 px-3 sm:max-w-sm">
          <input type="hidden" name="view" value="members"/><Search size={16} aria-hidden="true"/>
          <input name="q" aria-label="Find a member by email or referral code" required maxLength={160} placeholder="Find a member by email or code" className="min-w-0 flex-1 bg-transparent py-2 text-sm"/>
        </form><StaffAccess mode="logout"/>
      </header>
      {children}
    </div>
  </div>
}
