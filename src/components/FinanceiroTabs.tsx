'use client'
import { useState, useMemo } from 'react'
import { TrendingDown, TrendingUp, CheckCircle, AlertCircle, Calendar } from 'lucide-react'

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value)

interface Lancamento {
  id: string; descricao: string; valor: number; tipo: string
  data: string; dataVencimento?: string; status?: string
}

interface FinanceiroTabsProps {
  lancamentos: Lancamento[]
  loading?: boolean
}

type TabType = 'pagar' | 'receber'

interface SubItem {
  label: string; value: number; count: number
  accent: string; icon: React.ReactNode; prefix: string
}

export default function FinanceiroTabs({ lancamentos = [], loading = false }: FinanceiroTabsProps) {
  const [tab, setTab] = useState<TabType>('pagar')

  const hoje = new Date()
  hoje.setHours(0, 0, 0, 0)

  const sum = (arr: Lancamento[]) => arr.reduce((acc, l) => acc + Number(l.valor), 0)
  const isPago      = (l: Lancamento) => l.status === 'pago' || l.status === 'recebido'
  const isAtrasado  = (l: Lancamento) => {
    if (isPago(l)) return false
    const ref = l.dataVencimento || l.data
    return ref ? new Date(ref) < hoje : false
  }
  const isFuturo    = (l: Lancamento) => {
    if (isPago(l)) return false
    const ref = l.dataVencimento || l.data
    return ref ? new Date(ref) >= hoje : false
  }

  const pagar = useMemo(() => {
    const list = lancamentos.filter(l => l.tipo?.toUpperCase() === 'DESPESA')
    return {
      emAtraso: { value: sum(list.filter(isAtrasado)), count: list.filter(isAtrasado).length },
      pago:     { value: sum(list.filter(isPago)),     count: list.filter(isPago).length },
      futuro:   { value: sum(list.filter(isFuturo)),   count: list.filter(isFuturo).length },
      total:    { value: sum(list),                    count: list.length },
    }
  }, [lancamentos])

  const receber = useMemo(() => {
    const list = lancamentos.filter(l => l.tipo?.toUpperCase() === 'RECEITA')
    return {
      emAtraso: { value: sum(list.filter(isAtrasado)), count: list.filter(isAtrasado).length },
      recebido: { value: sum(list.filter(isPago)),     count: list.filter(isPago).length },
      futuro:   { value: sum(list.filter(isFuturo)),   count: list.filter(isFuturo).length },
      total:    { value: sum(list),                    count: list.length },
    }
  }, [lancamentos])

  const pagarItems: SubItem[] = [
    { label: 'Em atraso', value: pagar.emAtraso.value, count: pagar.emAtraso.count, accent: 'var(--status-red)',    icon: <AlertCircle  size={12} />, prefix: '-' },
    { label: 'Pago',      value: pagar.pago.value,     count: pagar.pago.count,     accent: 'var(--status-green)',  icon: <CheckCircle  size={12} />, prefix: '-' },
    { label: 'Futuro',    value: pagar.futuro.value,   count: pagar.futuro.count,   accent: 'var(--status-blue)',   icon: <Calendar     size={12} />, prefix: '-' },
    { label: 'Total',     value: pagar.total.value,    count: pagar.total.count,    accent: 'var(--ink-soft)',      icon: <TrendingDown size={12} />, prefix: '-' },
  ]

  const receberItems: SubItem[] = [
    { label: 'Em atraso', value: receber.emAtraso.value, count: receber.emAtraso.count, accent: 'var(--status-red)',   icon: <AlertCircle size={12} />, prefix: '+' },
    { label: 'Recebido',  value: receber.recebido.value, count: receber.recebido.count, accent: 'var(--status-green)', icon: <CheckCircle size={12} />, prefix: '+' },
    { label: 'Futuro',    value: receber.futuro.value,   count: receber.futuro.count,   accent: 'var(--status-blue)',  icon: <Calendar    size={12} />, prefix: '+' },
    { label: 'Total',     value: receber.total.value,    count: receber.total.count,    accent: 'var(--ink-soft)',     icon: <TrendingUp  size={12} />, prefix: '+' },
  ]

  const items = tab === 'pagar' ? pagarItems : receberItems

  return (
    <div>
      {/* Tabs */}
      <div style={{ display: 'flex', borderBottom: '1px solid var(--line)', marginBottom: 12, marginTop: 12 }}>
        {([
          { key: 'pagar'   as TabType, label: 'Contas a Pagar',   Icon: TrendingDown },
          { key: 'receber' as TabType, label: 'Contas a Receber', Icon: TrendingUp   },
        ] as const).map(({ key, label, Icon }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            style={{
              position: 'relative',
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '8px 12px',
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
              fontSize: 12,
              fontWeight: 500,
              color: tab === key ? 'var(--ink)' : 'var(--ink-dim)',
              transition: 'color 150ms',
            }}
          >
            <Icon size={13} />
            {label}
            {tab === key && (
              <span style={{
                position: 'absolute', bottom: -1, left: 0, right: 0,
                height: 2, borderRadius: 2,
                backgroundColor: 'var(--brand)',
              }} />
            )}
          </button>
        ))}
      </div>

      {/* Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: 8 }}>
        {items.map(item => (
          <div key={item.label} style={{
            padding: '10px 12px',
            backgroundColor: 'var(--fill)',
            border: '1px solid var(--line)',
            borderRadius: 8,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
              <span style={{ fontSize: 10, color: 'var(--ink-dim)', fontWeight: 500 }}>{item.label}</span>
              <span style={{ color: item.accent }}>{item.icon}</span>
            </div>
            {loading ? (
              <div style={{ height: 16, width: 80, backgroundColor: 'var(--line)', borderRadius: 4 }} />
            ) : (
              <p style={{ fontSize: 13, fontWeight: 700, color: item.accent, lineHeight: 1.2 }}>
                {item.prefix}{formatCurrency(item.value)}
              </p>
            )}
            <p style={{ fontSize: 10, color: 'var(--ink-dim)', marginTop: 2 }}>
              {item.count} lançamento{item.count !== 1 ? 's' : ''}
            </p>
          </div>
        ))}
      </div>
    </div>
  )
}
