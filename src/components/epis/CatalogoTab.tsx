'use client'
import { useEffect, useState } from 'react'
import api from '@/lib/api'
import Cookies from 'js-cookie'
import { Plus, Trash2, Edit, Search, RefreshCw, X, AlertTriangle } from 'lucide-react'
import { formatarData, diasAteVencer } from '@/lib/dates'

const CATEGORIAS = [
  'Luva', 'Bota', 'Óculos', 'Protetor auricular', 'Respirador/Máscara',
  'Capacete', 'Protetor facial', 'Avental', 'Cinto de segurança', 'Macacão', 'Outros',
]

function caStatus(validade?: string) {
  const dias = diasAteVencer(validade)
  if (dias == null) return null
  if (dias < 0) return { label: 'Vencido', cls: 'text-red-400', alerta: true }
  if (dias <= 30) return { label: `Vence em ${dias}d`, cls: 'text-yellow-400', alerta: true }
  return { label: null as string | null, cls: 'text-ink-soft', alerta: false }
}

export default function CatalogoTab() {
  const [items, setItems] = useState<Record<string, any>[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [msgErro, setMsgErro] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing] = useState<Record<string, any> | null>(null)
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
      const { data } = await api.get('/epis')
      setItems(Array.isArray(data) ? data : [])
    } catch { setItems([]) }
    finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])

  const openCreate = () => {
    setEditing(null)
    setForm({ categoria: 'Luva', status: 'ativo', quantidadeEstoque: '0' })
    setError(''); setShowModal(true)
  }

  const openEdit = (item: Record<string, any>) => {
    setEditing(item)
    setForm({
      nome: item.nome, categoria: item.categoria || 'Luva', ca: item.ca || '',
      fabricante: item.fabricante || '',
      validadeCA: item.validadeCA ? item.validadeCA.split('T')[0] : '',
      vidaUtilDias: item.vidaUtilDias ?? '',
      quantidadeEstoque: item.quantidadeEstoque ?? 0,
      estoqueMinimo: item.estoqueMinimo ?? '',
      status: item.status || 'ativo',
    })
    setError(''); setShowModal(true)
  }

  const handleSave = async () => {
    if (!form.nome?.trim()) { setError('Informe o nome do EPI'); return }
    if (form.quantidadeEstoque !== '' && Number(form.quantidadeEstoque) < 0) { setError('Quantidade em estoque não pode ser negativa'); return }
    if (form.vidaUtilDias !== '' && form.vidaUtilDias != null && Number(form.vidaUtilDias) < 1) { setError('A vida útil deve ser de pelo menos 1 dia'); return }
    if (form.estoqueMinimo !== '' && form.estoqueMinimo != null && Number(form.estoqueMinimo) < 0) { setError('Estoque mínimo não pode ser negativo'); return }
    setSaving(true); setError('')
    try {
      const payload: Record<string, any> = {
        nome: form.nome,
        categoria: form.categoria,
        ca: form.ca || null,
        fabricante: form.fabricante || null,
        validadeCA: form.validadeCA || null,
        vidaUtilDias: form.vidaUtilDias !== '' ? Number(form.vidaUtilDias) : null,
        quantidadeEstoque: Number(form.quantidadeEstoque) || 0,
        estoqueMinimo: form.estoqueMinimo !== '' ? Number(form.estoqueMinimo) : null,
        status: form.status,
      }
      if (editing) await api.put(`/epis/${editing.id}`, payload)
      else await api.post('/epis', payload)
      setShowModal(false); load()
    } catch (e: unknown) {
      const err = e as { response?: { data?: { message?: string } } }
      setError(err.response?.data?.message || 'Erro ao salvar')
    } finally { setSaving(false) }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Excluir este EPI do catálogo?')) return
    try {
      await api.delete(`/epis/${id}`)
      setMsgErro('')
      load()
    } catch (e: unknown) {
      const err = e as { response?: { data?: { message?: string } } }
      setMsgErro(err.response?.data?.message || 'Não foi possível excluir este EPI.')
    }
  }

  const filtered = items.filter(i =>
    i.nome?.toLowerCase().includes(search.toLowerCase()) ||
    (i.ca || '').toLowerCase().includes(search.toLowerCase()) ||
    (i.categoria || '').toLowerCase().includes(search.toLowerCase())
  )

  const estoqueBaixo = (i: Record<string, any>) =>
    i.estoqueMinimo != null && Number(i.quantidadeEstoque) <= Number(i.estoqueMinimo)

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-ink">Catálogo de EPIs</h2>
          <p className="text-ink-dim text-sm">{items.length} equipamento{items.length !== 1 ? 's' : ''}</p>
        </div>
        <div className="flex gap-3">
          <button onClick={load} className="btn-icon"><RefreshCw className="w-4 h-4" /></button>
          {canCreate && (
            <button onClick={openCreate} className="btn-primary">
              <Plus className="w-4 h-4" /> Novo EPI
            </button>
          )}
        </div>
      </div>

      {msgErro && (
        <div className="alert-error flex items-center justify-between gap-3">
          <span>{msgErro}</span>
          <button onClick={() => setMsgErro('')} className="flex-shrink-0 opacity-70 hover:opacity-100"><X className="w-4 h-4" /></button>
        </div>
      )}

      <div className="card p-4">
        <div className="search-bar">
          <Search className="w-4 h-4 text-ink-dim flex-shrink-0" />
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Buscar por nome, CA ou categoria..." />
        </div>
      </div>

      <div className="card overflow-hidden">
        {loading ? (
          <div className="loading-center"><div className="spinner" /></div>
        ) : filtered.length === 0 ? (
          <div className="empty-state">
            <p className="empty-state-text">Nenhum EPI cadastrado</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>EPI</th>
                  <th>Categoria</th>
                  <th>CA</th>
                  <th>Validade CA</th>
                  <th>Estoque</th>
                  <th>Status</th>
                  {(canEdit || canDelete) && <th className="text-right">Ações</th>}
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <tr key={item.id}>
                    <td className="font-medium text-ink">{item.nome}</td>
                    <td className="text-ink-soft">{item.categoria || '—'}</td>
                    <td className="text-ink-soft">{item.ca || '—'}</td>
                    <td>
                      {item.validadeCA ? (() => {
                        const st = caStatus(item.validadeCA)
                        return (
                          <span className={`flex items-center gap-1 ${st?.cls || 'text-ink-soft'}`}>
                            {st?.alerta && <AlertTriangle className="w-3 h-3" />}
                            {formatarData(item.validadeCA)}
                            {st?.label && <span className="text-[10px]">({st.label})</span>}
                          </span>
                        )
                      })() : <span className="text-ink-dim">—</span>}
                    </td>
                    <td>
                      <span className={estoqueBaixo(item) ? 'text-red-400 font-medium' : 'text-ink'}>
                        {item.quantidadeEstoque}
                      </span>
                      {estoqueBaixo(item) && <span className="text-red-500 text-[10px] ml-1">(baixo)</span>}
                    </td>
                    <td>
                      <span className={`badge ${item.status === 'ativo' ? 'badge-green' : 'badge-neutral'}`}>
                        {item.status}
                      </span>
                    </td>
                    {(canEdit || canDelete) && (
                      <td>
                        <div className="flex items-center justify-end gap-2">
                          {canEdit && (
                            <button onClick={() => openEdit(item)} className="btn-icon"><Edit className="w-3.5 h-3.5" /></button>
                          )}
                          {canDelete && (
                            <button onClick={() => handleDelete(item.id)} className="btn-icon-danger"><Trash2 className="w-3.5 h-3.5" /></button>
                          )}
                        </div>
                      </td>
                    )}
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
              <h2 className="text-lg font-semibold text-ink">{editing ? 'Editar EPI' : 'Novo EPI'}</h2>
              <button onClick={() => setShowModal(false)} className="btn-icon"><X className="w-4 h-4" /></button>
            </div>
            <div className="modal-body grid grid-cols-2 gap-4">
              {error && <div className="col-span-2 alert-error">{error}</div>}
              <div className="col-span-2">
                <label className="label">Nome *</label>
                <input value={form.nome || ''} onChange={e => setForm({ ...form, nome: e.target.value })} className="input" placeholder="Ex: Luva nitrílica" />
              </div>
              <div>
                <label className="label">Categoria</label>
                <select value={form.categoria || 'Luva'} onChange={e => setForm({ ...form, categoria: e.target.value })} className="input">
                  {CATEGORIAS.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="label">CA (Certificado de Aprovação)</label>
                <input value={form.ca || ''} onChange={e => setForm({ ...form, ca: e.target.value })} className="input" placeholder="Ex: 12345" />
              </div>
              <div>
                <label className="label">Fabricante</label>
                <input value={form.fabricante || ''} onChange={e => setForm({ ...form, fabricante: e.target.value })} className="input" />
              </div>
              <div>
                <label className="label">Validade do CA</label>
                <input type="date" value={form.validadeCA || ''} onChange={e => setForm({ ...form, validadeCA: e.target.value })} className="input" />
              </div>
              <div>
                <label className="label">Vida útil (dias)</label>
                <input type="number" min="1" value={form.vidaUtilDias ?? ''} onChange={e => { setForm({ ...form, vidaUtilDias: e.target.value }); if (error) setError('') }} className="input" placeholder="Ex: 90" />
              </div>
              <div>
                <label className="label">Status</label>
                <select value={form.status || 'ativo'} onChange={e => setForm({ ...form, status: e.target.value })} className="input">
                  <option value="ativo">Ativo</option>
                  <option value="inativo">Inativo</option>
                </select>
              </div>
              <div>
                <label className="label">Quantidade em estoque</label>
                <input type="number" min="0" value={form.quantidadeEstoque ?? '0'} onChange={e => { setForm({ ...form, quantidadeEstoque: e.target.value }); if (error) setError('') }} className="input" />
              </div>
              <div>
                <label className="label">Estoque mínimo</label>
                <input type="number" min="0" value={form.estoqueMinimo ?? ''} onChange={e => { setForm({ ...form, estoqueMinimo: e.target.value }); if (error) setError('') }} className="input" placeholder="Alerta" />
              </div>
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
