'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Cookies from 'js-cookie'
import api from '@/lib/api'
import { BarChart2, FileText, Package, Cog, Sprout, Download, FileSpreadsheet, Eye, RefreshCw } from 'lucide-react'
import SemPermissao from '@/components/ui/SemPermissao'
import { formatarData } from '@/lib/dates'

const SUPER_ADMINS = ['luciancardoso@agroflow.com', 'admin01@agroflow.com']

const formatCurrency = (v: any) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(parseFloat(v) || 0)

const formatDate = (d: string) => formatarData(d)

type AbaType = 'financeiro' | 'estoque' | 'safras' | 'maquinarios'

export default function RelatoriosPage() {
  const router = useRouter()
  const [autorizado, setAutorizado] = useState<boolean | null>(null)
  const [aba, setAba] = useState<AbaType>('financeiro')
  const [dados, setDados] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [periodo, setPeriodo] = useState('ANO_ATUAL')

  useEffect(() => {
    const u = Cookies.get('user')
    if (u) {
      const parsed = JSON.parse(u)
      const isSuperAdmin = SUPER_ADMINS.includes(parsed.email)
      if (parsed.perfil === 'admin' || isSuperAdmin) { setAutorizado(true); return }
      const perm = parsed.permissoes || {}
      if (perm?.relatorios?.ver === true) { setAutorizado(true) } else { setAutorizado(false) }
    }
  }, [])

  useEffect(() => {
    if (autorizado) carregarDados()
  }, [aba, autorizado, periodo])

  const carregarDados = async () => {
    setLoading(true)
    setDados([])
    try {
      let url = ''
      if (aba === 'financeiro') url = `/financeiro`
      if (aba === 'estoque') url = `/estoque`
      if (aba === 'safras') url = `/safras`
      if (aba === 'maquinarios') url = `/maquinarios`
      const { data } = await api.get(url)
      setDados(Array.isArray(data) ? data : [])
    } catch { setDados([]) }
    finally { setLoading(false) }
  }

  const exportarPDF = async () => {
    const { default: jsPDF } = await import('jspdf')
    const { default: autoTable } = await import('jspdf-autotable')
    const doc = new jsPDF()

    doc.setFontSize(16)
    doc.text(`Relatório — ${abas.find(a => a.key === aba)?.label}`, 14, 20)
    doc.setFontSize(10)
    doc.text(`Gerado em: ${new Date().toLocaleString('pt-BR')}`, 14, 28)

    const { colunas, linhas } = getColunasLinhas()
    autoTable(doc, {
      head: [colunas],
      body: linhas,
      startY: 35,
      styles: { fontSize: 9 },
      headStyles: { fillColor: [22, 101, 52] },
    })

    doc.save(`relatorio-${aba}-${new Date().toISOString().split('T')[0]}.pdf`)
  }

  const exportarExcel = async () => {
    const XLSX = await import('xlsx')
    const { colunas, linhas } = getColunasLinhas()
    const ws = XLSX.utils.aoa_to_sheet([colunas, ...linhas])
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, abas.find(a => a.key === aba)?.label || 'Relatório')
    XLSX.writeFile(wb, `relatorio-${aba}-${new Date().toISOString().split('T')[0]}.xlsx`)
  }

  const getColunasLinhas = () => {
    if (aba === 'financeiro') {
      return {
        colunas: ['Descrição', 'Tipo', 'Valor', 'Data', 'Status'],
        linhas: dados.map(d => [
          d.descricao || '—',
          d.tipo || '—',
          formatCurrency(d.valor || 0),
          formatDate(d.data),
          d.status || '—',
        ])
      }
    }
    if (aba === 'estoque') {
      return {
        colunas: ['Produto', 'Quantidade', 'Unidade', 'Categoria', 'Vencimento'],
        linhas: dados.map(d => [
          d.nome || '—',
          d.quantidade || '—',
          d.unidade || '—',
          d.categoria || '—',
          formatDate(d.vencimento),
        ])
      }
    }
    if (aba === 'safras') {
      return {
        colunas: ['Nome', 'Cultura', 'Ano', 'Área (ha)', 'Status', 'Início', 'Fim'],
        linhas: dados.map(d => [
          d.nome || '—',
          d.cultura || '—',
          d.ano || '—',
          d.areaHectares || '—',
          d.status || '—',
          formatDate(d.dataInicio),
          formatDate(d.dataFim),
        ])
      }
    }
    if (aba === 'maquinarios') {
      return {
        colunas: ['Nome', 'Modelo', 'Marca', 'Ano', 'Status', 'Próx. Manutenção'],
        linhas: dados.map(d => [
          d.nome || '—',
          d.modelo || '—',
          d.marca || '—',
          d.ano || '—',
          d.status || '—',
          formatDate(d.proximaManutencao),
        ])
      }
    }
    return { colunas: [], linhas: [] }
  }

  const abas: { key: AbaType; label: string; icon: any; color: string }[] = [
    { key: 'financeiro',  label: 'Financeiro',  icon: FileText, color: 'text-brand' },
    { key: 'estoque',     label: 'Estoque',     icon: Package,  color: 'text-orange-400' },
    { key: 'safras',      label: 'Safras',      icon: Sprout,   color: 'text-emerald-400' },
    { key: 'maquinarios', label: 'Maquinários', icon: Cog,      color: 'text-red-400' },
  ]

  if (autorizado === null) return null
  if (!autorizado) return <SemPermissao />

  const { colunas, linhas } = getColunasLinhas()

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-ink flex items-center gap-3">
            <BarChart2 className="w-7 h-7 text-brand" />
            Relatórios
          </h1>
          <p className="text-ink-dim mt-1">Visualize e exporte dados do sistema</p>
        </div>
        <div className="flex gap-2">
          <button onClick={carregarDados} className="btn-icon">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button onClick={exportarPDF}
            className="flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-500 text-white rounded-xl text-sm font-medium transition-colors">
            <Download className="w-4 h-4" /> PDF
          </button>
          <button onClick={exportarExcel}
            className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-sm font-medium transition-colors">
            <FileSpreadsheet className="w-4 h-4" /> Excel
          </button>
        </div>
      </div>

      <div className="flex gap-2 flex-wrap">
        {abas.map(a => (
          <button key={a.key} onClick={() => setAba(a.key)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all border ${
              aba === a.key
                ? 'bg-brand-subtle border-brand-border text-ink'
                : 'bg-surface border-line text-ink-dim hover:text-ink hover:border-line-strong'
            }`}>
            <a.icon className={`w-4 h-4 ${a.color}`} />
            {a.label}
          </button>
        ))}
      </div>

      {aba === 'financeiro' && dados.length > 0 && (
        <div className="grid grid-cols-3 gap-4">
          <div className="card p-4">
            <p className="text-xs text-ink-dim mb-1">Total Receitas</p>
            <p className="text-xl font-bold text-emerald-500">
              {formatCurrency(dados.filter(d => d.tipo === 'RECEITA').reduce((s, d) => s + (parseFloat(d.valor) || 0), 0))}
            </p>
          </div>
          <div className="card p-4">
            <p className="text-xs text-ink-dim mb-1">Total Despesas</p>
            <p className="text-xl font-bold text-red-400">
              {formatCurrency(dados.filter(d => d.tipo === 'DESPESA').reduce((s, d) => s + (parseFloat(d.valor) || 0), 0))}
            </p>
          </div>
          <div className="card p-4">
            <p className="text-xs text-ink-dim mb-1">Saldo</p>
            <p className="text-xl font-bold text-blue-400">
              {formatCurrency(
                dados.filter(d => d.tipo === 'RECEITA').reduce((s, d) => s + (parseFloat(d.valor) || 0), 0) -
                dados.filter(d => d.tipo === 'DESPESA').reduce((s, d) => s + (parseFloat(d.valor) || 0), 0)
              )}
            </p>
          </div>
        </div>
      )}

      <div className="card overflow-hidden">
        <div className="flex items-center gap-2 px-4 py-3 border-b border-line">
          <Eye className="w-4 h-4 text-ink-dim" />
          <span className="text-ink-soft text-sm font-medium">
            {dados.length} registro{dados.length !== 1 ? 's' : ''}
          </span>
        </div>

        {loading ? (
          <div className="loading-center"><div className="spinner" /></div>
        ) : dados.length === 0 ? (
          <div className="empty-state">
            <BarChart2 className="w-10 h-10 text-ink-dim opacity-40" />
            <p className="empty-state-text">Nenhum dado encontrado</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  {colunas.map(c => <th key={c}>{c}</th>)}
                </tr>
              </thead>
              <tbody>
                {linhas.map((linha, i) => (
                  <tr key={i}>
                    {linha.map((cel, j) => (
                      <td key={j}>
                        {aba === 'financeiro' && j === 1 ? (
                          <span className={`badge ${cel === 'RECEITA' ? 'badge-green' : 'badge-red'}`}>{cel}</span>
                        ) : aba === 'financeiro' && j === 2 ? (
                          <span className={dados[i]?.tipo === 'RECEITA' ? 'text-emerald-500 font-medium' : 'text-red-400 font-medium'}>
                            {cel}
                          </span>
                        ) : (
                          <span className="text-ink-soft">{cel}</span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
