'use client'
import { useEffect, useState } from 'react'
import api from '@/lib/api'
import Cookies from 'js-cookie'
import { Plus, Trash2, Edit, RefreshCw, X, Fuel, AlertTriangle } from 'lucide-react'

export default function TanquesTab() {
  const [items, setItems] = useState<Record<string, any>[]>([])
  const [loading, setLoading] = useState(true)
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
    try { const u = Cookies.get('user'); return u ? (JSON.parse(u).permissoes?.diesel || {}) : {} } catch { return {} }
  })
  const isAdmin = perfil === 'admin'
  const canCreate = isAdmin || perm.criar === true
  const canEdit = isAdmin || perm.editar === true
  const canDelete = isAdmin || perm.deletar === true

  const [combustiveis, setCombustiveis] = useState<Record<string, any>[]>([])

  const load = async () => {
    setLoading(true)
    try {
      const [tq, cb] = await Promise.all([api.get('/tanques-diesel'), api.get('/combustiveis').catch(() => ({ data: [] }))])
      setItems(Array.isArray(tq.data) ? tq.data : [])
      setCombustiveis(Array.isArray(cb.data) ? cb.data : [])
    } catch { setItems([]) } finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])

  const addCombustivel = async () => {
    const nome = prompt('Nome do novo combustível:')
    if (!nome?.trim()) return
    try {
      const { data } = await api.post('/combustiveis', { nome: nome.trim() })
      setCombustiveis(c => [...c, data].sort((a, b) => a.nome.localeCompare(b.nome)))
      setForm(f => ({ ...f, combustivelId: data.id }))
    } catch (e) { alert('Não foi possível criar o combustível') }
  }

  const openCreate = () => {
    setEditing(null)
    setForm({ status: 'ativo', saldoAtual: '0', combustivelId: '' })
    setError(''); setShowModal(true)
  }
  const openEdit = (item: Record<string, any>) => {
    setEditing(item)
    setForm({
      nome: item.nome, capacidade: item.capacidade ?? '', localizacao: item.localizacao || '',
      estoqueMinimo: item.estoqueMinimo ?? '', status: item.status || 'ativo',
      combustivelId: item.combustivelId || '',
    })
    setError(''); setShowModal(true)
  }

  const handleSave = async () => {
    if (!form.nome?.trim()) { setError('Informe o nome do tanque'); return }
    if (form.capacidade !== '' && form.capacidade != null && Number(form.capacidade) < 0) { setError('Capacidade não pode ser negativa'); return }
    if (form.estoqueMinimo !== '' && form.estoqueMinimo != null && Number(form.estoqueMinimo) < 0) { setError('Nível mínimo não pode ser negativo'); return }
    if (!editing) {
      if (form.saldoAtual !== '' && Number(form.saldoAtual) < 0) { setError('Saldo inicial não pode ser negativo'); return }
      if (form.capacidade !== '' && form.capacidade != null && form.saldoAtual !== '' && Number(form.saldoAtual) > Number(form.capacidade)) {
        setError('O saldo inicial não pode ser maior que a capacidade'); return
      }
    }
    setSaving(true); setError('')
    try {
      const comb = combustiveis.find(c => c.id === form.combustivelId)
      const payload: Record<string, any> = {
        nome: form.nome,
        capacidade: form.capacidade !== '' ? Number(form.capacidade) : null,
        localizacao: form.localizacao || null,
        estoqueMinimo: form.estoqueMinimo !== '' ? Number(form.estoqueMinimo) : null,
        status: form.status,
        combustivelId: form.combustivelId || null,
        combustivelNome: comb?.nome || null,
      }
      if (editing) await api.put(`/tanques-diesel/${editing.id}`, payload)
      else await api.post('/tanques-diesel', { ...payload, saldoAtual: Number(form.saldoAtual) || 0 })
      setShowModal(false); load()
    } catch (e: unknown) {
      const err = e as { response?: { data?: { message?: string } } }
      setError(err.response?.data?.message || 'Erro ao salvar')
    } finally { setSaving(false) }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Excluir este tanque?')) return
    try {
      await api.delete(`/tanques-diesel/${id}`)
      setMsgErro('')
      load()
    } catch (e: unknown) {
      const err = e as { response?: { data?: { message?: string } } }
      setMsgErro(err.response?.data?.message || 'Não foi possível excluir este tanque.')
    }
  }

  const nivelBaixo = (t: Record<string, any>) =>
    t.estoqueMinimo != null && Number(t.saldoAtual) <= Number(t.estoqueMinimo)
  const pct = (t: Record<string, any>) =>
    t.capacidade ? Math.min(100, Math.round((Number(t.saldoAtual) / Number(t.capacidade)) * 100)) : null

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-ink">Tanques de diesel</h2>
          <p className="text-ink-dim text-sm">{items.length} tanque{items.length !== 1 ? 's' : ''}</p>
        </div>
        <div className="flex gap-3">
          <button onClick={load} className="btn-icon"><RefreshCw className="w-4 h-4" /></button>
          {canCreate && (
            <button onClick={openCreate} className="btn-primary">
              <Plus className="w-4 h-4" /> Novo tanque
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

      {loading ? (
        <div className="loading-center"><div className="spinner" /></div>
      ) : items.length === 0 ? (
        <div className="empty-state">
          <Fuel className="w-10 h-10 text-ink-dim opacity-40" />
          <p className="empty-state-text">Nenhum tanque cadastrado</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((t) => (
            <div key={t.id} className="card p-5 space-y-3">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <Fuel className="w-5 h-5 text-yellow-400" />
                  <div>
                    <h3 className="text-ink font-semibold">{t.nome}</h3>
                    <p className="text-ink-dim text-xs">
                      {t.combustivelNome || 'Sem combustível'}{t.localizacao ? ` · ${t.localizacao}` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex gap-1">
                  {canEdit && <button onClick={() => openEdit(t)} className="btn-icon"><Edit className="w-4 h-4" /></button>}
                  {canDelete && <button onClick={() => handleDelete(t.id)} className="btn-icon-danger"><Trash2 className="w-4 h-4" /></button>}
                </div>
              </div>
              <div>
                <div className="flex items-end justify-between mb-1">
                  <span className={`text-2xl font-bold ${nivelBaixo(t) ? 'text-red-400' : 'text-ink'}`}>
                    {Number(t.saldoAtual).toLocaleString('pt-BR')} L
                  </span>
                  {t.capacidade && <span className="text-ink-dim text-xs">/ {Number(t.capacidade).toLocaleString('pt-BR')} L</span>}
                </div>
                {pct(t) != null && (
                  <div className="h-2 bg-fill rounded-full overflow-hidden">
                    <div className={`h-full rounded-full ${nivelBaixo(t) ? 'bg-red-500' : 'bg-brand'}`} style={{ width: `${pct(t)}%` }} />
                  </div>
                )}
                {nivelBaixo(t) && (
                  <p className="text-red-400 text-xs mt-1 flex items-center gap-1"><AlertTriangle className="w-3 h-3" /> Nível baixo</p>
                )}
                {t.custoMedio != null && (
                  <p className="text-ink-dim text-xs mt-1">Custo médio: R$ {Number(t.custoMedio).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}/L</p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="modal-backdrop">
          <div className="modal-panel max-w-md">
            <div className="modal-header">
              <h2 className="text-lg font-semibold text-ink">{editing ? 'Editar tanque' : 'Novo tanque'}</h2>
              <button onClick={() => setShowModal(false)} className="btn-icon"><X className="w-4 h-4" /></button>
            </div>
            <div className="modal-body space-y-4">
              {error && <div className="alert-error">{error}</div>}
              <div>
                <label className="label">Nome *</label>
                <input value={form.nome || ''} onChange={e => { setForm({ ...form, nome: e.target.value }); if (error) setError('') }} className="input" placeholder="Ex: Comboio sede" />
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <label className="label">Combustível</label>
                  <button type="button" onClick={addCombustivel} className="text-xs text-brand hover:underline">+ Adicionar</button>
                </div>
                <select value={form.combustivelId || ''} onChange={e => setForm({ ...form, combustivelId: e.target.value })} className="input">
                  <option value="">Selecione...</option>
                  {combustiveis.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Capacidade (L)</label>
                  <input type="number" min="0" value={form.capacidade ?? ''} onChange={e => { setForm({ ...form, capacidade: e.target.value }); if (error) setError('') }} className="input" />
                </div>
                {!editing && (
                  <div>
                    <label className="label">Saldo inicial (L)</label>
                    <input type="number" min="0" value={form.saldoAtual ?? '0'} onChange={e => { setForm({ ...form, saldoAtual: e.target.value }); if (error) setError('') }} className="input" />
                  </div>
                )}
                <div>
                  <label className="label">Nível mínimo (L)</label>
                  <input type="number" min="0" value={form.estoqueMinimo ?? ''} onChange={e => { setForm({ ...form, estoqueMinimo: e.target.value }); if (error) setError('') }} className="input" placeholder="Alerta" />
                </div>
                <div>
                  <label className="label">Status</label>
                  <select value={form.status || 'ativo'} onChange={e => setForm({ ...form, status: e.target.value })} className="input">
                    <option value="ativo">Ativo</option>
                    <option value="inativo">Inativo</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="label">Localização</label>
                <input value={form.localizacao || ''} onChange={e => setForm({ ...form, localizacao: e.target.value })} className="input" placeholder="Ex: Sede, Galpão 2" />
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
