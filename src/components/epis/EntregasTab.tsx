'use client'
import { useEffect, useState } from 'react'
import api from '@/lib/api'
import Cookies from 'js-cookie'
import { Plus, Trash2, Search, RefreshCw, X, CheckCircle2, Circle, Undo2 } from 'lucide-react'
import { formatarData, hojeLocal } from '@/lib/dates'
import { mensagemErro } from '@/lib/erros'

const MOTIVOS = [
  { value: 'primeira_entrega', label: 'Primeira entrega' },
  { value: 'troca', label: 'Troca' },
  { value: 'reposicao', label: 'Reposição' },
  { value: 'danificado', label: 'Danificado' },
  { value: 'perdido', label: 'Perdido' },
]
const motivoLabel = (v: string) => MOTIVOS.find(m => m.value === v)?.label || v

export default function EntregasTab() {
  const [items, setItems] = useState<Record<string, any>[]>([])
  const [epis, setEpis] = useState<Record<string, any>[]>([])
  const [colaboradores, setColaboradores] = useState<Record<string, any>[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState<Record<string, any>>({})
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const [perfil] = useState<string>(() => {
    try { const u = Cookies.get('user'); return u ? JSON.parse(u).perfil || '' : '' } catch { return '' }
  })
  const [perm] = useState<Record<string, any>>(() => {
    try { const u = Cookies.get('user'); return u ? (JSON.parse(u).permissoes?.epis || {}) : {} } catch { return {} }
  })
  const isAdmin = perfil === 'admin'
  const canCreate = isAdmin || perm.criar === true
  const canEdit = isAdmin || perm.editar === true
  const canDelete = isAdmin || perm.deletar === true

  const load = async () => {
    setLoading(true)
    try {
      const [entregasRes, episRes, usersRes] = await Promise.all([
        api.get('/entregas-epi'),
        api.get('/epis'),
        api.get('/users'),
      ])
      setItems(Array.isArray(entregasRes.data) ? entregasRes.data : [])
      setEpis((Array.isArray(episRes.data) ? episRes.data : []).filter((e: any) => e.status === 'ativo'))
      setColaboradores(Array.isArray(usersRes.data) ? usersRes.data : [])
    } catch { setItems([]) }
    finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])

  const epiSelecionado = epis.find(e => e.id === form.epiId)

  const openCreate = () => {
    setForm({
      epiId: '', colaboradorId: '', quantidade: '1',
      motivo: 'primeira_entrega',
      dataEntrega: hojeLocal(),
      assinado: false, observacao: '',
    })
    setError(''); setShowModal(true)
  }

  const handleSave = async () => {
    if (!form.colaboradorId) { setError('Selecione o colaborador'); return }
    if (!form.epiId) { setError('Selecione o EPI'); return }
    if (!form.quantidade || Number(form.quantidade) < 1) { setError('A quantidade deve ser no mínimo 1'); return }
    const colaborador = colaboradores.find(c => c.id === form.colaboradorId)
    setSaving(true); setError('')
    try {
      await api.post('/entregas-epi', {
        epiId: form.epiId,
        colaboradorId: form.colaboradorId,
        colaboradorNome: colaborador?.nome,
        quantidade: Number(form.quantidade) || 1,
        motivo: form.motivo,
        dataEntrega: form.dataEntrega,
        assinado: form.assinado,
        observacao: form.observacao || null,
      })
      setShowModal(false); load()
    } catch (e: unknown) {
      const err = e as { response?: { data?: { message?: string } } }
      setError(err.response?.data?.message || 'Erro ao registrar entrega')
    } finally { setSaving(false) }
  }

  const toggleAssinado = async (item: Record<string, any>) => {
    if (!canEdit) return
    try { await api.put(`/entregas-epi/${item.id}`, { assinado: !item.assinado }); load() } catch (e) { alert(mensagemErro(e)) }
  }

  const devolver = async (item: Record<string, any>) => {
    if (!confirm(`Registrar devolução de "${item.epiNome}"? O estoque será reposto.`)) return
    try { await api.put(`/entregas-epi/${item.id}`, { status: 'devolvido' }); load() } catch (e) { alert(mensagemErro(e)) }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Excluir esta entrega? Se estiver ativa, o estoque é reposto.')) return
    try { await api.delete(`/entregas-epi/${id}`); load() } catch (e) { alert(mensagemErro(e)) }
  }

  const filtered = items.filter(i =>
    (i.colaboradorNome || '').toLowerCase().includes(search.toLowerCase()) ||
    (i.epiNome || '').toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-ink">Entregas de EPI</h2>
          <p className="text-ink-dim text-sm">{items.length} registro{items.length !== 1 ? 's' : ''}</p>
        </div>
        <div className="flex gap-3">
          <button onClick={load} className="btn-icon"><RefreshCw className="w-4 h-4" /></button>
          {canCreate && (
            <button onClick={openCreate} className="btn-primary">
              <Plus className="w-4 h-4" /> Nova entrega
            </button>
          )}
        </div>
      </div>

      <div className="card p-4">
        <div className="search-bar">
          <Search className="w-4 h-4 text-ink-dim flex-shrink-0" />
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Buscar por colaborador ou EPI..." />
        </div>
      </div>

      <div className="card overflow-hidden">
        {loading ? (
          <div className="loading-center"><div className="spinner" /></div>
        ) : filtered.length === 0 ? (
          <div className="empty-state">
            <p className="empty-state-text">Nenhuma entrega registrada</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Colaborador</th>
                  <th>EPI</th>
                  <th>Qtd</th>
                  <th>Entrega</th>
                  <th>Motivo</th>
                  <th>Troca prevista</th>
                  <th>Recebido</th>
                  <th>Status</th>
                  <th className="text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <tr key={item.id}>
                    <td className="font-medium text-ink">{item.colaboradorNome || '—'}</td>
                    <td className="text-ink-soft">{item.epiNome || '—'}</td>
                    <td className="text-ink-soft">{item.quantidade}</td>
                    <td className="text-ink-soft">{formatarData(item.dataEntrega)}</td>
                    <td className="text-ink-soft">{motivoLabel(item.motivo)}</td>
                    <td className="text-ink-soft">{formatarData(item.dataTrocaPrevista)}</td>
                    <td>
                      <button onClick={() => toggleAssinado(item)} disabled={!canEdit}
                        title={item.assinado ? 'Recebido/assinado' : 'Marcar como recebido'}
                        className={`flex items-center gap-1 text-xs ${item.assinado ? 'text-brand' : 'text-ink-dim'} ${canEdit ? 'hover:text-ink' : 'cursor-default'}`}>
                        {item.assinado ? <CheckCircle2 className="w-4 h-4" /> : <Circle className="w-4 h-4" />}
                        {item.assinado ? 'Sim' : 'Não'}
                      </button>
                    </td>
                    <td>
                      <span className={`badge ${item.status === 'entregue' ? 'badge-green' : 'badge-neutral'}`}>
                        {item.status}
                      </span>
                    </td>
                    <td>
                      <div className="flex items-center justify-end gap-2">
                        {canEdit && item.status === 'entregue' && (
                          <button onClick={() => devolver(item)} title="Registrar devolução" className="btn-icon">
                            <Undo2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {canDelete && (
                          <button onClick={() => handleDelete(item.id)} title="Excluir" className="btn-icon-danger">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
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
          <div className="modal-panel max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="modal-header">
              <h2 className="text-lg font-semibold text-ink">Nova entrega de EPI</h2>
              <button onClick={() => setShowModal(false)} className="btn-icon"><X className="w-4 h-4" /></button>
            </div>
            <div className="modal-body space-y-4">
              {error && <div className="alert-error">{error}</div>}
              <div>
                <label className="label">Colaborador *</label>
                <select value={form.colaboradorId || ''} onChange={e => setForm({ ...form, colaboradorId: e.target.value })} className="input">
                  <option value="">Selecione...</option>
                  {colaboradores.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
                </select>
              </div>
              <div>
                <label className="label">EPI *</label>
                <select value={form.epiId || ''} onChange={e => setForm({ ...form, epiId: e.target.value })} className="input">
                  <option value="">Selecione...</option>
                  {epis.map(e => <option key={e.id} value={e.id}>{e.nome} (estoque: {e.quantidadeEstoque})</option>)}
                </select>
                {epiSelecionado && (
                  <p className="text-ink-dim text-xs mt-1">Disponível em estoque: {epiSelecionado.quantidadeEstoque}</p>
                )}
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Quantidade</label>
                  <input type="number" min="1" value={form.quantidade || '1'} onChange={e => setForm({ ...form, quantidade: e.target.value })} className="input" />
                </div>
                <div>
                  <label className="label">Data da entrega</label>
                  <input type="date" value={form.dataEntrega || ''} onChange={e => setForm({ ...form, dataEntrega: e.target.value })} className="input" />
                </div>
              </div>
              <div>
                <label className="label">Motivo</label>
                <select value={form.motivo || 'primeira_entrega'} onChange={e => setForm({ ...form, motivo: e.target.value })} className="input">
                  {MOTIVOS.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Observação</label>
                <input value={form.observacao || ''} onChange={e => setForm({ ...form, observacao: e.target.value })} className="input" placeholder="Opcional" />
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={!!form.assinado} onChange={e => setForm({ ...form, assinado: e.target.checked })} className="w-4 h-4 accent-green-600" />
                <span className="text-ink text-sm">Colaborador recebeu e assinou a ficha</span>
              </label>
            </div>
            <div className="modal-footer">
              <button onClick={() => setShowModal(false)} className="btn-secondary flex-1 justify-center">Cancelar</button>
              <button onClick={handleSave} disabled={saving} className="btn-primary flex-1 justify-center">
                {saving ? <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : 'Registrar entrega'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
