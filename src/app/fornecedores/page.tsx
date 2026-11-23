'use client'
import { useEffect, useState } from 'react'
import Cookies from 'js-cookie'
import api from '@/lib/api'
import SemPermissao from '@/components/ui/SemPermissao'
import { mensagemErro } from '@/lib/erros'
import { Plus, Search, RefreshCw, X, Edit2, Trash2, Truck, Factory, User, Mail } from 'lucide-react'

interface Fornecedor {
  id: string; tipoPessoa: 'FISICA' | 'JURIDICA'; nome: string; nomeFiscal?: string; cpfCnpj?: string
  inscricaoEstadualIndicador?: string; inscricaoEstadual?: string
  telefone?: string; email?: string; emailsAdicionais?: string[]
  pais?: string; cep?: string; estado?: string; cidade?: string; bairro?: string
  logradouro?: string; numero?: string; complemento?: string
  observacoes?: string; status: string
}

const vazio = (): Partial<Fornecedor> => ({ tipoPessoa: 'JURIDICA', pais: 'Brasil', status: 'ativo', emailsAdicionais: [] })

export default function FornecedoresPage() {
  const [autorizado, setAutorizado] = useState<boolean | null>(null)
  const [canEdit, setCanEdit] = useState(false)
  const [items, setItems] = useState<Fornecedor[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [form, setForm] = useState<Partial<Fornecedor>>(vazio())
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')

  useEffect(() => {
    const u = Cookies.get('user')
    if (!u) { setAutorizado(false); return }
    const parsed = JSON.parse(u)
    const adm = parsed.perfil === 'admin'
    const perm = parsed.permissoes || {}
    const ver = adm || perm?.fornecedores?.ver === true
    setAutorizado(ver)
    setCanEdit(adm || perm?.fornecedores?.criar === true || perm?.fornecedores?.editar === true)
  }, [])

  const load = async () => {
    setLoading(true)
    try { const { data } = await api.get('/fornecedores'); setItems(Array.isArray(data) ? data : []) }
    catch { setItems([]) } finally { setLoading(false) }
  }
  useEffect(() => { if (autorizado) load() }, [autorizado])

  if (autorizado === null) return null
  if (!autorizado) return <SemPermissao />

  const upd = (k: string, v: any) => { setForm(f => ({ ...f, [k]: v })); setErr('') }
  const openCreate = () => { setForm(vazio()); setEditId(null); setErr(''); setShowModal(true) }
  const openEdit = (f: Fornecedor) => { setForm({ ...f, emailsAdicionais: f.emailsAdicionais || [] }); setEditId(f.id); setErr(''); setShowModal(true) }

  const setEmailAdd = (i: number, v: string) => {
    const arr = [...(form.emailsAdicionais || [])]; arr[i] = v; upd('emailsAdicionais', arr)
  }
  const addEmail = () => { if ((form.emailsAdicionais || []).length < 5) upd('emailsAdicionais', [...(form.emailsAdicionais || []), '']) }
  const rmEmail = (i: number) => upd('emailsAdicionais', (form.emailsAdicionais || []).filter((_, idx) => idx !== i))

  const save = async () => {
    if (!form.nome?.trim()) { setErr('Informe o apelido/nome do fornecedor'); return }
    setSaving(true); setErr('')
    try {
      const payload = { ...form, emailsAdicionais: (form.emailsAdicionais || []).filter(e => e.trim()) }
      if (editId) await api.put(`/fornecedores/${editId}`, payload)
      else        await api.post('/fornecedores', payload)
      setShowModal(false); load()
    } catch (e) { setErr(mensagemErro(e)) } finally { setSaving(false) }
  }

  const excluir = async (f: Fornecedor) => {
    if (!confirm(`Excluir o fornecedor "${f.nome}"?`)) return
    try { await api.delete(`/fornecedores/${f.id}`); load() } catch (e) { alert(mensagemErro(e)) }
  }

  const filtered = items.filter(f => {
    if (!search) return true
    const q = search.toLowerCase()
    return f.nome.toLowerCase().includes(q) || (f.nomeFiscal || '').toLowerCase().includes(q) || (f.cpfCnpj || '').includes(q)
  })

  const isPJ = form.tipoPessoa === 'JURIDICA'

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 600, color: 'var(--ink)' }}>Fornecedores</h1>
          <p style={{ fontSize: 12, color: 'var(--ink-dim)' }}>{items.length} fornecedor{items.length !== 1 ? 'es' : ''} · usados nas entradas de Estoque e Diesel</p>
        </div>
        <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
          <button className="btn-icon" onClick={load} title="Atualizar"><RefreshCw size={14} /></button>
          {canEdit && <button className="btn-primary" onClick={openCreate}><Plus size={14} /> Novo fornecedor</button>}
        </div>
      </div>

      <div className="search-bar">
        <Search size={14} style={{ color: 'var(--ink-dim)' }} />
        <input placeholder="Buscar por nome, razão fiscal ou CPF/CNPJ..." value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div className="loading-center"><div className="spinner" /></div>
        ) : filtered.length === 0 ? (
          <div className="empty-state"><Truck className="empty-state-icon" /><div className="empty-state-text">Nenhum fornecedor cadastrado</div></div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr><th>Fornecedor</th><th>Tipo</th><th>CPF/CNPJ</th><th>Contato</th><th>Cidade/UF</th><th>Status</th>{canEdit && <th style={{ textAlign: 'right' }}>Ações</th>}</tr>
              </thead>
              <tbody>
                {filtered.map(f => (
                  <tr key={f.id} style={canEdit ? { cursor: 'pointer' } : undefined} onClick={canEdit ? () => openEdit(f) : undefined}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        {f.tipoPessoa === 'FISICA' ? <User size={14} style={{ color: 'var(--ink-dim)' }} /> : <Factory size={14} style={{ color: 'var(--ink-dim)' }} />}
                        <div>
                          <div style={{ fontWeight: 500 }}>{f.nome}</div>
                          {f.nomeFiscal && <div style={{ fontSize: 11, color: 'var(--ink-dim)' }}>{f.nomeFiscal}</div>}
                        </div>
                      </div>
                    </td>
                    <td style={{ fontSize: 12, color: 'var(--ink-soft)' }}>{f.tipoPessoa === 'FISICA' ? 'Física' : 'Jurídica'}</td>
                    <td style={{ fontSize: 12, color: 'var(--ink-soft)' }}>{f.cpfCnpj || '—'}</td>
                    <td style={{ fontSize: 12, color: 'var(--ink-soft)' }}>{f.telefone || f.email || '—'}</td>
                    <td style={{ fontSize: 12, color: 'var(--ink-soft)' }}>{[f.cidade, f.estado].filter(Boolean).join('/') || '—'}</td>
                    <td><span className={f.status === 'ativo' ? 'badge-green' : 'badge-red'}>{f.status}</span></td>
                    {canEdit && (
                      <td onClick={e => e.stopPropagation()}>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 4 }}>
                          <button className="btn-icon" onClick={() => openEdit(f)}><Edit2 size={13} /></button>
                          <button className="btn-icon btn-icon-danger" onClick={() => excluir(f)}><Trash2 size={13} /></button>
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
          <div className="modal-panel" style={{ maxWidth: 640, width: '95vw', maxHeight: '92vh', overflowY: 'auto' }}>
            <div className="modal-header">
              <span className="modal-title">{editId ? 'Editar fornecedor' : 'Novo fornecedor'}</span>
              <button onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', color: 'var(--ink-dim)', cursor: 'pointer' }}><X size={16} /></button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {err && <div className="alert-error">{err}</div>}

              <Secao titulo="Informações gerais">
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <label className="label">Tipo de pessoa *</label>
                    <select className="input" value={form.tipoPessoa} onChange={e => upd('tipoPessoa', e.target.value)}>
                      <option value="JURIDICA">Jurídica</option>
                      <option value="FISICA">Física</option>
                    </select>
                  </div>
                  <div>
                    <label className="label">{isPJ ? 'CNPJ' : 'CPF'}</label>
                    <input className="input" value={form.cpfCnpj || ''} onChange={e => upd('cpfCnpj', e.target.value)} />
                  </div>
                </div>
                <div>
                  <label className="label">Apelido / nome *</label>
                  <input className="input" value={form.nome || ''} onChange={e => upd('nome', e.target.value)} placeholder="Nome de identificação no sistema" />
                </div>
                <div>
                  <label className="label">Nome fiscal</label>
                  <input className="input" value={form.nomeFiscal || ''} onChange={e => upd('nomeFiscal', e.target.value)} placeholder="Razão social (NF-e)" />
                </div>
              </Secao>

              <Secao titulo="Inscrição estadual">
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <label className="label">Indicador</label>
                    <select className="input" value={form.inscricaoEstadualIndicador || ''} onChange={e => upd('inscricaoEstadualIndicador', e.target.value)}>
                      <option value="">Selecione...</option>
                      <option value="CONTRIBUINTE">Contribuinte ICMS</option>
                      <option value="ISENTO">Isento</option>
                      <option value="NAO_CONTRIBUINTE">Não contribuinte</option>
                    </select>
                  </div>
                  <div>
                    <label className="label">Número</label>
                    <input className="input" value={form.inscricaoEstadual || ''} onChange={e => upd('inscricaoEstadual', e.target.value)} />
                  </div>
                </div>
              </Secao>

              <Secao titulo="Contato">
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <label className="label">Telefone</label>
                    <input className="input" value={form.telefone || ''} onChange={e => upd('telefone', e.target.value)} />
                  </div>
                  <div>
                    <label className="label">E-mail</label>
                    <input className="input" type="email" value={form.email || ''} onChange={e => upd('email', e.target.value)} />
                  </div>
                </div>
                <div>
                  <label className="label">E-mails adicionais (recebem cópia da NF-e, até 5)</label>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {(form.emailsAdicionais || []).map((em, i) => (
                      <div key={i} style={{ display: 'flex', gap: 6 }}>
                        <input className="input" type="email" value={em} onChange={e => setEmailAdd(i, e.target.value)} placeholder="email@exemplo.com" />
                        <button className="btn-icon btn-icon-danger" onClick={() => rmEmail(i)}><X size={13} /></button>
                      </div>
                    ))}
                    {(form.emailsAdicionais || []).length < 5 && (
                      <button className="btn-secondary" style={{ alignSelf: 'flex-start' }} onClick={addEmail}><Mail size={12} /> Adicionar e-mail</button>
                    )}
                  </div>
                </div>
              </Secao>

              <Secao titulo="Endereço">
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div><label className="label">País</label><input className="input" value={form.pais || ''} onChange={e => upd('pais', e.target.value)} /></div>
                  <div><label className="label">CEP</label><input className="input" value={form.cep || ''} onChange={e => upd('cep', e.target.value)} /></div>
                  <div><label className="label">Estado</label><input className="input" value={form.estado || ''} onChange={e => upd('estado', e.target.value)} placeholder="UF" /></div>
                  <div><label className="label">Cidade</label><input className="input" value={form.cidade || ''} onChange={e => upd('cidade', e.target.value)} /></div>
                  <div><label className="label">Bairro</label><input className="input" value={form.bairro || ''} onChange={e => upd('bairro', e.target.value)} /></div>
                  <div><label className="label">Logradouro</label><input className="input" value={form.logradouro || ''} onChange={e => upd('logradouro', e.target.value)} /></div>
                  <div><label className="label">Número</label><input className="input" value={form.numero || ''} onChange={e => upd('numero', e.target.value)} /></div>
                  <div><label className="label">Complemento</label><input className="input" value={form.complemento || ''} onChange={e => upd('complemento', e.target.value)} /></div>
                </div>
              </Secao>

              <Secao titulo="Outras informações">
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <label className="label">Status</label>
                    <select className="input" value={form.status || 'ativo'} onChange={e => upd('status', e.target.value)}>
                      <option value="ativo">Ativo</option>
                      <option value="inativo">Inativo</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="label">Observações</label>
                  <textarea className="input" rows={2} maxLength={300} value={form.observacoes || ''} onChange={e => upd('observacoes', e.target.value)} style={{ resize: 'vertical' }} />
                </div>
              </Secao>
            </div>
            <div className="modal-footer" style={{ justifyContent: 'flex-end' }}>
              <button className="btn-secondary" onClick={() => setShowModal(false)}>Cancelar</button>
              <button className="btn-primary" onClick={save} disabled={saving}>
                {saving ? <span className="spinner" style={{ width: 14, height: 14 }} /> : editId ? 'Salvar' : 'Cadastrar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--ink-dim)', letterSpacing: '.06em', textTransform: 'uppercase', borderBottom: '1px solid var(--line)', paddingBottom: 6 }}>{titulo}</div>
      {children}
    </div>
  )
}
