'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Cookies from 'js-cookie';
import {
  TrendingDown, TrendingUp, Building2, Package, Leaf, Clock,
  Plus, GitCompare, Filter, Search, RefreshCw,
  Info, ChevronDown,
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, Legend,
} from 'recharts';
import { usePropriedade } from '@/contexts/PropriedadeContext';
import { formatarData } from '@/lib/dates';

const API = process.env.NEXT_PUBLIC_API_URL || 'https://agroflow-backend-production-02124b4b.up.railway.app';
const CORES_SEGMENTO = ['#22c55e','#3b82f6','#f97316','#ef4444','#a855f7','#eab308','#06b6d4','#ec4899','#14b8a6','#64748b'];
const SEGMENTOS = ['Herbicida','Fungicida','Inseticida','Fertilizante','Adjuvante','Biológico','Semente','Regulador de Crescimento','Tratamento de Sementes','Outros'];
const MOEDAS = [{ value: 'BRL', label: 'Real (R$)', simbolo: 'R$' },{ value: 'USD', label: 'Dólar (US$)', simbolo: 'US$' }];

function formatCurrency(valor: number, moeda = 'BRL') {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: moeda, minimumFractionDigits: 2 }).format(valor);
}
function formatDate(dateStr: string) {
  return formatarData(dateStr);
}

export default function CotacoesInsumosPage() {
  const [dashboard, setDashboard] = useState<any>(null);
  const [cotacoes, setCotacoes] = useState<any[]>([]);
  const [segmentos, setSegmentos] = useState<any[]>([]);
  const [ranking, setRanking] = useState<any[]>([]);
  const [evolucao, setEvolucao] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [periodoEvolucao, setPeriodoEvolucao] = useState(30);
  const [filtros, setFiltros] = useState({ empresa: '', segmento: '', produto: '', principio_ativo: '', moeda: '' });
  const [mostrarFiltros, setMostrarFiltros] = useState(false);
  const [compararIA, setComparar] = useState('');
  const [comparacao, setComparacao] = useState<any>(null);
  const [isDark, setIsDark] = useState(false);

  const { propriedadeId, propriedades } = usePropriedade();

  const token = Cookies.get('accessToken') || '';
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

  useEffect(() => {
    const update = () => setIsDark(document.documentElement.classList.contains('dark'));
    update();
    const obs = new MutationObserver(update);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);

  const chartC = isDark
    ? { tick: '#9898a8', grid: '#282832', tooltipBg: '#131318', tooltipBorder: '#282832' }
    : { tick: '#6b6b7c', grid: '#e2e2ea', tooltipBg: '#ffffff', tooltipBorder: '#e2e2ea' };

  async function carregar() {
    setLoading(true);
    try {
      const params: Record<string, string> = {
        ...Object.fromEntries(Object.entries(filtros).filter(([, v]) => v)),
      };
      if (propriedadeId) params.fazendaId = propriedadeId;

      const queryString = new URLSearchParams(params).toString();
      const graficosQuery = propriedadeId ? `?fazendaId=${propriedadeId}` : '';
      const evolucaoQuery = `?dias=${periodoEvolucao}${propriedadeId ? `&fazendaId=${propriedadeId}` : ''}`;

      const [dash, lista, segs, rank, evol] = await Promise.all([
        fetch(`${API}/cotacoes-insumos/dashboard${graficosQuery}`, { headers }).then((r) => r.json()),
        fetch(`${API}/cotacoes-insumos?${queryString}`, { headers }).then((r) => r.json()),
        fetch(`${API}/cotacoes-insumos/graficos/segmentos${graficosQuery}`, { headers }).then((r) => r.json()),
        fetch(`${API}/cotacoes-insumos/graficos/ranking-empresas${graficosQuery}`, { headers }).then((r) => r.json()),
        fetch(`${API}/cotacoes-insumos/graficos/evolucao${evolucaoQuery}`, { headers }).then((r) => r.json()),
      ]);
      setDashboard(dash);
      setCotacoes(Array.isArray(lista) ? lista : []);
      setSegmentos(Array.isArray(segs) ? segs : []);
      setRanking(Array.isArray(rank) ? rank : []);
      setEvolucao(Array.isArray(evol) ? evol : []);
    } finally {
      setLoading(false);
    }
  }

  async function executarComparacao() {
    if (!compararIA.trim()) return;
    const params = new URLSearchParams({ principio_ativo: compararIA });
    if (propriedadeId) params.set('fazendaId', propriedadeId);
    const res = await fetch(`${API}/cotacoes-insumos/comparar?${params}`, { headers });
    const data = await res.json();
    setComparacao(data);
  }

  useEffect(() => { carregar(); }, [periodoEvolucao, propriedadeId]);

  const propriedadeNome = propriedades.find(p => p.id === propriedadeId)?.nome;

  interface KpiCard { label: string; valor: string | number; icon: any; color: string; bgColor: string; borderColor: string; }

  const cards: KpiCard[] = dashboard ? [
    { label: 'Menor Cotação',        valor: formatCurrency(dashboard.menorCotacao),        icon: TrendingDown, color: 'var(--status-green)',  bgColor: 'var(--status-green-bg)',  borderColor: 'rgba(21,128,61,.2)'   },
    { label: 'Economia Potencial',   valor: formatCurrency(dashboard.economiaPotencial),   icon: TrendingUp,   color: 'var(--status-blue)',   bgColor: 'var(--status-blue-bg)',   borderColor: 'rgba(37,99,235,.2)'   },
    { label: 'Empresas Cadastradas', valor: dashboard.totalEmpresas,                       icon: Building2,    color: 'var(--status-orange)', bgColor: 'var(--status-orange-bg)', borderColor: 'rgba(234,88,12,.2)'   },
    { label: 'Produtos Cotados',     valor: dashboard.totalProdutos,                       icon: Package,      color: 'var(--status-purple)', bgColor: 'var(--status-purple-bg)', borderColor: 'rgba(124,58,237,.2)'  },
    { label: 'Princípios Ativos',    valor: dashboard.totalPrincipiosAtivos,               icon: Leaf,         color: 'var(--status-green)',  bgColor: 'var(--status-green-bg)',  borderColor: 'rgba(21,128,61,.2)'   },
    { label: 'Última Atualização',   valor: dashboard.ultimaAtualizacao ? formatDate(dashboard.ultimaAtualizacao) : '—', icon: Clock, color: 'var(--status-amber)', bgColor: 'var(--status-amber-bg)', borderColor: 'rgba(217,119,6,.2)' },
  ] : [];

  const tooltipStyle = { background: chartC.tooltipBg, border: `1px solid ${chartC.tooltipBorder}`, borderRadius: 8, fontSize: 11 };

  return (
    <div className="space-y-4">

      {/* Cabeçalho */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold flex items-center gap-2" style={{ color: 'var(--ink)' }}>
            <Leaf style={{ color: 'var(--brand)' }} size={28} /> Cotações de Insumos
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--ink-soft)' }}>
            {propriedadeNome
              ? `Exibindo cotações de: ${propriedadeNome}`
              : 'Compare preços de defensivos, fertilizantes, sementes e biológicos'}
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button onClick={carregar} className="btn-secondary">
            <RefreshCw size={14} /> Atualizar
          </button>
          <Link href="/produtor/cotacoes-insumos/nova" className="btn-primary">
            <Plus size={14} /> Nova Cotação
          </Link>
          <button onClick={() => setMostrarFiltros(!mostrarFiltros)} className="btn-secondary">
            <Filter size={14} /> Filtros
            <ChevronDown size={12} style={{ transition: 'transform 150ms', transform: mostrarFiltros ? 'rotate(180deg)' : 'none' }} />
          </button>
        </div>
      </div>

      {/* Filtros */}
      {mostrarFiltros && (
        <div className="card" style={{ padding: 16 }}>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {[{ key: 'empresa', placeholder: 'Empresa' },{ key: 'produto', placeholder: 'Produto' },{ key: 'principio_ativo', placeholder: 'Princípio Ativo' }].map((f) => (
              <input key={f.key} placeholder={f.placeholder} value={(filtros as any)[f.key]}
                onChange={(e) => setFiltros((prev) => ({ ...prev, [f.key]: e.target.value }))}
                className="input" />
            ))}
            <select value={filtros.segmento} onChange={(e) => setFiltros((prev) => ({ ...prev, segmento: e.target.value }))} className="input">
              <option value="">Todos segmentos</option>
              {SEGMENTOS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <select value={filtros.moeda} onChange={(e) => setFiltros((prev) => ({ ...prev, moeda: e.target.value }))} className="input">
              <option value="">Todas moedas</option>
              {MOEDAS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
            </select>
            <button onClick={carregar} className="btn-primary col-span-2 md:col-span-1 justify-center">
              <Search size={14} /> Buscar
            </button>
          </div>
        </div>
      )}

      {/* Layout principal */}
      <div className="flex gap-4 items-start">

        {/* ── Coluna esquerda (~28%) ── */}
        <div className="w-[28%] flex-shrink-0 space-y-3">

          {/* Comparador */}
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '12px', borderBottom: '1px solid var(--line)' }}>
              <div className="flex items-center gap-2">
                <GitCompare size={13} style={{ color: 'var(--status-blue)' }} />
                <h3 className="text-xs font-semibold" style={{ color: 'var(--ink)' }}>Comparador por Princípio Ativo</h3>
              </div>
            </div>
            <div style={{ padding: '12px' }} className="space-y-2">
              <div className="flex gap-1.5">
                <input
                  placeholder="Ex: Fluazinam, Fipronil..."
                  value={compararIA}
                  onChange={(e) => setComparar(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && executarComparacao()}
                  className="input"
                  style={{ height: 30, fontSize: 12 }}
                />
                <button onClick={executarComparacao} className="btn-primary" style={{ height: 30, padding: '0 10px', fontSize: 12 }}>
                  <GitCompare size={11} /> Buscar
                </button>
              </div>
              {comparacao?.resumo && (
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      { label: 'Menor',     valor: formatCurrency(comparacao.resumo.menorPreco),                    color: 'var(--status-green)'  },
                      { label: 'Maior',     valor: formatCurrency(comparacao.resumo.maiorPreco),                    color: 'var(--status-red)'    },
                      { label: 'Médio',     valor: formatCurrency(comparacao.resumo.precoMedio),                    color: 'var(--status-blue)'   },
                      { label: 'Diferença', valor: `${comparacao.resumo.diferencaPercentual.toFixed(1)}%`,          color: 'var(--status-orange)' },
                    ].map((item, i) => (
                      <div key={i} className="rounded-lg p-1.5 text-center" style={{ backgroundColor: 'var(--fill)' }}>
                        <div className="text-[9px]" style={{ color: 'var(--ink-dim)' }}>{item.label}</div>
                        <div className="font-bold text-[10px]" style={{ color: item.color }}>{item.valor}</div>
                      </div>
                    ))}
                  </div>
                  <div className="space-y-1">
                    {comparacao.cotacoes.map((c: any, i: number) => (
                      <div key={i} className="flex items-center justify-between px-2 py-1.5 rounded-lg text-[10px]" style={{
                        backgroundColor: i === 0 ? 'var(--status-green-bg)' : 'var(--fill)',
                        border: i === 0 ? '1px solid rgba(21,128,61,.2)' : '1px solid transparent',
                      }}>
                        <span className="truncate flex-1" style={{ color: 'var(--ink-soft)' }}>{c.empresa}</span>
                        <span className="font-bold flex-shrink-0 ml-1" style={{ color: i === 0 ? 'var(--status-green)' : 'var(--ink)' }}>
                          {formatCurrency(c.preco_unitario, c.moeda)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {comparacao && !comparacao.resumo && (
                <div className="flex items-center gap-1.5 text-[10px] py-1" style={{ color: 'var(--ink-dim)' }}>
                  <Info size={11} /> Nenhuma cotação encontrada
                </div>
              )}
            </div>
          </div>

          {/* Cotações Cadastradas */}
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '12px', borderBottom: '1px solid var(--line)' }}>
              <h3 className="text-xs font-semibold" style={{ color: 'var(--ink)' }}>
                Cotações Cadastradas <span style={{ color: 'var(--ink-dim)', fontWeight: 400 }}>({cotacoes.length})</span>
              </h3>
            </div>
            {loading ? (
              <div style={{ padding: '12px' }} className="space-y-2">
                {[...Array(5)].map((_, i) => (
                  <div key={i} className="h-16 rounded-lg animate-pulse" style={{ backgroundColor: 'var(--fill)' }} />
                ))}
              </div>
            ) : cotacoes.length === 0 ? (
              <div className="py-10 flex flex-col items-center gap-2 px-3">
                <Package size={24} className="opacity-30" style={{ color: 'var(--ink-dim)' }} />
                <p className="text-xs text-center" style={{ color: 'var(--ink-dim)' }}>Nenhuma cotação cadastrada ainda</p>
                <Link href="/produtor/cotacoes-insumos/nova" className="text-xs underline" style={{ color: 'var(--brand)' }}>
                  Cadastrar primeira cotação
                </Link>
              </div>
            ) : (
              <div className="overflow-y-auto max-h-56" style={{ borderTop: '1px solid var(--line)' }}>
                {cotacoes.map((c: any) => (
                  <div
                    key={c.id}
                    className="px-3 py-2.5 group transition-colors"
                    style={{ borderBottom: '1px solid var(--line)' }}
                    onMouseEnter={e => { (e.currentTarget as HTMLElement).style.backgroundColor = 'var(--fill)' }}
                    onMouseLeave={e => { (e.currentTarget as HTMLElement).style.backgroundColor = '' }}
                  >
                    <div className="flex items-start justify-between gap-1 mb-1">
                      <span className="text-xs font-semibold leading-tight truncate" style={{ color: 'var(--ink)' }}>{c.empresa}</span>
                      <span className="text-xs font-bold flex-shrink-0" style={{ color: 'var(--status-green)' }}>{formatCurrency(c.preco_unitario, c.moeda)}</span>
                    </div>
                    <div className="text-[11px] truncate mb-1" style={{ color: 'var(--ink-dim)' }}>{c.produto_comercial}</div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="px-1.5 py-0.5 rounded-full text-[10px] truncate max-w-[60%]" style={{
                        backgroundColor: 'var(--brand-subtle)',
                        border: '1px solid var(--brand-border)',
                        color: 'var(--brand)',
                      }}>{c.segmento}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px]" style={{ color: 'var(--ink-dim)' }}>{formatDate(c.data_cotacao)}</span>
                        <Link href={`/produtor/cotacoes-insumos/editar/${c.id}`} className="text-[10px] opacity-0 group-hover:opacity-100 transition" style={{ color: 'var(--status-blue)' }}>Editar</Link>
                      </div>
                    </div>
                    {c.principio_ativo && (
                      <div className="text-[10px] mt-0.5 truncate" style={{ color: 'var(--ink-dim)' }}>
                        {c.principio_ativo}{c.concentracao ? ` · ${c.concentracao} ${c.unidade_concentracao}` : ''}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Empresas Mais Competitivas */}
          {ranking.length > 0 && (
            <div className="card" style={{ padding: 12 }}>
              <h3 className="text-xs font-semibold mb-2.5" style={{ color: 'var(--ink)' }}>Empresas Mais Competitivas</h3>
              <div className="space-y-2">
                {ranking.map((r, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold flex-shrink-0"
                      style={{
                        backgroundColor: i === 0 ? '#eab308' : i === 1 ? '#9ca3af' : i === 2 ? '#ea580c' : 'var(--fill)',
                        color: i < 3 ? (i === 0 ? '#000' : '#fff') : 'var(--ink-soft)',
                      }}
                    >{i + 1}°</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-0.5">
                        <span className="text-[11px] font-medium truncate" style={{ color: 'var(--ink)' }}>{r.empresa}</span>
                        <span className="text-[10px] font-semibold flex-shrink-0 ml-1" style={{ color: 'var(--status-green)' }}>{formatCurrency(r.mediaPreco)}</span>
                      </div>
                      <div className="w-full rounded-full h-1" style={{ backgroundColor: 'var(--fill)' }}>
                        <div className="h-1 rounded-full transition-all" style={{ backgroundColor: 'var(--brand)', width: `${Math.max(10, 100 - i * 18)}%` }} />
                      </div>
                    </div>
                    <span className="text-[9px] flex-shrink-0" style={{ color: 'var(--ink-dim)' }}>{r.totalCotacoes} cot.</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* ── Coluna direita (~72%) ── */}
        <div className="flex-1 min-w-0 card space-y-4" style={{ padding: 16 }}>

          {/* KPI cards */}
          {loading ? (
            <div className="grid grid-cols-3 gap-2">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="h-14 rounded-lg animate-pulse" style={{ backgroundColor: 'var(--fill)' }} />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              {cards.map((c, i) => (
                <div key={i} style={{
                  borderRadius: 8,
                  border: `1px solid ${c.borderColor}`,
                  backgroundColor: c.bgColor,
                  padding: '8px 12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                }}>
                  <div>
                    <div style={{ fontSize: 10, color: 'var(--ink-dim)', lineHeight: 1.2 }}>{c.label}</div>
                    <div style={{ fontSize: 14, fontWeight: 700, color: c.color, marginTop: 2 }}>{c.valor}</div>
                  </div>
                  <c.icon size={14} style={{ color: c.color, opacity: 0.7, flexShrink: 0 }} />
                </div>
              ))}
            </div>
          )}

          {/* Gráficos */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl p-4" style={{ backgroundColor: 'var(--fill)', border: '1px solid var(--line)' }}>
              <h3 className="text-xs font-semibold mb-3" style={{ color: 'var(--ink)' }}>Comparativo de Preços por Empresa</h3>
              {ranking.length === 0 ? (
                <div className="h-40 flex items-center justify-center text-xs" style={{ color: 'var(--ink-dim)' }}>Sem dados</div>
              ) : (
                <ResponsiveContainer width="100%" height={180}>
                  <BarChart data={ranking} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke={chartC.grid} />
                    <XAxis type="number" tick={{ fill: chartC.tick, fontSize: 10 }} />
                    <YAxis dataKey="empresa" type="category" tick={{ fill: chartC.tick, fontSize: 10 }} width={90} />
                    <Tooltip formatter={(v: any) => formatCurrency(v)} contentStyle={tooltipStyle} />
                    <Bar dataKey="mediaPreco" name="Preço Médio" fill="#22c55e" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
            <div className="rounded-xl p-4" style={{ backgroundColor: 'var(--fill)', border: '1px solid var(--line)' }}>
              <h3 className="text-xs font-semibold mb-3" style={{ color: 'var(--ink)' }}>Preço Médio por Segmento</h3>
              {segmentos.length === 0 ? (
                <div className="h-40 flex items-center justify-center text-xs" style={{ color: 'var(--ink-dim)' }}>Sem dados</div>
              ) : (
                <ResponsiveContainer width="100%" height={180}>
                  <PieChart>
                    <Pie data={segmentos} dataKey="mediaPreco" nameKey="segmento" cx="50%" cy="50%" innerRadius={40} outerRadius={70} paddingAngle={3}>
                      {segmentos.map((_, i) => <Cell key={i} fill={CORES_SEGMENTO[i % CORES_SEGMENTO.length]} />)}
                    </Pie>
                    <Tooltip formatter={(v: any) => formatCurrency(v)} contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: 10, color: chartC.tick }} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
            <div className="rounded-xl p-4 md:col-span-2" style={{ backgroundColor: 'var(--fill)', border: '1px solid var(--line)' }}>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-semibold" style={{ color: 'var(--ink)' }}>Evolução dos Preços</h3>
                <div className="flex gap-1">
                  {[7, 30, 90].map((d) => (
                    <button key={d} onClick={() => setPeriodoEvolucao(d)}
                      className={periodoEvolucao === d ? 'btn-primary' : 'btn-secondary'}
                      style={{ height: 26, padding: '0 10px', fontSize: 11 }}
                    >{d}d</button>
                  ))}
                </div>
              </div>
              {evolucao.length === 0 ? (
                <div className="h-40 flex items-center justify-center text-xs" style={{ color: 'var(--ink-dim)' }}>Sem dados suficientes</div>
              ) : (
                <ResponsiveContainer width="100%" height={180}>
                  <LineChart data={evolucao}>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartC.grid} />
                    <XAxis dataKey="data" tick={{ fill: chartC.tick, fontSize: 10 }} />
                    <YAxis tick={{ fill: chartC.tick, fontSize: 10 }} />
                    <Tooltip formatter={(v: any) => formatCurrency(v)} contentStyle={tooltipStyle} />
                    <Line type="monotone" dataKey="mediaPreco" name="Preço Médio" stroke="#22c55e" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
