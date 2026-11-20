'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import AppShell from '@/components/layout/AppShell'
import { MapPin, Sprout, Tractor, Leaf, Map, ClipboardList } from 'lucide-react'

const SUB_ITEMS = [
  { href: '/produtor',                   label: 'Painel Produtor',     icon: Tractor,       exact: true  },
  { href: '/produtor/propriedades',      label: 'Propriedades',        icon: MapPin,        exact: false },
  { href: '/produtor/safras',            label: 'Safras & Custos',     icon: Sprout,        exact: false },
  { href: '/produtor/atividades',        label: 'Atividades',          icon: ClipboardList, exact: false },
  { href: '/produtor/cotacoes-insumos',  label: 'Cotações de Insumos', icon: Leaf,          exact: false },
  { href: '/produtor/mapas',             label: 'Mapas & Talhões',     icon: Map,           exact: false },
]

function ProdutorSubNav() {
  const pathname = usePathname()
  return (
    <nav style={{ padding: '8px 6px' }}>
      <div style={{
        fontSize: 10,
        fontWeight: 600,
        color: 'var(--ink-dim)',
        letterSpacing: '.06em',
        textTransform: 'uppercase',
        padding: '6px 8px 4px',
      }}>
        Produtor
      </div>
      {SUB_ITEMS.map(({ href, label, icon: Icon, exact }) => {
        const active = exact ? pathname === href : pathname.startsWith(href)
        return (
          <Link
            key={href}
            href={href}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 7,
              padding: '6px 8px',
              borderRadius: 6,
              fontSize: 12,
              fontWeight: active ? 500 : 400,
              color: active ? 'var(--brand)' : 'var(--ink-dim)',
              backgroundColor: active ? 'var(--brand-subtle)' : 'transparent',
              textDecoration: 'none',
              transition: 'background-color 100ms, color 100ms',
              marginBottom: 1,
            }}
            onMouseEnter={e => {
              if (!active) {
                const el = e.currentTarget as HTMLAnchorElement
                el.style.backgroundColor = 'var(--fill)'
                el.style.color = 'var(--ink-soft)'
              }
            }}
            onMouseLeave={e => {
              if (!active) {
                const el = e.currentTarget as HTMLAnchorElement
                el.style.backgroundColor = 'transparent'
                el.style.color = 'var(--ink-dim)'
              }
            }}
          >
            <Icon size={13} />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {label}
            </span>
          </Link>
        )
      })}
    </nav>
  )
}

export default function ProdutorLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell subSidebar={<ProdutorSubNav />}>
      {children}
    </AppShell>
  )
}
