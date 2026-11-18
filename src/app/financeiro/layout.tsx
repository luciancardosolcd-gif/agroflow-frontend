'use client'
import AppShell from '@/components/layout/AppShell'
import { MapPin, Sprout, ChevronDown } from 'lucide-react'
import { usePropriedade } from '@/contexts/PropriedadeContext'

const PERIODOS = [
  { value: 'MES_ATUAL',    label: 'Mês Atual'    },
  { value: 'MES_ANTERIOR', label: 'Mês Anterior' },
  { value: 'TRIMESTRE',    label: 'Trimestre'    },
  { value: 'ANO_ATUAL',    label: 'Ano Atual'    },
]

function FinanceiroFilters() {
  const {
    propriedades, safrasFiltradas,
    propriedadeId, setPropriedadeId,
    safraId, setSafraId,
    periodo, setPeriodo,
  } = usePropriedade()

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
      {propriedades.length > 0 && (
        <div style={selectWrap}>
          <MapPin size={13} style={{ color: 'var(--ink-dim)', flexShrink: 0 }} />
          <select
            value={propriedadeId}
            onChange={e => setPropriedadeId(e.target.value)}
            style={selectStyle}
          >
            <option value="">Todas propriedades</option>
            {propriedades.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}
          </select>
          <ChevronDown size={11} style={{ color: 'var(--ink-dim)', flexShrink: 0, pointerEvents: 'none' }} />
        </div>
      )}
      {safrasFiltradas.length > 0 && (
        <div style={selectWrap}>
          <Sprout size={13} style={{ color: 'var(--ink-dim)', flexShrink: 0 }} />
          <select
            value={safraId}
            onChange={e => setSafraId(e.target.value)}
            style={selectStyle}
          >
            <option value="">Todas safras</option>
            {safrasFiltradas.map(s => <option key={s.id} value={s.id}>{s.nome}</option>)}
          </select>
          <ChevronDown size={11} style={{ color: 'var(--ink-dim)', flexShrink: 0, pointerEvents: 'none' }} />
        </div>
      )}
      <div style={selectWrap}>
        <select
          value={periodo}
          onChange={e => setPeriodo(e.target.value)}
          style={selectStyle}
        >
          {PERIODOS.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
        </select>
        <ChevronDown size={11} style={{ color: 'var(--ink-dim)', flexShrink: 0, pointerEvents: 'none' }} />
      </div>
    </div>
  )
}

const selectWrap: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 6,
  height: 32,
  padding: '0 10px',
  backgroundColor: 'var(--fill)',
  border: '1px solid var(--line)',
  borderRadius: 6,
  fontSize: 12,
  color: 'var(--ink-soft)',
}

const selectStyle: React.CSSProperties = {
  background: 'transparent',
  border: 'none',
  outline: 'none',
  fontSize: 12,
  color: 'var(--ink-soft)',
  cursor: 'pointer',
  appearance: 'none',
  WebkitAppearance: 'none',
  maxWidth: 140,
}

export default function FinanceiroLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell headerStart={<FinanceiroFilters />}>
      {children}
    </AppShell>
  )
}
