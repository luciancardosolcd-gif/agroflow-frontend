'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import api from '@/lib/api'
import Cookies from 'js-cookie'
import { Plus, Trash2, Edit, Search, RefreshCw, X, AlertTriangle, XCircle, Clock } from 'lucide-react'
import { formatarData, diasAteVencer } from '@/lib/dates'
import { mensagemErro } from '@/lib/erros'

function getVencimentoStatus(vencimento: string) {
  const dias = diasAteVencer(vencimento)
  if (dias == null) return { label: 'Sem data',          cls: 'badge-neutral', icon: null }
  if (dias < 0)     return { label: 'Vencido',           cls: 'badge-red',     icon: 'vencido' }
  if (dias <= 30)   return { label: `${dias}d`,          cls: 'badge-red',     icon: 'critico' }
  if (dias <= 90)   return { label: `${dias}d`,          cls: 'badge-amber',   icon: 'atencao' }
  if (dias <= 180)  return { label: `${dias}d`,          cls: 'badge-amber',   icon: 'moderado' }
  if (dias <= 365)  return { label: `${dias}d`,          cls: 'badge-blue',    icon: 'ok' }
  return               { label: 'Mais de 1 ano',         cls: 'badge-green',   icon: 'bom' }
}

export default function EstoquePage() {
  const [items, setItems] = useState<Record<string, string>[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filtroVenc, setFiltroVenc] = useState('todos')
  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing] = useState<Record<string, string> | null>(null)
  const [form, setForm] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [perfil, setPerfil] = useState('')
  const [autorizado, setAutorizado] = useState<boolean | null>(null)
  const router = useRouter()

  useEffect(() => {
    const u = Cookies.get('user')
    if (u) {
      const parsed = JSON.parse(u)
      setPerfil(parsed.perfil)
      if (parsed.perfil === 'admin') { setAutorizado(true); return }
      const perm = parsed.permissoes || {}
      if (perm?.estoque?.ver === true) {
        setAutorizado(true)
      } else {
        setAutorizado(false)
        router.replace('/dashboard')
      }
    }
  }, [])

  const canEdit   = ['admin', 'gestor'].includes(perfil)
  const canDelete = perfil === 'admin'

  const load = async () => {
    setLoading(true)
    try {
      const { data } = await api.get('/estoque')
      setItems(Array.isArray(data) ? data : [])
    } catch { setItems([]) }
    finally { setLoading(false) }
  }

  useEffect(() => { if (autorizado) load() }, [autorizado])

  const openCreate = () => {
    setEditing(null)
    setForm({ unidade: 'LT', status: 'ativo' })
    setError('')
    setShowModal(true)
  }

  const openEdit = (item: Record<string, string>) => {
    setEditing(item)
    setForm({
      nome: item.nome, descricao: item.descricao || '',
      quantidade: item.quantidade, unidade: item.unidade || 'LT',
      lote: item.lote || '',
      vencimento: item.vencimento ? item.vencimento.split('T')[0] : '',
      valorUnitario: item.valorUnitario || '', categoria: item.categoria || '',
      status: item.status,
    })
    setError('')
    setShowModal(true)
  }

  const handleSave = async () => {
    setSaving(true)
    setError('')
    try {
      const payload: Record<string, string> = {}
      const allowed = ['nome','descricao','quantidade','unidade','lote','vencimento','valorUnitario','categoria','status']
      Object.entries(form).forEach(([key, value]) => {
        if (allowed.includes(key) && value !== '' && value !== undefined) payload[key] = value
      })
      if (editing) await api.put(`/estoque/${editing.id}`, payload)
      else         await api.post('/estoque', payload)
      setShowModal(false)
      load()
    } catch (e: unknown) {
      const err = e as { response?: { data?: { message?: string } } }
      setError(err.response?.data?.message || 'Erro ao salvar')
    } finally { setSaving(false) }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Confirmar exclusão?')) return
    try { await api.delete(`/estoque/${id}`); load() } catch (e) { alert(mensagemErro(e)) }
  }

  const filtered = items.filter(item => {
    const matchSearch = item.nome?.toLowerCase().includes(search.toLowerCase()) ||
      item.lote?.toLowerCase().includes(search.toLowerCase())
    if (!matchSearch) return false
    if (filtroVenc === 'todos') return true
    const status = getVencimentoStatus(item.vencimento)
    if (filtroVenc === 'vencido') return status.icon === 'vencido'
    if (filtroVenc === 'critico') return status.icon === 'critico'
    if (filtroVenc === 'atencao') return status.icon === 'atencao'
    if (filtroVenc === 'ok') return ['ok', 'bom', 'moderado'].includes(status.icon || '')
    return true
  })

  const vencidos = items.filter(i => getVencimentoStatus(i.vencimento).icon === 'vencido').length
  const criticos = items.filter(i => getVencimentoStatus(i.vencimento).icon === 'critico').length
  const atencao  = items.filter(i => getVencimentoStatus(i.vencimento).icon === 'atencao').length

  if (autorizado === null || !autorizado) return null

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

      {/* Page header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 600, color: 'var(--ink)', marginBottom: 2 }}>
            Estoque de Defensivos
          </h1>
          <p style={{ fontSize: 12, color: 'var(--ink-dim)' }}>{items.length} produto{items.length !== 1 ? 's' : ''} cadastrado{items.length !== 1 ? 's' : ''}</p>
        </div>
        <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
          <button onClick={load} className="btn-icon" title="Atualizar"><RefreshCw size={14} /></button>
          {canEdit && (
            <button onClick={openCreate} className="btn-primary">
              <Plus size={14} /> Novo Produto
            </button>
          )}
        </div>
      </div>

      {/* Alert cards */}
      {(vencidos > 0 || criticos > 0 || atencao > 0) && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10 }}>
          {vencidos > 0 && (
            <div
              className="card"
              style={{
                padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 12,
                borderColor: 'var(--status-red)', cursor: 'pointer',
                backgroundColor: 'var(--status-red-bg)',
              }}
              onClick={() => setFiltroVenc('vencido')}
            >
              <XCircle size={22} style={{ color: 'var(--status-red)', flexShrink: 0 }} />
              <div>
                <div className="stat-value" style={{ color: 'var(--status-red)' }}>{vencidos}</div>
                <div className="stat-label">Produto{vencidos !== 1 ? 's' : ''} vencido{vencidos !== 1 ? 's' : ''}</div>
              </div>
            </div>
          )}
          {criticos > 0 && (
            <div
              className="card"
              style={{
                padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 12,
                borderColor: 'var(--status-red)', cursor: 'pointer',
                backgroundColor: 'var(--status-red-bg)',
              }}
              onClick={() => setFiltroVenc('critico')}
            >
              <AlertTriangle size={22} style={{ color: 'var(--status-red)', flexShrink: 0 }} />
              <div>
                <div className="stat-value" style={{ color: 'var(--status-red)' }}>{criticos}</div>
                <div className="stat-label">Vence em até 30 dias</div>
              </div>
            </div>
          )}
          {atencao > 0 && (
            <div
              className="card"
              style={{
                padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 12,
                borderColor: 'var(--status-amber)', cursor: 'pointer',
                backgroundColor: 'var(--status-amber-bg)',
              }}
              onClick={() => setFiltroVenc('atencao')}
            >
              <Clock size={22} style={{ color: 'var(--status-amber)', flexShrink: 0 }} />
              <div>
                <div className="stat-value" style={{ color: 'var(--status-amber)' }}>{atencao}</div>
                <div className="stat-label">Vence em até 90 dias</div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Table card */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--line)', display: 'flex', gap: 8, alignItems: 'center' }}>
          <div className="search-bar" style={{ flex: 1, maxWidth: 320 }}>
            <Search size={13} style={{ color: 'var(--ink-dim)', flexShrink: 0 }} />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar por nome ou lote..." />
          </div>
          <select value={filtroVenc} onChange={e => setFiltroVenc(e.target.value)} className="input" style={{ width: 160, flex: 'none' }}>
            <option value="todos">Todos</option>
            <option value="vencido">Vencidos</option>
            <option value="critico">Crítico (30d)</option>
            <option value="atencao">Atenção (90d)</option>
            <option value="ok">Em dia</option>
          </select>
        </div>

        {loading ? (
          <div className="loading-center"><div className="spinner" /></div>
        ) : filtered.length === 0 ? (
          <div className="empty-state"><div className="empty-state-text">Nenhum produto encontrado</div></div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Produto</th>
                  <th>Qtd</th>
                  <th>Un</th>
                  <th>Lote</th>
                  <th>Vencimento</th>
                  <th>Status</th>
                  {(canEdit || canDelete) && <th style={{ textAlign: 'right' }}>Ações</th>}
                </tr>
              </thead>
              <tbody>
                {filtered.map(item => {
                  const venc = getVencimentoStatus(item.vencimento)
                  return (
                    <tr key={item.id} style={{ cursor: canEdit ? 'pointer' : 'default' }} onClick={() => canEdit && openEdit(item)}>
                      <td style={{ fontWeight: 500 }}>{item.nome}</td>
                      <td>{item.quantidade}</td>
                      <td style={{ color: 'var(--ink-dim)' }}>{item.unidade}</td>
                      <td style={{ color: 'var(--ink-dim)', fontSize: 12 }}>{item.lote || '-'}</td>
                      <td style={{ fontSize: 12 }}>{item.vencimento ? formatarData(item.vencimento) : '-'}</td>
                      <td><span className={venc.cls}>{venc.label}</span></td>
                      {(canEdit || canDelete) && (
                        <td onClick={e => e.stopPropagation()}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 4 }}>
                            {canEdit && (
                              <button onClick={() => openEdit(item)} className="btn-icon" title="Editar">
                                <Edit size={13} />
                              </button>
                            )}
                            {canDelete && (
                              <button onClick={() => handleDelete(item.id)} className="btn-icon btn-icon-danger" title="Excluir">
                                <Trash2 size={13} />
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal */}
      {showModal && (
        <div className="modal-backdrop">
          <div className="modal-panel">
            <div className="modal-header">
              <h2 className="modal-title">{editing ? 'Editar Produto' : 'Novo Produto'}</h2>
              <button onClick={() => setShowModal(false)} className="btn-icon"><X size={14} /></button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {error && <div className="alert-error">{error}</div>}
              <div>
                <label className="label">Nome do produto <span style={{ color: 'var(--status-red)' }}>*</span></label>
                <input value={form.nome || ''} onChange={e => setForm({...form, nome: e.target.value})} className="input" placeholder="Ex: ALMADA" />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label className="label">Quantidade <span style={{ color: 'var(--status-red)' }}>*</span></label>
                  <input type="number" min="0" value={form.quantidade || ''} onChange={e => setForm({...form, quantidade: e.target.value})} className="input" placeholder="0" />
                </div>
                <div>
                  <label className="label">Unidade</label>
                  <select value={form.unidade || 'LT'} onChange={e => setForm({...form, unidade: e.target.value})} className="input">
                    <option value="LT">LT (Litros)</option>
                    <option value="KG">KG (Quilos)</option>
                    <option value="UN">UN (Unidade)</option>
                    <option value="SC">SC (Saco)</option>
                    <option value="CX">CX (Caixa)</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="label">Lote</label>
                <input value={form.lote || ''} onChange={e => setForm({...form, lote: e.target.value})} className="input" placeholder="Ex: 017-25-19600" />
              </div>
              <div>
                <label className="label">Data de vencimento</label>
                <input type="date" value={form.vencimento || ''} onChange={e => setForm({...form, vencimento: e.target.value})} className="input" />
              </div>
              <div>
                <label className="label">Categoria</label>
                <select value={form.categoria || ''} onChange={e => setForm({...form, categoria: e.target.value})} className="input">
                  <option value="">Selecione...</option>
                  <option value="Herbicida">Herbicida</option>
                  <option value="Fungicida">Fungicida</option>
                  <option value="Inseticida">Inseticida</option>
                  <option value="Acaricida">Acaricida</option>
                  <option value="Adjuvante">Adjuvante</option>
                  <option value="Fertilizante">Fertilizante</option>
                  <option value="Inoculante">Inoculante</option>
                  <option value="Outros">Outros</option>
                </select>
              </div>
              <div>
                <label className="label">Valor unitário</label>
                <input type="number" min="0" step="0.01" value={form.valorUnitario || ''} onChange={e => setForm({...form, valorUnitario: e.target.value})} className="input" placeholder="0.00" />
              </div>
              <div>
                <label className="label">Observação</label>
                <input value={form.descricao || ''} onChange={e => setForm({...form, descricao: e.target.value})} className="input" placeholder="Observações..." />
              </div>
            </div>
            <div className="modal-footer">
              <button onClick={() => setShowModal(false)} className="btn-secondary" style={{ flex: 1, justifyContent: 'center' }}>Cancelar</button>
              <button onClick={handleSave} disabled={saving} className="btn-primary" style={{ flex: 1, justifyContent: 'center' }}>
                {saving ? <span className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }} /> : 'Salvar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
