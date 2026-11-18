import AppShell from '@/components/layout/AppShell'
import HeaderSearch from '@/components/layout/HeaderSearch'

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell headerStart={<HeaderSearch showSafra={false} />}>
      {children}
    </AppShell>
  )
}
