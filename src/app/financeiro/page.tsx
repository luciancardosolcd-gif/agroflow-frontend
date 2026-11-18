'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Cookies from 'js-cookie'
import { TrendingUp, TrendingDown, Wallet, BarChart2, ChevronDown } from 'lucide-react'
import CrudPage from '@/components/ui/CrudPage'
import SemPermissao from '@/components/ui/SemPermissao'
import { useDashboardFinanceiro, PeriodoFiltro } from './useDashboardFinanceiro'
import FinanceiroTabs from '@/components/FinanceiroTabs'
import { usePropriedade } from '@/contexts/PropriedadeContext'

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value)

type KpiCardProps = { title: string; value: string; icon: React.ReactNode; accent: string; sub?: string }
function KpiCard({ title, value, icon, accent, sub }: KpiCardProps) {
  return (
    <div className="card" style={{ padding: '14px 16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
        <span style={{ fontSize: 11, fontWeight: 500, color: 'var(--ink-dim)' }}>{title}</span>
        <div style={{
          width: 28, height: 28,
          backgroundColor: 'var(--fill)',
          border: '1px solid var(--line)',
          borderRadius: 6,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: accent,
        }}>
          {icon}
        </div>
      </div>
      <p style={{ fontSize: 16, fontWeight: 700, color: 'var(--ink)', lineHeight: 1.2 }}>{value}</p>
      {sub && <p style={{ fontSize: 10, color: 'var(--ink-dim)', marginTop: 2 }}>{sub}</p>}
    </div>
  )
}

const fields = [
  { key: 'descricao',      label: 'Descrição',      required: true },
  { key: 'valor',          label: 'Valor',           type: 'number' },
  { key: 'tipo',           label: 'Tipo',            type: 'select', options: ['RECEITA', 'DESPESA'] },
  { key: 'data',           label: 'Data',            type: 'date' },
  { key: 'status',         label: 'Status',          type: 'select', options: ['pendente', 'pago', 'Em Aberto'] },
  { key: 'dataVencimento', label: 'Data Vencimento', type: 'date' },
  { key: 'observacao',     label: 'Observação' },
]

export default function FinanceiroPage() {
  const router = useRouter()
  const [autorizado, setAutorizado] = useState<boolean | null>(null)
  const [tabsAbertas, setTabsAbertas] = useState(false)

  const {
    propriedades, safrasFiltradas,
    propriedadeId, setPropriedadeId,
    safraId, setSafraId,
    periodo: periodoCtx, setPeriodo: setPeriodoCtx,
  } = usePropriedade()
  const periodo    = (periodoCtx || 'ANO_ATUAL') as PeriodoFiltro
  const setPeriodo = (v: PeriodoFiltro) => setPeriodoCtx(v)

  const { data, loading, error } = useDashboardFinanceiro(periodo, propriedadeId, safraId)
  const resumo      = data?.resumo
  const lancamentos = data?.lancamentosRecentes ?? []

  useEffect(() => {
    const u = Cookies.get('user')
    if (u) {
      const parsed = JSON.parse(u)
      const isAdmin = parsed.perfil === 'admin'
      const perm    = parsed.permissoes || {}
      setAutorizado(isAdmin || perm?.financeiro?.ver === true ? true : false)
    }
  }, [])

  if (autorizado === null) return null
  if (!autorizado)         return <SemPermissao />

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

      {error && <div className="alert-error">{error}</div>}

      {/* KPI cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10 }}>
        <KpiCard
          title="Receitas"
          value={loading ? '...' : formatCurrency(resumo?.totalReceitas ?? 0)}
          icon={<TrendingUp size={14} />}
          accent="var(--status-green)"
        />
        <KpiCard
          title="Despesas"
          value={loading ? '...' : formatCurrency(resumo?.totalDespesas ?? 0)}
          icon={<TrendingDown size={14} />}
          accent="var(--status-red)"
        />
        <KpiCard
          title="Saldo"
          value={loading ? '...' : formatCurrency(resumo?.saldo ?? 0)}
          icon={<Wallet size={14} />}
          accent={(resumo?.saldo ?? 0) >= 0 ? 'var(--status-blue)' : 'var(--status-red)'}
        />
        <KpiCard
          title="Margem de lucro"
          value={loading ? '...' : `${resumo?.margemLucro ?? 0}%`}
          icon={<BarChart2 size={14} />}
          accent="var(--status-purple)"
          sub="Margem de lucro"
        />
      </div>

      {/* Contas a Pagar / Receber accordion */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <button
          onClick={() => setTabsAbertas(prev => !prev)}
          style={{
            width: '100%',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '12px 16px',
            background: 'transparent',
            border: 'none',
            cursor: 'pointer',
            fontSize: 13,
            fontWeight: 500,
            color: 'var(--ink)',
          }}
        >
          <span>Contas a Pagar / Contas a Receber</span>
          <ChevronDown
            size={15}
            style={{
              color: 'var(--ink-dim)',
              transform: tabsAbertas ? 'rotate(180deg)' : 'none',
              transition: 'transform 200ms',
            }}
          />
        </button>
        {tabsAbertas && (
          <div style={{ padding: '0 16px 16px', borderTop: '1px solid var(--line)' }}>
            <FinanceiroTabs lancamentos={lancamentos} loading={loading} />
          </div>
        )}
      </div>

      {/* Lista completa */}
      <CrudPage
        key={`${propriedadeId || 'all'}-${safraId || 'all'}`}
        title="Lançamentos"
        endpoint="/financeiro"
        fields={fields}
        fazendaId={propriedadeId || ''}
        safraId={safraId || undefined}
      />

    </div>
  )
}
