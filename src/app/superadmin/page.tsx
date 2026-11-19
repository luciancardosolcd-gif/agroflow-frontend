'use client'
import { useEffect, useState } from 'react'
import api from '@/lib/api'
import { mensagemErro } from '@/lib/erros'
import { formatarData } from '@/lib/dates'
import { Plus, Search, RefreshCw, Building2, Ban, CheckCircle2, X, Users } from 'lucide-react'

interface Tenant {
  id: string; nome: string; status: string; plano: string
  documento?: string; cidade?: string; estado?: string
  totalMembros: number; createdAt: string
}

export default function SuperAdminPage() {
  const [tenants, setTenants] = useState<Tenant[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [msgErro, setMsgErro] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState<Record<string, any>>({ plano: 'trial' })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const load = async () => {
    setLoading(true)
    try {
      const { data } = await api.get('/platform/tenants')
      setTenants(Array.isArray(data) ? data : [])
    } catch { setTenants([]) } finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])

  const openCreate = () => { setForm({ plano: 'trial' }); setError(''); setShowModal(true) }

  const handleCreate = async () => {
    if (!form.nome?.trim()) { setError('Informe o nome da fazenda'); return }
    if (!form.adminNome?.trim()) { setError('Informe o nome do administrador'); return }
    if (!form.adminEmail?.trim()) { setError('Informe o email do administrador'); return }
    if (!form.adminSenha || form.adminSenha.length < 6) { setError('A senha do admin deve ter no mínimo 6 caracteres'); return }
    setSaving(true); setError('')
    try {
      await api.post('/platform/tenants', form)
      setShowModal(false); load()
    } catch (e) { setError(mensagemErro(e)) } finally { setSaving(false) }
  }

  const toggleStatus = async (t: Tenant) => {
    const novo = t.status === 'ativo' ? 'suspenso' : 'ativo'
    const acao = novo === 'suspenso' ? 'Suspender' : 'Reativar'
    if (!confirm(`${acao} a fazenda "${t.nome}"?`)) return
    try { await api.patch(`/platform/tenants/${t.id}`, { status: novo }); setMsgErro(''); load() }
    catch (e) { setMsgErro(mensagemErro(e)) }
  }

  const filtered = tenants.filter(t => t.nome.toLowerCase().includes(search.toLowerCase()))
  const ativas = tenants.filter(t => t.status === 'ativo').length
  const suspensas = tenants.filter(t => t.status !== 'ativo').length
  const statusBadge = (s: string) => s === 'ativo' ? 'badge-green' : s === 'suspenso' ? 'badge-amber' : 'badge-red'
  const upd = (k: string, v: any) => { setForm({ ...form, [k]: v }); if (error) setError('') }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 600, color: 'var(--ink)' }}>Fazendas</h1>
          <p style={{ fontSize: 12, color: 'var(--ink-dim)' }}>{tenants.length} conta{tenants.length !== 1 ? 's' : ''} na plataforma</p>
        </div>
        <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
          <button className="btn-icon" onClick={load} title="Atualizar"><RefreshCw size={14} /></button>
          <button className="btn-primary" onClick={openCreate}><Plus size={14} /> Nova fazenda</button>
        </div>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12 }}>
        <div className="card" style={{ padding: '14px 16px' }}><div className="stat-value">{tenants.length}</div><div className="stat-label">Fazendas</div></div>
        <div className="card" style={{ padding: '14px 16px' }}><div className="stat-value" style={{ color: 'var(--status-green)' }}>{ativas}</div><div className="stat-label">Ativas</div></div>
        <div className="card" style={{ padding: '14px 16px' }}><div className="stat-value" style={{ color: 'var(--status-amber)' }}>{suspensas}</div><div className="stat-label">Suspensas / Canceladas</div></div>
      </div>

      {msgErro && (
        <div className="alert-error" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <span>{msgErro}</span>
          <button onClick={() => setMsgErro('')} style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', opacity: .7 }}><X size={14} /></button>
        </div>
      )}

      {/* Search */}
      <div className="search-bar">
        <Search size={14} style={{ color: 'var(--ink-dim)' }} />
        <input placeholder="Buscar fazenda..." value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      {/* Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div className="loading-center"><div className="spinner" /></div>
        ) : filtered.length === 0 ? (
          <div className="empty-state"><Building2 className="empty-state-icon" /><div className="empty-state-text">Nenhuma fazenda cadastrada</div></div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Fazenda</th><th>Plano</th><th>Membros</th><th>Criada</th><th>Status</th>
                  <th style={{ textAlign: 'right' }}>Ações</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(t => (
                  <tr key={t.id}>
                    <td>
                      <div style={{ fontWeight: 500 }}>{t.nome}</div>
                      {(t.cidade || t.estado) && (
                        <div style={{ fontSize: 11, color: 'var(--ink-dim)' }}>{[t.cidade, t.estado].filter(Boolean).join(' · ')}</div>
                      )}
                    </td>
                    <td style={{ textTransform: 'capitalize', color: 'var(--ink-soft)' }}>{t.plano}</td>
                    <td>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--ink-soft)' }}>
                        <Users size={13} />{t.totalMembros}
                      </span>
                    </td>
                    <td style={{ color: 'var(--ink-soft)', fontSize: 12 }}>{formatarData(t.createdAt)}</td>
                    <td><span className={statusBadge(t.status)}>{t.status}</span></td>
                    <td>
                      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                        <button
                          className={t.status === 'ativo' ? 'btn-icon btn-icon-danger' : 'btn-icon'}
                          title={t.status === 'ativo' ? 'Suspender' : 'Reativar'}
                          onClick={() => toggleStatus(t)}
                        >
                          {t.status === 'ativo' ? <Ban size={14} /> : <CheckCircle2 size={14} />}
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

      {/* Modal criar fazenda */}
      {showModal && (
        <div className="modal-backdrop">
          <div className="modal-panel" style={{ maxWidth: 520 }}>
            <div className="modal-header">
              <span className="modal-title">Nova fazenda</span>
              <button onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', color: 'var(--ink-dim)', cursor: 'pointer' }}><X size={16} /></button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {error && <div className="alert-error">{error}</div>}

              <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--ink-dim)', letterSpacing: '.05em' }}>DADOS DA FAZENDA</div>
              <div>
                <label className="label">Nome da fazenda *</label>
                <input className="input" value={form.nome || ''} onChange={e => upd('nome', e.target.value)} placeholder="Ex: Fazenda Santa Maria" />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label className="label">Documento (CNPJ/CPF)</label>
                  <input className="input" value={form.documento || ''} onChange={e => upd('documento', e.target.value)} />
                </div>
                <div>
                  <label className="label">Plano</label>
                  <select className="input" value={form.plano || 'trial'} onChange={e => upd('plano', e.target.value)}>
                    <option value="trial">Trial</option>
                    <option value="basico">Básico</option>
                    <option value="pro">Pro</option>
                  </select>
                </div>
                <div>
                  <label className="label">Cidade</label>
                  <input className="input" value={form.cidade || ''} onChange={e => upd('cidade', e.target.value)} />
                </div>
                <div>
                  <label className="label">Estado</label>
                  <input className="input" value={form.estado || ''} onChange={e => upd('estado', e.target.value)} />
                </div>
              </div>

              <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--ink-dim)', letterSpacing: '.05em', marginTop: 2 }}>ADMINISTRADOR DA FAZENDA</div>
              <div>
                <label className="label">Nome *</label>
                <input className="input" value={form.adminNome || ''} onChange={e => upd('adminNome', e.target.value)} />
              </div>
              <div>
                <label className="label">Email *</label>
                <input className="input" type="email" autoComplete="off" value={form.adminEmail || ''} onChange={e => upd('adminEmail', e.target.value)} placeholder="admin@fazenda.com" />
              </div>
              <div>
                <label className="label">Senha *</label>
                <input className="input" type="password" autoComplete="new-password" value={form.adminSenha || ''} onChange={e => upd('adminSenha', e.target.value)} placeholder="Mínimo 6 caracteres" />
              </div>
            </div>
            <div className="modal-footer" style={{ justifyContent: 'flex-end' }}>
              <button className="btn-secondary" onClick={() => setShowModal(false)}>Cancelar</button>
              <button className="btn-primary" onClick={handleCreate} disabled={saving}>
                {saving ? <span className="spinner" style={{ width: 14, height: 14 }} /> : 'Criar fazenda'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
