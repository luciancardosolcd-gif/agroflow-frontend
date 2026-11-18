'use client'
import { useEffect, useState } from 'react'
import api from '@/lib/api'
import { Plus, Trash2, Edit, Eye, Copy, X, Shield, RefreshCw } from 'lucide-react'
import PermissaoMatriz from './PermissaoMatriz'
import { normalizarPermissoes, defaultPermissoes, Permissoes } from '@/lib/permissoes'
import { mensagemErro } from '@/lib/erros'

interface Perfil {
  id: string
  nome: string
  descricao?: string
  tipo: string
  status: string
  permissoes: Permissoes
}

type Modo = 'novo' | 'editar' | 'visualizar' | 'copiar'

export default function PerfisTab() {
  const [perfis, setPerfis] = useState<Perfil[]>([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [modo, setModo] = useState<Modo>('novo')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [perfilPadrao, setPerfilPadrao] = useState(false)
  const [form, setForm] = useState<{ nome: string; descricao: string }>({ nome: '', descricao: '' })
  const [permissoes, setPermissoes] = useState<Permissoes>(defaultPermissoes())
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const load = async () => {
    setLoading(true)
    try {
      const { data } = await api.get('/perfis')
      setPerfis(Array.isArray(data) ? data : [])
    } catch { setPerfis([]) }
    finally { setLoading(false) }
  }

  useEffect(() => { load() }, [])

  const readOnly = modo === 'visualizar'

  const openNovo = () => {
    setModo('novo'); setEditingId(null); setPerfilPadrao(false)
    setForm({ nome: '', descricao: '' })
    setPermissoes(defaultPermissoes())
    setError(''); setShowModal(true)
  }

  const openDetalhe = (p: Perfil, m: Modo) => {
    setModo(m)
    setEditingId(m === 'editar' ? p.id : null)
    setPerfilPadrao(p.tipo === 'padrao')
    setForm({
      nome: m === 'copiar' ? `Cópia de ${p.nome}` : p.nome,
      descricao: p.descricao || '',
    })
    setPermissoes(normalizarPermissoes(p.permissoes))
    setError(''); setShowModal(true)
  }

  const handleSave = async () => {
    if (!form.nome.trim()) { setError('Informe o nome do perfil'); return }
    setSaving(true); setError('')
    try {
      const payload = { nome: form.nome, descricao: form.descricao, permissoes }
      if (modo === 'editar' && editingId) {
        await api.put(`/perfis/${editingId}`, payload)
      } else {
        await api.post('/perfis', payload)
      }
      setShowModal(false)
      load()
    } catch (e: unknown) {
      const err = e as { response?: { data?: { message?: string } } }
      setError(err.response?.data?.message || 'Erro ao salvar perfil')
    } finally { setSaving(false) }
  }

  const handleDelete = async (p: Perfil) => {
    if (!confirm(`Excluir o perfil "${p.nome}"?`)) return
    try { await api.delete(`/perfis/${p.id}`); load() } catch (e) { alert(mensagemErro(e)) }
  }

  const tituloModal =
    modo === 'novo' ? 'Novo perfil de acesso'
    : modo === 'editar' ? 'Editar perfil de acesso'
    : modo === 'copiar' ? 'Copiar perfil de acesso'
    : 'Visualizar perfil de acesso'

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-ink">Perfis de acesso da propriedade</h2>
          <p className="text-ink-dim text-sm">{perfis.length} {perfis.length !== 1 ? 'perfis' : 'perfil'}</p>
        </div>
        <div className="flex gap-3">
          <button onClick={load} className="btn-icon"><RefreshCw className="w-4 h-4" /></button>
          <button onClick={openNovo} className="btn-primary">
            <Plus className="w-4 h-4" /> Novo perfil
          </button>
        </div>
      </div>

      <div className="card overflow-hidden">
        {loading ? (
          <div className="loading-center"><div className="spinner" /></div>
        ) : perfis.length === 0 ? (
          <div className="empty-state">
            <Shield className="w-10 h-10 text-ink-dim opacity-40" />
            <p className="empty-state-text">Nenhum perfil cadastrado</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Status</th>
                  <th>Perfil</th>
                  <th>Descrição</th>
                  <th>Tipo</th>
                  <th className="text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {perfis.map((p) => {
                  const padrao = p.tipo === 'padrao'
                  return (
                    <tr key={p.id}>
                      <td>
                        <span className={`badge ${p.status === 'ativo' ? 'badge-green' : 'badge-neutral'}`}>
                          {p.status === 'ativo' ? 'Ativo' : 'Inativo'}
                        </span>
                      </td>
                      <td className="font-medium text-ink">{p.nome}</td>
                      <td className="text-ink-soft max-w-[200px] truncate">{p.descricao || '—'}</td>
                      <td>
                        <span className={`badge ${padrao ? 'badge-blue' : 'badge-purple'}`}>
                          {padrao ? 'Padrão' : 'Personalizado'}
                        </span>
                      </td>
                      <td>
                        <div className="flex items-center justify-end gap-2">
                          <button onClick={() => openDetalhe(p, 'visualizar')} title="Visualizar" className="btn-icon">
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={() => openDetalhe(p, 'copiar')} title="Copiar" className="btn-icon">
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          {!padrao && (
                            <>
                              <button onClick={() => openDetalhe(p, 'editar')} title="Editar" className="btn-icon">
                                <Edit className="w-3.5 h-3.5" />
                              </button>
                              <button onClick={() => handleDelete(p)} title="Excluir" className="btn-icon-danger">
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <div className="modal-backdrop">
          <div className="modal-panel max-w-2xl max-h-[90vh] flex flex-col">
            <div className="modal-header">
              <h2 className="text-lg font-semibold text-ink">{tituloModal}</h2>
              <button onClick={() => setShowModal(false)} className="btn-icon"><X className="w-4 h-4" /></button>
            </div>

            <div className="modal-body overflow-y-auto space-y-4">
              {error && <div className="alert-error">{error}</div>}
              {readOnly && (
                <div className="bg-fill border border-line rounded-lg px-4 py-2.5 text-xs text-ink-soft">
                  {perfilPadrao
                    ? 'Perfil padrão do sistema — somente leitura. Use "Copiar" para criar um personalizado a partir dele.'
                    : 'Modo visualização — somente leitura. Use "Editar" para alterar este perfil.'}
                </div>
              )}

              <div>
                <label className="label">Nome *</label>
                <input value={form.nome} onChange={e => { setForm({ ...form, nome: e.target.value }); if (error) setError('') }} disabled={readOnly}
                  className="input disabled:opacity-60" placeholder="Ex: Supervisor de Campo" />
              </div>
              <div>
                <label className="label">Descrição</label>
                <textarea value={form.descricao} onChange={e => setForm({ ...form, descricao: e.target.value })} disabled={readOnly}
                  rows={2}
                  className="input disabled:opacity-60 resize-none"
                  placeholder="Para que serve este perfil..." />
              </div>

              <div>
                <label className="label mb-3">Funcionalidades do perfil</label>
                <PermissaoMatriz permissoes={permissoes} onChange={setPermissoes} readOnly={readOnly} />
              </div>
            </div>

            <div className="modal-footer">
              <button onClick={() => setShowModal(false)} className="btn-secondary flex-1 justify-center">
                {readOnly ? 'Fechar' : 'Cancelar'}
              </button>
              {!readOnly && (
                <button onClick={handleSave} disabled={saving} className="btn-primary flex-1 justify-center">
                  {saving ? <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : 'Salvar'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
