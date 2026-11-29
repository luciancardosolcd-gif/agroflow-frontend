'use client'
import { useEffect, useState } from 'react'
import Cookies from 'js-cookie'
import api from '@/lib/api'
import {
  Users, UserCheck, Package, FileText,
  TrendingUp, TrendingDown, CloudRain, Thermometer,
  Wind, Droplets, Activity, AlertTriangle, RefreshCw, Leaf, BarChart3,
} from 'lucide-react'

const COMMODITIES = [
  { key: 'soja',      label: 'Soja',      unidade: 'R$/sc 60kg' },
  { key: 'milho',     label: 'Milho',     unidade: 'R$/sc 60kg' },
  { key: 'boi_gordo', label: 'Boi Gordo', unidade: 'R$/@'       },
  { key: 'cafe',      label: 'Café',      unidade: 'R$/sc 60kg' },
  { key: 'algodao',   label: 'Algodão',   unidade: 'R$/arroba'  },
  { key: 'trigo',     label: 'Trigo',     unidade: 'R$/sc 60kg' },
  { key: 'sorgo',     label: 'Sorgo',     unidade: 'R$/sc 60kg' },
]

const gerarCotacoes = () => ({
  soja:      { preco: 125.40 + (Math.random()-0.5)*4,  variacao: (Math.random()-0.5)*3 },
  milho:     { preco: 58.20  + (Math.random()-0.5)*2,  variacao: (Math.random()-0.5)*2 },
  boi_gordo: { preco: 312.50 + (Math.random()-0.5)*8,  variacao: (Math.random()-0.5)*2 },
  cafe:      { preco: 1420.0 + (Math.random()-0.5)*30, variacao: (Math.random()-0.5)*3 },
  algodao:   { preco: 118.30 + (Math.random()-0.5)*4,  variacao: (Math.random()-0.5)*2 },
  trigo:     { preco: 72.80  + (Math.random()-0.5)*3,  variacao: (Math.random()-0.5)*2 },
  sorgo:     { preco: 48.60  + (Math.random()-0.5)*2,  variacao: (Math.random()-0.5)*2 },
})

const gerarClima = () => ({
  temperatura: (22 + Math.random()*8).toFixed(1),
  umidade:     Math.floor(60 + Math.random()*30),
  vento:       (Math.random()*20).toFixed(1),
  chuva:       (Math.random()*10).toFixed(1),
  condicao:    ['Ensolarado','Parcialmente nublado','Nublado','Chuva leve'][Math.floor(Math.random()*4)],
})

export default function DashboardPage() {
  const [perfil,     setPerfil]     = useState('')
  const [permissoes, setPermissoes] = useState<Record<string, any>>({})
  const [stats,      setStats]      = useState({ users: 0, clientes: 0, contratos: 0, estoque: 0 })
  const [cotacoes,   setCotacoes]   = useState<Record<string, { preco: number; variacao: number }>>(gerarCotacoes())
  const [clima,      setClima]      = useState(gerarClima())
  const [loadingCot, setLoadingCot] = useState(false)
  const [ultimaAtt,  setUltimaAtt]  = useState(new Date())

  const temPermissao = (modulo: string | null) => {
    if (!modulo) return perfil === 'admin'
    if (perfil === 'admin') return true
    return permissoes[modulo]?.ver === true
  }

  useEffect(() => {
    const u = Cookies.get('user')
    if (u) {
      const parsed = JSON.parse(u)
      setPerfil(parsed.perfil || '')
      setPermissoes(parsed.permissoes || {})
    }
  }, [])

  useEffect(() => {
    const load = async () => {
      try {
        const [users, clientes, contratos, estoque] = await Promise.allSettled([
          api.get('/users'), api.get('/clientes'), api.get('/contratos'), api.get('/estoque'),
        ])
        setStats({
          users:     users.status     === 'fulfilled' ? users.value.data.length     : 0,
          clientes:  clientes.status  === 'fulfilled' ? clientes.value.data.length  : 0,
          contratos: contratos.status === 'fulfilled' ? contratos.value.data.length : 0,
          estoque:   estoque.status   === 'fulfilled' ? estoque.value.data.length   : 0,
        })
      } catch {}
    }
    load()
  }, [])

  const atualizar = () => {
    setLoadingCot(true)
    setTimeout(() => {
      setCotacoes(gerarCotacoes())
      setClima(gerarClima())
      setUltimaAtt(new Date())
      setLoadingCot(false)
    }, 800)
  }

  const STAT_CARDS = [
    { label: 'Usuários',  value: stats.users,     icon: Users,     modulo: null,        accent: 'var(--status-purple)' },
    { label: 'Clientes',  value: stats.clientes,  icon: UserCheck, modulo: 'clientes',  accent: 'var(--status-blue)'   },
    { label: 'Contratos', value: stats.contratos, icon: FileText,  modulo: 'contratos', accent: 'var(--status-amber)'  },
    { label: 'Estoque',   value: stats.estoque,   icon: Package,   modulo: 'estoque',   accent: 'var(--status-orange)' },
  ]

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

      {/* KPI stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12 }}>
        {STAT_CARDS.filter(s => temPermissao(s.modulo)).map(stat => (
          <div key={stat.label} className="card" style={{ padding: '16px', display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{
              width: 40, height: 40, borderRadius: 10,
              backgroundColor: 'var(--tile-bg)',
              border: '1px solid var(--tile-border)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              flexShrink: 0,
              color: stat.accent,
            }}>
              <stat.icon size={18} />
            </div>
            <div>
              <div className="stat-value">{stat.value}</div>
              <div className="stat-label">{stat.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Commodities */}
      <div className="card" style={{ padding: '16px 16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Activity size={15} style={{ color: 'var(--status-amber)' }} />
            <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink)' }}>CotaçãoFlow</span>
            <span style={{ fontSize: 11, color: 'var(--ink-dim)' }}>Commodities Agrícolas</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 11, color: 'var(--ink-dim)' }}>
              {ultimaAtt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
            </span>
            <button
              onClick={atualizar}
              className="btn-icon"
              style={{ width: 26, height: 26 }}
            >
              <RefreshCw size={12} className={loadingCot ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))', gap: 8 }}>
          {COMMODITIES.map(c => {
            const cot = cotacoes[c.key]
            const subiu = cot.variacao >= 0
            return (
              <div key={c.key} style={{
                borderRadius: 8,
                padding: '10px 10px',
                backgroundColor: 'var(--tile-bg)',
                border: '1px solid var(--tile-border)',
                display: 'flex',
                flexDirection: 'column',
                gap: 3,
              }}>
                <span style={{ fontSize: 10, color: 'var(--ink-dim)', fontWeight: 500 }}>{c.label}</span>
                <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink)' }}>
                  R$ {cot.preco.toFixed(2)}
                </span>
                <div style={{
                  display: 'flex', alignItems: 'center', gap: 3,
                  fontSize: 10, fontWeight: 600,
                  color: subiu ? 'var(--status-green)' : 'var(--status-red)',
                }}>
                  {subiu ? <TrendingUp size={10} /> : <TrendingDown size={10} />}
                  {subiu ? '+' : ''}{cot.variacao.toFixed(2)}%
                </div>
                <span style={{ fontSize: 9, color: 'var(--ink-dim)' }}>{c.unidade}</span>
              </div>
            )
          })}
        </div>
      </div>

      {/* Clima + Monitoramento */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>

        {/* Clima */}
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
            <CloudRain size={15} style={{ color: 'var(--status-blue)' }} />
            <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink)' }}>Registros Climáticos</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {[
              { icon: Thermometer, label: 'Temperatura', value: `${clima.temperatura}°C`, color: 'var(--status-orange)' },
              { icon: Droplets,    label: 'Umidade',     value: `${clima.umidade}%`,       color: 'var(--status-blue)' },
              { icon: Wind,        label: 'Vento',       value: `${clima.vento} km/h`,     color: 'var(--ink-soft)' },
              { icon: CloudRain,   label: 'Chuva',       value: `${clima.chuva} mm`,       color: 'var(--status-blue)' },
            ].map(item => (
              <div key={item.label} style={{
                padding: '10px 12px',
                backgroundColor: 'var(--tile-bg)',
                border: '1px solid var(--tile-border)',
                borderRadius: 8,
                display: 'flex', alignItems: 'center', gap: 10,
              }}>
                <item.icon size={18} style={{ color: item.color, flexShrink: 0 }} />
                <div>
                  <div style={{ fontSize: 10, color: 'var(--ink-dim)' }}>{item.label}</div>
                  <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--ink)', marginTop: 1 }}>{item.value}</div>
                </div>
              </div>
            ))}
          </div>
          <div style={{
            marginTop: 10, padding: '8px 12px',
            backgroundColor: 'var(--tile-bg)',
            border: '1px solid var(--tile-border)',
            borderRadius: 8,
          }}>
            <div style={{ fontSize: 10, color: 'var(--ink-dim)' }}>Condição atual</div>
            <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--ink)', marginTop: 2 }}>{clima.condicao}</div>
          </div>
          <p style={{ fontSize: 11, color: 'var(--ink-dim)', marginTop: 8, textAlign: 'center' }}>
            Integração com estação meteorológica em breve
          </p>
        </div>

        {/* Monitoramento */}
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
            <Activity size={15} style={{ color: 'var(--brand)' }} />
            <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink)' }}>Monitoramento</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {[
              { icon: AlertTriangle, label: 'Pragas e Doenças',            accent: 'var(--status-amber)' },
              { icon: Droplets,      label: 'Irrigação',                    accent: 'var(--status-blue)' },
              { icon: Leaf,          label: 'Desenvolvimento das Culturas', accent: 'var(--status-green)' },
              { icon: BarChart3,     label: 'Produtividade por Talhão',    accent: 'var(--status-purple)' },
            ].map(item => (
              <div key={item.label} style={{
                padding: '10px 12px',
                backgroundColor: 'var(--tile-bg)',
                border: '1px solid var(--tile-border)',
                borderRadius: 8,
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <item.icon size={15} style={{ color: item.accent }} />
                  <span style={{ fontSize: 13, color: 'var(--ink-soft)' }}>{item.label}</span>
                </div>
                <span className="badge-neutral">Em breve</span>
              </div>
            ))}
          </div>
          <p style={{ fontSize: 11, color: 'var(--ink-dim)', marginTop: 10, textAlign: 'center' }}>
            Módulo completo em desenvolvimento
          </p>
        </div>

      </div>
    </div>
  )
}
