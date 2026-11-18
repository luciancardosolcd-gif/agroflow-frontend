'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Cookies from 'js-cookie'
import { HardHat } from 'lucide-react'
import CatalogoTab from '@/components/epis/CatalogoTab'
import EntregasTab from '@/components/epis/EntregasTab'
import SemPermissao from '@/components/ui/SemPermissao'

export default function EpisPage() {
  const router = useRouter()
  const [autorizado, setAutorizado] = useState<boolean | null>(null)
  const [aba, setAba] = useState<'catalogo' | 'entregas'>('catalogo')

  useEffect(() => {
    const u = Cookies.get('user')
    if (!u) { router.push('/login'); return }
    const user = JSON.parse(u)
    if (user.perfil === 'admin') { setAutorizado(true); return }
    const perm = user.permissoes || {}
    setAutorizado(perm?.epis?.ver === true)
  }, [])

  if (autorizado === null) return null
  if (!autorizado) return <SemPermissao />

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink flex items-center gap-3">
          <HardHat className="w-7 h-7 text-yellow-400" />
          EPIs
        </h1>
        <p className="text-ink-dim mt-1">Catálogo de equipamentos e controle de entregas aos colaboradores</p>
      </div>

      <div className="flex gap-2 border-b border-line">
        <button onClick={() => setAba('catalogo')}
          className={`px-5 py-2.5 text-sm font-semibold uppercase tracking-wide transition-colors border-b-2 -mb-px ${aba === 'catalogo' ? 'border-brand text-ink' : 'border-transparent text-ink-dim hover:text-ink'}`}>
          Catálogo
        </button>
        <button onClick={() => setAba('entregas')}
          className={`px-5 py-2.5 text-sm font-semibold uppercase tracking-wide transition-colors border-b-2 -mb-px ${aba === 'entregas' ? 'border-brand text-ink' : 'border-transparent text-ink-dim hover:text-ink'}`}>
          Entregas
        </button>
      </div>

      {aba === 'catalogo' ? <CatalogoTab /> : <EntregasTab />}
    </div>
  )
}
