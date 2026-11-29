'use client'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import Cookies from 'js-cookie'
import { useEffect, useState } from 'react'
import {
  Home, Users, DollarSign, FileText, Package,
  UserCheck, Truck, ChevronRight, LogOut, Shield,
  Tractor, MapPin, Sprout, BarChart2, HardHat, Fuel, FolderOpen, Cog, ClipboardList, Wheat
} from 'lucide-react'

const SUPER_ADMINS = ['luciancardoso@agroflow.com', 'admin01@agroflow.com']

type NavChild = { href: string; label: string; icon: React.ElementType }
type NavItem = {
  href: string; label: string; icon: React.ElementType
  perfis: string[]; modulo: string | null
  superAdminOnly?: boolean
  children?: NavChild[]
}
type NavGroup = { label: string; items: NavItem[] }

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Principal',
    items: [
      { href: '/dashboard',  label: 'Início',      icon: Home,      perfis: ['admin','gestor','operador','agronomo','visitante','produtor'], modulo: null },
      { href: '/clientes',   label: 'Clientes',    icon: UserCheck, perfis: ['admin','gestor','operador','agronomo','visitante'], modulo: 'clientes' },
      { href: '/financeiro', label: 'Financeiro',  icon: DollarSign,perfis: ['admin','gestor','operador','agronomo','visitante'], modulo: 'financeiro' },
      { href: '/contratos',  label: 'Contratos',   icon: FileText,  perfis: ['admin','gestor','operador','agronomo','visitante'], modulo: 'contratos' },
    ],
  },
  {
    label: 'Operações',
    items: [
      { href: '/estoque',      label: 'Estq. Insumos', icon: Package,    perfis: ['admin','gestor','operador','agronomo','visitante'], modulo: 'estoque' },
      { href: '/producao',     label: 'Estq. Produção',icon: Wheat,      perfis: ['admin','gestor','operador','agronomo','visitante'], modulo: 'estoque' },
      { href: '/fornecedores', label: 'Fornecedores',  icon: Truck,      perfis: ['admin','gestor','operador','agronomo','visitante'], modulo: 'fornecedores' },
      { href: '/patrimonio',   label: 'Patrimônio',    icon: Cog,        perfis: ['admin','gestor','operador','agronomo','visitante'], modulo: 'maquinarios' },
      { href: '/epis',         label: 'EPIs',           icon: HardHat,    perfis: ['admin','gestor','operador','agronomo','visitante'], modulo: 'epis' },
      { href: '/diesel',       label: 'Diesel',         icon: Fuel,       perfis: ['admin','gestor','operador','agronomo','visitante'], modulo: 'diesel' },
      { href: '/documentos',   label: 'Documentos',     icon: FolderOpen, perfis: ['admin','gestor','operador','agronomo','visitante'], modulo: 'documentos' },
    ],
  },
  {
    label: 'Análise',
    items: [
      { href: '/produtor',   label: 'Painel Produtor', icon: Tractor,  perfis: ['admin','produtor','agronomo','visitante'], modulo: 'produtor',
        children: [
          { href: '/produtor/propriedades', label: 'Propriedades',    icon: MapPin },
          { href: '/produtor/safras',       label: 'Safras & Custos', icon: Sprout },
          { href: '/produtor/atividades',   label: 'Atividades',      icon: ClipboardList },
        ]
      },
      { href: '/relatorios', label: 'Relatórios',      icon: BarChart2, perfis: ['admin','gestor','operador','agronomo','visitante'], modulo: 'relatorios' },
    ],
  },
  {
    label: 'Administração',
    items: [
      { href: '/users', label: 'Equipe',       icon: Users,  perfis: ['admin'], modulo: null },
      { href: '/admin', label: 'Admin Panel',  icon: Shield, perfis: ['admin'], modulo: null, superAdminOnly: true },
    ],
  },
]

export default function Sidebar() {
  const pathname = usePathname()
  const router   = useRouter()
  const [perfil,     setPerfil]     = useState('')
  const [nome,       setNome]       = useState('')
  const [email,      setEmail]      = useState('')
  const [permissoes, setPermissoes] = useState<Record<string, any>>({})

  useEffect(() => {
    const u = Cookies.get('user')
    if (u) {
      const parsed = JSON.parse(u)
      setPerfil(parsed.perfil)
      setEmail(parsed.email || '')
      setNome(parsed.nome?.split(' ')[0] || '')
      setPermissoes(parsed.permissoes || {})

      const jaTemPermissoes = parsed.permissoes && Object.keys(parsed.permissoes).length > 0
      if (!jaTemPermissoes) {
        const token = Cookies.get('accessToken')
        if (parsed.id && token) {
          fetch(`${process.env.NEXT_PUBLIC_API_URL || 'https://agroflow-backend-production-02124b4b.up.railway.app'}/users/${parsed.id}`, {
            headers: { Authorization: `Bearer ${token}` }
          })
            .then(r => r.json())
            .then(data => {
              if (data.permissoes) {
                setPermissoes(data.permissoes)
                Cookies.set('user', JSON.stringify({ ...parsed, permissoes: data.permissoes }))
              }
            })
            .catch(() => {})
        }
      }
    }
  }, [])

  const handleLogout = () => {
    Cookies.remove('accessToken')
    Cookies.remove('user')
    router.push('/login')
  }

  const isSuperAdmin = SUPER_ADMINS.includes(email)

  const canSee = (item: { perfis: string[]; modulo: string | null; superAdminOnly?: boolean }) => {
    if (!perfil || !item.perfis.includes(perfil)) return false
    if (item.superAdminOnly && !isSuperAdmin) return false
    if (item.modulo && Object.keys(permissoes).length > 0) {
      return permissoes[item.modulo]?.ver === true
    }
    return true
  }

  const isActive = (href: string, exact = false) =>
    exact ? pathname === href : (pathname === href || pathname.startsWith(href + '/'))

  return (
    <aside
      style={{
        width: 'var(--sidebar-width)',
        minHeight: '100vh',
        background: 'var(--sidebar-bg)',
        borderRight: '1px solid var(--sidebar-border)',
        display: 'flex',
        flexDirection: 'column',
        flexShrink: 0,
        position: 'sticky',
        top: 0,
        height: '100vh',
        overflowY: 'auto',
      }}
    >
      {/* Logo */}
      <div style={{
        height: 56,
        display: 'flex',
        alignItems: 'center',
        padding: '0 16px',
        borderBottom: '1px solid var(--sidebar-border)',
        flexShrink: 0,
      }}>
        <LogoMark />
      </div>

      {/* Navigation */}
      <nav style={{ flex: 1, padding: '8px 8px', overflowY: 'auto' }}>
        {NAV_GROUPS.map((group, gi) => {
          const visibleItems = group.items.filter(canSee)
          if (visibleItems.length === 0) return null
          return (
            <div key={group.label} style={{ marginBottom: gi < NAV_GROUPS.length - 1 ? 4 : 0 }}>
              <div style={{
                fontSize: 10,
                fontWeight: 600,
                color: 'var(--ink-dim)',
                letterSpacing: '.06em',
                padding: '8px 8px 4px',
                textTransform: 'uppercase',
              }}>
                {group.label}
              </div>
              {visibleItems.map(item => {
                const active = isActive(item.href, item.href === '/dashboard')
                const childActive = item.children?.some(c => pathname.startsWith(c.href))
                const anyActive = active || childActive

                return (
                  <div key={item.href}>
                    <Link
                      href={item.href}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        padding: '7px 8px',
                        borderRadius: 6,
                        fontSize: 13,
                        fontWeight: anyActive ? 500 : 400,
                        color: anyActive ? 'var(--brand)' : 'var(--ink-soft)',
                        backgroundColor: anyActive ? 'var(--brand-subtle)' : 'transparent',
                        textDecoration: 'none',
                        transition: 'background-color 100ms, color 100ms',
                        marginBottom: 1,
                        position: 'relative',
                      }}
                      onMouseEnter={e => {
                        if (!anyActive) {
                          const el = e.currentTarget as HTMLAnchorElement
                          el.style.backgroundColor = 'var(--sidebar-hover)'
                          el.style.color = 'var(--ink)'
                        }
                      }}
                      onMouseLeave={e => {
                        if (!anyActive) {
                          const el = e.currentTarget as HTMLAnchorElement
                          el.style.backgroundColor = 'transparent'
                          el.style.color = 'var(--ink-soft)'
                        }
                      }}
                    >
                      <item.icon
                        size={15}
                        style={{
                          flexShrink: 0,
                          color: anyActive ? 'var(--brand)' : 'var(--ink-dim)',
                        }}
                      />
                      <span style={{ flex: 1, textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                        {item.label}
                      </span>
                      {item.children && anyActive && (
                        <ChevronRight size={12} style={{ color: 'var(--brand)', opacity: .7 }} />
                      )}
                    </Link>

                    {item.children && anyActive && (
                      <div style={{ marginLeft: 24, marginBottom: 2 }}>
                        {item.children.map(child => {
                          const ca = pathname === child.href || pathname.startsWith(child.href + '/')
                          return (
                            <Link
                              key={child.href}
                              href={child.href}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 7,
                                padding: '5px 8px',
                                borderRadius: 5,
                                fontSize: 12,
                                fontWeight: ca ? 500 : 400,
                                color: ca ? 'var(--brand)' : 'var(--ink-dim)',
                                backgroundColor: ca ? 'var(--brand-subtle)' : 'transparent',
                                textDecoration: 'none',
                                transition: 'background-color 100ms, color 100ms',
                                marginBottom: 1,
                              }}
                              onMouseEnter={e => {
                                if (!ca) {
                                  const el = e.currentTarget as HTMLAnchorElement
                                  el.style.backgroundColor = 'var(--sidebar-hover)'
                                  el.style.color = 'var(--ink-soft)'
                                }
                              }}
                              onMouseLeave={e => {
                                if (!ca) {
                                  const el = e.currentTarget as HTMLAnchorElement
                                  el.style.backgroundColor = 'transparent'
                                  el.style.color = 'var(--ink-dim)'
                                }
                              }}
                            >
                              <child.icon size={12} />
                              {child.label}
                            </Link>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )
        })}
      </nav>

      {/* User + Logout */}
      <div style={{ borderTop: '1px solid var(--sidebar-border)', padding: 8, flexShrink: 0 }}>
        {nome && (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '6px 8px',
            marginBottom: 2,
          }}>
            <div style={{
              width: 28, height: 28,
              backgroundColor: 'var(--brand-subtle)',
              border: '1px solid var(--brand-border)',
              borderRadius: 6,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 12, fontWeight: 600,
              color: 'var(--brand)',
              flexShrink: 0,
            }}>
              {nome[0]?.toUpperCase()}
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {nome}
              </div>
              <div style={{ fontSize: 11, color: 'var(--ink-dim)', textTransform: 'capitalize' }}>
                {perfil}
              </div>
            </div>
          </div>
        )}
        <button
          onClick={handleLogout}
          style={{
            display: 'flex', alignItems: 'center', gap: 8,
            width: '100%', padding: '7px 8px',
            backgroundColor: 'transparent',
            border: 'none',
            borderRadius: 6,
            fontSize: 13,
            fontWeight: 400,
            color: 'var(--ink-dim)',
            cursor: 'pointer',
            transition: 'background-color 100ms, color 100ms',
          }}
          onMouseEnter={e => {
            const el = e.currentTarget as HTMLButtonElement
            el.style.backgroundColor = 'var(--status-red-bg)'
            el.style.color = 'var(--status-red)'
          }}
          onMouseLeave={e => {
            const el = e.currentTarget as HTMLButtonElement
            el.style.backgroundColor = 'transparent'
            el.style.color = 'var(--ink-dim)'
          }}
        >
          <LogOut size={14} />
          Sair
        </button>
      </div>
    </aside>
  )
}

function LogoMark() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 444 162"
      height="28"
      role="img"
      aria-label="AgroFlow"
      style={{ display: 'block' }}
    >
      <defs>
        <linearGradient id="sb-ag" x1="0" y1="86" x2="0" y2="155" gradientUnits="userSpaceOnUse">
          <stop offset="0%"   stopColor="#8ee820"/>
          <stop offset="30%"  stopColor="#34c018"/>
          <stop offset="65%"  stopColor="#169010"/>
          <stop offset="100%" stopColor="#085008"/>
        </linearGradient>
        <linearGradient id="sb-fl" x1="0" y1="86" x2="0" y2="155" gradientUnits="userSpaceOnUse">
          <stop offset="0%"   stopColor="#2050c8"/>
          <stop offset="40%"  stopColor="#0e1e90"/>
          <stop offset="75%"  stopColor="#071268"/>
          <stop offset="100%" stopColor="#040a40"/>
        </linearGradient>
        <linearGradient id="sb-lf" x1="199.5" y1="0" x2="244.5" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0%"   stopColor="#1a6e0e"/>
          <stop offset="46%"  stopColor="#56e022"/>
          <stop offset="55%"  stopColor="#b0ff28"/>
          <stop offset="100%" stopColor="#1e7010"/>
        </linearGradient>
      </defs>
      <g transform="translate(221.48, 2)">
        <path fill="url(#sb-lf)" d="M 1,-1 C -5,0 -20,12 -21,38 C -22,62 -12,84 -4,92 C -1,95 1,96 1,96 C 1,96 3,95 6,92 C 14,84 24,62 23,38 C 22,12 7,0 1,-1 Z"/>
        <path d="M 1,2 Q 0,48 1,93" stroke="rgba(255,255,255,0.90)" strokeWidth="3.0" strokeLinecap="round" fill="none"/>
      </g>
      <path fill="url(#sb-ag)" d="M45.908 143.592H21.804L17.94 155.0H1.472L24.84 90.416H43.056L66.424 155.0H49.772ZM41.86 131.448 33.856 107.804 25.944 131.448Z M107.036 110.932V103.664H122.768V154.908Q122.768 161.992 119.962 167.742Q117.156 173.492 111.406 176.896Q105.656 180.3 97.1 180.3Q85.692 180.3 78.608 174.918Q71.524 169.536 70.512 160.336H86.06Q86.796 163.28 89.556 164.982Q92.316 166.684 96.364 166.684Q101.24 166.684 104.138 163.878Q107.036 161.072 107.036 154.908V147.64Q104.736 151.228 100.688 153.482Q96.64 155.736 91.212 155.736Q84.864 155.736 79.712 152.47Q74.56 149.204 71.57 143.178Q68.58 137.152 68.58 129.24Q68.58 121.328 71.57 115.348Q74.56 109.368 79.712 106.148Q84.864 102.928 91.212 102.928Q96.64 102.928 100.734 105.136Q104.828 107.344 107.036 110.932ZM95.812 116.636Q91.12 116.636 87.854 119.994Q84.588 123.352 84.588 129.24Q84.588 135.128 87.854 138.578Q91.12 142.028 95.812 142.028Q100.504 142.028 103.77 138.624Q107.036 135.22 107.036 129.332Q107.036 123.444 103.77 120.04Q100.504 116.636 95.812 116.636Z M164.208 103.112V119.764H159.884Q153.996 119.764 151.052 122.294Q148.108 124.824 148.108 131.172V155.0H132.376V103.664H148.108V112.22Q150.868 107.988 155.008 105.55Q159.148 103.112 164.208 103.112Z M166.824 129.332Q166.824 121.42 170.32 115.394Q173.816 109.368 179.888 106.148Q185.96 102.928 193.504 102.928Q201.048 102.928 207.12 106.148Q213.192 109.368 216.688 115.394Q220.184 121.42 220.184 129.332Q220.184 137.244 216.642 143.27Q213.1 149.296 206.982 152.516Q200.864 155.736 193.32 155.736Q185.776 155.736 179.75 152.516Q173.724 149.296 170.274 143.316Q166.824 137.336 166.824 129.332ZM204.176 129.332Q204.176 123.168 201.094 119.856Q198.012 116.544 193.504 116.544Q188.904 116.544 185.868 119.81Q182.832 123.076 182.832 129.332Q182.832 135.496 185.822 138.808Q188.812 142.12 193.32 142.12Q197.828 142.12 201.002 138.808Q204.176 135.496 204.176 129.332Z"/>
      <path fill="url(#sb-fl)" d="M273.8 90.416V103.02H247.488V116.636H267.176V128.872H247.488V155.0H231.756V90.416Z M296.012 86.92V155.0H280.28V86.92Z M302.492 129.332Q302.492 121.42 305.988 115.394Q309.484 109.368 315.556 106.148Q321.628 102.928 329.172 102.928Q336.716 102.928 342.788 106.148Q348.86 109.368 352.356 115.394Q355.852 121.42 355.852 129.332Q355.852 137.244 352.31 143.27Q348.768 149.296 342.65 152.516Q336.532 155.736 328.988 155.736Q321.444 155.736 315.418 152.516Q309.392 149.296 305.942 143.316Q302.492 137.336 302.492 129.332ZM339.844 129.332Q339.844 123.168 336.762 119.856Q333.68 116.544 329.172 116.544Q324.572 116.544 321.536 119.81Q318.5 123.076 318.5 129.332Q318.5 135.496 321.49 138.808Q324.48 142.12 328.988 142.12Q333.496 142.12 336.67 138.808Q339.844 135.496 339.844 129.332Z M436.116 103.664 422.224 155.0H404.836L396.74 121.696L388.368 155.0H371.072L357.088 103.664H372.82L380.088 140.372L388.736 103.664H405.388L414.128 140.188L421.304 103.664Z"/>
    </svg>
  )
}
