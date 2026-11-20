'use client'
import { useState, useEffect, useCallback } from 'react'
import api from '@/lib/api'
import { mensagemErro } from '@/lib/erros'
import { formatarData } from '@/lib/dates'
import {
  Plus, Search, RefreshCw, X, Archive, Edit2, Trash2, ChevronDown, ChevronRight,
  Tractor, Truck, Warehouse, Building2, CloudRain, RotateCw, Boxes, Gauge,
  Wrench, BellRing, LayoutDashboard, Coins, AlertTriangle, Package,
} from 'lucide-react'

// ─── Types ────────────────────────────────────────────────────────────────────

type TipoPatrimonio = 'MAQUINA' | 'VEICULO' | 'PIVO' | 'BENFEITORIA' | 'ESTACAO' | 'SILO'
type TipoMaquina = 'ADUBADOR' | 'COLHEITADEIRA' | 'OUTRO' | 'SEMEADEIRA' | 'PULVERIZADOR' | 'TRATOR'

interface Patrimonio {
  id: string; tenantId: string; nome: string; tipo: Exclude<TipoPatrimonio, 'SILO'>
  tipoMaquina?: TipoMaquina; implemento?: boolean
  modelo?: string; agrupador?: string; fabricante?: string; numeroSerie?: string
  anoFabricacao?: string; vidaUtil?: number; dataAquisicao?: string
  valorAquisicao?: number; horimetro?: number; odometro?: number
  observacoes?: string; arquivado: boolean
}
interface Silo { id: string; nome: string; descricao?: string; tipo: string; arquivado: boolean }

interface ManutItem { insumoId: string; nome: string; quantidade: number; unidade: string }
interface Rateio { safraId: string; safraNome: string; percentual: number }
interface Manutencao {
  id: string; patrimonioId: string; data: string; responsavelId?: string; responsavelNome?: string
  horimetro?: number; itens: ManutItem[]; localEstoqueId?: string; rateio: Rateio[]
  custoTotal: number; observacoes?: string
}
interface Alerta {
  id: string; patrimonioId: string; mensagem: string; modo: 'HORIMETRO' | 'DATA'
  recorrente: boolean; periodoH?: number; ultimoHorimetro?: number; alvoHorimetro?: number; dataAlvo?: string
}
interface InsumoCat { id: string; nome: string; unidade?: string; status?: string }
interface LocalEstoque { id: string; nome: string; isPadrao?: boolean }
interface SafraRef { id: string; nome: string }
interface UserRef { id: string; nome: string }

// Item unificado para exibição (patrimônio ou silo)
interface Ativo {
  id: string; nome: string; tipo: TipoPatrimonio
  grupo: string; subtitulo: string
  valorAquisicao?: number; horimetro?: number; odometro?: number
  vidaUtil?: number; dataAquisicao?: string
  raw: Patrimonio | Silo; isSilo: boolean
}

const TIPOS: { value: TipoPatrimonio; label: string; icon: React.ElementType }[] = [
  { value: 'MAQUINA',     label: 'Máquina',                 icon: Tractor   },
  { value: 'VEICULO',     label: 'Veículo',                 icon: Truck     },
  { value: 'SILO',        label: 'Silo',                    icon: Warehouse },
  { value: 'BENFEITORIA', label: 'Benfeitoria',             icon: Building2 },
  { value: 'PIVO',        label: 'Pivô',                    icon: RotateCw  },
  { value: 'ESTACAO',     label: 'Estação meteorológica',   icon: CloudRain },
]

const TIPOS_MAQUINA: { value: TipoMaquina; label: string }[] = [
  { value: 'TRATOR',       label: 'Trator'        },
  { value: 'COLHEITADEIRA',label: 'Colheitadeira' },
  { value: 'PULVERIZADOR', label: 'Pulverizador'  },
  { value: 'SEMEADEIRA',   label: 'Semeadeira'    },
  { value: 'ADUBADOR',     label: 'Adubador'      },
  { value: 'OUTRO',        label: 'Outra máquina' },
]

const GRUPO_MAQUINA: Record<TipoMaquina, string> = {
  TRATOR: 'Tratores', COLHEITADEIRA: 'Colheitadeiras', PULVERIZADOR: 'Pulverizadores',
  SEMEADEIRA: 'Semeadeiras', ADUBADOR: 'Adubadores', OUTRO: 'Outras máquinas',
}
const GRUPO_TIPO: Record<string, string> = {
  VEICULO: 'Veículos', SILO: 'Silos', BENFEITORIA: 'Benfeitorias',
  PIVO: 'Pivôs', ESTACAO: 'Estações meteorológicas',
}
const GRUPO_ICON: Record<string, React.ElementType> = {
  Tratores: Tractor, Colheitadeiras: Tractor, Pulverizadores: Tractor,
  Semeadeiras: Tractor, Adubadores: Tractor, 'Outras máquinas': Tractor,
  'Veículos': Truck, Silos: Warehouse, Benfeitorias: Building2,
  'Pivôs': RotateCw, 'Estações meteorológicas': CloudRain,
}

function fmtBrl(v?: number) {
  return Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}
function fmtNum(v?: number | null, casas = 1) {
  return Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })
}

// ─── Componente ────────────────────────────────────────────────────────────────

export default function PatrimonioPage() {
  const [patrimonios, setPatrimonios] = useState<Patrimonio[]>([])
  const [silos, setSilos] = useState<Silo[]>([])
  const [loading, setLoading] = useState(true)

  const [search, setSearch] = useState('')
  const [mostrarArquivados, setMostrarArquivados] = useState(false)
  const [selId, setSelId] = useState<string | null>(null)
  const [gruposAbertos, setGruposAbertos] = useState<Record<string, boolean>>({})

  const [aba, setAba] = useState<'painel' | 'eventos' | 'custos'>('painel')

  const [showModal, setShowModal] = useState(false)
  const [step, setStep] = useState<'tipo' | 'form'>('tipo')
  const [editId, setEditId] = useState<string | null>(null)
  const [editIsSilo, setEditIsSilo] = useState(false)
  const [form, setForm] = useState<Record<string, any>>({})
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')

  // Eventos
  const [manutencoes, setManutencoes] = useState<Manutencao[]>([])
  const [alertas, setAlertas] = useState<Alerta[]>([])
  const [abastecimentos, setAbastecimentos] = useState<any[]>([])
  const [catalogo, setCatalogo] = useState<InsumoCat[]>([])
  const [locais, setLocais] = useState<LocalEstoque[]>([])
  const [safras, setSafras] = useState<SafraRef[]>([])
  const [usuarios, setUsuarios] = useState<UserRef[]>([])
  const [showManutModal, setShowManutModal] = useState(false)
  const [showAlertaModal, setShowAlertaModal] = useState(false)
  const [evForm, setEvForm] = useState<Record<string, any>>({})
  const [evEditId, setEvEditId] = useState<string | null>(null)
  const [evSaving, setEvSaving] = useState(false)
  const [evErr, setEvErr] = useState('')

  // ── Carregamento ────────────────────────────────────────────────────────────
  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [p, s] = await Promise.all([
        api.get('/patrimonios', { params: mostrarArquivados ? { arquivados: 'true' } : {} }).catch(() => ({ data: [] })),
        api.get('/producao/silos', { params: mostrarArquivados ? { arquivados: 'true' } : {} }).catch(() => ({ data: [] })),
      ])
      setPatrimonios(Array.isArray(p.data) ? p.data : [])
      // Só silos da propriedade entram no Patrimônio (terceiros são contratos)
      setSilos((Array.isArray(s.data) ? s.data : []).filter((x: Silo) => x.tipo === 'PROPRIEDADE'))
    } catch { /* noop */ } finally { setLoading(false) }
  }, [mostrarArquivados])

  const loadEventos = useCallback(async () => {
    const [m, a, ab] = await Promise.all([
      api.get('/patrimonios/manutencoes/lista').catch(() => ({ data: [] })),
      api.get('/patrimonios/alertas/lista').catch(() => ({ data: [] })),
      api.get('/abastecimentos').catch(() => ({ data: [] })),
    ])
    setManutencoes(Array.isArray(m.data) ? m.data : [])
    setAlertas(Array.isArray(a.data) ? a.data : [])
    setAbastecimentos(Array.isArray(ab.data) ? ab.data : [])
  }, [])

  const loadRefs = useCallback(() => {
    Promise.all([
      api.get('/estoque').catch(() => ({ data: [] })),
      api.get('/estoque/locais/lista').catch(() => ({ data: [] })),
      api.get('/safras').catch(() => ({ data: [] })),
      api.get('/users').catch(() => ({ data: [] })),
    ]).then(([c, l, sf, u]) => {
      setCatalogo(Array.isArray(c.data) ? c.data : [])
      setLocais(Array.isArray(l.data) ? l.data : [])
      setSafras(Array.isArray(sf.data) ? sf.data : [])
      setUsuarios(Array.isArray(u.data) ? u.data : [])
    })
  }, [])

  useEffect(() => { load() }, [load])
  useEffect(() => { loadEventos(); loadRefs() }, [loadEventos, loadRefs])

  // ── Normaliza em "ativos" ─────────────────────────────────────────────────
  const ativos: Ativo[] = [
    ...patrimonios.map(p => ({
      id: p.id, nome: p.nome, tipo: p.tipo as TipoPatrimonio,
      grupo: p.tipo === 'MAQUINA' ? GRUPO_MAQUINA[p.tipoMaquina || 'OUTRO'] : GRUPO_TIPO[p.tipo],
      subtitulo: [p.modelo || p.agrupador, p.anoFabricacao].filter(Boolean).join(', ') || '—',
      valorAquisicao: p.valorAquisicao != null ? Number(p.valorAquisicao) : undefined,
      horimetro: p.horimetro != null ? Number(p.horimetro) : undefined,
      odometro: p.odometro != null ? Number(p.odometro) : undefined,
      vidaUtil: p.vidaUtil != null ? Number(p.vidaUtil) : undefined,
      dataAquisicao: p.dataAquisicao,
      raw: p, isSilo: false,
    })),
    ...silos.map(s => ({
      id: s.id, nome: s.nome, tipo: 'SILO' as TipoPatrimonio,
      grupo: 'Silos', subtitulo: s.descricao || '—',
      raw: s, isSilo: true,
    })),
  ]

  const filtrados = ativos.filter(a => !search || a.nome.toLowerCase().includes(search.toLowerCase()))

  // Agrupa
  const grupos = filtrados.reduce((acc, a) => {
    if (!acc[a.grupo]) acc[a.grupo] = []
    acc[a.grupo].push(a)
    return acc
  }, {} as Record<string, Ativo[]>)
  const gruposOrdenados = Object.keys(grupos).sort()

  const selecionado = ativos.find(a => a.id === selId) || null
  const valorTotal = ativos.reduce((acc, a) => acc + (a.valorAquisicao || 0), 0)

  const toggleGrupo = (g: string) => setGruposAbertos(s => ({ ...s, [g]: !s[g] }))

  // ── Modal ───────────────────────────────────────────────────────────────────
  const upd = (k: string, v: any) => { setForm(f => ({ ...f, [k]: v })); setErr('') }

  const openCreate = () => {
    setForm({ tipo: '', tipoMaquina: 'TRATOR' }); setEditId(null); setEditIsSilo(false)
    setStep('tipo'); setErr(''); setShowModal(true)
  }
  const selectTipo = (tipo: TipoPatrimonio) => { setForm(f => ({ ...f, tipo })); setStep('form') }

  const openEdit = (a: Ativo) => {
    setEditIsSilo(a.isSilo)
    if (a.isSilo) {
      const s = a.raw as Silo
      setForm({ tipo: 'SILO', nome: s.nome, observacoes: s.descricao })
    } else {
      setForm({ ...(a.raw as Patrimonio) })
    }
    setEditId(a.id); setStep('form'); setErr(''); setShowModal(true)
  }

  const save = async () => {
    if (!form.nome?.trim()) { setErr('Informe o nome'); return }
    setSaving(true); setErr('')
    try {
      if (form.tipo === 'SILO') {
        // Silo vive no módulo de Produção (compartilhado)
        const payload = { nome: form.nome, descricao: form.observacoes || '', tipo: 'PROPRIEDADE' }
        if (editId) await api.put(`/producao/silos/${editId}`, payload)
        else        await api.post('/producao/silos', payload)
      } else {
        if (editId) await api.put(`/patrimonios/${editId}`, form)
        else        await api.post('/patrimonios', form)
      }
      setShowModal(false); load()
    } catch (e) { setErr(mensagemErro(e)) } finally { setSaving(false) }
  }

  const arquivar = async (a: Ativo) => {
    try {
      if (a.isSilo) await api.patch(`/producao/silos/${a.id}/arquivar`)
      else          await api.patch(`/patrimonios/${a.id}/arquivar`)
      load()
    } catch (e) { alert(mensagemErro(e)) }
  }
  const excluir = async (a: Ativo) => {
    if (!confirm(`Excluir "${a.nome}"?`)) return
    try {
      if (a.isSilo) await api.delete(`/producao/silos/${a.id}`)
      else          await api.delete(`/patrimonios/${a.id}`)
      if (selId === a.id) setSelId(null)
      load()
    } catch (e) { alert(mensagemErro(e)) }
  }

  // ── Eventos: Manutenção ─────────────────────────────────────────────────────
  const patrimoniosMaquina = patrimonios // todos podem ter manutenção
  const nomePatrimonio = (id: string) => patrimonios.find(p => p.id === id)?.nome || '—'
  const localPadraoId = locais.find(l => l.isPadrao)?.id || ''

  const openManut = () => {
    const hoje = new Date().toISOString().slice(0, 10)
    const alvo = selecionado && !selecionado.isSilo ? selId : ''
    const horimetroAtual = selecionado && !selecionado.isSilo ? (selecionado.horimetro ?? '') : ''
    setEvForm({ patrimonioId: alvo || '', data: hoje, horimetro: horimetroAtual, localEstoqueId: localPadraoId, itens: [], rateio: [] })
    setEvEditId(null); setEvErr(''); setShowManutModal(true)
  }
  const openManutEdit = (m: Manutencao) => {
    setEvForm({ ...m, itens: m.itens || [], rateio: m.rateio || [] })
    setEvEditId(m.id); setEvErr(''); setShowManutModal(true)
  }
  const evUpd = (k: string, v: any) => { setEvForm(f => ({ ...f, [k]: v })); setEvErr('') }

  const addItem = () => evUpd('itens', [...(evForm.itens || []), { insumoId: '', nome: '', quantidade: 0, unidade: 'un' }])
  const updItem = (i: number, field: string, val: any) => {
    const itens = [...(evForm.itens || [])]
    const it = { ...itens[i], [field]: val }
    if (field === 'insumoId') { const c = catalogo.find(x => x.id === val); if (c) { it.nome = c.nome; if (c.unidade) it.unidade = c.unidade } }
    itens[i] = it; evUpd('itens', itens)
  }
  const rmItem = (i: number) => evUpd('itens', (evForm.itens || []).filter((_: any, idx: number) => idx !== i))

  const addRateio = () => evUpd('rateio', [...(evForm.rateio || []), { safraId: '', safraNome: '', percentual: 100 }])
  const updRateio = (i: number, field: string, val: any) => {
    const r = [...(evForm.rateio || [])]
    const row = { ...r[i], [field]: val }
    if (field === 'safraId') { const s = safras.find(x => x.id === val); row.safraNome = s?.nome || '' }
    r[i] = row; evUpd('rateio', r)
  }
  const rmRateio = (i: number) => evUpd('rateio', (evForm.rateio || []).filter((_: any, idx: number) => idx !== i))

  const saveManut = async () => {
    if (!evForm.patrimonioId) { setEvErr('Selecione o patrimônio'); return }
    setEvSaving(true); setEvErr('')
    try {
      if (evEditId) await api.put(`/patrimonios/manutencoes/${evEditId}`, evForm)
      else          await api.post('/patrimonios/manutencoes', evForm)
      setShowManutModal(false); loadEventos(); load()
    } catch (e) { setEvErr(mensagemErro(e)) } finally { setEvSaving(false) }
  }
  const delManut = async (m: Manutencao) => {
    if (!confirm('Excluir esta manutenção? O estoque consumido será devolvido.')) return
    try { await api.delete(`/patrimonios/manutencoes/${m.id}`); loadEventos(); load() }
    catch (e) { alert(mensagemErro(e)) }
  }

  // ── Eventos: Alerta ─────────────────────────────────────────────────────────
  const openAlerta = () => {
    const alvo = selecionado && !selecionado.isSilo ? selId : ''
    const ultimo = selecionado && !selecionado.isSilo ? (selecionado.horimetro ?? 0) : 0
    setEvForm({ patrimonioId: alvo || '', modo: 'HORIMETRO', recorrente: true, periodoH: '', ultimoHorimetro: ultimo, mensagem: '' })
    setEvEditId(null); setEvErr(''); setShowAlertaModal(true)
  }
  const openAlertaEdit = (a: Alerta) => { setEvForm({ ...a }); setEvEditId(a.id); setEvErr(''); setShowAlertaModal(true) }
  const saveAlerta = async () => {
    if (!evForm.patrimonioId) { setEvErr('Selecione o patrimônio'); return }
    if (!evForm.mensagem?.trim()) { setEvErr('Informe a mensagem do alerta'); return }
    setEvSaving(true); setEvErr('')
    try {
      if (evEditId) await api.put(`/patrimonios/alertas/${evEditId}`, evForm)
      else          await api.post('/patrimonios/alertas', evForm)
      setShowAlertaModal(false); loadEventos()
    } catch (e) { setEvErr(mensagemErro(e)) } finally { setEvSaving(false) }
  }
  const delAlerta = async (a: Alerta) => {
    if (!confirm('Excluir este alerta?')) return
    try { await api.delete(`/patrimonios/alertas/${a.id}`); loadEventos() }
    catch (e) { alert(mensagemErro(e)) }
  }

  // Manutenções/alertas visíveis (filtra pelo item selecionado, se for patrimônio)
  const filtrarPorSel = !!selId && !!selecionado && !selecionado.isSilo
  const manutVisiveis = filtrarPorSel ? manutencoes.filter(m => m.patrimonioId === selId) : manutencoes
  const alertasVisiveis = filtrarPorSel ? alertas.filter(a => a.patrimonioId === selId) : alertas

  // Abastecimentos visíveis (maquinarioId = id do patrimônio)
  const abastVisiveis = filtrarPorSel ? abastecimentos.filter(a => a.maquinarioId === selId) : abastecimentos
  const litrosAbastecidos = abastVisiveis.reduce((acc, a) => acc + Number(a.litros || 0), 0)
  const custoAbastecimentos = abastVisiveis.reduce((acc, a) => acc + Number(a.valorTotal || 0), 0)

  // Custos do período (soma manutenções + abastecimentos visíveis)
  const custoManutencoes = manutVisiveis.reduce((acc, m) => acc + Number(m.custoTotal || 0), 0)
  const custoTotalPeriodo = custoManutencoes + custoAbastecimentos

  const tipoForm = form.tipo as TipoPatrimonio
  const usaOdometro = tipoForm === 'VEICULO'

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 600, color: 'var(--ink)' }}>Patrimônio</h1>
          <p style={{ fontSize: 12, color: 'var(--ink-dim)' }}>
            {ativos.length} {ativos.length === 1 ? 'bem' : 'bens'} · valor de aquisição {fmtBrl(valorTotal)}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
          <button className="btn-icon" onClick={load} title="Atualizar"><RefreshCw size={14} /></button>
          <button className="btn-primary" onClick={openCreate}><Plus size={14} /> Novo patrimônio</button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '320px 1fr', gap: 16, alignItems: 'start' }}>

        {/* ── Coluna esquerda: lista agrupada ─────────────────────────────── */}
        <div className="card" style={{ padding: 12, position: 'sticky', top: 12 }}>
          <div className="search-bar" style={{ marginBottom: 8 }}>
            <Search size={14} style={{ color: 'var(--ink-dim)' }} />
            <input placeholder="Pesquisar patrimônio..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <div style={{ display: 'flex', gap: 4, marginBottom: 10 }}>
            <button
              onClick={() => setMostrarArquivados(false)}
              className={!mostrarArquivados ? 'badge-green' : 'badge-neutral'}
              style={{ cursor: 'pointer', border: 'none', fontSize: 11 }}
            >Ativos</button>
            <button
              onClick={() => setMostrarArquivados(true)}
              className={mostrarArquivados ? 'badge-amber' : 'badge-neutral'}
              style={{ cursor: 'pointer', border: 'none', fontSize: 11 }}
            >Arquivados</button>
          </div>

          {loading ? (
            <div className="loading-center"><div className="spinner" /></div>
          ) : gruposOrdenados.length === 0 ? (
            <div style={{ fontSize: 13, color: 'var(--ink-dim)', padding: '12px 4px' }}>
              Nenhum patrimônio {mostrarArquivados ? 'arquivado' : 'cadastrado'}.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2, maxHeight: 'calc(100vh - 220px)', overflowY: 'auto' }}>
              {gruposOrdenados.map(g => {
                const Icon = GRUPO_ICON[g] || Boxes
                const aberto = gruposAbertos[g] ?? true
                const itens = grupos[g]
                return (
                  <div key={g}>
                    <button
                      onClick={() => toggleGrupo(g)}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 6, width: '100%',
                        padding: '6px 6px', background: 'none', border: 'none', cursor: 'pointer',
                        fontSize: 12, fontWeight: 600, color: 'var(--ink-soft)', textAlign: 'left',
                      }}
                    >
                      {aberto ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                      <Icon size={14} style={{ color: 'var(--ink-dim)' }} />
                      <span style={{ flex: 1 }}>{g}</span>
                      <span style={{ fontSize: 11, color: 'var(--ink-dim)' }}>{itens.length}</span>
                    </button>
                    {aberto && itens.map(a => (
                      <button
                        key={a.id}
                        onClick={() => setSelId(a.id)}
                        style={{
                          display: 'flex', alignItems: 'center', gap: 8, width: '100%',
                          padding: '6px 8px 6px 26px', borderRadius: 6, cursor: 'pointer', textAlign: 'left',
                          border: '1px solid transparent',
                          background: selId === a.id ? 'var(--brand-subtle)' : 'transparent',
                          borderColor: selId === a.id ? 'var(--brand-border)' : 'transparent',
                        }}
                      >
                        <span style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.nome}</div>
                          <div style={{ fontSize: 11, color: 'var(--ink-dim)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.subtitulo}</div>
                        </span>
                      </button>
                    ))}
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* ── Coluna direita: painel ──────────────────────────────────────── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

          {/* Abas */}
          <div style={{ display: 'flex', gap: 2, borderBottom: '1px solid var(--line)' }}>
            {([
              { id: 'painel',  label: 'Painel',           icon: LayoutDashboard },
              { id: 'eventos', label: 'Eventos',          icon: Wrench          },
              { id: 'custos',  label: 'Custos no período', icon: Coins          },
            ] as const).map(tab => (
              <button key={tab.id} onClick={() => setAba(tab.id)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 6, padding: '8px 14px',
                  fontSize: 13, fontWeight: aba === tab.id ? 600 : 400,
                  color: aba === tab.id ? 'var(--brand)' : 'var(--ink-soft)',
                  background: 'transparent', border: 'none', cursor: 'pointer',
                  borderBottom: aba === tab.id ? '2px solid var(--brand)' : '2px solid transparent',
                  marginBottom: -1,
                }}>
                <tab.icon size={14} /> {tab.label}
              </button>
            ))}
          </div>

          {aba === 'painel' && (selecionado ? (
            <div className="card" style={{ padding: 20 }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
                <div style={{ display: 'flex', gap: 14 }}>
                  <div style={{
                    width: 52, height: 52, borderRadius: 10, flexShrink: 0,
                    backgroundColor: 'var(--brand-subtle)', border: '1px solid var(--brand-border)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--brand)',
                  }}>
                    {(() => { const I = TIPOS.find(t => t.value === selecionado.tipo)?.icon || Boxes; return <I size={24} /> })()}
                  </div>
                  <div>
                    <div style={{ fontSize: 17, fontWeight: 600, color: 'var(--ink)' }}>{selecionado.nome}</div>
                    <div style={{ fontSize: 12, color: 'var(--ink-dim)' }}>
                      {TIPOS.find(t => t.value === selecionado.tipo)?.label}
                      {selecionado.subtitulo && selecionado.subtitulo !== '—' && ` · ${selecionado.subtitulo}`}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 4 }}>
                  <button className="btn-icon" title="Editar" onClick={() => openEdit(selecionado)}><Edit2 size={13} /></button>
                  <button className="btn-icon" title="Arquivar" onClick={() => arquivar(selecionado)}><Archive size={13} /></button>
                  <button className="btn-icon btn-icon-danger" title="Excluir" onClick={() => excluir(selecionado)}><Trash2 size={13} /></button>
                </div>
              </div>

              {!selecionado.isSilo && (
                <div style={{
                  display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 1,
                  marginTop: 18, borderTop: '1px solid var(--line)', paddingTop: 16,
                }}>
                  <Metric label={ehVeiculo(selecionado.tipo) ? 'Odômetro (km)' : 'Horímetro (h)'} value={fmtNum(ehVeiculo(selecionado.tipo) ? selecionado.odometro : selecionado.horimetro)} icon={Gauge} />
                  <Metric label={ehVeiculo(selecionado.tipo) ? 'Vida útil (km)' : 'Vida útil (h)'} value={selecionado.vidaUtil != null ? fmtNum(selecionado.vidaUtil, 0) : '—'} />
                  <Metric label="Valor de aquisição" value={selecionado.valorAquisicao != null ? fmtBrl(selecionado.valorAquisicao) : '—'} />
                  <Metric label="Data de aquisição" value={selecionado.dataAquisicao ? formatarData(selecionado.dataAquisicao) : '—'} />
                </div>
              )}
              {selecionado.isSilo && (
                <div style={{ marginTop: 16, borderTop: '1px solid var(--line)', paddingTop: 14, fontSize: 12, color: 'var(--ink-soft)' }}>
                  Silo da propriedade — também aparece no <strong>Estoque de Produção</strong>.
                </div>
              )}
            </div>
          ) : (
            <div className="card" style={{ padding: 20, display: 'flex', alignItems: 'center', gap: 14 }}>
              <div style={{
                width: 48, height: 48, borderRadius: 10, flexShrink: 0,
                backgroundColor: 'var(--fill)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--ink-dim)',
              }}>
                <Boxes size={22} />
              </div>
              <div>
                <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--ink)' }}>Patrimônio · {ativos.length} {ativos.length === 1 ? 'item' : 'itens'}</div>
                <div style={{ fontSize: 13, color: 'var(--ink-soft)' }}>Valor de aquisição total: {fmtBrl(valorTotal)}</div>
                <div style={{ fontSize: 12, color: 'var(--ink-dim)', marginTop: 4 }}>Selecione um item à esquerda para ver os detalhes.</div>
              </div>
            </div>
          ))}

          {/* ── Aba Eventos ───────────────────────────────────────────────── */}
          {aba === 'eventos' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                <button className="btn-secondary" onClick={openAlerta}><BellRing size={13} /> Novo alerta</button>
                <button className="btn-primary" onClick={openManut}><Wrench size={13} /> Nova manutenção</button>
              </div>

              {/* Alertas */}
              {alertasVisiveis.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--ink-dim)', letterSpacing: '.06em', textTransform: 'uppercase' }}>Alertas de manutenção</div>
                  {alertasVisiveis.map(a => {
                    const pat = patrimonios.find(p => p.id === a.patrimonioId)
                    const atual = Number(pat?.horimetro || 0)
                    const falta = a.alvoHorimetro != null ? Number(a.alvoHorimetro) - atual : null
                    const venceu = falta != null && falta <= 0
                    return (
                      <div key={a.id} className="card" style={{ padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 12, borderLeft: `3px solid ${venceu ? 'var(--status-red)' : 'var(--status-amber)'}` }}>
                        <BellRing size={16} style={{ color: venceu ? 'var(--status-red)' : 'var(--status-amber)', flexShrink: 0 }} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--ink)' }}>{nomePatrimonio(a.patrimonioId)} — {a.mensagem}</div>
                          <div style={{ fontSize: 11, color: 'var(--ink-dim)' }}>
                            {a.modo === 'HORIMETRO'
                              ? (venceu
                                  ? `Vencido (alvo ${fmtNum(a.alvoHorimetro, 0)} h, atual ${fmtNum(atual, 0)} h)`
                                  : `Em ${fmtNum(falta, 0)} h (alvo ${fmtNum(a.alvoHorimetro, 0)} h)`)
                              : `Por data${a.dataAlvo ? ` — ${formatarData(a.dataAlvo)}` : ''}`}
                            {a.recorrente && ' · recorrente'}
                          </div>
                        </div>
                        <button className="btn-icon" onClick={() => openAlertaEdit(a)}><Edit2 size={12} /></button>
                        <button className="btn-icon btn-icon-danger" onClick={() => delAlerta(a)}><Trash2 size={12} /></button>
                      </div>
                    )
                  })}
                </div>
              )}

              {/* Manutenções */}
              <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                {manutVisiveis.length === 0 ? (
                  <div className="empty-state">
                    <Wrench className="empty-state-icon" />
                    <div className="empty-state-text">Nenhuma manutenção registrada{filtrarPorSel ? ' para este bem' : ''}.</div>
                  </div>
                ) : (
                  <table className="data-table">
                    <thead>
                      <tr><th>Data</th><th>Patrimônio</th><th>Itens</th><th>Horímetro</th><th style={{ textAlign: 'right' }}>Custo</th><th></th></tr>
                    </thead>
                    <tbody>
                      {manutVisiveis.map(m => (
                        <tr key={m.id} style={{ cursor: 'pointer' }} onClick={() => openManutEdit(m)}>
                          <td style={{ fontSize: 12, color: 'var(--ink-soft)', whiteSpace: 'nowrap' }}>{formatarData(m.data)}</td>
                          <td style={{ fontWeight: 500 }}>{nomePatrimonio(m.patrimonioId)}</td>
                          <td style={{ fontSize: 12, color: 'var(--ink-soft)' }}>{(m.itens || []).map(i => `${i.nome} (${i.quantidade}${i.unidade})`).join(', ') || '—'}</td>
                          <td style={{ fontSize: 12, color: 'var(--ink-soft)' }}>{m.horimetro != null ? `${fmtNum(m.horimetro, 0)} h` : '—'}</td>
                          <td style={{ textAlign: 'right', fontSize: 13 }}>{fmtBrl(m.custoTotal)}</td>
                          <td onClick={e => e.stopPropagation()}>
                            <button className="btn-icon btn-icon-danger" onClick={() => delManut(m)}><Trash2 size={12} /></button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}

          {/* ── Aba Custos ────────────────────────────────────────────────── */}
          {aba === 'custos' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12 }}>
                <div className="card" style={{ padding: '14px 16px' }}>
                  <div className="stat-value" style={{ color: 'var(--status-amber)' }}>{fmtNum(litrosAbastecidos, 0)} L</div>
                  <div className="stat-label">Abastecidos · {fmtBrl(custoAbastecimentos)}</div>
                </div>
                <div className="card" style={{ padding: '14px 16px' }}>
                  <div className="stat-value">{fmtBrl(custoManutencoes)}</div>
                  <div className="stat-label">Gastos em manutenções</div>
                </div>
                <div className="card" style={{ padding: '14px 16px' }}>
                  <div className="stat-value" style={{ color: 'var(--brand)' }}>{fmtBrl(custoTotalPeriodo)}</div>
                  <div className="stat-label">Custos totais</div>
                </div>
              </div>
              <div style={{ fontSize: 12, color: 'var(--ink-dim)' }}>
                {filtrarPorSel ? 'Valores do bem selecionado.' : 'Soma de todos os bens.'} Abastecimentos vêm da aba Diesel (custo pelo preço médio das entradas); manutenções, dos itens consumidos.
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Modal criar/editar ──────────────────────────────────────────────── */}
      {showModal && (
        <div className="modal-backdrop">
          <div className="modal-panel" style={{ maxWidth: 560 }}>
            <div className="modal-header">
              <span className="modal-title">
                {editId ? 'Editar patrimônio' : step === 'tipo' ? 'Novo patrimônio' : `Novo ${TIPOS.find(t => t.value === tipoForm)?.label?.toLowerCase()}`}
              </span>
              <button onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', color: 'var(--ink-dim)', cursor: 'pointer' }}><X size={16} /></button>
            </div>

            {step === 'tipo' && !editId ? (
              <div className="modal-body">
                <p style={{ fontSize: 13, color: 'var(--ink-dim)', marginBottom: 14 }}>Qual o tipo do bem?</p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 10 }}>
                  {TIPOS.map(t => {
                    const Icon = t.icon
                    return (
                      <button key={t.value} onClick={() => selectTipo(t.value)}
                        style={{
                          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, padding: '18px 12px',
                          backgroundColor: 'var(--fill)', border: '1.5px solid var(--line)', borderRadius: 10, cursor: 'pointer',
                        }}
                        onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--brand)' }}
                        onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--line)' }}
                      >
                        <div style={{ width: 38, height: 38, borderRadius: 8, backgroundColor: 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--brand)' }}>
                          <Icon size={18} />
                        </div>
                        <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--ink)', textAlign: 'center' }}>{t.label}</span>
                      </button>
                    )
                  })}
                </div>
              </div>
            ) : (
              <>
                <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {err && <div className="alert-error">{err}</div>}

                  <div>
                    <label className="label">Nome *</label>
                    <input className="input" value={form.nome || ''} onChange={e => upd('nome', e.target.value)} placeholder="Ex: Trator MF 680, Armazém Grãos…" />
                  </div>

                  {/* SILO: formulário enxuto (compartilhado com Produção) */}
                  {tipoForm === 'SILO' ? (
                    <div>
                      <label className="label">Descrição</label>
                      <textarea className="input" rows={2} value={form.observacoes || ''} onChange={e => upd('observacoes', e.target.value)} style={{ resize: 'vertical' }} placeholder="Ex: Contrato Casa Adilson" />
                      <div style={{ fontSize: 11, color: 'var(--ink-dim)', marginTop: 6 }}>
                        Este silo também aparecerá no Estoque de Produção (silo da propriedade).
                      </div>
                    </div>
                  ) : (
                    <>
                      {tipoForm === 'MAQUINA' && (
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 10, alignItems: 'end' }}>
                          <div>
                            <label className="label">Tipo de máquina *</label>
                            <select className="input" value={form.tipoMaquina || 'TRATOR'} onChange={e => upd('tipoMaquina', e.target.value)}>
                              {TIPOS_MAQUINA.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                            </select>
                          </div>
                          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, paddingBottom: 8, whiteSpace: 'nowrap' }}>
                            <input type="checkbox" checked={!!form.implemento} onChange={e => upd('implemento', e.target.checked)} style={{ accentColor: 'var(--brand)' }} />
                            Implemento (não motorizado)
                          </label>
                        </div>
                      )}

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                        <div>
                          <label className="label">{tipoForm === 'MAQUINA' ? 'Modelo' : 'Agrupador / Modelo'}</label>
                          <input className="input" value={(tipoForm === 'MAQUINA' ? form.modelo : form.agrupador) || ''} onChange={e => upd(tipoForm === 'MAQUINA' ? 'modelo' : 'agrupador', e.target.value)} />
                        </div>
                        <div>
                          <label className="label">Fabricante</label>
                          <input className="input" value={form.fabricante || ''} onChange={e => upd('fabricante', e.target.value)} />
                        </div>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
                        <div>
                          <label className="label">Ano</label>
                          <input className="input" value={form.anoFabricacao || ''} onChange={e => upd('anoFabricacao', e.target.value)} placeholder="2020" />
                        </div>
                        <div>
                          <label className="label">{usaOdometro ? 'Odômetro (km)' : 'Horímetro (h)'}</label>
                          <input className="input" type="number" min={0} step="any" value={(usaOdometro ? form.odometro : form.horimetro) || ''} onChange={e => upd(usaOdometro ? 'odometro' : 'horimetro', e.target.value)} />
                        </div>
                        <div>
                          <label className="label">{usaOdometro ? 'Vida útil (km)' : 'Vida útil (h)'}</label>
                          <input className="input" type="number" min={0} step="any" value={form.vidaUtil || ''} onChange={e => upd('vidaUtil', e.target.value)} />
                        </div>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                        <div>
                          <label className="label">Data de aquisição</label>
                          <input className="input" type="date" value={form.dataAquisicao || ''} onChange={e => upd('dataAquisicao', e.target.value)} />
                        </div>
                        <div>
                          <label className="label">Valor de aquisição (R$)</label>
                          <input className="input" type="number" min={0} step="any" value={form.valorAquisicao || ''} onChange={e => upd('valorAquisicao', e.target.value)} />
                        </div>
                      </div>

                      <div>
                        <label className="label">Observações</label>
                        <textarea className="input" rows={2} value={form.observacoes || ''} onChange={e => upd('observacoes', e.target.value)} style={{ resize: 'vertical' }} />
                      </div>
                    </>
                  )}
                </div>

                <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
                  {!editId && <button className="btn-secondary" onClick={() => setStep('tipo')}>Mudar tipo</button>}
                  <div style={{ display: 'flex', gap: 8, marginLeft: 'auto' }}>
                    <button className="btn-secondary" onClick={() => setShowModal(false)}>Cancelar</button>
                    <button className="btn-primary" onClick={save} disabled={saving}>
                      {saving ? <span className="spinner" style={{ width: 14, height: 14 }} /> : editId ? 'Salvar' : 'Cadastrar'}
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ── Modal: Manutenção ─────────────────────────────────────────────── */}
      {showManutModal && (
        <div className="modal-backdrop">
          <div className="modal-panel" style={{ maxWidth: 620, width: '95vw' }}>
            <div className="modal-header">
              <span className="modal-title">{evEditId ? 'Editar manutenção' : 'Nova manutenção'}</span>
              <button onClick={() => setShowManutModal(false)} style={{ background: 'none', border: 'none', color: 'var(--ink-dim)', cursor: 'pointer' }}><X size={16} /></button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {evErr && <div className="alert-error">{evErr}</div>}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label className="label">Patrimônio *</label>
                  <select className="input" value={evForm.patrimonioId || ''} onChange={e => evUpd('patrimonioId', e.target.value)}>
                    <option value="">Selecione...</option>
                    {patrimoniosMaquina.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">Data *</label>
                  <input className="input" type="date" value={evForm.data || ''} onChange={e => evUpd('data', e.target.value)} />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label className="label">Responsável</label>
                  <select className="input" value={evForm.responsavelId || ''} onChange={e => { const u = usuarios.find(x => x.id === e.target.value); evUpd('responsavelId', e.target.value); evUpd('responsavelNome', u?.nome || '') }}>
                    <option value="">—</option>
                    {usuarios.map(u => <option key={u.id} value={u.id}>{u.nome}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">Horímetro (h)</label>
                  <input className="input" type="number" min={0} step="any" value={evForm.horimetro ?? ''} onChange={e => evUpd('horimetro', e.target.value)} />
                </div>
              </div>

              {/* Itens / insumos */}
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--ink-dim)', letterSpacing: '.06em', textTransform: 'uppercase', marginBottom: 6 }}>
                  Peças e insumos (baixa no estoque)
                </div>
                <div style={{ marginBottom: 8 }}>
                  <label className="label">Local de estoque (origem da baixa)</label>
                  <select className="input" value={evForm.localEstoqueId || ''} onChange={e => evUpd('localEstoqueId', e.target.value)}>
                    <option value="">Selecione...</option>
                    {locais.map(l => <option key={l.id} value={l.id}>{l.nome}{l.isPadrao ? ' ★' : ''}</option>)}
                  </select>
                </div>
                {catalogo.length === 0 && (
                  <div style={{ fontSize: 12, color: 'var(--status-amber)', marginBottom: 6 }}>Nenhum insumo no catálogo. Cadastre em Estoque para dar baixa.</div>
                )}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {(evForm.itens || []).map((it: ManutItem, i: number) => (
                    <div key={i} style={{ display: 'grid', gridTemplateColumns: '2fr 80px 90px 28px', gap: 6, alignItems: 'center' }}>
                      <select className="input" value={it.insumoId || ''} onChange={e => updItem(i, 'insumoId', e.target.value)}>
                        <option value="">Insumo...</option>
                        {catalogo.filter(c => c.status !== 'inativo').map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
                      </select>
                      <input className="input" value={it.unidade} onChange={e => updItem(i, 'unidade', e.target.value)} placeholder="un" />
                      <input className="input" type="number" min={0} step="any" value={it.quantidade || ''} onChange={e => updItem(i, 'quantidade', Number(e.target.value))} placeholder="Qtd" />
                      <button onClick={() => rmItem(i)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--status-red)' }}><X size={14} /></button>
                    </div>
                  ))}
                </div>
                <button className="btn-secondary" style={{ marginTop: 6 }} onClick={addItem}><Plus size={13} /> Incluir item</button>
              </div>

              {/* Rateio por safra */}
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--ink-dim)', letterSpacing: '.06em', textTransform: 'uppercase', marginBottom: 6 }}>
                  Apropriação de custo por safra (opcional)
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {(evForm.rateio || []).map((r: Rateio, i: number) => (
                    <div key={i} style={{ display: 'grid', gridTemplateColumns: '2fr 90px 28px', gap: 6, alignItems: 'center' }}>
                      <select className="input" value={r.safraId || ''} onChange={e => updRateio(i, 'safraId', e.target.value)}>
                        <option value="">Safra...</option>
                        {safras.map(s => <option key={s.id} value={s.id}>{s.nome}</option>)}
                      </select>
                      <input className="input" type="number" min={0} max={100} step="any" value={r.percentual || ''} onChange={e => updRateio(i, 'percentual', Number(e.target.value))} placeholder="%" />
                      <button onClick={() => rmRateio(i)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--status-red)' }}><X size={14} /></button>
                    </div>
                  ))}
                </div>
                <button className="btn-secondary" style={{ marginTop: 6 }} onClick={addRateio}><Plus size={13} /> Incluir safra</button>
              </div>

              <div>
                <label className="label">Observações</label>
                <textarea className="input" rows={2} value={evForm.observacoes || ''} onChange={e => evUpd('observacoes', e.target.value)} style={{ resize: 'vertical' }} />
              </div>
            </div>
            <div className="modal-footer" style={{ justifyContent: 'flex-end' }}>
              <button className="btn-secondary" onClick={() => setShowManutModal(false)}>Cancelar</button>
              <button className="btn-primary" onClick={saveManut} disabled={evSaving}>
                {evSaving ? <span className="spinner" style={{ width: 14, height: 14 }} /> : evEditId ? 'Salvar' : 'Registrar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal: Alerta de manutenção ───────────────────────────────────── */}
      {showAlertaModal && (
        <div className="modal-backdrop">
          <div className="modal-panel" style={{ maxWidth: 480 }}>
            <div className="modal-header">
              <span className="modal-title">{evEditId ? 'Editar alerta' : 'Novo alerta de manutenção'}</span>
              <button onClick={() => setShowAlertaModal(false)} style={{ background: 'none', border: 'none', color: 'var(--ink-dim)', cursor: 'pointer' }}><X size={16} /></button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {evErr && <div className="alert-error">{evErr}</div>}
              <div>
                <label className="label">Patrimônio *</label>
                <select className="input" value={evForm.patrimonioId || ''} onChange={e => evUpd('patrimonioId', e.target.value)}>
                  <option value="">Selecione...</option>
                  {patrimoniosMaquina.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Mensagem *</label>
                <input className="input" value={evForm.mensagem || ''} onChange={e => evUpd('mensagem', e.target.value)} placeholder="Ex: Troca de óleo" />
              </div>
              <div>
                <label className="label">Modo</label>
                <select className="input" value={evForm.modo || 'HORIMETRO'} onChange={e => evUpd('modo', e.target.value)}>
                  <option value="HORIMETRO">Por horímetro</option>
                  <option value="DATA">Por data</option>
                </select>
              </div>
              {evForm.modo === 'DATA' ? (
                <div>
                  <label className="label">Data-alvo</label>
                  <input className="input" type="date" value={evForm.dataAlvo || ''} onChange={e => evUpd('dataAlvo', e.target.value)} />
                </div>
              ) : (
                <>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <div>
                      <label className="label">Última manutenção em (h) *</label>
                      <input className="input" type="number" min={0} step="any" value={evForm.ultimoHorimetro ?? ''} onChange={e => evUpd('ultimoHorimetro', e.target.value)} />
                    </div>
                    <div>
                      <label className="label">Intervalo (h) *</label>
                      <input className="input" type="number" min={0} step="any" value={evForm.periodoH ?? ''} onChange={e => evUpd('periodoH', e.target.value)} placeholder="400" />
                    </div>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--ink-soft)' }}>
                    Alerta programado para: <strong>{fmtNum((Number(evForm.ultimoHorimetro) || 0) + (Number(evForm.periodoH) || 0), 0)} h</strong>
                  </div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
                    <input type="checkbox" checked={!!evForm.recorrente} onChange={e => evUpd('recorrente', e.target.checked)} style={{ accentColor: 'var(--brand)' }} />
                    Recorrente (reagenda após cada manutenção)
                  </label>
                </>
              )}
            </div>
            <div className="modal-footer" style={{ justifyContent: 'flex-end' }}>
              <button className="btn-secondary" onClick={() => setShowAlertaModal(false)}>Cancelar</button>
              <button className="btn-primary" onClick={saveAlerta} disabled={evSaving}>
                {evSaving ? <span className="spinner" style={{ width: 14, height: 14 }} /> : evEditId ? 'Salvar' : 'Criar alerta'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// Helper: veículo usa odômetro
function ehVeiculo(tipo: TipoPatrimonio) { return tipo === 'VEICULO' }

function Metric({ label, value, icon: Icon }: { label: string; value: string; icon?: React.ElementType }) {
  return (
    <div style={{ padding: '2px 8px' }}>
      <div style={{ fontSize: 11, color: 'var(--ink-dim)', display: 'flex', alignItems: 'center', gap: 4 }}>
        {Icon && <Icon size={11} />}{label}
      </div>
      <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--ink)', marginTop: 2 }}>{value}</div>
    </div>
  )
}
