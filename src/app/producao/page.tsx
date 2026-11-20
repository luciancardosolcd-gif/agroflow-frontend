'use client'
import { useState, useEffect, useCallback } from 'react'
import api from '@/lib/api'
import { mensagemErro } from '@/lib/erros'
import { formatarData } from '@/lib/dates'
import {
  Plus, RefreshCw, Wheat, X, AlertTriangle,
  ArrowDownToLine, ArrowUpFromLine, ArrowLeftRight, Sliders,
  Warehouse, History, LayoutList, Scissors,
} from 'lucide-react'

// ─── Types ────────────────────────────────────────────────────────────────────

type AcaoProd = 'COLHEITA' | 'MOVIMENTACAO' | 'VENDA' | 'REMESSA' | 'AJUSTE'
type TipoSilo = 'PROPRIEDADE' | 'TERCEIRO'

interface Produto { id: string; nome: string; cultura?: string; unidade: string; status: string }
interface Silo    { id: string; nome: string; descricao?: string; tipo: TipoSilo; arquivado: boolean }
interface Safra   { id: string; nome: string; cultura?: string }
interface Saldo   {
  produtoId: string; siloId: string; safraId?: string; safraNome?: string
  saldo: number; valorTotal: number; produto: Produto | null; silo: Silo | null
}
interface Mov {
  id: string; acao: AcaoProd; data: string; quantidade: number
  valorUnitario?: number; valorTotal?: number; notas?: string
  produtoId: string; safraId?: string; safraNome?: string
  siloOrigemId?: string; siloDestinoId?: string
  produto?: Produto; siloOrigem?: Silo; siloDestino?: Silo
}

const ACAO_CFG: Record<AcaoProd, { label: string; icon: React.ElementType; color: string }> = {
  COLHEITA:     { label: 'Colheita',      icon: Scissors,        color: 'var(--status-green)'  },
  MOVIMENTACAO: { label: 'Movimentação',  icon: ArrowLeftRight,  color: 'var(--status-blue)'   },
  VENDA:        { label: 'Venda',         icon: ArrowUpFromLine, color: 'var(--status-red)'    },
  REMESSA:      { label: 'Remessa',       icon: ArrowUpFromLine, color: 'var(--status-orange)' },
  AJUSTE:       { label: 'Ajuste',        icon: Sliders,         color: 'var(--status-amber)'  },
}

function fmtQtd(v: number, u?: string) {
  return `${Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}${u ? ' ' + u : ''}`
}
function fmtBrl(v: number) {
  return Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}
function semanaAtual() {
  const hoje = new Date()
  const dow = hoje.getDay()
  const seg = new Date(hoje); seg.setDate(hoje.getDate() - (dow === 0 ? 6 : dow - 1))
  const dom = new Date(seg); dom.setDate(seg.getDate() + 6)
  return { ini: seg.toISOString().slice(0, 10), fim: dom.toISOString().slice(0, 10) }
}

// ─── Componente ────────────────────────────────────────────────────────────────

export default function ProducaoPage() {
  const [aba, setAba] = useState<'estoque' | 'movimentacoes' | 'historico'>('estoque')

  const [produtos, setProdutos] = useState<Produto[]>([])
  const [silos, setSilos]       = useState<Silo[]>([])
  const [safras, setSafras]     = useState<Safra[]>([])
  const [saldos, setSaldos]     = useState<Saldo[]>([])
  const [movs, setMovs]         = useState<Mov[]>([])
  const [histMovs, setHistMovs] = useState<(Mov & { delta: number; saldoApos: number })[]>([])

  const [filterSilo,  setFilterSilo]  = useState('')
  const [filterStatus, setFilterStatus] = useState<'todos' | 'emEstoque' | 'inconsistentes'>('emEstoque')
  const [search, setSearch]           = useState('')

  const { ini: sIni, fim: sFim } = semanaAtual()
  const [periodoIni, setPeriodoIni] = useState(sIni)
  const [periodoFim, setPeriodoFim] = useState(sFim)

  const [histProduto, setHistProduto] = useState('')
  const [histSilo, setHistSilo]       = useState('')

  const [showMovModal, setShowMovModal]       = useState(false)
  const [showSiloModal, setShowSiloModal]     = useState(false)
  const [showProdutoModal, setShowProdutoModal] = useState(false)
  const [editSilo, setEditSilo]       = useState<Silo | null>(null)
  const [editProduto, setEditProduto] = useState<Produto | null>(null)

  const [form, setForm]   = useState<Record<string, any>>({})
  const [saving, setSaving] = useState(false)
  const [err, setErr]     = useState('')

  const [loading, setLoading]         = useState(true)
  const [loadingMovs, setLoadingMovs] = useState(false)
  const [loadingHist, setLoadingHist] = useState(false)

  // ── Carregamento ──────────────────────────────────────────────────────────
  const loadBase = useCallback(async () => {
    const [p, s, sf] = await Promise.all([
      api.get('/producao/produtos').catch(() => ({ data: [] })),
      api.get('/producao/silos').catch(() => ({ data: [] })),
      api.get('/safras').catch(() => ({ data: [] })),
    ])
    setProdutos(Array.isArray(p.data) ? p.data : [])
    setSilos(Array.isArray(s.data) ? s.data : [])
    setSafras(Array.isArray(sf.data) ? sf.data : [])
  }, [])

  const loadSaldos = useCallback(async () => {
    setLoading(true)
    try {
      const params: any = {}
      if (filterSilo) params.siloId = filterSilo
      const { data } = await api.get('/producao/saldos', { params })
      setSaldos(Array.isArray(data) ? data : [])
    } catch { setSaldos([]) } finally { setLoading(false) }
  }, [filterSilo])

  const loadMovs = useCallback(async () => {
    setLoadingMovs(true)
    try {
      const { data } = await api.get('/producao/movimentacoes', {
        params: { dataInicio: periodoIni, dataFim: periodoFim, ...(filterSilo ? { siloId: filterSilo } : {}) },
      })
      setMovs(Array.isArray(data) ? data : [])
    } catch { setMovs([]) } finally { setLoadingMovs(false) }
  }, [periodoIni, periodoFim, filterSilo])

  const loadHist = useCallback(async () => {
    if (!histProduto || !histSilo) return
    setLoadingHist(true)
    try {
      const { data } = await api.get('/producao/historico', { params: { produtoId: histProduto, siloId: histSilo } })
      setHistMovs(Array.isArray(data) ? data : [])
    } catch { setHistMovs([]) } finally { setLoadingHist(false) }
  }, [histProduto, histSilo])

  useEffect(() => { loadBase() }, [loadBase])
  useEffect(() => { loadSaldos() }, [loadSaldos])
  useEffect(() => { if (aba === 'movimentacoes') loadMovs() }, [aba, loadMovs])
  useEffect(() => { loadHist() }, [loadHist])

  // ── Saldos filtrados + agrupados por safra ──────────────────────────────────
  const saldosFiltrados = saldos.filter(s => {
    if (filterStatus === 'emEstoque')      return s.saldo > 0
    if (filterStatus === 'inconsistentes') return s.saldo < 0
    return true
  }).filter(s => {
    if (!search) return true
    const q = search.toLowerCase()
    return s.produto?.nome.toLowerCase().includes(q) || s.silo?.nome.toLowerCase().includes(q) || (s.safraNome || '').toLowerCase().includes(q)
  })

  const inconsistentes = saldos.filter(s => s.saldo < 0).length

  const porSafra = saldosFiltrados.reduce((acc, s) => {
    const k = s.safraNome || 'Sem safra definida'
    if (!acc[k]) acc[k] = []
    acc[k].push(s)
    return acc
  }, {} as Record<string, Saldo[]>)

  const upd = (k: string, v: any) => { setForm(f => ({ ...f, [k]: v })); setErr('') }

  // ── Movimentação ──────────────────────────────────────────────────────────
  const openMov = (acao: AcaoProd, produtoId?: string, siloId?: string) => {
    const hoje = new Date().toISOString().slice(0, 10)
    const base: any = { acao, produtoId: produtoId ?? '', data: hoje }
    if (acao === 'COLHEITA' || acao === 'AJUSTE') base.siloDestinoId = siloId ?? ''
    if (acao === 'VENDA' || acao === 'REMESSA') base.siloOrigemId = siloId ?? ''
    setForm(base); setErr(''); setShowMovModal(true)
  }

  const saveMov = async () => {
    setSaving(true); setErr('')
    try {
      const payload = { ...form }
      if (payload.safraId) {
        const sf = safras.find(s => s.id === payload.safraId)
        payload.safraNome = sf?.nome || ''
      }
      await api.post('/producao/movimentacoes', payload)
      setShowMovModal(false)
      loadSaldos()
      if (aba === 'movimentacoes') loadMovs()
      if (aba === 'historico') loadHist()
    } catch (e) { setErr(mensagemErro(e)) } finally { setSaving(false) }
  }

  // ── Silo ─────────────────────────────────────────────────────────────────
  const openSiloCreate = () => { setEditSilo(null); setForm({ tipo: 'PROPRIEDADE' }); setErr(''); setShowSiloModal(true) }
  const openSiloEdit = (s: Silo) => { setEditSilo(s); setForm({ ...s }); setErr(''); setShowSiloModal(true) }
  const saveSilo = async () => {
    setSaving(true); setErr('')
    try {
      if (editSilo) await api.put(`/producao/silos/${editSilo.id}`, form)
      else          await api.post('/producao/silos', form)
      setShowSiloModal(false); loadBase(); loadSaldos()
    } catch (e) { setErr(mensagemErro(e)) } finally { setSaving(false) }
  }
  const arquivarSilo = async (s: Silo) => {
    try { await api.patch(`/producao/silos/${s.id}/arquivar`); loadBase(); loadSaldos() }
    catch (e) { alert(mensagemErro(e)) }
  }

  // ── Produto ───────────────────────────────────────────────────────────────
  const openProdutoCreate = () => { setEditProduto(null); setForm({ unidade: 'kg', status: 'ativo' }); setErr(''); setShowProdutoModal(true) }
  const openProdutoEdit = (p: Produto) => { setEditProduto(p); setForm({ ...p }); setErr(''); setShowProdutoModal(true) }
  const saveProduto = async () => {
    setSaving(true); setErr('')
    try {
      if (editProduto) await api.put(`/producao/produtos/${editProduto.id}`, form)
      else             await api.post('/producao/produtos', form)
      setShowProdutoModal(false); loadBase(); loadSaldos()
    } catch (e) { setErr(mensagemErro(e)) } finally { setSaving(false) }
  }

  // ── Render ────────────────────────────────────────────────────────────────
  const silosAtivos = silos.filter(s => !s.arquivado)
  const acao = form.acao as AcaoProd
  const mostraOrigem  = acao === 'VENDA' || acao === 'REMESSA' || acao === 'MOVIMENTACAO'
  const mostraDestino = acao === 'COLHEITA' || acao === 'MOVIMENTACAO' || acao === 'AJUSTE'

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 600, color: 'var(--ink)' }}>Estoque de Produção</h1>
          <p style={{ fontSize: 12, color: 'var(--ink-dim)' }}>Grãos, silagem e demais produtos colhidos, por silo e safra</p>
        </div>
        <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
          <button className="btn-icon" onClick={() => { loadBase(); loadSaldos(); if (aba === 'movimentacoes') loadMovs() }} title="Atualizar">
            <RefreshCw size={14} />
          </button>
          <button className="btn-secondary" onClick={openProdutoCreate}><Plus size={13} /> Produto</button>
          <button className="btn-secondary" onClick={openSiloCreate}><Warehouse size={13} /> Silo</button>
          <button className="btn-secondary" onClick={() => openMov('COLHEITA')}><Scissors size={13} /> Colheita</button>
          <button className="btn-primary" onClick={() => openMov('MOVIMENTACAO')}><Plus size={14} /> Movimentar</button>
        </div>
      </div>

      {/* Alerta inconsistentes */}
      {inconsistentes > 0 && (
        <div
          style={{
            display: 'flex', alignItems: 'center', gap: 12,
            padding: '12px 16px', borderRadius: 8, cursor: 'pointer',
            backgroundColor: 'var(--status-orange-bg)', border: '1px solid var(--status-orange)',
          }}
          onClick={() => { setAba('estoque'); setFilterStatus('inconsistentes') }}
        >
          <AlertTriangle size={18} style={{ color: 'var(--status-orange)', flexShrink: 0 }} />
          <div>
            <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--status-orange)' }}>
              {inconsistentes} saldo{inconsistentes > 1 ? 's' : ''} inconsistente{inconsistentes > 1 ? 's' : ''} (negativo)
            </div>
            <div style={{ fontSize: 12, color: 'var(--ink-soft)' }}>Clique para ver — saída maior que a entrada no silo.</div>
          </div>
        </div>
      )}

      {/* Filtros */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <select className="input" style={{ minWidth: 200 }} value={filterSilo} onChange={e => setFilterSilo(e.target.value)}>
          <option value="">Todos os silos</option>
          {silosAtivos.map(s => <option key={s.id} value={s.id}>{s.nome}</option>)}
        </select>
        {aba === 'estoque' && (
          <>
            <select className="input" style={{ minWidth: 160 }} value={filterStatus} onChange={e => setFilterStatus(e.target.value as any)}>
              <option value="todos">Todos os saldos</option>
              <option value="emEstoque">Em estoque</option>
              <option value="inconsistentes">Inconsistentes</option>
            </select>
            <div className="search-bar" style={{ flex: '1 1 180px', minWidth: 160 }}>
              <Wheat size={13} style={{ color: 'var(--ink-dim)' }} />
              <input placeholder="Buscar produto, silo ou safra..." value={search} onChange={e => setSearch(e.target.value)} />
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
      <div style={{ display: 'flex', gap: 2, borderBottom: '1px solid var(--line)' }}>
        {([
          { id: 'estoque',       label: 'Estoque',           icon: Wheat      },
          { id: 'movimentacoes', label: 'Movimentações',     icon: LayoutList },
          { id: 'historico',     label: 'Histórico de Item', icon: History    },
        ] as const).map(tab => (
          <button
            key={tab.id}
            onClick={() => setAba(tab.id)}
            style={{
              display: 'flex', alignItems: 'center', gap: 6, padding: '8px 14px',
              fontSize: 13, fontWeight: aba === tab.id ? 600 : 400,
              color: aba === tab.id ? 'var(--brand)' : 'var(--ink-soft)',
              backgroundColor: 'transparent', border: 'none', cursor: 'pointer',
              borderBottom: aba === tab.id ? '2px solid var(--brand)' : '2px solid transparent',
              marginBottom: -1,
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
              <Wheat className="empty-state-icon" />
              <div className="empty-state-text">
                {saldos.length === 0
                  ? 'Nenhuma produção registrada ainda. Registre uma colheita para começar.'
                  : 'Nenhum item encontrado com os filtros atuais.'}
              </div>
            </div>
          ) : (
            Object.entries(porSafra).map(([safra, itens]) => {
              const totalSafra = itens.reduce((acc, i) => acc + i.saldo, 0)
              return (
                <div key={safra} style={{ marginBottom: 16 }}>
                  <div style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    fontSize: 12, fontWeight: 700, color: 'var(--ink-soft)',
                    padding: '8px 12px', borderRadius: 6,
                    backgroundColor: 'var(--fill)', marginBottom: 2,
                  }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Wheat size={14} style={{ color: 'var(--brand)' }} /> {safra}
                    </span>
                    <span style={{ color: totalSafra < 0 ? 'var(--status-red)' : 'var(--ink)' }}>
                      {fmtQtd(totalSafra)}
                    </span>
                  </div>
                  <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Produto</th>
                          <th>Silo</th>
                          <th style={{ textAlign: 'right' }}>Saldo</th>
                          <th style={{ textAlign: 'right' }}>Valor (R$)</th>
                          <th style={{ textAlign: 'right' }}>Ações</th>
                        </tr>
                      </thead>
                      <tbody>
                        {itens.map((s, idx) => (
                          <tr key={idx}>
                            <td style={{ fontWeight: 500 }}>
                              {s.produto?.nome ?? '—'}
                              {s.produto?.cultura && <div style={{ fontSize: 11, color: 'var(--ink-dim)' }}>{s.produto.cultura}</div>}
                            </td>
                            <td style={{ fontSize: 12, color: 'var(--ink-soft)' }}>{s.silo?.nome ?? '—'}</td>
                            <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                              <span style={{ fontWeight: 600, color: s.saldo < 0 ? 'var(--status-red)' : 'var(--ink)' }}>
                                {s.saldo < 0 && <AlertTriangle size={12} style={{ marginRight: 4, color: 'var(--status-orange)' }} />}
                                {fmtQtd(s.saldo, s.produto?.unidade)}
                              </span>
                            </td>
                            <td style={{ textAlign: 'right', fontSize: 13, color: 'var(--ink-soft)' }}>
                              {s.saldo < 0 ? 'R$ 0,00' : fmtBrl(s.valorTotal)}
                            </td>
                            <td>
                              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 4 }}>
                                <button className="btn-icon" title="Vender / saída" onClick={() => openMov('VENDA', s.produtoId, s.siloId)}>
                                  <ArrowUpFromLine size={13} />
                                </button>
                                <button className="btn-icon" title="Mover entre silos" onClick={() => openMov('MOVIMENTACAO', s.produtoId, s.siloId)}>
                                  <ArrowLeftRight size={13} />
                                </button>
                                <button className="btn-icon" title="Ver histórico" onClick={() => { setHistProduto(s.produtoId); setHistSilo(s.siloId); setAba('historico') }}>
                                  <History size={13} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )
            })
          )}

          {/* Silos */}
          <div style={{ marginTop: 24 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--ink-dim)', letterSpacing: '.07em', textTransform: 'uppercase', marginBottom: 10 }}>
              Silos ({silosAtivos.length})
            </div>
            {silosAtivos.length === 0 ? (
              <div style={{ fontSize: 13, color: 'var(--ink-dim)' }}>Nenhum silo cadastrado. Clique em "Silo" para adicionar.</div>
            ) : (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {silosAtivos.map(s => (
                  <div key={s.id} style={{
                    display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', borderRadius: 8,
                    backgroundColor: 'var(--surface)', border: '1px solid var(--line)', fontSize: 13,
                  }}>
                    <Warehouse size={13} style={{ color: s.tipo === 'TERCEIRO' ? 'var(--status-orange)' : 'var(--brand)' }} />
                    <div>
                      <span style={{ fontWeight: 500, color: 'var(--ink)' }}>{s.nome}</span>
                      <span className={s.tipo === 'TERCEIRO' ? 'badge-orange' : 'badge-green'} style={{ fontSize: 9, marginLeft: 6 }}>
                        {s.tipo === 'TERCEIRO' ? 'Terceiro' : 'Próprio'}
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: 2 }}>
                      <button className="btn-icon" title="Editar" onClick={() => openSiloEdit(s)}><Sliders size={12} /></button>
                      <button className="btn-icon" title="Arquivar" onClick={() => arquivarSilo(s)}><X size={12} /></button>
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
                    <th>Data</th><th>Ação</th><th>Safra</th><th>Produto</th>
                    <th>Origem</th><th>Destino</th>
                    <th style={{ textAlign: 'right' }}>Quantidade</th>
                    <th style={{ textAlign: 'right' }}>Valor R$</th>
                  </tr>
                </thead>
                <tbody>
                  {movs.map(m => {
                    const cfg = ACAO_CFG[m.acao]; const Icon = cfg.icon
                    return (
                      <tr key={m.id}>
                        <td style={{ fontSize: 12, color: 'var(--ink-soft)', whiteSpace: 'nowrap' }}>{formatarData(m.data)}</td>
                        <td>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12 }}>
                            <Icon size={13} style={{ color: cfg.color }} />
                            <span style={{ color: cfg.color, fontWeight: 500 }}>{cfg.label}</span>
                          </span>
                        </td>
                        <td style={{ fontSize: 12, color: 'var(--ink-soft)' }}>{m.safraNome || '—'}</td>
                        <td style={{ fontWeight: 500 }}>{m.produto?.nome ?? '—'}</td>
                        <td style={{ fontSize: 12, color: 'var(--ink-soft)' }}>{m.siloOrigem?.nome ?? '—'}</td>
                        <td style={{ fontSize: 12, color: 'var(--ink-soft)' }}>{m.siloDestino?.nome ?? '—'}</td>
                        <td style={{ textAlign: 'right', fontWeight: 500, whiteSpace: 'nowrap' }}>{fmtQtd(m.quantidade, m.produto?.unidade)}</td>
                        <td style={{ textAlign: 'right', fontSize: 12, color: 'var(--ink-soft)', whiteSpace: 'nowrap' }}>{m.valorTotal ? fmtBrl(m.valorTotal) : '—'}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ── Aba Histórico ───────────────────────────────────────────────────── */}
      {aba === 'historico' && (
        <div>
          <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
            <select className="input" style={{ flex: 1 }} value={histProduto} onChange={e => setHistProduto(e.target.value)}>
              <option value="">Selecione um produto...</option>
              {produtos.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}
            </select>
            <select className="input" style={{ flex: 1 }} value={histSilo} onChange={e => setHistSilo(e.target.value)}>
              <option value="">Selecione um silo...</option>
              {silosAtivos.map(s => <option key={s.id} value={s.id}>{s.nome}</option>)}
            </select>
          </div>

          {!histProduto || !histSilo ? (
            <div className="empty-state">
              <History className="empty-state-icon" />
              <div className="empty-state-text">Escolha um produto e um silo para ver o histórico de saldos.</div>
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
                      <th>Data</th><th>Ação</th><th>Origem</th><th>Destino</th>
                      <th style={{ textAlign: 'right' }}>Delta</th>
                      <th style={{ textAlign: 'right' }}>Saldo após</th>
                      <th style={{ textAlign: 'right' }}>Valor Unit.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {histMovs.map(m => {
                      const cfg = ACAO_CFG[m.acao]; const Icon = cfg.icon
                      const prod = produtos.find(p => p.id === histProduto)
                      return (
                        <tr key={m.id}>
                          <td style={{ fontSize: 12, color: 'var(--ink-soft)', whiteSpace: 'nowrap' }}>{formatarData(m.data)}</td>
                          <td>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12 }}>
                              <Icon size={13} style={{ color: cfg.color }} />
                              <span style={{ color: cfg.color, fontWeight: 500 }}>{cfg.label}</span>
                            </span>
                          </td>
                          <td style={{ fontSize: 12, color: 'var(--ink-soft)' }}>{m.siloOrigem?.nome ?? '—'}</td>
                          <td style={{ fontSize: 12, color: 'var(--ink-soft)' }}>{m.siloDestino?.nome ?? '—'}</td>
                          <td style={{ textAlign: 'right', fontWeight: 600, whiteSpace: 'nowrap' }}>
                            <span style={{ color: m.delta > 0 ? 'var(--status-green)' : 'var(--status-red)' }}>
                              {m.delta > 0 ? '+' : ''}{fmtQtd(m.delta, prod?.unidade)}
                            </span>
                          </td>
                          <td style={{ textAlign: 'right', fontWeight: 500, whiteSpace: 'nowrap' }}>{fmtQtd(m.saldoApos, prod?.unidade)}</td>
                          <td style={{ textAlign: 'right', fontSize: 12, color: 'var(--ink-soft)', whiteSpace: 'nowrap' }}>{m.valorUnitario ? fmtBrl(Number(m.valorUnitario)) : '—'}</td>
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

      {/* ── Modal: Movimentação ─────────────────────────────────────────────── */}
      {showMovModal && (
        <div className="modal-backdrop">
          <div className="modal-panel" style={{ maxWidth: 520 }}>
            <div className="modal-header">
              <span className="modal-title">Nova movimentação de produção</span>
              <button onClick={() => setShowMovModal(false)} style={{ background: 'none', border: 'none', color: 'var(--ink-dim)', cursor: 'pointer' }}><X size={16} /></button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {err && <div className="alert-error">{err}</div>}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label className="label">Ação *</label>
                  <select className="input" value={form.acao || 'COLHEITA'} onChange={e => upd('acao', e.target.value)}>
                    <option value="COLHEITA">Colheita (entrada)</option>
                    <option value="MOVIMENTACAO">Movimentação entre silos</option>
                    <option value="VENDA">Venda (saída)</option>
                    <option value="REMESSA">Remessa (saída)</option>
                    <option value="AJUSTE">Ajuste</option>
                  </select>
                </div>
                <div>
                  <label className="label">Data *</label>
                  <input className="input" type="date" value={form.data || ''} onChange={e => upd('data', e.target.value)} />
                </div>
              </div>

              <div>
                <label className="label">Produto *</label>
                <select className="input" value={form.produtoId || ''} onChange={e => upd('produtoId', e.target.value)}>
                  <option value="">Selecione...</option>
                  {produtos.filter(p => p.status === 'ativo').map(p => (
                    <option key={p.id} value={p.id}>{p.nome} {p.unidade ? `(${p.unidade})` : ''}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="label">Safra {acao === 'COLHEITA' ? '' : '(opcional)'}</label>
                <select className="input" value={form.safraId || ''} onChange={e => upd('safraId', e.target.value)}>
                  <option value="">Sem safra</option>
                  {safras.map(s => <option key={s.id} value={s.id}>{s.nome}</option>)}
                </select>
              </div>

              {mostraOrigem && (
                <div>
                  <label className="label">Silo de origem *</label>
                  <select className="input" value={form.siloOrigemId || ''} onChange={e => upd('siloOrigemId', e.target.value)}>
                    <option value="">Selecione...</option>
                    {silosAtivos.map(s => <option key={s.id} value={s.id}>{s.nome}</option>)}
                  </select>
                </div>
              )}

              {mostraDestino && (
                <div>
                  <label className="label">Silo de destino *</label>
                  <select className="input" value={form.siloDestinoId || ''} onChange={e => upd('siloDestinoId', e.target.value)}>
                    <option value="">Selecione...</option>
                    {silosAtivos.map(s => <option key={s.id} value={s.id}>{s.nome}</option>)}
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

      {/* ── Modal: Silo ──────────────────────────────────────────────────────── */}
      {showSiloModal && (
        <div className="modal-backdrop">
          <div className="modal-panel" style={{ maxWidth: 440 }}>
            <div className="modal-header">
              <span className="modal-title">{editSilo ? 'Editar silo' : 'Novo silo'}</span>
              <button onClick={() => setShowSiloModal(false)} style={{ background: 'none', border: 'none', color: 'var(--ink-dim)', cursor: 'pointer' }}><X size={16} /></button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {err && <div className="alert-error">{err}</div>}
              <div>
                <label className="label">Nome *</label>
                <input className="input" value={form.nome || ''} onChange={e => upd('nome', e.target.value)} placeholder="Ex: Armazém Grãos, Silo Milho 2026…" />
              </div>
              <div>
                <label className="label">Tipo</label>
                <select className="input" value={form.tipo || 'PROPRIEDADE'} onChange={e => upd('tipo', e.target.value)}>
                  <option value="PROPRIEDADE">Silo da propriedade</option>
                  <option value="TERCEIRO">Silo de terceiro / contrato</option>
                </select>
              </div>
              <div>
                <label className="label">Descrição</label>
                <textarea className="input" rows={2} value={form.descricao || ''} onChange={e => upd('descricao', e.target.value)} style={{ resize: 'vertical' }} />
              </div>
            </div>
            <div className="modal-footer" style={{ justifyContent: 'flex-end' }}>
              <button className="btn-secondary" onClick={() => setShowSiloModal(false)}>Cancelar</button>
              <button className="btn-primary" onClick={saveSilo} disabled={saving}>
                {saving ? <span className="spinner" style={{ width: 14, height: 14 }} /> : editSilo ? 'Salvar' : 'Criar silo'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal: Produto ──────────────────────────────────────────────────── */}
      {showProdutoModal && (
        <div className="modal-backdrop">
          <div className="modal-panel" style={{ maxWidth: 460 }}>
            <div className="modal-header">
              <span className="modal-title">{editProduto ? 'Editar produto' : 'Novo produto de produção'}</span>
              <button onClick={() => setShowProdutoModal(false)} style={{ background: 'none', border: 'none', color: 'var(--ink-dim)', cursor: 'pointer' }}><X size={16} /></button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {err && <div className="alert-error">{err}</div>}
              <div>
                <label className="label">Nome *</label>
                <input className="input" value={form.nome || ''} onChange={e => upd('nome', e.target.value)} placeholder="Ex: Milho em grãos, Soja, Silagem…" />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label className="label">Cultura</label>
                  <input className="input" value={form.cultura || ''} onChange={e => upd('cultura', e.target.value)} placeholder="Milho, Soja, Sorgo…" />
                </div>
                <div>
                  <label className="label">Unidade</label>
                  <input className="input" value={form.unidade || 'kg'} onChange={e => upd('unidade', e.target.value)} placeholder="kg, sc, t…" />
                </div>
              </div>
              <div>
                <label className="label">Status</label>
                <select className="input" value={form.status || 'ativo'} onChange={e => upd('status', e.target.value)}>
                  <option value="ativo">Ativo</option>
                  <option value="inativo">Inativo</option>
                </select>
              </div>
            </div>
            <div className="modal-footer" style={{ justifyContent: 'flex-end' }}>
              <button className="btn-secondary" onClick={() => setShowProdutoModal(false)}>Cancelar</button>
              <button className="btn-primary" onClick={saveProduto} disabled={saving}>
                {saving ? <span className="spinner" style={{ width: 14, height: 14 }} /> : editProduto ? 'Salvar' : 'Criar produto'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
