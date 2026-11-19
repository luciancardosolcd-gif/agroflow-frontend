'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Cookies from 'js-cookie'
import ThemeToggle from '@/components/layout/ThemeToggle'
import { Shield, LogOut } from 'lucide-react'

export default function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const [user, setUser] = useState<{ nome?: string; email?: string } | null>(null)
  const [ok, setOk] = useState<boolean | null>(null)

  useEffect(() => {
    const token = Cookies.get('accessToken')
    if (!token) { router.replace('/login'); return }
    const u = Cookies.get('user')
    const parsed = u ? JSON.parse(u) : null
    if (!parsed) { router.replace('/login'); return }
    if (!parsed.isSuperAdmin) { router.replace('/dashboard'); return }
    setUser(parsed)
    setOk(true)
  }, [])

  const logout = () => {
    Cookies.remove('accessToken')
    Cookies.remove('user')
    router.push('/login')
  }

  if (ok === null) return null

  return (
    <div style={{ minHeight: '100vh', backgroundColor: 'var(--canvas)' }}>
      <header style={{
        height: 'var(--header-height)',
        backgroundColor: 'var(--surface)',
        borderBottom: '1px solid var(--line)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0 20px', position: 'sticky', top: 0, zIndex: 10,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 30, height: 30, borderRadius: 7,
            backgroundColor: 'var(--brand-subtle)', border: '1px solid var(--brand-border)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--brand)',
          }}>
            <Shield size={16} />
          </div>
          <div>
            <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--ink)', lineHeight: 1.2 }}>Painel da Plataforma</div>
            <div style={{ fontSize: 11, color: 'var(--ink-dim)' }}>AgroFlow · Super Admin</div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <ThemeToggle />
          {user && (
            <span style={{ fontSize: 13, color: 'var(--ink-soft)', margin: '0 6px 0 4px' }}>
              {user.nome || user.email}
            </span>
          )}
          <button className="btn-icon btn-icon-danger" title="Sair" onClick={logout}>
            <LogOut size={14} />
          </button>
        </div>
      </header>
      <main style={{ padding: 24, maxWidth: 1080, margin: '0 auto' }}>
        {children}
      </main>
    </div>
  )
}
