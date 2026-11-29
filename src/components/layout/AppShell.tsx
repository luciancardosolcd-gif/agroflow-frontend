'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Cookies from 'js-cookie'
import Sidebar from './Sidebar'
import ThemeToggle from './ThemeToggle'
import { Bell } from 'lucide-react'

interface AppShellProps {
  children: React.ReactNode
  headerStart?: React.ReactNode
  subSidebar?: React.ReactNode
}

export default function AppShell({ children, headerStart, subSidebar }: AppShellProps) {
  const router = useRouter()
  const [user, setUser] = useState<{ nome: string; perfil: string } | null>(null)

  useEffect(() => {
    const token = Cookies.get('accessToken')
    if (!token) { router.push('/login'); return }
    const u = Cookies.get('user')
    if (u) setUser(JSON.parse(u))
  }, [router])

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--page-bg)' }}>
      <Sidebar />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>

        {/* Header */}
        <header className="app-header" style={{
          height: 'var(--header-height)',
          background: 'var(--header-bg)',
          borderBottom: '1px solid var(--header-border)',
          boxShadow: 'var(--header-shadow)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 20px',
          flexShrink: 0,
          gap: 12,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 }}>
            {headerStart}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            <ThemeToggle />

            <button
              className="btn-icon"
              title="Notificações"
              style={{ position: 'relative' }}
            >
              <Bell size={14} />
              <span style={{
                position: 'absolute',
                top: 7, right: 7,
                width: 6, height: 6,
                backgroundColor: 'var(--brand)',
                borderRadius: '50%',
                border: '1.5px solid var(--surface)',
              }} />
            </button>

            {user && (
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                marginLeft: 4,
                paddingLeft: 10,
                borderLeft: '1px solid var(--header-divider)',
              }}>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--header-fg)', lineHeight: 1.3 }}>
                    {user.nome.split(' ')[0]}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--header-fg-dim)', textTransform: 'capitalize' }}>
                    {user.perfil}
                  </div>
                </div>
                <div style={{
                  width: 32, height: 32,
                  backgroundColor: 'var(--brand-subtle)',
                  border: '1px solid var(--brand-border)',
                  borderRadius: 7,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 13, fontWeight: 600,
                  color: 'var(--brand)',
                  flexShrink: 0,
                }}>
                  {user.nome.charAt(0).toUpperCase()}
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Content row */}
        <div style={{ flex: 1, display: 'flex', minHeight: 0 }}>
          {subSidebar && (
            <aside style={{
              width: 200,
              backgroundColor: 'var(--surface)',
              borderRight: '1px solid var(--line)',
              flexShrink: 0,
              overflowY: 'auto',
            }}>
              {subSidebar}
            </aside>
          )}
          <main style={{ flex: 1, padding: 24, overflowY: 'auto', minWidth: 0 }}>
            {children}
          </main>
        </div>

      </div>
    </div>
  )
}
