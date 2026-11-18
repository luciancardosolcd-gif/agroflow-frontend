'use client'
import { ChevronDown, MapPin, Sprout } from 'lucide-react'
import { usePropriedade } from '@/contexts/PropriedadeContext'

const selectWrap: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 6,
  height: 32,
  padding: '0 10px',
  backgroundColor: 'var(--fill)',
  border: '1px solid var(--line)',
  borderRadius: 6,
  transition: 'border-color 120ms',
}

const selectInput: React.CSSProperties = {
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

export default function SafraSeletor() {
  const {
    propriedades, safrasFiltradas,
    propriedadeId, safraId,
    setPropriedadeId, setSafraId,
  } = usePropriedade()

  if (propriedades.length === 0) return null

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <div style={selectWrap}>
        <MapPin size={12} style={{ color: 'var(--ink-dim)', flexShrink: 0 }} />
        <select value={propriedadeId} onChange={e => setPropriedadeId(e.target.value)} style={selectInput}>
          <option value="">Todas propriedades</option>
          {propriedades.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}
        </select>
        <ChevronDown size={11} style={{ color: 'var(--ink-dim)', flexShrink: 0, pointerEvents: 'none' }} />
      </div>

      <div style={selectWrap}>
        <Sprout size={12} style={{ color: 'var(--ink-dim)', flexShrink: 0 }} />
        <select value={safraId} onChange={e => setSafraId(e.target.value)} style={selectInput}>
          <option value="">Todas safras</option>
          {safrasFiltradas.map(s => <option key={s.id} value={s.id}>{s.nome}</option>)}
        </select>
        <ChevronDown size={11} style={{ color: 'var(--ink-dim)', flexShrink: 0, pointerEvents: 'none' }} />
      </div>
    </div>
  )
}
