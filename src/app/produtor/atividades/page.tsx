'use client'
import { useState, useEffect, useCallback } from 'react'
import api from '@/lib/api'
import { mensagemErro } from '@/lib/erros'
import { formatarData } from '@/lib/dates'
import {
  Plus, Search, RefreshCw, ClipboardList, X, Trash2,
  Layers, Sprout, Wheat, FlaskConical, Droplets, Tractor,
  Eye, MoreHorizontal, ChevronDown, Package, AlertCircle,
} from 'lucide-react'

// ─── Types ────────────────────────────────────────────────────────────────────

type TipoAtividade =
  | 'PREPARO_SOLO' | 'TRATAMENTO_SEMENTE' | 'PLANTIO'
  | 'FERTILIZACAO' | 'APLICACAO' | 'COLHEITA'
  | 'MONITORAMENTO' | 'OUTRO'

type StatusAtividade = 'A_FAZER' | 'EM_PROGRESSO' | 'REVISAR' | 'CONCLUIDA'

interface AtividadeTalhao   { talhaoId: string; nome: string; percentual: number; hectares: number }
interface AtividadeInsumo   { insumoId?: string; localEstoqueId?: string; nome: string; unidade: string; dosePorHa: number; total: number }
interface AtividadeMaquinario { maquinarioId: string; nome: string }
interface AtividadeEquipe   { userId: string; nome: string }

interface Atividade {
  id: string; tenantId: string; safraId?: string; safraNome?: string
  codigo: number; tipo: TipoAtividade; operacao?: string
  kind: 'PLANEJAMENTO' | 'REALIZACAO'; status: StatusAtividade
  dataInicio?: string; dataFim?: string
  talhoes: AtividadeTalhao[]; insumos: AtividadeInsumo[]
  maquinarios: AtividadeMaquinario[]; equipe: AtividadeEquipe[]
  notas?: string; createdAt: string
}

interface Safra       { id: string; nome: string; cultura?: string }
interface Talhao      { id: string; nome: string; area_hectares?: number }
interface Maquinario  { id: string; nome: string }
interface User        { id: string; nome: string; email: string }
interface InsumoCat   { id: string; nome: string; unidade?: string; tipo?: string; status?: string }
interface LocalEstoque{ id: string; nome: string; isPadrao?: boolean }
interface SaldoEstoque{ insumoId: string; localId: string; saldo: number }

// ─── Constantes ───────────────────────────────────────────────────────────────

const TIPOS: { value: TipoAtividade; label: string; icon: React.ElementType; color: string }[] = [
  { value: 'PREPARO_SOLO',       label: 'Preparo do Solo',      icon: Layers,       color: 'var(--status-orange)' },
  { value: 'TRATAMENTO_SEMENTE', label: 'Tratamento de Semente',icon: Sprout,       color: 'var(--status-green)'  },
  { value: 'PLANTIO',            label: 'Plantio',              icon: Wheat,        color: 'var(--status-green)'  },
  { value: 'FERTILIZACAO',       label: 'Fertilização',         icon: FlaskConical, color: 'var(--status-blue)'   },
  { value: 'APLICACAO',          label: 'Aplicação',            icon: Droplets,     color: 'var(--status-blue)'   },
  { value: 'COLHEITA',           label: 'Colheita',             icon: Tractor,      color: 'var(--status-amber)'  },
  { value: 'MONITORAMENTO',      label: 'Monitoramento',        icon: Eye,          color: 'var(--status-purple)' },
  { value: 'OUTRO',              label: 'Outro',                icon: MoreHorizontal,color: 'var(--ink-dim)'      },
]

const TIPOS_COM_INSUMO: TipoAtividade[] = [
  'PREPARO_SOLO', 'TRATAMENTO_SEMENTE', 'PLANTIO', 'FERTILIZACAO', 'APLICACAO', 'OUTRO',
]

const UNIDADES = ['L', 'mL', 'kg', 'g', 't', 'L/ha', 'kg/ha', 'sc', 'un', 'cx']

const STATUS_CFG: Record<StatusAtividade, { label: string; badge: string }> = {
  A_FAZER:     { label: 'A Fazer',      badge: 'badge-blue'    },
  EM_PROGRESSO:{ label: 'Em Progresso', badge: 'badge-amber'   },
  REVISAR:     { label: 'Revisar',      badge: 'badge-red'     },
  CONCLUIDA:   { label: 'Concluída',    badge: 'badge-green'   },
}

function tipoLabel(v: TipoAtividade) { return TIPOS.find(t => t.value === v)?.label ?? v }
function codigoFmt(n: number) { return `#${String(n).padStart(3, '0')}` }
function totalHa(talhoes: AtividadeTalhao[]) {
  return talhoes.reduce((acc, t) => acc + (Number(t.hectares) * Number(t.percentual) / 100), 0)
}

// ─── Blank form ───────────────────────────────────────────────────────────────

function blankForm(): Partial<Atividade & { safraId: string; safraNome: string }> {
  return {
    tipo: undefined as any,
    operacao: '',
    kind: 'REALIZACAO',
    status: 'A_FAZER',
    safraId: '',
    safraNome: '',
    dataInicio: '',
    dataFim: '',
    talhoes: [],
    insumos: [],
    maquinarios: [],
    equipe: [],
    notas: '',
  }
}

// ─── Componente principal ─────────────────────────────────────────────────────

export default function AtividadesPage() {
  const [atividades, setAtividades]   = useState<Atividade[]>([])
  const [safras, setSafras]           = useState<Safra[]>([])
  const [talhoes, setTalhoes]         = useState<Talhao[]>([])
  const [maquinarios, setMaquinarios] = useState<Maquinario[]>([])
  const [users, setUsers]             = useState<User[]>([])
  const [catalogo, setCatalogo]       = useState<InsumoCat[]>([])
  const [locaisEstoque, setLocaisEstoque] = useState<LocalEstoque[]>([])
  const [saldos, setSaldos]           = useState<SaldoEstoque[]>([])
  const [loading, setLoading]         = useState(true)

  // Filtros da lista
  const [filterSafra,  setFilterSafra]  = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const [search, setSearch]             = useState('')

  // Modal
  const [showModal, setShowModal]       = useState(false)
  const [editId, setEditId]             = useState<string | null>(null)
  const [step, setStep]                 = useState<'tipo' | 'form'>('tipo')
  const [form, setForm]                 = useState<Partial<Atividade>>(blankForm())
  const [saving, setSaving]             = useState(false)
  const [formError, setFormError]       = useState('')

  // Sub-painel de seleção de talhões
  const [showTalhoesPanel, setShowTalhoesPanel] = useState(false)

  // ── Carregamento inicial ────────────────────────────────────────────────────
  const loadAtividades = useCallback(async () => {
    setLoading(true)
    try {
      const params: Record<string, string> = {}
      if (filterSafra)  params.safraId = filterSafra
      if (filterStatus) params.status  = filterStatus
      const { data } = await api.get('/atividades', { params })
      setAtividades(Array.isArray(data) ? data : [])
    } catch { setAtividades([]) } finally { setLoading(false) }
  }, [filterSafra, filterStatus])

  useEffect(() => { loadAtividades() }, [loadAtividades])

  const loadEstoque = useCallback(() => {
    Promise.all([
      api.get('/estoque').catch(() => ({ data: [] })),
      api.get('/estoque/locais/lista').catch(() => ({ data: [] })),
      api.get('/estoque/saldos').catch(() => ({ data: [] })),
    ]).then(([c, l, sal]) => {
      setCatalogo(Array.isArray(c.data) ? c.data : [])
      setLocaisEstoque(Array.isArray(l.data) ? l.data : [])
      setSaldos(Array.isArray(sal.data) ? sal.data : [])
    })
  }, [])

  useEffect(() => {
    Promise.all([
      api.get('/safras').catch(() => ({ data: [] })),
      api.get('/talhoes').catch(() => ({ data: [] })),
      api.get('/maquinarios').catch(() => ({ data: [] })),
      api.get('/users').catch(() => ({ data: [] })),
    ]).then(([s, t, m, u]) => {
      setSafras(Array.isArray(s.data) ? s.data : [])
      setTalhoes(Array.isArray(t.data) ? t.data : [])
      setMaquinarios(Array.isArray(m.data) ? m.data : [])
      setUsers(Array.isArray(u.data) ? u.data : [])
    })
    loadEstoque()
  }, [loadEstoque])

  // ── Filtro da lista ─────────────────────────────────────────────────────────
  const filtered = atividades.filter(a => {
    if (!search) return true
    const q = search.toLowerCase()
    return (
      (a.operacao?.toLowerCase().includes(q)) ||
      tipoLabel(a.tipo).toLowerCase().includes(q) ||
      (a.safraNome?.toLowerCase().includes(q)) ||
      a.talhoes.some(t => t.nome.toLowerCase().includes(q))
    )
  })

  // ── Modal helpers ───────────────────────────────────────────────────────────
  const openCreate = () => {
    setForm(blankForm())
    setEditId(null)
    setStep('tipo')
    setFormError('')
    setShowTalhoesPanel(false)
    setShowModal(true)
  }

  const openEdit = (a: Atividade) => {
    setForm({ ...a })
    setEditId(a.id)
    setStep('form')
    setFormError('')
    setShowTalhoesPanel(false)
    setShowModal(true)
  }

  const closeModal = () => { setShowModal(false); setEditId(null) }

  const upd = (k: string, v: any) => {
    setForm(f => ({ ...f, [k]: v }))
    setFormError('')
  }

  // ── Seleção de tipo ─────────────────────────────────────────────────────────
  const selectTipo = (tipo: TipoAtividade) => {
    setForm(f => ({ ...f, tipo }))
    setStep('form')
  }

  // ── Talhões ─────────────────────────────────────────────────────────────────
  const toggleTalhao = (talhao: Talhao) => {
    const current = (form.talhoes || []) as AtividadeTalhao[]
    const idx = current.findIndex(t => t.talhaoId === talhao.id)
    if (idx >= 0) {
      upd('talhoes', current.filter((_, i) => i !== idx))
    } else {
      const ha = Number(talhao.area_hectares) || 0
      upd('talhoes', [...current, { talhaoId: talhao.id, nome: talhao.nome, percentual: 100, hectares: ha }])
    }
  }

  const updateTalhaoPercent = (talhaoId: string, pct: number) => {
    const tals = (form.talhoes || []) as AtividadeTalhao[]
    const updated = tals.map(t => {
      if (t.talhaoId !== talhaoId) return t
      const tRef = talhoes.find(x => x.id === talhaoId)
      const haBase = Number(tRef?.area_hectares) || t.hectares
      return { ...t, percentual: pct, hectares: haBase * pct / 100 }
    })
    upd('talhoes', updated)
  }

  // ── Insumos ─────────────────────────────────────────────────────────────────
  const localPadrao = locaisEstoque.find(l => l.isPadrao)?.id || ''

  const addInsumo = () => {
    const insumos = [...(form.insumos || [])] as AtividadeInsumo[]
    upd('insumos', [...insumos, { insumoId: '', localEstoqueId: localPadrao, nome: '', unidade: 'L', dosePorHa: 0, total: 0 }])
  }

  const updateInsumo = (idx: number, field: keyof AtividadeInsumo, val: any) => {
    const insumos = [...(form.insumos || [])] as AtividadeInsumo[]
    const ins = { ...insumos[idx], [field]: val }
    // Ao escolher um insumo do catálogo, puxa nome e unidade
    if (field === 'insumoId') {
      const cat = catalogo.find(c => c.id === val)
      if (cat) { ins.nome = cat.nome; if (cat.unidade) ins.unidade = cat.unidade }
    }
    const ha = totalHa((form.talhoes || []) as AtividadeTalhao[])
    if (field === 'dosePorHa') ins.total = Number(val) * ha
    if (field === 'total' && ha > 0) ins.dosePorHa = Number(val) / ha
    insumos[idx] = ins
    upd('insumos', insumos)
  }

  // Saldo disponível de um insumo num local (para exibição)
  const saldoDe = (insumoId?: string, localId?: string) => {
    if (!insumoId || !localId) return null
    const s = saldos.find(x => x.insumoId === insumoId && x.localId === localId)
    return s ? s.saldo : 0
  }

  const removeInsumo = (idx: number) => {
    const insumos = (form.insumos || []) as AtividadeInsumo[]
    upd('insumos', insumos.filter((_, i) => i !== idx))
  }

  // ── Máquinas ─────────────────────────────────────────────────────────────────
  const toggleMaquinario = (m: Maquinario) => {
    const current = (form.maquinarios || []) as AtividadeMaquinario[]
    const idx = current.findIndex(x => x.maquinarioId === m.id)
    if (idx >= 0) upd('maquinarios', current.filter((_, i) => i !== idx))
    else upd('maquinarios', [...current, { maquinarioId: m.id, nome: m.nome }])
  }

  // ── Equipe ───────────────────────────────────────────────────────────────────
  const toggleUser = (u: User) => {
    const current = (form.equipe || []) as AtividadeEquipe[]
    const idx = current.findIndex(x => x.userId === u.id)
    if (idx >= 0) upd('equipe', current.filter((_, i) => i !== idx))
    else upd('equipe', [...current, { userId: u.id, nome: u.nome }])
  }

  // ── Safra ────────────────────────────────────────────────────────────────────
  const handleSafraChange = (safraId: string) => {
    const s = safras.find(x => x.id === safraId)
    setForm(f => ({ ...f, safraId, safraNome: s?.nome || '' }))
  }

  // ── Save ─────────────────────────────────────────────────────────────────────
  const handleSave = async () => {
    if (!form.tipo) { setFormError('Selecione o tipo de atividade'); return }
    setSaving(true); setFormError('')
    try {
      if (editId) await api.patch(`/atividades/${editId}`, form)
      else        await api.post('/atividades', form)
      closeModal()
      loadAtividades()
      loadEstoque()
    } catch (e) { setFormError(mensagemErro(e)) } finally { setSaving(false) }
  }

  const handleDelete = async (id: string, codigo: number) => {
    if (!confirm(`Excluir atividade ${codigoFmt(codigo)}?`)) return
    try { await api.delete(`/atividades/${id}`); loadAtividades(); loadEstoque() }
    catch (e) { alert(mensagemErro(e)) }
  }

  const handleStatusChange = async (id: string, status: StatusAtividade) => {
    try { await api.patch(`/atividades/${id}/status`, { status }); loadAtividades(); loadEstoque() }
    catch (e) { alert(mensagemErro(e)) }
  }

  // ── Render ────────────────────────────────────────────────────────────────────
  const selTalhoes = (form.talhoes || []) as AtividadeTalhao[]
  const selMaquinarios = (form.maquinarios || []) as AtividadeMaquinario[]
  const selEquipe = (form.equipe || []) as AtividadeEquipe[]
  const haTotal = totalHa(selTalhoes)
  const usaInsumos = TIPOS_COM_INSUMO.includes(form.tipo as TipoAtividade)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 600, color: 'var(--ink)' }}>Atividades</h1>
          <p style={{ fontSize: 12, color: 'var(--ink-dim)' }}>Registre operações agrícolas por safra e talhão</p>
        </div>
        <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
          <button className="btn-icon" onClick={loadAtividades} title="Atualizar"><RefreshCw size={14} /></button>
          <button className="btn-primary" onClick={openCreate}><Plus size={14} /> Nova atividade</button>
        </div>
      </div>

      {/* Filtros */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <div className="search-bar" style={{ flex: '1 1 180px', minWidth: 160 }}>
          <Search size={14} style={{ color: 'var(--ink-dim)' }} />
          <input placeholder="Buscar..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select
          className="input"
          style={{ flex: '0 0 auto', minWidth: 160 }}
          value={filterSafra}
          onChange={e => setFilterSafra(e.target.value)}
        >
          <option value="">Todas as safras</option>
          {safras.map(s => <option key={s.id} value={s.id}>{s.nome}</option>)}
        </select>
        <select
          className="input"
          style={{ flex: '0 0 auto', minWidth: 150 }}
          value={filterStatus}
          onChange={e => setFilterStatus(e.target.value)}
        >
          <option value="">Todos os status</option>
          {Object.entries(STATUS_CFG).map(([v, c]) => <option key={v} value={v}>{c.label}</option>)}
        </select>
      </div>

      {/* Tabela */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div className="loading-center"><div className="spinner" /></div>
        ) : filtered.length === 0 ? (
          <div className="empty-state">
            <ClipboardList className="empty-state-icon" />
            <div className="empty-state-text">
              {atividades.length === 0
                ? 'Nenhuma atividade registrada. Clique em "Nova atividade" para começar.'
                : 'Nenhuma atividade encontrada com os filtros atuais.'}
            </div>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Cód.</th>
                  <th>Tipo / Operação</th>
                  <th>Status</th>
                  <th>Safra</th>
                  <th>Talhões</th>
                  <th>Área (ha)</th>
                  <th>Período</th>
                  <th style={{ textAlign: 'right' }}>Ações</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(a => (
                  <tr
                    key={a.id}
                    style={{ cursor: 'pointer' }}
                    onClick={() => openEdit(a)}
                  >
                    <td style={{ fontFamily: 'monospace', fontSize: 12, color: 'var(--ink-dim)', whiteSpace: 'nowrap' }}>
                      {codigoFmt(a.codigo)}
                    </td>
                    <td>
                      <TipoCell tipo={a.tipo} operacao={a.operacao} />
                    </td>
                    <td onClick={e => e.stopPropagation()}>
                      <StatusSelect value={a.status} onChange={s => handleStatusChange(a.id, s)} />
                    </td>
                    <td style={{ color: 'var(--ink-soft)', fontSize: 12 }}>
                      {a.safraNome || <span style={{ color: 'var(--ink-dim)' }}>—</span>}
                    </td>
                    <td style={{ fontSize: 12, color: 'var(--ink-soft)', maxWidth: 180 }}>
                      {a.talhoes.length === 0
                        ? <span style={{ color: 'var(--ink-dim)' }}>—</span>
                        : <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', display: 'block', whiteSpace: 'nowrap' }}>
                            {a.talhoes.map(t => t.nome).join(', ')}
                          </span>
                      }
                    </td>
                    <td style={{ fontSize: 12, color: 'var(--ink-soft)', whiteSpace: 'nowrap' }}>
                      {a.talhoes.length > 0
                        ? `${totalHa(a.talhoes).toFixed(2)} ha`
                        : <span style={{ color: 'var(--ink-dim)' }}>—</span>
                      }
                    </td>
                    <td style={{ fontSize: 12, color: 'var(--ink-soft)', whiteSpace: 'nowrap' }}>
                      {a.dataInicio ? formatarData(a.dataInicio) : '—'}
                      {a.dataFim && a.dataFim !== a.dataInicio && ` → ${formatarData(a.dataFim)}`}
                    </td>
                    <td onClick={e => e.stopPropagation()}>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 4 }}>
                        <button
                          className="btn-icon btn-icon-danger"
                          title="Excluir"
                          onClick={() => handleDelete(a.id, a.codigo)}
                        >
                          <Trash2 size={13} />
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

      {/* ── Modal ───────────────────────────────────────────────────────────── */}
      {showModal && (
        <div className="modal-backdrop">
          <div className="modal-panel" style={{ maxWidth: 680, width: '95vw' }}>

            {/* Header */}
            <div className="modal-header">
              <span className="modal-title">
                {editId
                  ? `Editar atividade ${codigoFmt((form as Atividade).codigo)}`
                  : step === 'tipo' ? 'Tipo de atividade' : `Nova atividade — ${tipoLabel(form.tipo as TipoAtividade)}`
                }
              </span>
              <button onClick={closeModal} style={{ background: 'none', border: 'none', color: 'var(--ink-dim)', cursor: 'pointer' }}>
                <X size={16} />
              </button>
            </div>

            {/* ── Passo 1: escolha de tipo ─────────────────────────────────── */}
            {step === 'tipo' ? (
              <div className="modal-body">
                <p style={{ fontSize: 13, color: 'var(--ink-dim)', marginBottom: 16 }}>
                  Selecione o tipo da operação agrícola:
                </p>
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))',
                  gap: 10,
                }}>
                  {TIPOS.map(t => {
                    const Icon = t.icon
                    return (
                      <button
                        key={t.value}
                        onClick={() => selectTipo(t.value)}
                        style={{
                          display: 'flex', flexDirection: 'column', alignItems: 'center',
                          gap: 10, padding: '18px 12px',
                          backgroundColor: 'var(--fill)',
                          border: '1.5px solid var(--line)',
                          borderRadius: 10, cursor: 'pointer',
                          transition: 'border-color 120ms, background-color 120ms',
                        }}
                        onMouseEnter={e => {
                          const el = e.currentTarget as HTMLButtonElement
                          el.style.borderColor = t.color
                          el.style.backgroundColor = 'var(--fill-hover)'
                        }}
                        onMouseLeave={e => {
                          const el = e.currentTarget as HTMLButtonElement
                          el.style.borderColor = 'var(--line)'
                          el.style.backgroundColor = 'var(--fill)'
                        }}
                      >
                        <div style={{
                          width: 38, height: 38, borderRadius: 8,
                          backgroundColor: 'var(--surface)',
                          border: `1.5px solid ${t.color}20`,
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          color: t.color,
                        }}>
                          <Icon size={18} />
                        </div>
                        <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--ink)', textAlign: 'center', lineHeight: 1.3 }}>
                          {t.label}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            ) : (
              /* ── Passo 2: formulário ─────────────────────────────────────── */
              <>
                <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

                  {formError && <div className="alert-error">{formError}</div>}

                  {/* Tipo + Operação + Kind */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <div>
                      <label className="label">Tipo *</label>
                      <select className="input" value={form.tipo || ''} onChange={e => upd('tipo', e.target.value)}>
                        {TIPOS.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="label">Operação (subtipo)</label>
                      <input className="input" value={form.operacao || ''} onChange={e => upd('operacao', e.target.value)} placeholder="Ex: Dessecação, Adubação de base…" />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
                    <div>
                      <label className="label">Modalidade</label>
                      <select className="input" value={form.kind || 'REALIZACAO'} onChange={e => upd('kind', e.target.value)}>
                        <option value="REALIZACAO">Realização</option>
                        <option value="PLANEJAMENTO">Planejamento</option>
                      </select>
                    </div>
                    <div>
                      <label className="label">Status</label>
                      <select className="input" value={form.status || 'A_FAZER'} onChange={e => upd('status', e.target.value)}>
                        {Object.entries(STATUS_CFG).map(([v, c]) => <option key={v} value={v}>{c.label}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="label">Safra</label>
                      <select className="input" value={form.safraId || ''} onChange={e => handleSafraChange(e.target.value)}>
                        <option value="">Sem safra</option>
                        {safras.map(s => <option key={s.id} value={s.id}>{s.nome}</option>)}
                      </select>
                    </div>
                  </div>

                  {/* Datas */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <div>
                      <label className="label">Data de início</label>
                      <input className="input" type="date" value={form.dataInicio || ''} onChange={e => upd('dataInicio', e.target.value)} />
                    </div>
                    <div>
                      <label className="label">Data de término</label>
                      <input className="input" type="date" value={form.dataFim || ''} onChange={e => upd('dataFim', e.target.value)} />
                    </div>
                  </div>

                  {/* Talhões */}
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                      <label className="label" style={{ marginBottom: 0 }}>
                        Talhões {selTalhoes.length > 0 && `(${selTalhoes.length} selecionado${selTalhoes.length > 1 ? 's' : ''} · ${haTotal.toFixed(2)} ha)`}
                      </label>
                      <button
                        type="button"
                        className="btn-icon"
                        onClick={() => setShowTalhoesPanel(v => !v)}
                        style={{ fontSize: 12 }}
                      >
                        {showTalhoesPanel ? 'Fechar' : 'Selecionar talhões'} <ChevronDown size={12} />
                      </button>
                    </div>

                    {showTalhoesPanel && (
                      <div style={{
                        border: '1px solid var(--line)',
                        borderRadius: 8,
                        padding: 10,
                        backgroundColor: 'var(--fill)',
                        maxHeight: 180,
                        overflowY: 'auto',
                      }}>
                        {talhoes.length === 0
                          ? <div style={{ fontSize: 12, color: 'var(--ink-dim)', padding: '4px 0' }}>Nenhum talhão cadastrado</div>
                          : talhoes.map(t => {
                              const sel = selTalhoes.find(x => x.talhaoId === t.id)
                              return (
                                <label
                                  key={t.id}
                                  style={{
                                    display: 'flex', alignItems: 'center', gap: 8,
                                    padding: '5px 4px', cursor: 'pointer', fontSize: 13,
                                  }}
                                >
                                  <input
                                    type="checkbox"
                                    checked={!!sel}
                                    onChange={() => toggleTalhao(t)}
                                    style={{ accentColor: 'var(--brand)' }}
                                  />
                                  <span style={{ flex: 1 }}>{t.nome}</span>
                                  <span style={{ fontSize: 11, color: 'var(--ink-dim)' }}>
                                    {t.area_hectares ? `${Number(t.area_hectares).toFixed(2)} ha` : ''}
                                  </span>
                                </label>
                              )
                            })
                        }
                      </div>
                    )}

                    {/* Talhões selecionados com % */}
                    {selTalhoes.length > 0 && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 6 }}>
                        {selTalhoes.map(t => (
                          <div key={t.talhaoId} style={{
                            display: 'flex', alignItems: 'center', gap: 8,
                            padding: '6px 10px',
                            backgroundColor: 'var(--brand-subtle)',
                            border: '1px solid var(--brand-border)',
                            borderRadius: 6, fontSize: 12,
                          }}>
                            <span style={{ flex: 1, fontWeight: 500, color: 'var(--ink)' }}>{t.nome}</span>
                            <span style={{ color: 'var(--ink-dim)' }}>%</span>
                            <input
                              type="number" min={0} max={100} step={1}
                              value={t.percentual}
                              onChange={e => updateTalhaoPercent(t.talhaoId, Number(e.target.value))}
                              style={{
                                width: 54, padding: '2px 6px',
                                border: '1px solid var(--brand-border)', borderRadius: 4,
                                backgroundColor: 'var(--surface)', color: 'var(--ink)',
                                fontSize: 12, textAlign: 'right',
                              }}
                            />
                            <span style={{ color: 'var(--ink-dim)', minWidth: 70, textAlign: 'right' }}>
                              {t.hectares.toFixed(2)} ha
                            </span>
                            <button
                              onClick={() => toggleTalhao({ id: t.talhaoId, nome: t.nome })}
                              style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--ink-dim)', padding: 2 }}
                            >
                              <X size={12} />
                            </button>
                          </div>
                        ))}
                        <div style={{ fontSize: 11, color: 'var(--ink-dim)', textAlign: 'right', paddingRight: 4 }}>
                          Total: {haTotal.toFixed(2)} ha
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Insumos */}
                  {usaInsumos && (
                    <div>
                      <SectionLabel>Insumos</SectionLabel>
                      <div style={{
                        display: 'flex', alignItems: 'flex-start', gap: 6,
                        fontSize: 11, color: 'var(--ink-soft)', marginBottom: 10,
                        padding: '8px 10px', borderRadius: 6,
                        backgroundColor: 'var(--brand-subtle)', border: '1px solid var(--brand-border)',
                      }}>
                        <Package size={13} style={{ color: 'var(--brand)', flexShrink: 0, marginTop: 1 }} />
                        <span>
                          Insumos vinculados ao catálogo com local definido dão <strong>baixa automática</strong> no
                          estoque quando a atividade for marcada como <strong>Concluída</strong> (e devolvem o saldo se sair de Concluída).
                        </span>
                      </div>

                      {catalogo.length === 0 && (
                        <div style={{ fontSize: 12, color: 'var(--status-amber)', marginBottom: 8 }}>
                          Nenhum insumo no catálogo de estoque. Cadastre insumos em Estoque para vinculá-los aqui.
                        </div>
                      )}
                      {(form.insumos || []).length === 0 && (
                        <div style={{ fontSize: 12, color: 'var(--ink-dim)', marginBottom: 8 }}>
                          Nenhum insumo adicionado.
                        </div>
                      )}

                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        {((form.insumos || []) as AtividadeInsumo[]).map((ins, idx) => {
                          const saldo = saldoDe(ins.insumoId, ins.localEstoqueId)
                          const suficiente = saldo == null || saldo >= Number(ins.total || 0)
                          return (
                            <div key={idx} style={{
                              padding: 10, borderRadius: 8,
                              border: '1px solid var(--line)', backgroundColor: 'var(--fill)',
                            }}>
                              <div style={{
                                display: 'grid', gridTemplateColumns: '2fr 1.4fr 28px',
                                gap: 6, alignItems: 'center',
                              }}>
                                <select
                                  className="input"
                                  value={ins.insumoId || ''}
                                  onChange={e => updateInsumo(idx, 'insumoId', e.target.value)}
                                >
                                  <option value="">Selecione o insumo…</option>
                                  {catalogo.filter(c => c.status !== 'inativo').map(c => (
                                    <option key={c.id} value={c.id}>{c.nome}{c.unidade ? ` (${c.unidade})` : ''}</option>
                                  ))}
                                </select>
                                <select
                                  className="input"
                                  value={ins.localEstoqueId || ''}
                                  onChange={e => updateInsumo(idx, 'localEstoqueId', e.target.value)}
                                  title="Local de estoque para a baixa"
                                >
                                  <option value="">Local de baixa…</option>
                                  {locaisEstoque.map(l => (
                                    <option key={l.id} value={l.id}>{l.nome}{l.isPadrao ? ' ★' : ''}</option>
                                  ))}
                                </select>
                                <button
                                  onClick={() => removeInsumo(idx)}
                                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--status-red)', padding: 2 }}
                                >
                                  <X size={14} />
                                </button>
                              </div>

                              <div style={{
                                display: 'grid', gridTemplateColumns: '90px 1fr 1fr', gap: 6,
                                alignItems: 'end', marginTop: 6,
                              }}>
                                <div>
                                  <label style={{ fontSize: 10, color: 'var(--ink-dim)' }}>Unidade</label>
                                  <select
                                    className="input"
                                    value={ins.unidade}
                                    onChange={e => updateInsumo(idx, 'unidade', e.target.value)}
                                  >
                                    {UNIDADES.map(u => <option key={u} value={u}>{u}</option>)}
                                  </select>
                                </div>
                                <div>
                                  <label style={{ fontSize: 10, color: 'var(--ink-dim)' }}>Dose/ha</label>
                                  <input
                                    className="input" type="number" min={0} step="any" placeholder="0"
                                    value={ins.dosePorHa || ''}
                                    onChange={e => updateInsumo(idx, 'dosePorHa', Number(e.target.value))}
                                  />
                                </div>
                                <div>
                                  <label style={{ fontSize: 10, color: 'var(--ink-dim)' }}>Total (baixa)</label>
                                  <input
                                    className="input" type="number" min={0} step="any" placeholder="0"
                                    value={ins.total || ''}
                                    onChange={e => updateInsumo(idx, 'total', Number(e.target.value))}
                                  />
                                </div>
                              </div>

                              {ins.insumoId && ins.localEstoqueId && (
                                <div style={{
                                  fontSize: 11, marginTop: 6,
                                  color: suficiente ? 'var(--ink-dim)' : 'var(--status-amber)',
                                  display: 'flex', alignItems: 'center', gap: 4,
                                }}>
                                  {!suficiente && <AlertCircle size={12} />}
                                  Saldo disponível no local: <strong>{(saldo ?? 0).toLocaleString('pt-BR', { maximumFractionDigits: 4 })} {ins.unidade}</strong>
                                  {!suficiente && ` — baixa de ${Number(ins.total).toLocaleString('pt-BR')} deixará o saldo negativo (inconsistente)`}
                                </div>
                              )}
                            </div>
                          )
                        })}
                      </div>

                      <button className="btn-secondary" style={{ marginTop: 10 }} onClick={addInsumo}>
                        <Plus size={13} /> Incluir insumo
                      </button>
                    </div>
                  )}

                  {/* Máquinas */}
                  <div>
                    <SectionLabel>Máquinas</SectionLabel>
                    <MultiSelectList
                      items={maquinarios.map(m => ({ id: m.id, label: m.nome }))}
                      selected={selMaquinarios.map(m => m.maquinarioId)}
                      onToggle={id => {
                        const m = maquinarios.find(x => x.id === id)
                        if (m) toggleMaquinario(m)
                      }}
                      emptyMsg="Nenhum maquinário cadastrado"
                    />
                    {selMaquinarios.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                        {selMaquinarios.map(m => (
                          <span key={m.maquinarioId} style={{
                            display: 'inline-flex', alignItems: 'center', gap: 4,
                            padding: '3px 8px', borderRadius: 20,
                            backgroundColor: 'var(--fill)',
                            border: '1px solid var(--line)',
                            fontSize: 12, color: 'var(--ink-soft)',
                          }}>
                            {m.nome}
                            <button onClick={() => toggleMaquinario({ id: m.maquinarioId, nome: m.nome })}
                              style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--ink-dim)', padding: 0 }}>
                              <X size={11} />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Equipe */}
                  <div>
                    <SectionLabel>Equipe</SectionLabel>
                    <MultiSelectList
                      items={users.map(u => ({ id: u.id, label: u.nome, sub: u.email }))}
                      selected={selEquipe.map(e => e.userId)}
                      onToggle={id => {
                        const u = users.find(x => x.id === id)
                        if (u) toggleUser(u)
                      }}
                      emptyMsg="Nenhum usuário na equipe"
                    />
                    {selEquipe.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                        {selEquipe.map(e => (
                          <span key={e.userId} style={{
                            display: 'inline-flex', alignItems: 'center', gap: 4,
                            padding: '3px 8px', borderRadius: 20,
                            backgroundColor: 'var(--fill)',
                            border: '1px solid var(--line)',
                            fontSize: 12, color: 'var(--ink-soft)',
                          }}>
                            {e.nome}
                            <button onClick={() => toggleUser({ id: e.userId, nome: e.nome, email: '' })}
                              style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--ink-dim)', padding: 0 }}>
                              <X size={11} />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Notas */}
                  <div>
                    <label className="label">Observações</label>
                    <textarea
                      className="input"
                      rows={3}
                      maxLength={2000}
                      value={form.notas || ''}
                      onChange={e => upd('notas', e.target.value)}
                      placeholder="Observações gerais (máx. 2000 caracteres)"
                      style={{ resize: 'vertical', minHeight: 70 }}
                    />
                    <div style={{ fontSize: 11, color: 'var(--ink-dim)', textAlign: 'right', marginTop: 2 }}>
                      {(form.notas || '').length} / 2000
                    </div>
                  </div>
                </div>

                <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
                  {!editId && (
                    <button className="btn-secondary" onClick={() => setStep('tipo')}>
                      Mudar tipo
                    </button>
                  )}
                  <div style={{ display: 'flex', gap: 8, marginLeft: 'auto' }}>
                    <button className="btn-secondary" onClick={closeModal}>Cancelar</button>
                    <button className="btn-primary" onClick={handleSave} disabled={saving}>
                      {saving ? <span className="spinner" style={{ width: 14, height: 14 }} /> : editId ? 'Salvar alterações' : 'Registrar atividade'}
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Sub-componentes ──────────────────────────────────────────────────────────

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div style={{
      fontSize: 10, fontWeight: 700, color: 'var(--ink-dim)',
      letterSpacing: '.07em', textTransform: 'uppercase',
      paddingBottom: 6, borderBottom: '1px solid var(--line)',
      marginBottom: 8,
    }}>
      {children}
    </div>
  )
}

function MultiSelectList({
  items, selected, onToggle, emptyMsg,
}: {
  items: { id: string; label: string; sub?: string }[]
  selected: string[]
  onToggle: (id: string) => void
  emptyMsg: string
}) {
  if (items.length === 0) return (
    <div style={{ fontSize: 12, color: 'var(--ink-dim)' }}>{emptyMsg}</div>
  )
  return (
    <div style={{
      display: 'flex', flexWrap: 'wrap', gap: 6,
    }}>
      {items.map(item => {
        const on = selected.includes(item.id)
        return (
          <label key={item.id} style={{
            display: 'flex', alignItems: 'center', gap: 6,
            padding: '4px 10px', borderRadius: 20, cursor: 'pointer',
            border: `1.5px solid ${on ? 'var(--brand-border)' : 'var(--line)'}`,
            backgroundColor: on ? 'var(--brand-subtle)' : 'var(--fill)',
            fontSize: 12, color: on ? 'var(--brand)' : 'var(--ink-soft)',
            transition: 'border-color 100ms, background-color 100ms',
            userSelect: 'none',
          }}>
            <input
              type="checkbox"
              checked={on}
              onChange={() => onToggle(item.id)}
              style={{ display: 'none' }}
            />
            {item.label}
          </label>
        )
      })}
    </div>
  )
}

function TipoCell({ tipo, operacao }: { tipo: TipoAtividade; operacao?: string }) {
  const t = TIPOS.find(x => x.value === tipo)
  if (!t) return <span style={{ color: 'var(--ink-dim)' }}>—</span>
  const Icon = t.icon
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <div style={{
        width: 26, height: 26, borderRadius: 6,
        backgroundColor: `${t.color}18`,
        border: `1px solid ${t.color}30`,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: t.color, flexShrink: 0,
      }}>
        <Icon size={13} />
      </div>
      <div>
        <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--ink)' }}>{t.label}</div>
        {operacao && <div style={{ fontSize: 11, color: 'var(--ink-dim)' }}>{operacao}</div>}
      </div>
    </div>
  )
}

function StatusSelect({ value, onChange }: { value: StatusAtividade; onChange: (s: StatusAtividade) => void }) {
  const cfg = STATUS_CFG[value]
  return (
    <select
      className={cfg.badge}
      value={value}
      onChange={e => onChange(e.target.value as StatusAtividade)}
      style={{
        border: 'none', outline: 'none', cursor: 'pointer',
        fontFamily: 'inherit', fontWeight: 500,
        fontSize: 11, letterSpacing: '.03em', borderRadius: 20,
        padding: '3px 8px', appearance: 'none', backgroundColor: 'transparent',
      }}
    >
      {Object.entries(STATUS_CFG).map(([v, c]) => (
        <option key={v} value={v}>{c.label}</option>
      ))}
    </select>
  )
}
