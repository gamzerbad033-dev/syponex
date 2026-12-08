'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { History, Users, LayoutGrid, LogOut, Menu, Settings, ShoppingBag, Wallet, X } from 'lucide-react'
import { BrandLogo } from '@/components/brand/brand-logo'
import { ThemeToggle } from '@/components/layouts/theme-toggle'
import { logout } from '@/lib/auth/actions'
import type { AccountProfile } from '@/lib/auth/profile'
import { cn } from '@/lib/utils'

const nav = [
  { href: '/dashboard', label: 'Overview', icon: LayoutGrid },
  { href: '/dashboard/buy', label: 'Buy services', icon: ShoppingBag },
  { href: '/dashboard/wallet', label: 'Wallet', icon: Wallet },
  { href: '/dashboard/transactions', label: 'Transactions', icon: History },
  { href: '/dashboard/beneficiaries', label: 'Beneficiaries', icon: Users },
  { href: '/dashboard/family', label: 'Family top-ups', icon: Users },
  { href: '/dashboard/account', label: 'Account centre', icon: Users },
  { href: '/dashboard/settings', label: 'Settings', icon: Settings },
]

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname()
  return (
    <ul className="flex flex-col gap-1">
      {nav.map(({ href, label, icon: Icon }) => {
        const active = href === '/dashboard' ? pathname === href : pathname.startsWith(href)
        return (
          <li key={href}>
            <Link
              href={href}
              onClick={onNavigate}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/30',
                active ? 'bg-accent text-accent-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
              )}
            >
              <Icon className="size-4" aria-hidden="true" />
              {label}
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

function UserCard({ profile }: { profile: AccountProfile }) {
  return (
    <div className="flex items-center gap-3 rounded-lg border bg-background p-3">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
        {profile.firstName[0]}
        {profile.lastName[0]}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm font-medium">
          {profile.firstName} {profile.lastName}
        </span>
        <span className="truncate text-xs text-muted-foreground">{profile.email}</span>
      </span>
      <form action={logout}>
        <button type="submit" aria-label="Sign out" className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground">
          <LogOut className="size-4" aria-hidden="true" />
        </button>
      </form>
    </div>
  )
}

export function DashboardShell({ children, profile }: { children: React.ReactNode; profile: AccountProfile }) {
  const [open, setOpen] = useState(false)

  return (
    <div className="flex min-h-svh flex-1">
      <aside className="sticky top-0 hidden h-svh w-64 shrink-0 flex-col gap-8 border-r bg-card p-4 lg:flex">
        <div className="px-2 pt-2">
          <BrandLogo href="/dashboard" />
        </div>
        <nav aria-label="Dashboard" className="flex-1">
          <NavLinks />
        </nav>
        <UserCard profile={profile} />
      </aside>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" aria-label="Close menu" onClick={() => setOpen(false)} className="absolute inset-0 bg-foreground/40" />
          <div className="relative flex h-full w-72 flex-col gap-8 bg-card p-4">
            <div className="flex items-center justify-between px-2 pt-2">
              <BrandLogo href="/dashboard" />
              <button type="button" aria-label="Close menu" onClick={() => setOpen(false)} className="rounded-md p-2 hover:bg-muted">
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>
            <nav aria-label="Dashboard" className="flex-1">
              <NavLinks onNavigate={() => setOpen(false)} />
            </nav>
            <UserCard profile={profile} />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 flex h-16 items-center justify-between gap-4 border-b bg-background/90 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button type="button" aria-label="Open menu" onClick={() => setOpen(true)} className="rounded-md p-2 hover:bg-muted lg:hidden">
              <Menu className="size-5" aria-hidden="true" />
            </button>
            <p className="text-sm text-muted-foreground">
              Good day, <span className="font-medium text-foreground">{profile.firstName}</span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link href="/dashboard/buy" className="hidden h-9 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 sm:inline-flex">
              Buy now
            </Link>
          </div>
        </header>
        <main id="main" className="flex flex-1 flex-col gap-8 px-4 py-8 sm:px-6 lg:px-8">
          
          {children}
        </main>
      </div>
    </div>
  )
}

export function DashboardHeading({ title, description, action }: { title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  )
}
