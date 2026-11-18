'use client'
import { useState, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { ArrowLeft, Save, DollarSign, Calendar, Tag, FileText, TrendingUp, TrendingDown, CheckCircle, Clock, AlertCircle, MapPin, Sprout } from 'lucide-react'
import api from '@/lib/api'
import CategoriaSeletor from '@/components/CategoriaSeletor'
import Cookies from 'js-cookie'
import { usePropriedade } from '@/contexts/PropriedadeContext'
import { hojeLocal } from '@/lib/dates'

interface LancamentoPageProps {
  id?: string
}

const STATUS_OPTIONS = [
  { value: 'pago',      label: 'Pago',      icon: CheckCircle, color: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/30' },
  { value: 'pendente',  label: 'Pendente',  icon: Clock,       color: 'text-amber-600  dark:text-amber-400  bg-amber-500/10  border-amber-500/30'  },
  { value: 'Em Aberto', label: 'Em Aberto', icon: AlertCircle, color: 'text-blue-600   dark:text-blue-400   bg-blue-500/10   border-blue-500/30'   },
]

function LancamentoPageInner({ id }: LancamentoPageProps) {
  const router       = useRouter()
  const searchParams = useSearchParams()
  const isEdit       = !!id

  const {
    propriedades, safrasFiltradas,
    propriedadeId: ctxPropriedadeId,
    safraId:       ctxSafraId,
  } = usePropriedade()

  const [fazendaId, setFazendaId] = useState(
    searchParams.get('fazendaId') || ctxPropriedadeId || ''
  )
  const [safraId, setSafraId] = useState(
    searchParams.get('safraId') || ctxSafraId || ''
  )

  const [token,   setToken]   = useState('')
  const [saving,  setSaving]  = useState(false)
  const [loading, setLoading] = useState(isEdit)
  const [error,   setError]   = useState('')

  const [form, setForm] = useState({
    descricao:             '',
    valor:                 '',
    tipo:                  'DESPESA' as 'RECEITA' | 'DESPESA',
    data:                  hojeLocal(),
    dataVencimento:        '',
    status:                'pendente',
    observacao:            '',
    financial_category_id: '',
  })

  useEffect(() => {
    const t = Cookies.get('accessToken') || ''
    setToken(t)

    if (isEdit) {
      api.get(`/financeiro/${id}`)
        .then(r => {
          const d = r.data
          setForm({
            descricao:             d.descricao || '',
            valor:                 String(d.valor || ''),
            tipo:                  d.tipo || 'DESPESA',
            data:                  d.data ? d.data.split('T')[0] : '',
            dataVencimento:        d.dataVencimento ? d.dataVencimento.split('T')[0] : '',
            status:                d.status || 'pendente',
            observacao:            d.observacao || '',
            financial_category_id: d.financial_category_id || '',
          })
          if (d.fazendaId) setFazendaId(d.fazendaId)
          if (d.safraId)   setSafraId(d.safraId)
        })
        .catch(() => setError('Erro ao carregar lançamento'))
        .finally(() => setLoading(false))
    }
  }, [id, isEdit])

  const set = (key: string, value: string) =>
    setForm(prev => ({ ...prev, [key]: value }))

  const handleSave = async () => {
    if (!form.descricao || !form.valor) {
      setError('Preencha descrição e valor')
      return
    }
    setSaving(true)
    setError('')
    try {
      const payload = {
        ...form,
        valor: parseFloat(form.valor.replace(',', '.')),
        financial_category_id: form.financial_category_id || null,
        fazendaId: fazendaId || null,
        safraId:   safraId   || null,
      }
      if (isEdit) {
        await api.put(`/financeiro/${id}`, payload)
      } else {
        await api.post('/financeiro', payload)
      }
      router.push('/financeiro')
    } catch (e: unknown) {
      const err = e as { response?: { data?: { message?: string } } }
      setError(err.response?.data?.message || 'Erro ao salvar')
    } finally {
      setSaving(false)
    }
  }

  const propriedadeNome = propriedades.find(p => p.id === fazendaId)?.nome
  const safraNome       = safrasFiltradas.find(s => s.id === safraId)?.nome

  if (loading) {
    return (
      <div className="loading-center">
        <div className="spinner" />
      </div>
    )
  }

  return (
    <div className="space-y-6">

      {/* Page header */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button onClick={() => router.push('/financeiro')} className="btn-icon">
            <ArrowLeft className="w-4 h-4" />
          </button>
          <h1 className="text-xl font-semibold text-ink">
            {isEdit ? 'Editar Lançamento' : 'Novo Lançamento'}
          </h1>
          {propriedadeNome && (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-brand-subtle border border-brand-border text-xs text-brand">
              <MapPin className="w-3 h-3" />
              {propriedadeNome}
              {safraNome && (
                <>
                  <span className="opacity-40">·</span>
                  <Sprout className="w-3 h-3" />
                  {safraNome}
                </>
              )}
            </div>
          )}
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <button onClick={() => router.push('/financeiro')} className="btn-secondary">
            Cancelar
          </button>
          <button onClick={handleSave} disabled={saving} className="btn-primary">
            {saving
              ? <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              : <Save className="w-4 h-4" />
            }
            {isEdit ? 'Salvar alterações' : 'Criar lançamento'}
          </button>
        </div>
      </div>

      {error && <div className="alert-error">{error}</div>}

      {/* Vínculo da propriedade */}
      <div className="card p-6 space-y-4">
        <p className="text-xs text-ink-dim uppercase tracking-widest font-medium">Vínculo da propriedade</p>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">
              <MapPin className="w-3.5 h-3.5 inline mr-1.5" />
              Propriedade
            </label>
            <select
              value={fazendaId}
              onChange={e => { setFazendaId(e.target.value); setSafraId('') }}
              className="input"
            >
              <option value="">Sem vínculo</option>
              {propriedades.map(p => (
                <option key={p.id} value={p.id}>{p.nome}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">
              <Sprout className="w-3.5 h-3.5 inline mr-1.5" />
              Safra
            </label>
            <select
              value={safraId}
              onChange={e => setSafraId(e.target.value)}
              disabled={!fazendaId}
              className="input disabled:opacity-40"
            >
              <option value="">Sem vínculo</option>
              {safrasFiltradas.map(s => (
                <option key={s.id} value={s.id}>{s.nome}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Tipo de operação */}
      <div className="card p-6">
        <p className="text-xs text-ink-dim uppercase tracking-widest font-medium mb-4">Tipo de operação financeira</p>
        <div className="grid grid-cols-2 gap-3">
          {(['RECEITA', 'DESPESA'] as const).map(t => (
            <button
              key={t}
              onClick={() => set('tipo', t)}
              className={`flex items-center gap-3 p-4 rounded-xl border-2 transition-all ${
                form.tipo === t
                  ? t === 'RECEITA'
                    ? 'border-brand bg-brand-subtle text-brand'
                    : 'border-red-500 bg-red-500/10 text-red-500'
                  : 'border-line text-ink-dim hover:border-line-strong'
              }`}
            >
              {t === 'RECEITA'
                ? <TrendingUp  className="w-5 h-5" />
                : <TrendingDown className="w-5 h-5" />
              }
              <span className="font-medium">{t === 'RECEITA' ? 'Receita' : 'Despesa'}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Informações gerais */}
      <div className="card p-6 space-y-5">
        <p className="text-xs text-ink-dim uppercase tracking-widest font-medium">Informações gerais</p>

        <div>
          <label className="label">
            <FileText className="w-3.5 h-3.5 inline mr-1.5" />
            Descrição <span className="text-red-500 ml-0.5">*</span>
          </label>
          <input
            type="text"
            value={form.descricao}
            onChange={e => set('descricao', e.target.value)}
            placeholder="Ex: Compra de insumos agrícolas"
            className="input"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">
              <Calendar className="w-3.5 h-3.5 inline mr-1.5" />
              Data do lançamento <span className="text-red-500 ml-0.5">*</span>
            </label>
            <input type="date" value={form.data} onChange={e => set('data', e.target.value)} className="input" />
          </div>
          <div>
            <label className="label">
              <Calendar className="w-3.5 h-3.5 inline mr-1.5" />
              Data de vencimento
            </label>
            <input type="date" value={form.dataVencimento} onChange={e => set('dataVencimento', e.target.value)} className="input" />
          </div>
        </div>

        <div>
          <label className="label">Observação</label>
          <textarea
            value={form.observacao}
            onChange={e => set('observacao', e.target.value)}
            placeholder="Observações adicionais..."
            rows={2}
            className="input resize-none"
          />
        </div>
      </div>

      {/* Valores */}
      <div className="card p-6 space-y-5">
        <p className="text-xs text-ink-dim uppercase tracking-widest font-medium">Valores</p>

        <div>
          <label className="label">
            <DollarSign className="w-3.5 h-3.5 inline mr-1.5" />
            Valor (R$) <span className="text-red-500 ml-0.5">*</span>
          </label>
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-dim text-sm font-medium pointer-events-none">R$</span>
            <input
              type="number"
              step="0.01"
              min="0"
              value={form.valor}
              onChange={e => set('valor', e.target.value)}
              placeholder="0,00"
              className="input pl-10"
            />
          </div>
        </div>

        <div>
          <label className="label mb-3">Status de pagamento</label>
          <div className="grid grid-cols-3 gap-3">
            {STATUS_OPTIONS.map(s => (
              <button
                key={s.value}
                onClick={() => set('status', s.value)}
                className={`flex items-center gap-2 p-3 rounded-xl border transition-all text-sm font-medium ${
                  form.status === s.value ? s.color : 'border-line text-ink-dim hover:border-line-strong'
                }`}
              >
                <s.icon className="w-4 h-4" />
                {s.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Classificação */}
      <div className="card p-6 space-y-4">
        <p className="text-xs text-ink-dim uppercase tracking-widest font-medium">Classificação</p>
        <div>
          <label className="label">
            <Tag className="w-3.5 h-3.5 inline mr-1.5" />
            Categoria financeira
          </label>
          {token && (
            <CategoriaSeletor
              token={token}
              value={form.financial_category_id}
              onChange={(id) => set('financial_category_id', id)}
              tipoFiltro={form.tipo === 'RECEITA' ? 'receita' : 'despesa'}
              placeholder="Selecione a categoria financeira"
            />
          )}
          {form.financial_category_id && (
            <p className="text-xs text-ink-dim mt-2">
              ✓ Categoria vinculada — aparecerá no Painel de Custo Realizado
            </p>
          )}
        </div>
      </div>

      {/* Footer buttons */}
      <div className="flex gap-3 pb-8">
        <button onClick={() => router.push('/financeiro')} className="btn-secondary flex-1 justify-center">
          Cancelar
        </button>
        <button onClick={handleSave} disabled={saving}
          className="btn-primary flex-1 justify-center">
          {saving
            ? <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            : <Save className="w-4 h-4" />
          }
          {isEdit ? 'Salvar alterações' : 'Criar lançamento'}
        </button>
      </div>
    </div>
  )
}

export default function LancamentoPage({ id }: LancamentoPageProps) {
  return (
    <Suspense fallback={
      <div className="loading-center">
        <div className="spinner" />
      </div>
    }>
      <LancamentoPageInner id={id} />
    </Suspense>
  )
}
