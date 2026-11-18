import AppShell from '@/components/layout/AppShell'
import HeaderSearch from '@/components/layout/HeaderSearch'

export default function RelatoriosLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell headerStart={<HeaderSearch />}>
      {children}
    </AppShell>
  )
}
