'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Save, Leaf, Calculator, Info } from 'lucide-react';
import Link from 'next/link';
import Cookies from 'js-cookie';
import { usePropriedade } from '@/contexts/PropriedadeContext';

const API = process.env.NEXT_PUBLIC_API_URL || 'https://agroflow-backend-production-02124b4b.up.railway.app';

const SEGMENTOS = [
  'Herbicida','Fungicida','Inseticida','Fertilizante','Adjuvante',
  'Biológico','Semente','Regulador de Crescimento','Tratamento de Sementes','Outros',
];
const UNIDADES_CONC = ['g/L','g/Kg','SC','WG','EC','SL','OD','FS','Outros'];
const UNIDADES_VOL = ['Litro','Kg','mL','g'];
const PRAZOS = ['À Vista','30 dias','60 dias','90 dias','120 dias','Prazo Soja','Personalizado'];

const INITIAL = {
  empresa: '', representante: '', data_cotacao: '', validade_cotacao: '',
  segmento: '', produto_comercial: '', principio_ativo: '',
  concentracao: '', unidade_concentracao: 'g/L',
  volume_embalagem: '', unidade_volume: 'Litro',
  preco_unitario: '', moeda: 'BRL',
  prazo_pagamento: 'À Vista', condicao_pagamento: '', observacoes: '',
};

function SpinIcon() {
  return (
    <svg className="animate-spin" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M21 12a9 9 0 11-6.219-8.56" />
    </svg>
  );
}

export default function NovaCotacaoPage() {
  const router = useRouter();
  const { propriedadeId, propriedades } = usePropriedade();
  const [form, setForm] = useState(INITIAL);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState('');

  const token = Cookies.get('accessToken') || '';

  const nomeFazenda = propriedadeId
    ? propriedades.find((p: any) => String(p.id) === String(propriedadeId))?.nome
    : null;

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((p) => ({ ...p, [k]: e.target.value }));

  const preco = parseFloat(form.preco_unitario) || 0;
  const volume = parseFloat(form.volume_embalagem) || 0;
  const conc = parseFloat(form.concentracao) || 0;
  const precoPorLitroKg = volume > 0 ? preco / volume : 0;
  const precoPorGramaIA = volume > 0 && conc > 0 ? preco / (volume * conc) : 0;
  const simbolo = form.moeda === 'USD' ? 'US$' : 'R$';

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!form.empresa || !form.segmento || !form.produto_comercial || !form.preco_unitario || !form.data_cotacao) {
      setErro('Preencha os campos obrigatórios.');
      return;
    }
    setLoading(true);
    setErro('');
    try {
      const body: any = {
        ...form,
        concentracao: form.concentracao ? parseFloat(form.concentracao) : undefined,
        volume_embalagem: form.volume_embalagem ? parseFloat(form.volume_embalagem) : undefined,
        preco_unitario: parseFloat(form.preco_unitario),
      };
      if (propriedadeId) body.fazenda_id = String(propriedadeId);

      const res = await fetch(`${API}/cotacoes-insumos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error('Erro ao salvar');
      router.push('/produtor/cotacoes-insumos');
    } catch {
      setErro('Erro ao salvar cotação. Tente novamente.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex items-center gap-3">
        <Link href="/produtor/cotacoes-insumos" className="btn-icon">
          <ArrowLeft size={16} />
        </Link>
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2" style={{ color: 'var(--ink)' }}>
            <Leaf size={20} style={{ color: 'var(--brand)' }} /> Nova Cotação de Insumo
          </h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--ink-dim)' }}>
            {nomeFazenda ? `Vinculando à: ${nomeFazenda}` : 'Cadastre preços de defensivos, fertilizantes e sementes'}
          </p>
        </div>
      </div>

      {/* Aviso de fazenda */}
      {!propriedadeId && (
        <div className="rounded-lg px-4 py-3 text-sm" style={{
          backgroundColor: 'var(--status-amber-bg)',
          border: '1px solid rgba(217,119,6,.3)',
          color: 'var(--status-amber)',
        }}>
          Nenhuma fazenda selecionada no cabeçalho. A cotação não será vinculada a uma propriedade específica.
        </div>
      )}

      <form onSubmit={salvar} className="space-y-5">

        {/* Fornecedor */}
        <div className="card space-y-4" style={{ padding: 20 }}>
          <h2 className="text-sm font-semibold pb-3" style={{
            color: 'var(--ink)',
            borderBottom: '1px solid var(--line)',
          }}>Dados do Fornecedor</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="label">Empresa <span style={{ color: 'var(--status-red)' }}>*</span></label>
              <input className="input" placeholder="Nome da empresa" value={form.empresa} onChange={set('empresa')} />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="label">Representante</label>
              <input className="input" placeholder="Nome do representante" value={form.representante} onChange={set('representante')} />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="label">Data da Cotação <span style={{ color: 'var(--status-red)' }}>*</span></label>
              <input type="date" className="input" value={form.data_cotacao} onChange={set('data_cotacao')} />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="label">Validade da Cotação</label>
              <input type="date" className="input" value={form.validade_cotacao} onChange={set('validade_cotacao')} />
            </div>
          </div>
        </div>

        {/* Produto */}
        <div className="card space-y-4" style={{ padding: 20 }}>
          <h2 className="text-sm font-semibold pb-3" style={{
            color: 'var(--ink)',
            borderBottom: '1px solid var(--line)',
          }}>Dados do Produto</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="label">Segmento <span style={{ color: 'var(--status-red)' }}>*</span></label>
              <select className="input" value={form.segmento} onChange={set('segmento')}>
                <option value="">Selecione o segmento</option>
                {SEGMENTOS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="label">Produto Comercial <span style={{ color: 'var(--status-red)' }}>*</span></label>
              <input className="input" placeholder="Nome do produto" value={form.produto_comercial} onChange={set('produto_comercial')} />
            </div>
            <div className="flex flex-col gap-1.5 md:col-span-2">
              <label className="label">Princípio Ativo</label>
              <input className="input" placeholder="Ex: Fluazinam, Fipronil..." value={form.principio_ativo} onChange={set('principio_ativo')} />
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="label">Concentração</label>
              <input type="number" step="0.001" min="0" className="input" placeholder="500" value={form.concentracao} onChange={set('concentracao')} />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="label">Unidade Conc.</label>
              <select className="input" value={form.unidade_concentracao} onChange={set('unidade_concentracao')}>
                {UNIDADES_CONC.map((u) => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="label">Volume Embalagem</label>
              <input type="number" step="0.001" min="0" className="input" placeholder="20" value={form.volume_embalagem} onChange={set('volume_embalagem')} />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="label">Unidade Volume</label>
              <select className="input" value={form.unidade_volume} onChange={set('unidade_volume')}>
                {UNIDADES_VOL.map((u) => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
          </div>
        </div>

        {/* Preço */}
        <div className="card space-y-4" style={{ padding: 20 }}>
          <h2 className="text-sm font-semibold pb-3" style={{
            color: 'var(--ink)',
            borderBottom: '1px solid var(--line)',
          }}>Preço e Pagamento</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="label">Preço Unitário <span style={{ color: 'var(--status-red)' }}>*</span></label>
              <input type="number" step="0.01" min="0" className="input" placeholder="0,00" value={form.preco_unitario} onChange={set('preco_unitario')} />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="label">Moeda</label>
              <select className="input" value={form.moeda} onChange={set('moeda')}>
                <option value="BRL">Real (R$)</option>
                <option value="USD">Dólar (US$)</option>
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="label">Prazo de Pagamento</label>
              <select className="input" value={form.prazo_pagamento} onChange={set('prazo_pagamento')}>
                {PRAZOS.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="label">Condição de Pagamento</label>
              <input className="input" placeholder="Ex: 3x sem juros..." value={form.condicao_pagamento} onChange={set('condicao_pagamento')} />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="label">Observações</label>
            <textarea rows={3} className="input" style={{ resize: 'none' }} placeholder="Informações adicionais..." value={form.observacoes} onChange={set('observacoes')} />
          </div>
        </div>

        {/* Inteligência de preço */}
        {preco > 0 && (
          <div className="rounded-xl p-5 space-y-3" style={{
            backgroundColor: 'var(--status-blue-bg)',
            border: '1px solid rgba(37,99,235,.2)',
          }}>
            <div className="flex items-center gap-2">
              <Calculator size={16} style={{ color: 'var(--status-blue)' }} />
              <h3 className="text-sm font-semibold" style={{ color: 'var(--status-blue)' }}>Inteligência de Preço</h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
              {[
                { label: `Preço por ${form.unidade_volume || 'unidade'}`, value: volume > 0 ? `${simbolo} ${precoPorLitroKg.toFixed(4)}` : '—' },
                { label: 'Preço por grama de IA', value: precoPorGramaIA > 0 ? `${simbolo} ${precoPorGramaIA.toFixed(6)}` : '—' },
                { label: 'Preço total embalagem', value: new Intl.NumberFormat('pt-BR', { style: 'currency', currency: form.moeda || 'BRL' }).format(preco) },
              ].map((item, i) => (
                <div key={i} className="rounded-lg p-3" style={{ backgroundColor: 'var(--fill)' }}>
                  <div className="text-xs mb-1" style={{ color: 'var(--ink-dim)' }}>{item.label}</div>
                  <div className="font-bold" style={{ color: 'var(--status-blue)' }}>{item.value}</div>
                </div>
              ))}
            </div>
            {volume > 0 && conc > 0 && (
              <div className="flex items-start gap-2 text-xs" style={{ color: 'var(--ink-dim)' }}>
                <Info size={12} style={{ marginTop: 2, flexShrink: 0 }} />
                <span>
                  {form.produto_comercial || 'Produto'} {conc} {form.unidade_concentracao} — {volume} {form.unidade_volume} — {simbolo} {preco.toFixed(2)}/embalagem
                </span>
              </div>
            )}
          </div>
        )}

        {erro && <div className="alert-error">{erro}</div>}

        <div className="flex gap-3 justify-end pb-6">
          <Link href="/produtor/cotacoes-insumos" className="btn-secondary">
            Cancelar
          </Link>
          <button type="submit" disabled={loading} className="btn-primary">
            {loading ? <SpinIcon /> : <Save size={14} />}
            {loading ? 'Salvando...' : 'Salvar Cotação'}
          </button>
        </div>
      </form>
    </div>
  );
}
