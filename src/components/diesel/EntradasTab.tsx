'use client'
import { useEffect, useState } from 'react'
import api from '@/lib/api'
import Cookies from 'js-cookie'
import { Plus, Trash2, RefreshCw, X, ArrowDownToLine } from 'lucide-react'
import { formatarData, hojeLocal } from '@/lib/dates'
import { mensagemErro } from '@/lib/erros'

const brl = (v: any) => v == null ? '—' : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export default function EntradasTab() {
  const [items, setItems] = useState<Record<string, any>[]>([])
  const [tanques, setTanques] = useState<Record<string, any>[]>([])
  const [fornecedores, setFornecedores] = useState<Record<string, any>[]>([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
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
  const canDelete = isAdmin || perm.deletar === true

  const load = async () => {
    setLoading(true)
    try {
      const [compras, tq, forn] = await Promise.all([
        api.get('/compras-diesel'), api.get('/tanques-diesel'), api.get('/fornecedores').catch(() => ({ data: [] })),
      ])
      setItems(Array.isArray(compras.data) ? compras.data : [])
      setTanques((Array.isArray(tq.data) ? tq.data : []).filter((t: any) => t.status === 'ativo'))
      setFornecedores(Array.isArray(forn.data) ? forn.data : [])
    } catch { setItems([]) } finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])

  const openCreate = () => {
    setForm({ tanqueId: '', data: hojeLocal(), litros: '', precoLitro: '', fornecedorId: '', notaFiscal: '' })
    setError(''); setShowModal(true)
  }

  const totalEstimado = form.litros && form.precoLitro ? (Number(form.litros) * Number(form.precoLitro)) : null

  const handleSave = async () => {
    if (!form.tanqueId) { setError('Selecione o tanque'); return }
    if (!form.litros || Number(form.litros) <= 0) { setError('Informe os litros'); return }
    setSaving(true); setError('')
    try {
      const forn = fornecedores.find(f => f.id === form.fornecedorId)
      await api.post('/compras-diesel', {
        tanqueId: form.tanqueId,
        data: form.data,
        litros: Number(form.litros),
        precoLitro: form.precoLitro !== '' ? Number(form.precoLitro) : null,
        fornecedorId: form.fornecedorId || null,
        fornecedorNome: forn?.nome || null,
        notaFiscal: form.notaFiscal || null,
        observacao: form.observacao || null,
      })
      setShowModal(false); load()
    } catch (e: unknown) {
      const err = e as { response?: { data?: { message?: string } } }
      setError(err.response?.data?.message || 'Erro ao registrar entrada')
    } finally { setSaving(false) }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Excluir esta entrada? O saldo do tanque será ajustado.')) return
    try { await api.delete(`/compras-diesel/${id}`); load() } catch (e) { alert(mensagemErro(e)) }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-ink">Entradas de diesel (compras)</h2>
          <p className="text-ink-dim text-sm">{items.length} registro{items.length !== 1 ? 's' : ''}</p>
        </div>
        <div className="flex gap-3">
          <button onClick={load} className="btn-icon"><RefreshCw className="w-4 h-4" /></button>
          {canCreate && (
            <button onClick={openCreate} className="btn-primary">
              <Plus className="w-4 h-4" /> Nova entrada
            </button>
          )}
        </div>
      </div>

      <div className="card overflow-hidden">
        {loading ? (
          <div className="loading-center"><div className="spinner" /></div>
        ) : items.length === 0 ? (
          <div className="empty-state">
            <ArrowDownToLine className="w-10 h-10 text-ink-dim opacity-40" />
            <p className="empty-state-text">Nenhuma entrada registrada</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Tanque</th>
                  <th>Litros</th>
                  <th>Preço/L</th>
                  <th>Valor</th>
                  <th>Fornecedor</th>
                  {canDelete && <th className="text-right">Ações</th>}
                </tr>
              </thead>
              <tbody>
                {items.map((i) => (
                  <tr key={i.id}>
                    <td className="text-ink-soft">{formatarData(i.data)}</td>
                    <td className="text-ink-soft">{i.tanqueNome || '—'}</td>
                    <td className="font-medium text-ink">{Number(i.litros).toLocaleString('pt-BR')} L</td>
                    <td className="text-ink-soft">{i.precoLitro != null ? brl(i.precoLitro) : '—'}</td>
                    <td className="text-ink-soft">{brl(i.valorTotal)}</td>
                    <td className="text-ink-soft">{i.fornecedor || '—'}</td>
                    {canDelete && (
                      <td>
                        <div className="flex items-center justify-end">
                          <button onClick={() => handleDelete(i.id)} className="btn-icon-danger"><Trash2 className="w-3.5 h-3.5" /></button>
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
          <div className="modal-panel max-w-md">
            <div className="modal-header">
              <h2 className="text-lg font-semibold text-ink">Nova entrada de diesel</h2>
              <button onClick={() => setShowModal(false)} className="btn-icon"><X className="w-4 h-4" /></button>
            </div>
            <div className="modal-body space-y-4">
              {error && <div className="alert-error">{error}</div>}
              <div>
                <label className="label">Tanque *</label>
                <select value={form.tanqueId || ''} onChange={e => { setForm({ ...form, tanqueId: e.target.value }); if (error) setError('') }} className="input">
                  <option value="">Selecione...</option>
                  {tanques.map(t => <option key={t.id} value={t.id}>{t.nome} (saldo: {Number(t.saldoAtual).toLocaleString('pt-BR')} L)</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Litros *</label>
                  <input type="number" min="0" value={form.litros || ''} onChange={e => { setForm({ ...form, litros: e.target.value }); if (error) setError('') }} className="input" />
                </div>
                <div>
                  <label className="label">Preço por litro</label>
                  <input type="number" step="0.01" value={form.precoLitro || ''} onChange={e => setForm({ ...form, precoLitro: e.target.value })} className="input" placeholder="R$" />
                </div>
              </div>
              {totalEstimado != null && (
                <p className="text-ink-dim text-xs">Valor total estimado: <span className="text-ink font-medium">{brl(totalEstimado)}</span></p>
              )}
              <div>
                <label className="label">Data</label>
                <input type="date" value={form.data || ''} onChange={e => setForm({ ...form, data: e.target.value })} className="input" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Fornecedor</label>
                  <select value={form.fornecedorId || ''} onChange={e => setForm({ ...form, fornecedorId: e.target.value })} className="input">
                    <option value="">Selecione...</option>
                    {fornecedores.filter(f => f.status !== 'inativo').map(f => <option key={f.id} value={f.id}>{f.nome}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">Nota fiscal</label>
                  <input value={form.notaFiscal || ''} onChange={e => setForm({ ...form, notaFiscal: e.target.value })} className="input" />
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button onClick={() => setShowModal(false)} className="btn-secondary flex-1 justify-center">Cancelar</button>
              <button onClick={handleSave} disabled={saving} className="btn-primary flex-1 justify-center">
                {saving ? <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : 'Registrar entrada'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
