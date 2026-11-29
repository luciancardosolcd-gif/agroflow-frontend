'use client'
import { useEffect, useState } from 'react'
import Cookies from 'js-cookie'
import { Tractor } from 'lucide-react'
import SemPermissao from '@/components/ui/SemPermissao'

export default function PainelProdutorPage() {
  const [autorizado, setAutorizado] = useState<boolean | null>(null)

  useEffect(() => {
    const u = Cookies.get('user')
    if (u) {
      const parsed = JSON.parse(u)
      if (parsed.perfil === 'admin') { setAutorizado(true); return }
      const perm = parsed.permissoes || {}
      if (perm?.produtor?.ver === true) { setAutorizado(true) } else { setAutorizado(false) }
    }
  }, [])

  if (autorizado === null) return null
  if (!autorizado) return <SemPermissao />

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl flex items-center gap-3" style={{ color: 'var(--ink)' }}>
          <Tractor className="w-8 h-8" style={{ color: 'var(--status-amber)' }} />
          Painel do Produtor
        </h1>
        <p className="mt-1" style={{ color: 'var(--ink-soft)' }}>Visão consolidada da produção agrícola</p>
      </div>

      <div className="card flex flex-col items-center justify-center gap-3 min-h-[300px]" style={{ padding: 40 }}>
        <Tractor className="w-12 h-12 opacity-30" style={{ color: 'var(--status-amber)' }} />
        <p className="text-sm font-medium" style={{ color: 'var(--ink-dim)' }}>Novas funcionalidades em breve</p>
        <p className="text-xs text-center max-w-xs" style={{ color: 'var(--ink-dim)' }}>
          Este painel está disponível para você adicionar módulos agrícolas personalizados
        </p>
      </div>
    </div>
  )
}
