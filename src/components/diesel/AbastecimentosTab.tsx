'use client'
import { useEffect, useState } from 'react'
import api from '@/lib/api'
import Cookies from 'js-cookie'
import { Plus, Trash2, Search, RefreshCw, X, Fuel } from 'lucide-react'
import { formatarData, hojeLocal } from '@/lib/dates'
import { mensagemErro } from '@/lib/erros'

export default function AbastecimentosTab() {
  const [items, setItems] = useState<Record<string, any>[]>([])
  const [tanques, setTanques] = useState<Record<string, any>[]>([])
  const [maquinas, setMaquinas] = useState<Record<string, any>[]>([])
  const [operadores, setOperadores] = useState<Record<string, any>[]>([])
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
    try { const u = Cookies.get('user'); return u ? (JSON.parse(u).permissoes?.diesel || {}) : {} } catch { return {} }
  })
  const isAdmin = perfil === 'admin'
  const canCreate = isAdmin || perm.criar === true
  const canDelete = isAdmin || perm.deletar === true

  const load = async () => {
    setLoading(true)
    try {
      const [ab, tq, mq, us] = await Promise.all([
        api.get('/abastecimentos'), api.get('/tanques-diesel'),
        api.get('/maquinarios'), api.get('/users'),
      ])
      setItems(Array.isArray(ab.data) ? ab.data : [])
      setTanques((Array.isArray(tq.data) ? tq.data : []).filter((t: any) => t.status === 'ativo'))
      setMaquinas(Array.isArray(mq.data) ? mq.data : [])
      setOperadores(Array.isArray(us.data) ? us.data : [])
    } catch { setItems([]) } finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])

  const tanqueSel = tanques.find(t => t.id === form.tanqueId)

  const openCreate = () => {
    setForm({
      tanqueId: '', maquinarioId: '', operadorId: '',
      data: hojeLocal(),
      litros: '', tipoMedidor: 'horimetro', medidor: '', observacao: '',
    })
    setError(''); setShowModal(true)
  }

  const handleSave = async () => {
    if (!form.maquinarioId) { setError('Selecione a máquina'); return }
    if (!form.litros || Number(form.litros) <= 0) { setError('Informe os litros'); return }
    const maquina = maquinas.find(m => m.id === form.maquinarioId)
    const operador = operadores.find(o => o.id === form.operadorId)
    setSaving(true); setError('')
    try {
      await api.post('/abastecimentos', {
        tanqueId: form.tanqueId || null,
        maquinarioId: form.maquinarioId,
        maquinarioNome: maquina?.nome,
        operadorId: form.operadorId || null,
        operadorNome: operador?.nome || null,
        data: form.data,
        litros: Number(form.litros),
        // Custo não é mais digitado — o backend deriva do custo médio das entradas do tanque.
        tipoMedidor: form.tipoMedidor,
        medidor: form.medidor !== '' ? Number(form.medidor) : null,
        observacao: form.observacao || null,
      })
      setShowModal(false); load()
    } catch (e: unknown) {
      const err = e as { response?: { data?: { message?: string } } }
      setError(err.response?.data?.message || 'Erro ao registrar abastecimento')
    } finally { setSaving(false) }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Excluir este abastecimento? O saldo do tanque será reposto.')) return
    try { await api.delete(`/abastecimentos/${id}`); load() } catch (e) { alert(mensagemErro(e)) }
  }

  const filtered = items.filter(i =>
    (i.maquinarioNome || '').toLowerCase().includes(search.toLowerCase()) ||
    (i.operadorNome || '').toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-ink">Abastecimentos</h2>
          <p className="text-ink-dim text-sm">{items.length} registro{items.length !== 1 ? 's' : ''}</p>
        </div>
        <div className="flex gap-3">
          <button onClick={load} className="btn-icon"><RefreshCw className="w-4 h-4" /></button>
          {canCreate && (
            <button onClick={openCreate} className="btn-primary">
              <Plus className="w-4 h-4" /> Novo abastecimento
            </button>
          )}
        </div>
      </div>

      <div className="card p-4">
        <div className="search-bar">
          <Search className="w-4 h-4 text-ink-dim flex-shrink-0" />
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Buscar por máquina ou operador..." />
        </div>
      </div>

      <div className="card overflow-hidden">
        {loading ? (
          <div className="loading-center"><div className="spinner" /></div>
        ) : filtered.length === 0 ? (
          <div className="empty-state">
            <Fuel className="w-10 h-10 text-ink-dim opacity-40" />
            <p className="empty-state-text">Nenhum abastecimento registrado</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Máquina</th>
                  <th>Operador</th>
                  <th>Litros</th>
                  <th>Medidor</th>
                  <th>Consumo</th>
                  <th>Custo</th>
                  <th>Tanque</th>
                  {canDelete && <th className="text-right">Ações</th>}
                </tr>
              </thead>
              <tbody>
                {filtered.map((i) => {
                  const tq = tanques.find(t => t.id === i.tanqueId)
                  const unidade = i.tipoMedidor === 'hodometro' ? 'km' : 'h'
                  return (
                    <tr key={i.id}>
                      <td className="text-ink-soft">{formatarData(i.data)}</td>
                      <td className="font-medium text-ink">{i.maquinarioNome || '—'}</td>
                      <td className="text-ink-soft">{i.operadorNome || '—'}</td>
                      <td className="text-ink">{Number(i.litros).toLocaleString('pt-BR')} L</td>
                      <td className="text-ink-soft">{i.medidor != null ? `${Number(i.medidor).toLocaleString('pt-BR')} ${unidade}` : '—'}</td>
                      <td>
                        {i.consumo != null ? (
                          <span className="text-yellow-400 font-medium">{Number(i.consumo).toLocaleString('pt-BR')} L/{unidade}</span>
                        ) : <span className="text-ink-dim">—</span>}
                      </td>
                      <td className="text-ink-soft">{i.valorTotal != null ? `R$ ${Number(i.valorTotal).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : '—'}</td>
                      <td className="text-ink-soft">{tq?.nome || '—'}</td>
                      {canDelete && (
                        <td>
                          <div className="flex items-center justify-end">
                            <button onClick={() => handleDelete(i.id)} className="btn-icon-danger"><Trash2 className="w-3.5 h-3.5" /></button>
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

      {showModal && (
        <div className="modal-backdrop">
          <div className="modal-panel max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="modal-header">
              <h2 className="text-lg font-semibold text-ink">Novo abastecimento</h2>
              <button onClick={() => setShowModal(false)} className="btn-icon"><X className="w-4 h-4" /></button>
            </div>
            <div className="modal-body space-y-4">
              {error && <div className="alert-error">{error}</div>}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Máquina *</label>
                  <select value={form.maquinarioId || ''} onChange={e => { setForm({ ...form, maquinarioId: e.target.value }); if (error) setError('') }} className="input">
                    <option value="">Selecione...</option>
                    {maquinas.map(m => <option key={m.id} value={m.id}>{m.nome}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">Operador</label>
                  <select value={form.operadorId || ''} onChange={e => setForm({ ...form, operadorId: e.target.value })} className="input">
                    <option value="">—</option>
                    {operadores.map(o => <option key={o.id} value={o.id}>{o.nome}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="label">Tanque de origem</label>
                <select value={form.tanqueId || ''} onChange={e => setForm({ ...form, tanqueId: e.target.value })} className="input">
                  <option value="">Sem tanque (não baixa estoque)</option>
                  {tanques.map(t => <option key={t.id} value={t.id}>{t.nome} (saldo: {Number(t.saldoAtual).toLocaleString('pt-BR')} L)</option>)}
                </select>
                {tanqueSel && <p className="text-ink-dim text-xs mt-1">Disponível: {Number(tanqueSel.saldoAtual).toLocaleString('pt-BR')} L</p>}
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Litros *</label>
                  <input type="number" min="0" value={form.litros || ''} onChange={e => { setForm({ ...form, litros: e.target.value }); if (error) setError('') }} className="input" />
                </div>
                <div>
                  <label className="label">Data</label>
                  <input type="date" value={form.data || ''} onChange={e => setForm({ ...form, data: e.target.value })} className="input" />
                </div>
                <div>
                  <label className="label">Tipo de medidor</label>
                  <select value={form.tipoMedidor || 'horimetro'} onChange={e => setForm({ ...form, tipoMedidor: e.target.value })} className="input">
                    <option value="horimetro">Horímetro (horas)</option>
                    <option value="hodometro">Hodômetro (km)</option>
                  </select>
                </div>
                <div>
                  <label className="label">Leitura do medidor</label>
                  <input type="number" min="0" value={form.medidor || ''} onChange={e => { setForm({ ...form, medidor: e.target.value }); if (error) setError('') }} className="input" placeholder={form.tipoMedidor === 'hodometro' ? 'km atual' : 'horas atuais'} />
                </div>
              </div>
              {tanqueSel && (
                <div className="rounded-lg border border-brand-border bg-brand-subtle px-3 py-2 text-sm">
                  {tanqueSel.custoMedio != null ? (
                    <>
                      Custo estimado:{' '}
                      <strong>
                        R$ {(Number(form.litros || 0) * Number(tanqueSel.custoMedio)).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </strong>{' '}
                      <span className="text-ink-dim">
                        ({Number(form.litros || 0).toLocaleString('pt-BR')} L × R$ {Number(tanqueSel.custoMedio).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}/L)
                      </span>
                    </>
                  ) : (
                    <span className="text-ink-dim">Este tanque ainda não tem entradas com preço — o custo ficará em branco. Registre uma entrada com preço na aba Entradas.</span>
                  )}
                </div>
              )}
              <div>
                <label className="label">Observação</label>
                <input value={form.observacao || ''} onChange={e => setForm({ ...form, observacao: e.target.value })} className="input" placeholder="Opcional" />
              </div>
              <p className="text-ink-dim text-xs">O custo é calculado automaticamente pelo preço médio das entradas do tanque. O consumo (L/{form.tipoMedidor === 'hodometro' ? 'km' : 'h'}) vem da leitura do abastecimento anterior desta máquina.</p>
            </div>
            <div className="modal-footer">
              <button onClick={() => setShowModal(false)} className="btn-secondary flex-1 justify-center">Cancelar</button>
              <button onClick={handleSave} disabled={saving} className="btn-primary flex-1 justify-center">
                {saving ? <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : 'Registrar abastecimento'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
