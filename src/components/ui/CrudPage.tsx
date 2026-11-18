'use client'
import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import api from '@/lib/api'
import Cookies from 'js-cookie'
import { Plus, Trash2, Edit, Search, RefreshCw, X } from 'lucide-react'
import { formatarData } from '@/lib/dates'
import { mensagemErro } from '@/lib/erros'

interface FieldDef {
  key: string
  label: string
  type?: string
  required?: boolean
  options?: string[]
}

interface CrudPageProps {
  title: string
  endpoint: string
  fields: FieldDef[]
  icon?: React.ReactNode
  fazendaId?: string
  safraId?: string
}

export default function CrudPage({ title, endpoint, fields, fazendaId, safraId }: CrudPageProps) {
  const router = useRouter()
  const [items, setItems] = useState<Record<string, unknown>[]>([])
  const [loading, setLoading] = useState(false)
  const [search, setSearch] = useState('')

  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing] = useState<Record<string, unknown> | null>(null)
  const [form, setForm] = useState<Record<string, any>>({})
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const [perfil] = useState<string>(() => {
    try { const u = Cookies.get('user'); return u ? JSON.parse(u).perfil || '' : '' } catch { return '' }
  })
  const [permissoes] = useState<Record<string, any>>(() => {
    try { const u = Cookies.get('user'); return u ? JSON.parse(u).permissoes || {} : {} } catch { return {} }
  })

  const getModulo = () => {
    if (endpoint.includes('financeiro'))   return 'financeiro'
    if (endpoint.includes('clientes'))     return 'clientes'
    if (endpoint.includes('contratos'))    return 'contratos'
    if (endpoint.includes('estoque'))      return 'estoque'
    if (endpoint.includes('fornecedores')) return 'fornecedores'
    if (endpoint.includes('maquinarios'))  return 'maquinarios'
    if (endpoint.includes('documentos'))   return 'documentos'
    if (endpoint.includes('produtor'))     return 'produtor'
    return null
  }

  const modulo    = getModulo()
  const isAdmin   = perfil === 'admin'
  const perm      = modulo ? (permissoes[modulo] || {}) : {}
  const canCreate = isAdmin || perm.criar   === true
  const canEdit   = isAdmin || perm.editar  === true
  const canDelete = isAdmin || perm.deletar === true
  const isFinanceiro = endpoint.includes('financeiro')

  const load = useCallback(async () => {
    let url = endpoint
    const params: string[] = []
    if (fazendaId && fazendaId !== '') params.push(`fazendaId=${fazendaId}`)
    if (safraId   && safraId   !== '') params.push(`safraId=${safraId}`)
    if (params.length > 0) url += `?${params.join('&')}`
    setLoading(true)
    try {
      const { data } = await api.get(url)
      setItems(Array.isArray(data) ? data : [])
    } catch {
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [endpoint, fazendaId, safraId])

  useEffect(() => { load() }, [load])

  const handleNew = () => {
    if (isFinanceiro) { router.push('/financeiro/novo'); return }
    setEditing(null)
    const initial: Record<string, any> = {}
    fields.forEach(f => { initial[f.key] = '' })
    setError('')
    setForm(initial)
    setShowModal(true)
  }

  const handleEdit = (item: Record<string, unknown>) => {
    if (isFinanceiro) { router.push(`/financeiro/editar/${item.id}`); return }
    setEditing(item)
    const initial: Record<string, any> = {}
    fields.forEach(f => {
      const v = item[f.key]
      initial[f.key] = f.type === 'date' && typeof v === 'string' && v ? v.split('T')[0] : (v ?? '')
    })
    setError('')
    setForm(initial)
    setShowModal(true)
  }

  const handleSave = async () => {
    const faltando = fields.find(f => f.required && !String(form[f.key] ?? '').trim())
    if (faltando) { setError(`Preencha o campo "${faltando.label}"`); return }
    setSaving(true)
    setError('')
    try {
      const payload: Record<string, any> = {}
      fields.forEach(f => {
        const v = form[f.key]
        if (v !== '' && v !== undefined && v !== null) payload[f.key] = v
      })
      if (editing) await api.put(`${endpoint}/${editing.id}`, payload)
      else await api.post(endpoint, payload)
      setShowModal(false)
      load()
    } catch (e: unknown) {
      const err = e as { response?: { data?: { message?: string } } }
      setError(err.response?.data?.message || 'Erro ao salvar')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: unknown) => {
    if (!confirm('Confirmar exclusão?')) return
    try { await api.delete(`${endpoint}/${id}`); load() } catch (e) { alert(mensagemErro(e)) }
  }

  const filtered = items.filter(item =>
    fields.some(f => String(item[f.key] || '').toLowerCase().includes(search.toLowerCase()))
  )
  const displayFields = fields.slice(0, 4)

  const renderCell = (item: Record<string, unknown>, f: FieldDef) => {
    const val = String(item[f.key] || '-')
    if (f.key === 'tipo') {
      return (
        <span className={val === 'RECEITA' ? 'badge-green' : 'badge-red'}>
          {val}
        </span>
      )
    }
    if (f.key === 'status') {
      const cls: Record<string, string> = {
        pago: 'badge-green', Pago: 'badge-green',
        pendente: 'badge-amber', Pendente: 'badge-amber',
        'Em Aberto': 'badge-blue',
        inativo: 'badge-red', Inativo: 'badge-red',
        ativo: 'badge-green', Ativo: 'badge-green',
      }
      return <span className={cls[val] || 'badge-neutral'}>{val}</span>
    }
    if (f.key === 'valor') {
      const num = parseFloat(val)
      if (!isNaN(num)) {
        const isReceita = item['tipo'] === 'RECEITA'
        return (
          <span style={{ color: isReceita ? 'var(--status-green)' : 'var(--status-red)', fontWeight: 500 }}>
            {isReceita ? '+' : '-'}
            {num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
          </span>
        )
      }
    }
    if ((f.type === 'date' || f.key === 'data' || f.key === 'dataVencimento') && val && val !== '-') {
      return <span style={{ display: 'block', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{formatarData(val)}</span>
    }
    return <span style={{ display: 'block', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{val}</span>
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

      {/* Page header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 600, color: 'var(--ink)', lineHeight: 1.2, marginBottom: 2 }}>{title}</h1>
          <p style={{ fontSize: 12, color: 'var(--ink-dim)' }}>
            {items.length} registro{items.length !== 1 ? 's' : ''} encontrado{items.length !== 1 ? 's' : ''}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
          <button onClick={load} className="btn-icon" title="Atualizar">
            <RefreshCw size={14} />
          </button>
          {canCreate && (
            <button onClick={handleNew} className="btn-primary">
              <Plus size={14} /> Novo
            </button>
          )}
        </div>
      </div>

      {/* Table card */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {/* Search */}
        <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--line)' }}>
          <div className="search-bar" style={{ maxWidth: 360 }}>
            <Search size={13} style={{ color: 'var(--ink-dim)', flexShrink: 0 }} />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder={`Buscar em ${title.toLowerCase()}...`}
            />
          </div>
        </div>

        {loading ? (
          <div className="loading-center"><div className="spinner" /></div>
        ) : filtered.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-text">Nenhum registro encontrado</div>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  {displayFields.map(f => <th key={f.key}>{f.label}</th>)}
                  {(canEdit || canDelete) && <th style={{ textAlign: 'right' }}>Ações</th>}
                </tr>
              </thead>
              <tbody>
                {filtered.map((item, i) => (
                  <tr
                    key={String(item.id || i)}
                    style={{ cursor: canEdit ? 'pointer' : 'default' }}
                    onClick={() => canEdit && handleEdit(item)}
                  >
                    {displayFields.map(f => (
                      <td key={f.key}>{renderCell(item, f)}</td>
                    ))}
                    {(canEdit || canDelete) && (
                      <td onClick={e => e.stopPropagation()}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 4 }}>
                          {canEdit && (
                            <button
                              onClick={() => handleEdit(item)}
                              className="btn-icon"
                              title="Editar"
                            >
                              <Edit size={13} />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              onClick={() => handleDelete(item.id)}
                              className="btn-icon btn-icon-danger"
                              title="Excluir"
                            >
                              <Trash2 size={13} />
                            </button>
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

      {/* Modal */}
      {showModal && (
        <div className="modal-backdrop">
          <div className="modal-panel">
            <div className="modal-header">
              <h2 className="modal-title">
                {editing ? `Editar ${title}` : 'Novo registro'}
              </h2>
              <button
                onClick={() => setShowModal(false)}
                className="btn-icon"
              >
                <X size={14} />
              </button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {error && <div className="alert-error">{error}</div>}
              {fields.map(f => (
                <div key={f.key}>
                  <label className="label">
                    {f.label}
                    {f.required && <span style={{ color: 'var(--status-red)', marginLeft: 2 }}>*</span>}
                  </label>
                  {f.options ? (
                    <select
                      value={form[f.key] ?? ''}
                      onChange={e => setForm({ ...form, [f.key]: e.target.value })}
                      className="input"
                    >
                      <option value="">Selecione...</option>
                      {f.options.map(o => <option key={o} value={o}>{o}</option>)}
                    </select>
                  ) : (
                    <input
                      type={f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : 'text'}
                      value={form[f.key] ?? ''}
                      onChange={e => setForm({ ...form, [f.key]: e.target.value })}
                      className="input"
                    />
                  )}
                </div>
              ))}
            </div>
            <div className="modal-footer">
              <button onClick={() => setShowModal(false)} className="btn-secondary" style={{ flex: 1, justifyContent: 'center' }}>
                Cancelar
              </button>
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
