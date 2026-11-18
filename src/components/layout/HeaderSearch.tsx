'use client'
import { Search } from 'lucide-react'
import SafraSeletor from '@/components/SafraSeletor'

interface HeaderSearchProps {
  showSafra?: boolean
  placeholder?: string
}

export default function HeaderSearch({ showSafra = true, placeholder = 'Buscar...' }: HeaderSearchProps) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, maxWidth: 480 }}>
      <div className="search-bar" style={{ maxWidth: 260 }}>
        <Search size={13} style={{ color: 'var(--ink-dim)', flexShrink: 0 }} />
        <input placeholder={placeholder} />
      </div>
      {showSafra && <SafraSeletor />}
    </div>
  )
}
