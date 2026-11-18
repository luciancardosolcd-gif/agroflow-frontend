'use client'
import { useEffect, useState } from 'react'
import api from '@/lib/api'
import { Plus, Trash2, Edit, Search, RefreshCw, X, UserCheck, UserX, Key, Calendar, UserPlus } from 'lucide-react'
import PermissaoMatriz from './PermissaoMatriz'
import { normalizarPermissoes, defaultPermissoes, contarModulosVisiveis, Permissoes } from '@/lib/permissoes'
import { mensagemErro } from '@/lib/erros'

const perfisSistema = ['admin', 'gestor', 'operador', 'agronomo', 'visitante', 'produtor']

const perfilBadge: Record<string, string> = {
  admin:     'badge-red',
  gestor:    'badge-blue',
  operador:  'badge-green',
  agronomo:  'badge-amber',
  visitante: 'badge-neutral',
  produtor:  'badge-orange',
}

interface PerfilAcesso { id: string; nome: string; permissoes: Permissoes; status: string }

export default function EquipeTab() {
  const [items, setItems] = useState<Record<string, any>[]>([])
  const [perfisAcesso, setPerfisAcesso] = useState<PerfilAcesso[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filtroStatus, setFiltroStatus] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing] = useState<Record<string, any> | null>(null)
  const [form, setForm] = useState<Record<string, any>>({})
  const [permissoes, setPermissoes] = useState<Permissoes>(defaultPermissoes())
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [showSenha, setShowSenha] = useState(false)
  const [abaModal, setAbaModal] = useState<'dados' | 'permissoes'>('dados')

  const load = async () => {
    setLoading(true)
    try {
      const [usersRes, perfisRes] = await Promise.all([
        api.get('/users'),
        api.get('/perfis?status=ativo'),
      ])
      setItems(Array.isArray(usersRes.data) ? usersRes.data : [])
      setPerfisAcesso(Array.isArray(perfisRes.data) ? perfisRes.data : [])
    } catch { setItems([]) }
    finally { setLoading(false) }
  }

  useEffect(() => { load() }, [])

  const nomePerfilAcesso = (id?: string) => perfisAcesso.find(p => p.id === id)?.nome

  const openCreate = () => {
    setEditing(null)
    setForm({ perfil: 'operador', status: 'ativo', senha: '', telefone: '', perfilAcessoId: '' })
    setPermissoes(defaultPermissoes())
    setShowSenha(false)
    setAbaModal('dados')
    setError('')
    setShowModal(true)
  }

  const openEdit = (item: Record<string, any>) => {
    setEditing(item)
    setForm({
      nome: item.nome,
      email: item.email,
      telefone: item.telefone || '',
      perfil: item.perfil,
      perfilAcessoId: item.perfilAcessoId || '',
      status: item.status,
      dataExpiracao: item.dataExpiracao ? item.dataExpiracao.split('T')[0] : '',
      novaSenha: '',
    })
    setPermissoes(normalizarPermissoes(item.permissoes))
    setShowSenha(false)
    setAbaModal('dados')
    setError('')
    setShowModal(true)
  }

  const aplicarPerfilAcesso = (id: string) => {
    setForm((f) => ({ ...f, perfilAcessoId: id }))
    const perfil = perfisAcesso.find(p => p.id === id)
    if (perfil) setPermissoes(normalizarPermissoes(perfil.permissoes))
  }

  const handleSave = async () => {
    if (!form.nome?.trim()) { setAbaModal('dados'); setError('Nome é obrigatório'); return }
    if (!form.email?.trim()) { setAbaModal('dados'); setError('Email é obrigatório'); return }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(form.email.trim())) { setAbaModal('dados'); setError('Email inválido'); return }
    if (!editing) {
      if (!form.senha?.trim()) { setAbaModal('dados'); setError('Senha é obrigatória'); return }
      if (form.senha.length < 6) { setAbaModal('dados'); setError('A senha deve ter no mínimo 6 caracteres'); return }
    }
    setSaving(true)
    setError('')
    try {
      if (editing) {
        const payload: Record<string, any> = {
          nome: form.nome,
          email: form.email,
          telefone: form.telefone,
          perfil: form.perfil,
          perfilAcessoId: form.perfilAcessoId || null,
          status: form.status,
          permissoes,
        }
        if (form.dataExpiracao) payload.dataExpiracao = form.dataExpiracao
        if (form.novaSenha) payload.novaSenha = form.novaSenha
        await api.put(`/users/${editing.id}`, payload)
      } else {
        await api.post('/users', {
          nome: form.nome,
          email: form.email,
          telefone: form.telefone,
          senha: form.senha,
          perfil: form.perfil,
          perfilAcessoId: form.perfilAcessoId || null,
          status: form.status,
          permissoes,
        })
      }
      setShowModal(false)
      load()
    } catch (e: unknown) {
      const err = e as { response?: { data?: { message?: string } } }
      setError(err.response?.data?.message || 'Erro ao salvar')
    } finally { setSaving(false) }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Remover este colaborador da equipe?')) return
    try { await api.delete(`/users/${id}`); load() } catch (e) { alert(mensagemErro(e)) }
  }

  const handleToggleStatus = async (item: Record<string, any>) => {
    const novoStatus = item.status === 'ativo' ? 'inativo' : 'ativo'
    try { await api.put(`/users/${item.id}`, { status: novoStatus }); load() } catch (e) { alert(mensagemErro(e)) }
  }

  const filtered = items.filter(i => {
    const matchSearch =
      i.nome?.toLowerCase().includes(search.toLowerCase()) ||
      i.email?.toLowerCase().includes(search.toLowerCase()) ||
      (i.telefone || '').includes(search)
    const matchStatus = filtroStatus ? i.status === filtroStatus : true
    return matchSearch && matchStatus
  })

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-ink">Colaboradores da propriedade</h2>
          <p className="text-ink-dim text-sm">{items.length} colaborador{items.length !== 1 ? 'es' : ''}</p>
        </div>
        <div className="flex gap-3">
          <button onClick={load} className="btn-icon"><RefreshCw className="w-4 h-4" /></button>
          <button onClick={openCreate} className="btn-primary">
            <UserPlus className="w-4 h-4" /> Adicionar colaborador
          </button>
        </div>
      </div>

      <div className="card p-4">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="search-bar flex-1 min-w-48">
            <Search className="w-4 h-4 text-ink-dim flex-shrink-0" />
            <input value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Buscar por nome, email ou telefone..." />
          </div>
          <select value={filtroStatus} onChange={e => setFiltroStatus(e.target.value)} className="input w-auto">
            <option value="">Todos os status</option>
            <option value="ativo">Ativo</option>
            <option value="inativo">Inativo</option>
          </select>
        </div>
      </div>

      <div className="card overflow-hidden">
        {loading ? (
          <div className="loading-center"><div className="spinner" /></div>
        ) : filtered.length === 0 ? (
          <div className="empty-state">
            <p className="empty-state-text">Nenhum colaborador encontrado</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>Email</th>
                  <th>Telefone</th>
                  <th>Perfil de acesso</th>
                  <th>Status</th>
                  <th className="text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-md bg-brand flex items-center justify-center flex-shrink-0">
                          <span className="text-white font-bold text-sm">{item.nome?.[0]?.toUpperCase() || '?'}</span>
                        </div>
                        <div>
                          <div className="text-ink font-medium">{item.nome}</div>
                          <span className={`badge ${perfilBadge[item.perfil] || 'badge-neutral'}`}>
                            {item.perfil}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="text-ink-soft">{item.email}</td>
                    <td className="text-ink-soft">{item.telefone || '—'}</td>
                    <td>
                      {item.perfil === 'admin' ? (
                        <span className="badge badge-red">Acesso total</span>
                      ) : nomePerfilAcesso(item.perfilAcessoId) ? (
                        <span className="badge badge-green">{nomePerfilAcesso(item.perfilAcessoId)}</span>
                      ) : (
                        <span className="text-ink-dim text-xs">{contarModulosVisiveis(item.permissoes)} módulos</span>
                      )}
                    </td>
                    <td>
                      <span className={`badge ${item.status === 'ativo' ? 'badge-green' : 'badge-red'}`}>
                        {item.status}
                      </span>
                    </td>
                    <td>
                      <div className="flex items-center justify-end gap-2">
                        <button onClick={() => handleToggleStatus(item)}
                          title={item.status === 'ativo' ? 'Bloquear' : 'Ativar'}
                          className="btn-icon">
                          {item.status === 'ativo' ? <UserX className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                        </button>
                        <button onClick={() => openEdit(item)} className="btn-icon">
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => handleDelete(item.id)} className="btn-icon-danger">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <div className="modal-backdrop">
          <div className="modal-panel max-w-2xl">
            <div className="modal-header">
              <h2 className="text-lg font-semibold text-ink">{editing ? 'Editar colaborador' : 'Adicionar colaborador'}</h2>
              <button onClick={() => setShowModal(false)} className="btn-icon"><X className="w-4 h-4" /></button>
            </div>

            <div className="flex border-b border-line">
              <button onClick={() => setAbaModal('dados')}
                className={`flex-1 py-3 text-sm font-medium transition-colors border-b-2 -mb-px ${abaModal === 'dados' ? 'border-brand text-ink' : 'border-transparent text-ink-dim hover:text-ink'}`}>
                Dados do colaborador
              </button>
              <button onClick={() => setAbaModal('permissoes')}
                className={`flex-1 py-3 text-sm font-medium transition-colors border-b-2 -mb-px ${abaModal === 'permissoes' ? 'border-brand text-ink' : 'border-transparent text-ink-dim hover:text-ink'}`}>
                Permissões de acesso
              </button>
            </div>

            <div className="modal-body max-h-[60vh] overflow-y-auto">
              {error && <div className="alert-error mb-4">{error}</div>}

              {abaModal === 'dados' && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="label">Nome *</label>
                    <input value={form.nome || ''} autoComplete="off"
                      onChange={e => { setForm({ ...form, nome: e.target.value }); if (error) setError('') }}
                      className="input" placeholder="Nome completo" />
                  </div>
                  <div>
                    <label className="label">Telefone</label>
                    <input value={form.telefone || ''} onChange={e => setForm({ ...form, telefone: e.target.value })}
                      className="input" placeholder="(00) 00000-0000" />
                  </div>
                  <div className="col-span-2">
                    <label className="label">Email *</label>
                    <input type="email" value={form.email || ''} autoComplete="off"
                      onChange={e => { setForm({ ...form, email: e.target.value }); if (error) setError('') }}
                      className="input" placeholder="email@exemplo.com" />
                  </div>
                  {!editing ? (
                    <div className="col-span-2">
                      <label className="label">Senha *</label>
                      <input type="password" value={form.senha || ''} autoComplete="new-password"
                        onChange={e => { setForm({ ...form, senha: e.target.value }); if (error) setError('') }}
                        className="input" placeholder="Mínimo 6 caracteres" />
                    </div>
                  ) : (
                    <div className="col-span-2">
                      <div className="flex items-center justify-between mb-1">
                        <label className="label mb-0">Trocar senha</label>
                        <button onClick={() => setShowSenha(!showSenha)}
                          className="flex items-center gap-1 text-xs text-ink-dim hover:text-ink">
                          <Key className="w-3 h-3" />
                          {showSenha ? 'Cancelar' : 'Alterar senha'}
                        </button>
                      </div>
                      {showSenha && (
                        <input type="password" value={form.novaSenha || ''} autoComplete="new-password"
                          onChange={e => setForm({ ...form, novaSenha: e.target.value })}
                          className="input mt-1" placeholder="Nova senha" />
                      )}
                    </div>
                  )}
                  <div>
                    <label className="label">Perfil do sistema</label>
                    <select value={form.perfil || 'operador'} onChange={e => setForm({ ...form, perfil: e.target.value })} className="input">
                      {perfisSistema.map(p => <option key={p} value={p}>{p}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="label">Status</label>
                    <select value={form.status || 'ativo'} onChange={e => setForm({ ...form, status: e.target.value })} className="input">
                      <option value="ativo">Ativo</option>
                      <option value="inativo">Inativo</option>
                    </select>
                  </div>
                  <div className="col-span-2">
                    <label className="label">Perfil de acesso</label>
                    <select value={form.perfilAcessoId || ''} onChange={e => aplicarPerfilAcesso(e.target.value)} className="input">
                      <option value="">Nenhum (permissões manuais)</option>
                      {perfisAcesso.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}
                    </select>
                    <p className="text-ink-dim text-xs mt-1">Ao escolher um perfil, as permissões são preenchidas na aba ao lado (você ainda pode ajustar manualmente).</p>
                  </div>
                  <div className="col-span-2">
                    <label className="label flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" /> Data de expiração
                    </label>
                    <input type="date" value={form.dataExpiracao || ''} onChange={e => setForm({ ...form, dataExpiracao: e.target.value })} className="input" />
                    <p className="text-ink-dim text-xs mt-1">Deixe em branco para acesso sem expiração.</p>
                  </div>
                </div>
              )}

              {abaModal === 'permissoes' && (
                <div className="space-y-3">
                  <p className="text-ink-dim text-xs mb-4">Configure quais módulos e ações este colaborador pode acessar.</p>
                  <PermissaoMatriz permissoes={permissoes} onChange={setPermissoes} />
                </div>
              )}
            </div>

            <div className="modal-footer">
              <button onClick={() => setShowModal(false)} className="btn-secondary flex-1 justify-center">Cancelar</button>
              <button onClick={handleSave} disabled={saving} className="btn-primary flex-1 justify-center">
                {saving ? <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : 'Salvar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
