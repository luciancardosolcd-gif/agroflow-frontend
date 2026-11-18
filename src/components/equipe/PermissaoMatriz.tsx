'use client'
import { MODULOS, ACOES, acoesDoModulo, Permissoes } from '@/lib/permissoes'

interface Props {
  permissoes: Permissoes
  onChange?: (p: Permissoes) => void
  readOnly?: boolean
}

export default function PermissaoMatriz({ permissoes, onChange, readOnly = false }: Props) {
  const toggle = (modulo: string, acao: string) => {
    if (readOnly || !onChange) return
    onChange({
      ...permissoes,
      [modulo]: { ...permissoes[modulo], [acao]: !permissoes[modulo]?.[acao] },
    })
  }

  const toggleModulo = (modulo: string) => {
    if (readOnly || !onChange) return
    const acs = acoesDoModulo(modulo)
    const tudoAtivo = acs.every(a => permissoes[modulo]?.[a])
    onChange({
      ...permissoes,
      [modulo]: acs.reduce((acc, a) => ({ ...acc, [a]: !tudoAtivo }), {} as Record<string, boolean>),
    })
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-5 gap-2 mb-2 px-1">
        <div className="text-ink-dim text-xs font-medium">Módulo</div>
        {ACOES.map(a => (
          <div key={a} className="text-ink-dim text-xs font-medium text-center capitalize">{a}</div>
        ))}
      </div>
      {MODULOS.map(m => {
        const valido = acoesDoModulo(m.key)
        return (
          <div key={m.key} className="bg-fill rounded-xl p-3 border border-line">
            <div className="grid grid-cols-5 gap-2 items-center">
              <button
                onClick={() => toggleModulo(m.key)}
                disabled={readOnly}
                className={`text-ink text-sm font-medium text-left transition-colors ${readOnly ? 'cursor-default' : 'hover:text-brand'}`}
              >
                {m.label}
              </button>
              {ACOES.map(a => (
                <div key={a} className="flex justify-center">
                  {!valido.includes(a) ? (
                    <div className="w-6 h-6" />
                  ) : (
                    <button
                      onClick={() => toggle(m.key, a)}
                      disabled={readOnly}
                      className={`w-6 h-6 rounded-md border-2 flex items-center justify-center transition-all ${
                        permissoes[m.key]?.[a]
                          ? 'bg-brand border-brand'
                          : 'bg-transparent border-line'
                      } ${readOnly ? 'opacity-70 cursor-default' : ''}`}
                    >
                      {permissoes[m.key]?.[a] && (
                        <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                        </svg>
                      )}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}
