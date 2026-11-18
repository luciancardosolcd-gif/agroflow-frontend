'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Cookies from 'js-cookie'
import { Users } from 'lucide-react'
import EquipeTab from '@/components/equipe/EquipeTab'
import PerfisTab from '@/components/equipe/PerfisTab'
import SemPermissao from '@/components/ui/SemPermissao'

export default function EquipePage() {
  const router = useRouter()
  const [autorizado, setAutorizado] = useState<boolean | null>(null)
  const [aba, setAba] = useState<'equipe' | 'perfis'>('equipe')

  useEffect(() => {
    const u = Cookies.get('user')
    if (!u) { router.push('/login'); return }
    const user = JSON.parse(u)
    setAutorizado(user.perfil === 'admin')
  }, [])

  if (autorizado === null) return null
  if (!autorizado) return <SemPermissao />

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink flex items-center gap-3">
          <Users className="w-7 h-7 text-pink-400" />
          Equipe
        </h1>
        <p className="text-ink-dim mt-1">Gerencie os colaboradores e os perfis de acesso da propriedade</p>
      </div>

      <div className="flex gap-2 border-b border-line">
        <button onClick={() => setAba('equipe')}
          className={`px-5 py-2.5 text-sm font-semibold uppercase tracking-wide transition-colors border-b-2 -mb-px ${aba === 'equipe' ? 'border-brand text-ink' : 'border-transparent text-ink-dim hover:text-ink'}`}>
          Equipe
        </button>
        <button onClick={() => setAba('perfis')}
          className={`px-5 py-2.5 text-sm font-semibold uppercase tracking-wide transition-colors border-b-2 -mb-px ${aba === 'perfis' ? 'border-brand text-ink' : 'border-transparent text-ink-dim hover:text-ink'}`}>
          Perfis
        </button>
      </div>

      {aba === 'equipe' ? <EquipeTab /> : <PerfisTab />}
    </div>
  )
}
