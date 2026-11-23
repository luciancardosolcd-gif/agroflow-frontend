'use client'
import { useState, useEffect, useCallback } from 'react'
import api from '@/lib/api'
import { mensagemErro } from '@/lib/erros'
import { formatarData } from '@/lib/dates'
import {
  Plus, RefreshCw, Package, X, AlertTriangle,
  ArrowDownToLine, ArrowUpFromLine, ArrowLeftRight, Sliders,
  MapPin, History, LayoutList, Factory,
} from 'lucide-react'

// ─── Types ────────────────────────────────────────────────────────────────────

type TipoInsumo = 'DEFENSIVO' | 'FERTILIZANTE' | 'SEMENTE' | 'COMBUSTIVEL' | 'ITEM'
type TipoMov    = 'ENTRADA' | 'SAIDA' | 'TRANSFERENCIA' | 'AJUSTE'

interface Insumo  { id: string; nome: string; tipo: TipoInsumo; unidade?: string; status: string }
interface Local   { id: string; nome: string; isPadrao: boolean; arquivado: boolean }
interface Saldo   { insumoId: string; localId: string; saldo: number; valorTotal: number; insumo: Insumo | null; local: Local | null }
interface Movimentacao {
  id: string; tipo: TipoMov; data: string; quantidade: number
  valorUnitario?: number; valorTotal?: number; notas?: string
  insumoId: string; localOrigemId?: string; localDestinoId?: string
  fornecedorId?: string; fornecedorNome?: string
  insumo?: Insumo; localOrigem?: Local; localDestino?: Local
}

const TIPO_INSUMO_LABEL: Record<TipoInsumo, string> = {
  DEFENSIVO: 'Defensivo', FERTILIZANTE: 'Fertilizante',
  SEMENTE: 'Semente', COMBUSTIVEL: 'Combustível', ITEM: 'Item',
}

const MOV_CFG: Record<TipoMov, { label: string; icon: React.ElementType; color: string }> = {
  ENTRADA:      { label: 'Entrada',      icon: ArrowDownToLine, color: 'var(--status-green)'  },
  SAIDA:        { label: 'Saída',        icon: ArrowUpFromLine, color: 'var(--status-red)'    },
  TRANSFERENCIA:{ label: 'Transferência',icon: ArrowLeftRight,  color: 'var(--status-blue)'   },
  AJUSTE:       { label: 'Ajuste',       icon: Sliders,         color: 'var(--status-amber)'  },
}

function fmtQtd(v: number, u?: string) {
  return `${Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}${u ? ' ' + u : ''}`
}
function fmtBrl(v: number) {
  return Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

// Semana atual
function semanaAtual() {
  const hoje = new Date()
  const dow   = hoje.getDay()
  const seg   = new Date(hoje); seg.setDate(hoje.getDate() - (dow === 0 ? 6 : dow - 1))
  const dom   = new Date(seg);  dom.setDate(seg.getDate() + 6)
  return {
    ini: seg.toISOString().slice(0, 10),
    fim: dom.toISOString().slice(0, 10),
  }
}

// ─── Componente principal ─────────────────────────────────────────────────────

export default function EstoquePage() {
  const [aba, setAba]           = useState<'estoque' | 'movimentacoes' | 'historico'>('estoque')

  // dados
  const [insumos, setInsumos]   = useState<Insumo[]>([])
  const [locais, setLocais]     = useState<Local[]>([])
  const [fornecedores, setFornecedores] = useState<{ id: string; nome: string; status?: string }[]>([])
  const [saldos, setSaldos]     = useState<Saldo[]>([])
  const [movs, setMovs]         = useState<Movimentacao[]>([])
  const [histMovs, setHistMovs] = useState<(Movimentacao & { delta: number; saldoApos: number })[]>([])

  // filtros compartilhados
  const [filterLocal,   setFilterLocal]   = useState('')
  const [filterStatus,  setFilterStatus]  = useState<'todos' | 'emEstoque' | 'semEstoque' | 'inconsistentes'>('emEstoque')
  const [search, setSearch]               = useState('')

  // filtro de período (Movimentações)
  const { ini: sIni, fim: sFim } = semanaAtual()
  const [periodoIni, setPeriodoIni] = useState(sIni)
  const [periodoFim, setPeriodoFim] = useState(sFim)

  // histórico
  const [histInsumo, setHistInsumo] = useState('')
  const [histLocal,  setHistLocal]  = useState('')

  // modais
  const [showMovModal,    setShowMovModal]    = useState(false)
  const [showLocalModal,  setShowLocalModal]  = useState(false)
  const [showInsumoModal, setShowInsumoModal] = useState(false)
  const [editLocal,       setEditLocal]       = useState<Local | null>(null)
  const [editInsumo,      setEditInsumo]      = useState<Insumo | null>(null)
  const [movPre, setMovPre] = useState<{ tipo: TipoMov; insumoId?: string; localOrigemId?: string }>({ tipo: 'ENTRADA' })

  const [form, setForm]   = useState<Record<string, any>>({})
  const [saving, setSaving] = useState(false)
  const [err, setErr]     = useState('')

  const [loading, setLoading]     = useState(true)
  const [loadingMovs, setLoadingMovs] = useState(false)
  const [loadingHist, setLoadingHist] = useState(false)

  // ── Carregamento ──────────────────────────────────────────────────────────

  const loadBase = useCallback(async () => {
    const [ins, locs, forn] = await Promise.all([
      api.get('/estoque').catch(() => ({ data: [] })),
      api.get('/estoque/locais/lista').catch(() => ({ data: [] })),
      api.get('/fornecedores').catch(() => ({ data: [] })),
    ])
    setInsumos(Array.isArray(ins.data) ? ins.data : [])
    setLocais(Array.isArray(locs.data) ? locs.data : [])
    setFornecedores(Array.isArray(forn.data) ? forn.data : [])
  }, [])

  const loadSaldos = useCallback(async () => {
    setLoading(true)
    try {
      const params: any = {}
      if (filterLocal) params.localId = filterLocal
      const { data } = await api.get('/estoque/saldos', { params })
      setSaldos(Array.isArray(data) ? data : [])
    } catch { setSaldos([]) } finally { setLoading(false) }
  }, [filterLocal])

  const loadMovs = useCallback(async () => {
    setLoadingMovs(true)
    try {
      const { data } = await api.get('/estoque/movimentacoes/lista', {
        params: { dataInicio: periodoIni, dataFim: periodoFim, ...(filterLocal ? { localId: filterLocal } : {}) },
      })
      setMovs(Array.isArray(data) ? data : [])
    } catch { setMovs([]) } finally { setLoadingMovs(false) }
  }, [periodoIni, periodoFim, filterLocal])

  const loadHistorico = useCallback(async () => {
    if (!histInsumo || !histLocal) return
    setLoadingHist(true)
    try {
      const { data } = await api.get('/estoque/historico', {
        params: { insumoId: histInsumo, localId: histLocal },
      })
      setHistMovs(Array.isArray(data) ? data : [])
    } catch { setHistMovs([]) } finally { setLoadingHist(false) }
  }, [histInsumo, histLocal])

  useEffect(() => { loadBase() }, [loadBase])
  useEffect(() => { loadSaldos() }, [loadSaldos])
  useEffect(() => { if (aba === 'movimentacoes') loadMovs() }, [aba, loadMovs])
  useEffect(() => { loadHistorico() }, [loadHistorico])

  // ── Saldos filtrados ──────────────────────────────────────────────────────

  const saldosFiltrados = saldos.filter(s => {
    if (filterStatus === 'emEstoque')       return s.saldo > 0
    if (filterStatus === 'semEstoque')      return s.saldo === 0
    if (filterStatus === 'inconsistentes')  return s.saldo < 0
    return true
  }).filter(s => {
    if (!search) return true
    const q = search.toLowerCase()
    return s.insumo?.nome.toLowerCase().includes(q) || s.local?.nome.toLowerCase().includes(q)
  })

  const inconsistentes = saldos.filter(s => s.saldo < 0).length

  // Agrupa por tipo de insumo
  const porTipo = saldosFiltrados.reduce((acc, s) => {
    const t = s.insumo?.tipo ?? 'ITEM'
    if (!acc[t]) acc[t] = []
    acc[t].push(s)
    return acc
  }, {} as Record<string, Saldo[]>)

  // ── Helpers de form ───────────────────────────────────────────────────────
  const upd = (k: string, v: any) => { setForm(f => ({ ...f, [k]: v })); setErr('') }

  // ── Movimentação ──────────────────────────────────────────────────────────
  const openMov = (tipo: TipoMov, insumoId?: string, localOrigemId?: string) => {
    const hoje = new Date().toISOString().slice(0, 10)
    setMovPre({ tipo, insumoId, localOrigemId })
    setForm({ tipo, insumoId: insumoId ?? '', localOrigemId: localOrigemId ?? '', data: hoje })
    setErr('')
    setShowMovModal(true)
  }

  const saveMov = async () => {
    setSaving(true); setErr('')
    try {
      const forn = fornecedores.find(f => f.id === form.fornecedorId)
      const payload = { ...form, fornecedorNome: form.tipo === 'ENTRADA' ? (forn?.nome || null) : null, fornecedorId: form.tipo === 'ENTRADA' ? (form.fornecedorId || null) : null }
      await api.post('/estoque/movimentacoes', payload)
      setShowMovModal(false)
      loadSaldos()
      if (aba === 'movimentacoes') loadMovs()
      if (aba === 'historico') loadHistorico()
    } catch (e) { setErr(mensagemErro(e)) } finally { setSaving(false) }
  }

  // ── Local ─────────────────────────────────────────────────────────────────
  const openLocalCreate = () => { setEditLocal(null); setForm({}); setErr(''); setShowLocalModal(true) }
  const openLocalEdit   = (l: Local) => { setEditLocal(l); setForm({ nome: l.nome }); setErr(''); setShowLocalModal(true) }

  const saveLocal = async () => {
    setSaving(true); setErr('')
    try {
      if (editLocal) await api.put(`/estoque/locais/${editLocal.id}`, form)
      else           await api.post('/estoque/locais', form)
      setShowLocalModal(false); loadBase(); loadSaldos()
    } catch (e) { setErr(mensagemErro(e)) } finally { setSaving(false) }
  }

  const toggleArquivar = async (l: Local) => {
    try { await api.patch(`/estoque/locais/${l.id}/arquivar`); loadBase(); loadSaldos() }
    catch (e) { alert(mensagemErro(e)) }
  }
  const setPadrao = async (l: Local) => {
    try { await api.patch(`/estoque/locais/${l.id}/padrao`); loadBase() }
    catch (e) { alert(mensagemErro(e)) }
  }
  const removeLocal = async (l: Local) => {
    if (!confirm(`Excluir o local "${l.nome}"?`)) return
    try { await api.delete(`/estoque/locais/${l.id}`); loadBase(); loadSaldos() }
    catch (e) { alert(mensagemErro(e)) }
  }

  // ── Insumo (catálogo) ─────────────────────────────────────────────────────
  const openInsumoCreate = () => { setEditInsumo(null); setForm({ tipo: 'ITEM', status: 'ativo' }); setErr(''); setShowInsumoModal(true) }
  const openInsumoEdit   = (ins: Insumo) => { setEditInsumo(ins); setForm({ ...ins }); setErr(''); setShowInsumoModal(true) }

  const saveInsumo = async () => {
    setSaving(true); setErr('')
    try {
      if (editInsumo) await api.put(`/estoque/${editInsumo.id}`, form)
      else            await api.post('/estoque', form)
      setShowInsumoModal(false); loadBase(); loadSaldos()
    } catch (e) { setErr(mensagemErro(e)) } finally { setSaving(false) }
  }

  const removeInsumo = async (ins: Insumo) => {
    if (!confirm(`Excluir o insumo "${ins.nome}"?`)) return
    try { await api.delete(`/estoque/${ins.id}`); loadBase(); loadSaldos() }
    catch (e) { alert(mensagemErro(e)) }
  }

  // ── Render ────────────────────────────────────────────────────────────────

  const locaisAtivos = locais.filter(l => !l.arquivado)

  const movTipo = form.tipo as TipoMov
  const mostraOrigem  = movTipo === 'SAIDA'  || movTipo === 'TRANSFERENCIA'
  const mostraDestino = movTipo === 'ENTRADA' || movTipo === 'TRANSFERENCIA' || movTipo === 'AJUSTE'

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 600, color: 'var(--ink)' }}>Estoque de Insumos</h1>
          <p style={{ fontSize: 12, color: 'var(--ink-dim)' }}>Controle de saldo por insumo e local de armazenamento</p>
        </div>
        <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
          <button className="btn-icon" onClick={() => { loadBase(); loadSaldos(); if (aba === 'movimentacoes') loadMovs() }} title="Atualizar">
            <RefreshCw size={14} />
          </button>
          <button className="btn-secondary" onClick={openInsumoCreate}><Plus size={13} /> Insumo</button>
          <button className="btn-secondary" onClick={openLocalCreate}><MapPin size={13} /> Local</button>
          <button className="btn-primary" onClick={() => openMov('ENTRADA')}><Plus size={14} /> Movimentar</button>
        </div>
      </div>

      {/* Alerta de inconsistentes */}
      {inconsistentes > 0 && (
        <div
          style={{
            display: 'flex', alignItems: 'center', gap: 12,
            padding: '12px 16px', borderRadius: 8, cursor: 'pointer',
            backgroundColor: 'var(--status-orange-bg)',
            border: '1px solid var(--status-orange)',
          }}
          onClick={() => { setAba('estoque'); setFilterStatus('inconsistentes') }}
        >
          <AlertTriangle size={18} style={{ color: 'var(--status-orange)', flexShrink: 0 }} />
          <div>
            <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--status-orange)' }}>
              {inconsistentes} ite{inconsistentes > 1 ? 'ns' : 'm'} com saldo inconsistente (negativo)
            </div>
            <div style={{ fontSize: 12, color: 'var(--ink-soft)' }}>Clique para visualizar — verifique as movimentações ou registre uma entrada.</div>
          </div>
        </div>
      )}

      {/* Filtro de local (compartilhado entre abas) + busca */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <select
          className="input"
          style={{ flex: '0 0 auto', minWidth: 200 }}
          value={filterLocal}
          onChange={e => setFilterLocal(e.target.value)}
        >
          <option value="">Todos os locais</option>
          {locaisAtivos.map(l => <option key={l.id} value={l.id}>{l.nome}{l.isPadrao ? ' ★' : ''}</option>)}
        </select>
        {aba === 'estoque' && (
          <>
            <select
              className="input"
              style={{ flex: '0 0 auto', minWidth: 160 }}
              value={filterStatus}
              onChange={e => setFilterStatus(e.target.value as any)}
            >
              <option value="todos">Todos os saldos</option>
              <option value="emEstoque">Em estoque</option>
              <option value="semEstoque">Sem estoque</option>
              <option value="inconsistentes">Inconsistentes</option>
            </select>
            <div className="search-bar" style={{ flex: '1 1 180px', minWidth: 160 }}>
              <Package size={13} style={{ color: 'var(--ink-dim)' }} />
              <input placeholder="Buscar insumo ou local..." value={search} onChange={e => setSearch(e.target.value)} />
            </div>
          </>
        )}
        {aba === 'movimentacoes' && (
          <>
            <input className="input" type="date" value={periodoIni} onChange={e => setPeriodoIni(e.target.value)} style={{ width: 140 }} />
            <span style={{ alignSelf: 'center', color: 'var(--ink-dim)', fontSize: 13 }}>→</span>
            <input className="input" type="date" value={periodoFim} onChange={e => setPeriodoFim(e.target.value)} style={{ width: 140 }} />
          </>
        )}
      </div>

      {/* Abas */}
      <div style={{ display: 'flex', gap: 2, borderBottom: '1px solid var(--line)', paddingBottom: 0 }}>
        {([
          { id: 'estoque',        label: 'Estoque',          icon: Package      },
          { id: 'movimentacoes',  label: 'Movimentações',    icon: LayoutList   },
          { id: 'historico',      label: 'Histórico de Item', icon: History     },
        ] as const).map(tab => (
          <button
            key={tab.id}
            onClick={() => setAba(tab.id)}
            style={{
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '8px 14px',
              fontSize: 13, fontWeight: aba === tab.id ? 600 : 400,
              color: aba === tab.id ? 'var(--brand)' : 'var(--ink-soft)',
              backgroundColor: 'transparent', border: 'none', cursor: 'pointer',
              borderBottom: aba === tab.id ? '2px solid var(--brand)' : '2px solid transparent',
              marginBottom: -1, transition: 'color 100ms',
            }}
          >
            <tab.icon size={14} /> {tab.label}
          </button>
        ))}
      </div>

      {/* ── Aba Estoque ─────────────────────────────────────────────────────── */}
      {aba === 'estoque' && (
        <div>
          {loading ? (
            <div className="loading-center"><div className="spinner" /></div>
          ) : saldosFiltrados.length === 0 ? (
            <div className="empty-state">
              <Package className="empty-state-icon" />
              <div className="empty-state-text">
                {saldos.length === 0
                  ? 'Nenhuma movimentação registrada ainda. Registre uma entrada para começar.'
                  : 'Nenhum item encontrado com os filtros atuais.'}
              </div>
            </div>
          ) : (
            Object.entries(porTipo).map(([tipo, itens]) => (
              <div key={tipo} style={{ marginBottom: 16 }}>
                <div style={{
                  fontSize: 11, fontWeight: 700, color: 'var(--ink-dim)',
                  letterSpacing: '.07em', textTransform: 'uppercase',
                  padding: '6px 0 4px', borderBottom: '1px solid var(--line)',
                  marginBottom: 2,
                }}>
                  {TIPO_INSUMO_LABEL[tipo as TipoInsumo] ?? tipo}
                </div>
                <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Insumo</th>
                        <th>Local</th>
                        <th style={{ textAlign: 'right' }}>Saldo</th>
                        <th style={{ textAlign: 'right' }}>Valor (R$)</th>
                        <th style={{ textAlign: 'right' }}>Ações</th>
                      </tr>
                    </thead>
                    <tbody>
                      {itens.map((s, idx) => (
                        <tr key={idx}>
                          <td>
                            <div style={{ fontWeight: 500 }}>{s.insumo?.nome ?? '—'}</div>
                            {s.insumo?.unidade && (
                              <div style={{ fontSize: 11, color: 'var(--ink-dim)' }}>{s.insumo.unidade}</div>
                            )}
                          </td>
                          <td style={{ fontSize: 12, color: 'var(--ink-soft)' }}>
                            {s.local?.nome ?? '—'}
                          </td>
                          <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                            <span style={{
                              fontWeight: 600,
                              color: s.saldo < 0 ? 'var(--status-red)'
                                   : s.saldo === 0 ? 'var(--ink-dim)'
                                   : 'var(--ink)',
                            }}>
                              {s.saldo < 0 && <AlertTriangle size={12} style={{ marginRight: 4, color: 'var(--status-orange)' }} />}
                              {fmtQtd(s.saldo, s.insumo?.unidade)}
                            </span>
                          </td>
                          <td style={{ textAlign: 'right', fontSize: 13, color: 'var(--ink-soft)' }}>
                            {s.saldo < 0 ? 'R$ 0,00' : fmtBrl(s.valorTotal)}
                          </td>
                          <td>
                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 4 }}>
                              <button
                                className="btn-icon" title="Entrada"
                                onClick={() => openMov('ENTRADA', s.insumoId)}
                                style={{ color: 'var(--status-green)' }}
                              >
                                <ArrowDownToLine size={13} />
                              </button>
                              <button
                                className="btn-icon" title="Saída"
                                onClick={() => openMov('SAIDA', s.insumoId, s.localId)}
                              >
                                <ArrowUpFromLine size={13} />
                              </button>
                              <button
                                className="btn-icon" title="Ver histórico"
                                onClick={() => { setHistInsumo(s.insumoId); setHistLocal(s.localId); setAba('historico') }}
                              >
                                <History size={13} />
                              </button>
                              <button
                                className="btn-icon" title="Editar insumo"
                                onClick={() => { const ins = insumos.find(i => i.id === s.insumoId); if (ins) openInsumoEdit(ins) }}
                              >
                                <Sliders size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))
          )}

          {/* Lista de Locais */}
          <div style={{ marginTop: 24 }}>
            <div style={{
              fontSize: 11, fontWeight: 700, color: 'var(--ink-dim)',
              letterSpacing: '.07em', textTransform: 'uppercase',
              marginBottom: 10,
            }}>
              Locais de Estoque ({locaisAtivos.length} ativo{locaisAtivos.length !== 1 ? 's' : ''})
            </div>
            {locaisAtivos.length === 0 ? (
              <div style={{ fontSize: 13, color: 'var(--ink-dim)' }}>Nenhum local cadastrado. Clique em "Local" para adicionar.</div>
            ) : (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {locaisAtivos.map(l => (
                  <div key={l.id} style={{
                    display: 'flex', alignItems: 'center', gap: 8,
                    padding: '8px 12px', borderRadius: 8,
                    backgroundColor: 'var(--surface)', border: '1px solid var(--line)',
                    fontSize: 13,
                  }}>
                    <MapPin size={13} style={{ color: l.isPadrao ? 'var(--brand)' : 'var(--ink-dim)' }} />
                    <span style={{ fontWeight: l.isPadrao ? 600 : 400, color: 'var(--ink)' }}>{l.nome}</span>
                    {l.isPadrao && <span className="badge-green" style={{ fontSize: 10 }}>Padrão</span>}
                    <div style={{ display: 'flex', gap: 2 }}>
                      <button className="btn-icon" title="Editar" onClick={() => openLocalEdit(l)}>
                        <Sliders size={12} />
                      </button>
                      {!l.isPadrao && (
                        <button className="btn-icon" title="Definir como padrão" onClick={() => setPadrao(l)}>
                          ★
                        </button>
                      )}
                      <button className="btn-icon" title="Arquivar" onClick={() => toggleArquivar(l)}>
                        <X size={12} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Aba Movimentações ────────────────────────────────────────────────── */}
      {aba === 'movimentacoes' && (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          {loadingMovs ? (
            <div className="loading-center"><div className="spinner" /></div>
          ) : movs.length === 0 ? (
            <div className="empty-state">
              <LayoutList className="empty-state-icon" />
              <div className="empty-state-text">Nenhuma movimentação no período selecionado.</div>
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Tipo</th>
                    <th>Insumo</th>
                    <th>Origem</th>
                    <th>Destino</th>
                    <th style={{ textAlign: 'right' }}>Quantidade</th>
                    <th style={{ textAlign: 'right' }}>Valor R$</th>
                  </tr>
                </thead>
                <tbody>
                  {movs.map(m => {
                    const cfg = MOV_CFG[m.tipo]
                    const Icon = cfg.icon
                    return (
                      <tr key={m.id}>
                        <td style={{ fontSize: 12, color: 'var(--ink-soft)', whiteSpace: 'nowrap' }}>
                          {formatarData(m.data)}
                        </td>
                        <td>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12 }}>
                            <Icon size={13} style={{ color: cfg.color }} />
                            <span style={{ color: cfg.color, fontWeight: 500 }}>{cfg.label}</span>
                          </span>
                        </td>
                        <td style={{ fontWeight: 500 }}>{m.insumo?.nome ?? '—'}</td>
                        <td style={{ fontSize: 12, color: 'var(--ink-soft)' }}>
                          {m.localOrigem?.nome
                            ?? (m.tipo === 'ENTRADA' && m.fornecedorNome
                              ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Factory size={11} />{m.fornecedorNome}</span>
                              : '—')}
                        </td>
                        <td style={{ fontSize: 12, color: 'var(--ink-soft)' }}>{m.localDestino?.nome ?? '—'}</td>
                        <td style={{ textAlign: 'right', fontWeight: 500, whiteSpace: 'nowrap' }}>
                          {fmtQtd(m.quantidade, m.insumo?.unidade)}
                        </td>
                        <td style={{ textAlign: 'right', fontSize: 12, color: 'var(--ink-soft)', whiteSpace: 'nowrap' }}>
                          {m.valorTotal ? fmtBrl(m.valorTotal) : '—'}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ── Aba Histórico de Item ──────────────────────────────────────────── */}
      {aba === 'historico' && (
        <div>
          <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
            <select
              className="input"
              style={{ flex: 1 }}
              value={histInsumo}
              onChange={e => setHistInsumo(e.target.value)}
            >
              <option value="">Selecione um insumo...</option>
              {insumos.map(i => <option key={i.id} value={i.id}>{i.nome}</option>)}
            </select>
            <select
              className="input"
              style={{ flex: 1 }}
              value={histLocal}
              onChange={e => setHistLocal(e.target.value)}
            >
              <option value="">Selecione um local...</option>
              {locaisAtivos.map(l => <option key={l.id} value={l.id}>{l.nome}</option>)}
            </select>
          </div>

          {!histInsumo || !histLocal ? (
            <div className="empty-state">
              <History className="empty-state-icon" />
              <div className="empty-state-text">Escolha um insumo e um local para ver o histórico de saldos.</div>
            </div>
          ) : loadingHist ? (
            <div className="loading-center"><div className="spinner" /></div>
          ) : histMovs.length === 0 ? (
            <div className="empty-state">
              <History className="empty-state-icon" />
              <div className="empty-state-text">Nenhuma movimentação encontrada para esta combinação.</div>
            </div>
          ) : (
            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
              <div style={{ overflowX: 'auto' }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Data</th>
                      <th>Tipo</th>
                      <th>Origem</th>
                      <th>Destino</th>
                      <th style={{ textAlign: 'right' }}>Delta</th>
                      <th style={{ textAlign: 'right' }}>Saldo após</th>
                      <th style={{ textAlign: 'right' }}>Valor Unit.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {histMovs.map(m => {
                      const cfg = MOV_CFG[m.tipo]
                      const Icon = cfg.icon
                      const insumo = insumos.find(i => i.id === histInsumo)
                      return (
                        <tr key={m.id}>
                          <td style={{ fontSize: 12, color: 'var(--ink-soft)', whiteSpace: 'nowrap' }}>
                            {formatarData(m.data)}
                          </td>
                          <td>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12 }}>
                              <Icon size={13} style={{ color: cfg.color }} />
                              <span style={{ color: cfg.color, fontWeight: 500 }}>{cfg.label}</span>
                            </span>
                          </td>
                          <td style={{ fontSize: 12, color: 'var(--ink-soft)' }}>{m.localOrigem?.nome ?? '—'}</td>
                          <td style={{ fontSize: 12, color: 'var(--ink-soft)' }}>{m.localDestino?.nome ?? '—'}</td>
                          <td style={{ textAlign: 'right', fontWeight: 600, whiteSpace: 'nowrap' }}>
                            <span style={{ color: m.delta > 0 ? 'var(--status-green)' : 'var(--status-red)' }}>
                              {m.delta > 0 ? '+' : ''}{fmtQtd(m.delta, insumo?.unidade)}
                            </span>
                          </td>
                          <td style={{ textAlign: 'right', fontWeight: 500, whiteSpace: 'nowrap' }}>
                            {fmtQtd(m.saldoApos, insumo?.unidade)}
                          </td>
                          <td style={{ textAlign: 'right', fontSize: 12, color: 'var(--ink-soft)', whiteSpace: 'nowrap' }}>
                            {m.valorUnitario ? fmtBrl(Number(m.valorUnitario)) : '—'}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Modal: Nova movimentação ─────────────────────────────────────── */}
      {showMovModal && (
        <div className="modal-backdrop">
          <div className="modal-panel" style={{ maxWidth: 500 }}>
            <div className="modal-header">
              <span className="modal-title">Nova movimentação</span>
              <button onClick={() => setShowMovModal(false)} style={{ background: 'none', border: 'none', color: 'var(--ink-dim)', cursor: 'pointer' }}><X size={16} /></button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {err && <div className="alert-error">{err}</div>}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label className="label">Tipo *</label>
                  <select className="input" value={form.tipo || 'ENTRADA'} onChange={e => upd('tipo', e.target.value)}>
                    <option value="ENTRADA">Entrada</option>
                    <option value="SAIDA">Saída</option>
                    <option value="TRANSFERENCIA">Transferência</option>
                    <option value="AJUSTE">Ajuste</option>
                  </select>
                </div>
                <div>
                  <label className="label">Data *</label>
                  <input className="input" type="date" value={form.data || ''} onChange={e => upd('data', e.target.value)} />
                </div>
              </div>

              <div>
                <label className="label">Insumo *</label>
                <select className="input" value={form.insumoId || ''} onChange={e => upd('insumoId', e.target.value)}>
                  <option value="">Selecione...</option>
                  {insumos.filter(i => i.status === 'ativo').map(i => (
                    <option key={i.id} value={i.id}>{i.nome} {i.unidade ? `(${i.unidade})` : ''}</option>
                  ))}
                </select>
              </div>

              {mostraOrigem && (
                <div>
                  <label className="label">Local de origem *</label>
                  <select className="input" value={form.localOrigemId || ''} onChange={e => upd('localOrigemId', e.target.value)}>
                    <option value="">Selecione...</option>
                    {locaisAtivos.map(l => <option key={l.id} value={l.id}>{l.nome}</option>)}
                  </select>
                </div>
              )}

              {mostraDestino && (
                <div>
                  <label className="label">Local de destino *</label>
                  <select className="input" value={form.localDestinoId || ''} onChange={e => upd('localDestinoId', e.target.value)}>
                    <option value="">Selecione...</option>
                    {locaisAtivos.map(l => <option key={l.id} value={l.id}>{l.nome}</option>)}
                  </select>
                </div>
              )}

              {movTipo === 'ENTRADA' && (
                <div>
                  <label className="label">Fornecedor</label>
                  <select className="input" value={form.fornecedorId || ''} onChange={e => upd('fornecedorId', e.target.value)}>
                    <option value="">Sem fornecedor</option>
                    {fornecedores.filter(f => f.status !== 'inativo').map(f => <option key={f.id} value={f.id}>{f.nome}</option>)}
                  </select>
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label className="label">Quantidade *</label>
                  <input className="input" type="number" min={0} step="any" value={form.quantidade || ''} onChange={e => upd('quantidade', e.target.value)} placeholder="0,00" />
                </div>
                <div>
                  <label className="label">Valor unitário (R$)</label>
                  <input className="input" type="number" min={0} step="any" value={form.valorUnitario || ''} onChange={e => upd('valorUnitario', e.target.value)} placeholder="0,00" />
                </div>
              </div>

              <div>
                <label className="label">Observações</label>
                <textarea className="input" rows={2} value={form.notas || ''} onChange={e => upd('notas', e.target.value)} style={{ resize: 'vertical' }} />
              </div>
            </div>
            <div className="modal-footer" style={{ justifyContent: 'flex-end' }}>
              <button className="btn-secondary" onClick={() => setShowMovModal(false)}>Cancelar</button>
              <button className="btn-primary" onClick={saveMov} disabled={saving}>
                {saving ? <span className="spinner" style={{ width: 14, height: 14 }} /> : 'Registrar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal: Local de estoque ────────────────────────────────────────── */}
      {showLocalModal && (
        <div className="modal-backdrop">
          <div className="modal-panel" style={{ maxWidth: 420 }}>
            <div className="modal-header">
              <span className="modal-title">{editLocal ? 'Editar local' : 'Novo local de estoque'}</span>
              <button onClick={() => setShowLocalModal(false)} style={{ background: 'none', border: 'none', color: 'var(--ink-dim)', cursor: 'pointer' }}><X size={16} /></button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {err && <div className="alert-error">{err}</div>}
              <div>
                <label className="label">Nome *</label>
                <input className="input" value={form.nome || ''} onChange={e => upd('nome', e.target.value)} placeholder="Ex: Barracão Principal, Tanque S-10…" />
              </div>
              <div>
                <label className="label">Descrição / Observações</label>
                <textarea className="input" rows={2} value={form.descricao || ''} onChange={e => upd('descricao', e.target.value)} style={{ resize: 'vertical' }} />
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
                <input type="checkbox" checked={!!form.isPadrao} onChange={e => upd('isPadrao', e.target.checked)} style={{ accentColor: 'var(--brand)' }} />
                Definir como local padrão
              </label>
            </div>
            <div className="modal-footer" style={{ justifyContent: 'flex-end' }}>
              <button className="btn-secondary" onClick={() => setShowLocalModal(false)}>Cancelar</button>
              <button className="btn-primary" onClick={saveLocal} disabled={saving}>
                {saving ? <span className="spinner" style={{ width: 14, height: 14 }} /> : editLocal ? 'Salvar' : 'Criar local'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal: Insumo (catálogo) ─────────────────────────────────────── */}
      {showInsumoModal && (
        <div className="modal-backdrop">
          <div className="modal-panel" style={{ maxWidth: 480 }}>
            <div className="modal-header">
              <span className="modal-title">{editInsumo ? 'Editar insumo' : 'Novo insumo'}</span>
              <button onClick={() => setShowInsumoModal(false)} style={{ background: 'none', border: 'none', color: 'var(--ink-dim)', cursor: 'pointer' }}><X size={16} /></button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {err && <div className="alert-error">{err}</div>}
              <div>
                <label className="label">Nome *</label>
                <input className="input" value={form.nome || ''} onChange={e => upd('nome', e.target.value)} placeholder="Nome do produto/insumo" />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label className="label">Tipo/Categoria</label>
                  <select className="input" value={form.tipo || 'ITEM'} onChange={e => upd('tipo', e.target.value)}>
                    <option value="DEFENSIVO">Defensivo</option>
                    <option value="FERTILIZANTE">Fertilizante</option>
                    <option value="SEMENTE">Semente</option>
                    <option value="COMBUSTIVEL">Combustível</option>
                    <option value="ITEM">Item geral</option>
                  </select>
                </div>
                <div>
                  <label className="label">Unidade</label>
                  <input className="input" value={form.unidade || ''} onChange={e => upd('unidade', e.target.value)} placeholder="L, kg, sc, t, un…" />
                </div>
              </div>
              <div>
                <label className="label">Descrição</label>
                <input className="input" value={form.descricao || ''} onChange={e => upd('descricao', e.target.value)} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label className="label">Status</label>
                  <select className="input" value={form.status || 'ativo'} onChange={e => upd('status', e.target.value)}>
                    <option value="ativo">Ativo</option>
                    <option value="inativo">Inativo</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="modal-footer" style={{ justifyContent: 'flex-end' }}>
              <button className="btn-secondary" onClick={() => setShowInsumoModal(false)}>Cancelar</button>
              <button className="btn-primary" onClick={saveInsumo} disabled={saving}>
                {saving ? <span className="spinner" style={{ width: 14, height: 14 }} /> : editInsumo ? 'Salvar' : 'Criar insumo'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
