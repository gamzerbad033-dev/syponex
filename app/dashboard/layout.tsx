import type { Metadata } from 'next'
import { registeredProfile } from '@/lib/auth/profile'
import { DashboardShell } from '@/components/dashboard/dashboard-shell'

export const metadata: Metadata = {
  title: { default: 'Dashboard', template: '%s | Syponex' },
  robots: { index: false },
}

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const profile = await registeredProfile()
  return <DashboardShell profile={profile}>{children}</DashboardShell>
}
