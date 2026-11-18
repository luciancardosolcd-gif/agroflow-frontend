'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Cookies from 'js-cookie'
import { Fuel } from 'lucide-react'
import AbastecimentosTab from '@/components/diesel/AbastecimentosTab'
import TanquesTab from '@/components/diesel/TanquesTab'
import EntradasTab from '@/components/diesel/EntradasTab'
import SemPermissao from '@/components/ui/SemPermissao'

export default function DieselPage() {
  const router = useRouter()
  const [autorizado, setAutorizado] = useState<boolean | null>(null)
  const [aba, setAba] = useState<'abastecimentos' | 'tanques' | 'entradas'>('abastecimentos')

  useEffect(() => {
    const u = Cookies.get('user')
    if (!u) { router.push('/login'); return }
    const user = JSON.parse(u)
    if (user.perfil === 'admin') { setAutorizado(true); return }
    const perm = user.permissoes || {}
    setAutorizado(perm?.diesel?.ver === true)
  }, [])

  if (autorizado === null) return null
  if (!autorizado) return <SemPermissao />

  const abas = [
    { key: 'abastecimentos', label: 'Abastecimentos' },
    { key: 'tanques', label: 'Tanques' },
    { key: 'entradas', label: 'Entradas' },
  ] as const

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink flex items-center gap-3">
          <Fuel className="w-7 h-7 text-yellow-400" />
          Diesel
        </h1>
        <p className="text-ink-dim mt-1">Controle de abastecimento, tanques e consumo das máquinas</p>
      </div>

      <div className="flex gap-2 border-b border-line">
        {abas.map(a => (
          <button key={a.key} onClick={() => setAba(a.key)}
            className={`px-5 py-2.5 text-sm font-semibold uppercase tracking-wide transition-colors border-b-2 -mb-px ${aba === a.key ? 'border-brand text-ink' : 'border-transparent text-ink-dim hover:text-ink'}`}>
            {a.label}
          </button>
        ))}
      </div>

      {aba === 'abastecimentos' && <AbastecimentosTab />}
      {aba === 'tanques' && <TanquesTab />}
      {aba === 'entradas' && <EntradasTab />}
    </div>
  )
}
