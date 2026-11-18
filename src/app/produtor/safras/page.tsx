'use client'
import { useState, useEffect } from 'react'
import { Plus, Edit2, Trash2, Sprout, Calendar, TrendingUp, TrendingDown, DollarSign, BarChart3 } from 'lucide-react'
import api from '@/lib/api'
import Cookies from 'js-cookie'
import PainelCustoRealizado from '@/components/PainelCustoRealizado'
import { usePropriedade } from '@/contexts/PropriedadeContext'
import { useDashboardFinanceiro, PeriodoFiltro } from '../../financeiro/useDashboardFinanceiro'
import { formatarData } from '@/lib/dates'

const PERIODOS: { value: PeriodoFiltro; label: string }[] = [
  { value: 'MES_ATUAL',    label: 'Mês Atual'    },
  { value: 'MES_ANTERIOR', label: 'Mês Anterior' },
  { value: 'TRIMESTRE',    label: 'Trimestre'    },
  { value: 'ANO_ATUAL',    label: 'Ano Atual'    },
]

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value)

interface Propriedade { id: string; nome: string }
interface Safra {
  id: string; nome: string; cultura?: string; ano?: string
  areaHectares?: number; dataInicio?: string; dataFim?: string
  status: string; ativa: boolean; propriedadeId?: string; propriedade?: Propriedade
}

const STATUS_BADGE: Record<string, string> = {
  planejamento: 'badge-amber',
  em_andamento: 'badge-green',
  finalizada:   'badge-neutral',
}
const STATUS_LABELS: Record<string, string> = {
  planejamento: 'Planejamento',
  em_andamento: 'Em Andamento',
  finalizada:   'Finalizada',
}

function GraficoEvolucao({ dados }: { dados: { mes: string; receitas: number; despesas: number }[] }) {
  const max = Math.max(...dados.flatMap((d) => [d.receitas, d.despesas]), 1)
  return (
    <div className="flex items-end gap-3 h-32 mt-2">
      {dados.map((d) => (
        <div key={d.mes} className="flex-1 flex flex-col items-center gap-1">
          <div className="flex items-end gap-0.5 w-full h-24">
            <div title={`Receitas: ${formatCurrency(d.receitas)}`}
              className="flex-1 bg-emerald-500/70 rounded-t transition-all duration-700"
              style={{ height: `${(d.receitas / max) * 100}%` }} />
            <div title={`Despesas: ${formatCurrency(d.despesas)}`}
              className="flex-1 bg-red-500/70 rounded-t transition-all duration-700"
              style={{ height: `${(d.despesas / max) * 100}%` }} />
          </div>
          <span className="text-[10px] text-ink-dim">{d.mes.slice(5)}</span>
        </div>
      ))}
      {dados.length === 0 && <p className="text-ink-dim text-sm w-full text-center">Sem dados no período</p>}
    </div>
  )
}

export default function SafrasPage() {
  const [safras,       setSafras]       = useState<Safra[]>([])
  const [propriedades, setPropriedades] = useState<Propriedade[]>([])
  const [loading,      setLoading]      = useState(true)
  const [showForm,     setShowForm]     = useState(false)
  const [editing,      setEditing]      = useState<Safra | null>(null)
  const [periodo,      setPeriodo]      = useState<PeriodoFiltro>('ANO_ATUAL')
  const [form,         setForm]         = useState({
    nome: '', cultura: '', ano: '', areaHectares: '',
    dataInicio: '', dataFim: '', status: 'planejamento', propriedadeId: ''
  })
  const [saving, setSaving] = useState(false)
  const [perfil, setPerfil] = useState('')

  const { propriedadeId, safraId } = usePropriedade()
  const { data, loading: loadingFin } = useDashboardFinanceiro(periodo, propriedadeId, safraId)
  const resumo  = data?.resumo
  const evolucao = data?.evolucaoMensal ?? []

  useEffect(() => {
    const u = Cookies.get('user')
    if (u) setPerfil(JSON.parse(u).perfil || '')
  }, [])

  const isAdmin   = perfil === 'admin'
  const canCreate = isAdmin
  const canEdit   = isAdmin
  const canDelete = isAdmin

  const load = async () => {
    setLoading(true)
    try {
      const [safrasRes, propsRes] = await Promise.all([
        api.get('/safras'),
        api.get('/propriedades'),
      ])
      setSafras(safrasRes.data)
      setPropriedades(propsRes.data)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const openNew = () => {
    setEditing(null)
    setForm({ nome: '', cultura: '', ano: '', areaHectares: '', dataInicio: '', dataFim: '', status: 'planejamento', propriedadeId: '' })
    setShowForm(true)
  }

  const openEdit = (s: Safra) => {
    setEditing(s)
    setForm({
      nome: s.nome, cultura: s.cultura || '', ano: s.ano || '',
      areaHectares: s.areaHectares ? String(s.areaHectares) : '',
      dataInicio: s.dataInicio ? s.dataInicio.split('T')[0] : '',
      dataFim:    s.dataFim    ? s.dataFim.split('T')[0]    : '',
      status: s.status || 'planejamento',
      propriedadeId: s.propriedadeId || '',
    })
    setShowForm(true)
  }

  const handleSave = async () => {
    if (!form.nome) return
    setSaving(true)
    try {
      const payload = {
        ...form,
        areaHectares:  form.areaHectares  ? parseFloat(form.areaHectares)  : null,
        propriedadeId: form.propriedadeId || null,
      }
      if (editing) { await api.put(`/safras/${editing.id}`, payload) }
      else         { await api.post('/safras', payload) }
      setShowForm(false)
      load()
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Excluir esta safra?')) return
    await api.delete(`/safras/${id}`)
    load()
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-ink flex items-center gap-2">
            <Sprout className="w-6 h-6 text-brand" />
            Safras & Custos
          </h1>
          <p className="text-ink-dim text-sm mt-1">Gerencie suas safras e acompanhe custos realizados</p>
        </div>
        <div className="flex items-center gap-3">
          <select value={periodo} onChange={(e) => setPeriodo(e.target.value as PeriodoFiltro)} className="input w-auto">
            {PERIODOS.map((p) => (
              <option key={p.value} value={p.value}>{p.label}</option>
            ))}
          </select>
          {canCreate && (
            <button onClick={openNew} className="btn-primary">
              <Plus className="w-4 h-4" /> Nova Safra
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Receitas', value: resumo?.totalReceitas ?? 0, icon: <TrendingUp className="w-4 h-4 text-emerald-500" />, accent: 'var(--status-green)' },
          { label: 'Despesas', value: resumo?.totalDespesas ?? 0, icon: <TrendingDown className="w-4 h-4 text-red-400" />,   accent: 'var(--status-red)' },
          { label: 'Saldo',    value: resumo?.saldo ?? 0,         icon: <DollarSign  className="w-4 h-4 text-blue-400" />,   accent: 'var(--status-blue)' },
          { label: 'Margem',   value: null,                       icon: <BarChart3   className="w-4 h-4 text-purple-400" />, accent: 'var(--status-purple)' },
        ].map(({ label, value, icon, accent }) => (
          <div key={label} className="card p-4 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-ink-soft">{label}</span>
              <div className="p-1.5 rounded-xl bg-fill">{icon}</div>
            </div>
            <p className="text-xl font-bold text-ink">
              {loadingFin ? '...' : label === 'Margem'
                ? `${resumo?.margemLucro ?? 0}%`
                : formatCurrency(value as number)}
            </p>
          </div>
        ))}
      </div>

      <PainelCustoRealizado
        fazendaId={propriedadeId}
        safraId={safraId}
        periodo={periodo}
      />

      <div className="card p-5">
        <h3 className="text-sm font-semibold text-ink mb-1">Evolução Mensal</h3>
        <div className="flex gap-4 mb-3">
          <span className="flex items-center gap-1 text-xs text-ink-dim">
            <span className="w-2 h-2 rounded-sm bg-emerald-500 inline-block" /> Receitas
          </span>
          <span className="flex items-center gap-1 text-xs text-ink-dim">
            <span className="w-2 h-2 rounded-sm bg-red-500 inline-block" /> Despesas
          </span>
        </div>
        {loadingFin ? (
          <div className="h-32 flex items-center justify-center text-ink-dim text-sm">Carregando...</div>
        ) : (
          <GraficoEvolucao dados={evolucao} />
        )}
      </div>

      {showForm && (
        <div className="card p-6 space-y-4">
          <h2 className="text-ink font-semibold">{editing ? 'Editar Safra' : 'Nova Safra'}</h2>
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="label">Nome *</label>
              <input value={form.nome} onChange={e => setForm(p => ({ ...p, nome: e.target.value }))}
                placeholder="Ex: Safra Soja 25/26" className="input" />
            </div>
            <div>
              <label className="label">Cultura</label>
              <input value={form.cultura} onChange={e => setForm(p => ({ ...p, cultura: e.target.value }))}
                placeholder="Ex: Soja, Milho, Sorgo" className="input" />
            </div>
            <div>
              <label className="label">Ano</label>
              <input value={form.ano} onChange={e => setForm(p => ({ ...p, ano: e.target.value }))}
                placeholder="Ex: 2025/2026" className="input" />
            </div>
            <div>
              <label className="label">Área (ha)</label>
              <input type="number" value={form.areaHectares}
                onChange={e => setForm(p => ({ ...p, areaHectares: e.target.value }))}
                className="input" />
            </div>
            <div>
              <label className="label">Status</label>
              <select value={form.status} onChange={e => setForm(p => ({ ...p, status: e.target.value }))} className="input">
                <option value="planejamento">Planejamento</option>
                <option value="em_andamento">Em Andamento</option>
                <option value="finalizada">Finalizada</option>
              </select>
            </div>
            <div>
              <label className="label">Propriedade</label>
              <select value={form.propriedadeId} onChange={e => setForm(p => ({ ...p, propriedadeId: e.target.value }))} className="input">
                <option value="">Selecione a propriedade</option>
                {propriedades.map(p => (
                  <option key={p.id} value={p.id}>{p.nome}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Data Início</label>
              <input type="date" value={form.dataInicio}
                onChange={e => setForm(p => ({ ...p, dataInicio: e.target.value }))}
                className="input" />
            </div>
            <div>
              <label className="label">Data Fim</label>
              <input type="date" value={form.dataFim}
                onChange={e => setForm(p => ({ ...p, dataFim: e.target.value }))}
                className="input" />
            </div>
          </div>
          <div className="flex gap-3">
            <button onClick={() => setShowForm(false)} className="btn-secondary">Cancelar</button>
            <button onClick={handleSave} disabled={saving} className="btn-primary">
              {saving ? 'Salvando...' : 'Salvar'}
            </button>
          </div>
        </div>
      )}

      <div>
        <h2 className="text-sm font-semibold text-ink-dim uppercase tracking-wide mb-4">Safras Cadastradas</h2>
        {loading ? (
          <div className="loading-center"><div className="spinner" /></div>
        ) : safras.length === 0 ? (
          <div className="empty-state">
            <Sprout className="w-10 h-10 text-ink-dim opacity-40" />
            <p className="empty-state-text">Nenhuma safra cadastrada</p>
            {canCreate && <p className="text-ink-dim text-sm mt-1">Clique em "Nova Safra" para começar</p>}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {safras.map(s => (
              <div key={s.id} className="card p-5 space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-ink font-semibold">{s.nome}</h3>
                    {s.propriedade && <p className="text-ink-dim text-xs mt-0.5">{s.propriedade.nome}</p>}
                  </div>
                  <div className="flex gap-2">
                    {canEdit && (
                      <button onClick={() => openEdit(s)} className="btn-icon"><Edit2 className="w-4 h-4" /></button>
                    )}
                    {canDelete && (
                      <button onClick={() => handleDelete(s.id)} className="btn-icon-danger"><Trash2 className="w-4 h-4" /></button>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {s.cultura && <span className="badge badge-green">{s.cultura}</span>}
                  {s.ano     && <span className="badge badge-blue">{s.ano}</span>}
                  <span className={`badge ${STATUS_BADGE[s.status] || 'badge-neutral'}`}>
                    {STATUS_LABELS[s.status] || s.status}
                  </span>
                </div>
                {s.areaHectares && (
                  <p className="text-ink-dim text-xs">{Number(s.areaHectares).toLocaleString('pt-BR')} ha</p>
                )}
                {(s.dataInicio || s.dataFim) && (
                  <div className="flex items-center gap-1 text-ink-dim text-xs">
                    <Calendar className="w-3 h-3" />
                    {formatarData(s.dataInicio)}
                    {' → '}
                    {formatarData(s.dataFim)}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
