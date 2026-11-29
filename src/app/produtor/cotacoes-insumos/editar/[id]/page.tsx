'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { ArrowLeft, Save, Leaf, Trash2 } from 'lucide-react';
import Link from 'next/link';
import Cookies from 'js-cookie';

const API = process.env.NEXT_PUBLIC_API_URL || 'https://agroflow-backend-production-02124b4b.up.railway.app';

const SEGMENTOS = [
  'Herbicida','Fungicida','Inseticida','Fertilizante','Adjuvante',
  'Biológico','Semente','Regulador de Crescimento','Tratamento de Sementes','Outros',
];
const UNIDADES_CONC = ['g/L','g/Kg','SC','WG','EC','SL','OD','FS','Outros'];
const UNIDADES_VOL = ['Litro','Kg','mL','g'];
const PRAZOS = ['À Vista','30 dias','60 dias','90 dias','120 dias','Prazo Soja','Personalizado'];

export default function EditarCotacaoPage() {
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  const [form, setForm] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [erro, setErro] = useState('');

  const token = Cookies.get('accessToken') || '';
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

  useEffect(() => {
    fetch(`${API}/cotacoes-insumos/${id}`, { headers })
      .then((r) => r.json())
      .then((data) => {
        setForm({
          empresa: data.empresa || '',
          representante: data.representante || '',
          data_cotacao: data.data_cotacao ? data.data_cotacao.split('T')[0] : '',
          validade_cotacao: data.validade_cotacao ? data.validade_cotacao.split('T')[0] : '',
          segmento: data.segmento || '',
          produto_comercial: data.produto_comercial || '',
          principio_ativo: data.principio_ativo || '',
          concentracao: data.concentracao ? String(data.concentracao) : '',
          unidade_concentracao: data.unidade_concentracao || 'g/L',
          volume_embalagem: data.volume_embalagem ? String(data.volume_embalagem) : '',
          unidade_volume: data.unidade_volume || 'Litro',
          preco_unitario: data.preco_unitario ? String(data.preco_unitario) : '',
          moeda: data.moeda || 'BRL',
          prazo_pagamento: data.prazo_pagamento || 'À Vista',
          condicao_pagamento: data.condicao_pagamento || '',
          observacoes: data.observacoes || '',
        });
        setLoading(false);
      })
      .catch(() => { setErro('Erro ao carregar cotação.'); setLoading(false); });
  }, [id]);

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((p: any) => ({ ...p, [k]: e.target.value }));

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!form.empresa || !form.segmento || !form.produto_comercial || !form.preco_unitario) {
      setErro('Preencha os campos obrigatórios.');
      return;
    }
    setSaving(true);
    setErro('');
    try {
      const body = {
        ...form,
        concentracao: form.concentracao ? parseFloat(form.concentracao) : undefined,
        volume_embalagem: form.volume_embalagem ? parseFloat(form.volume_embalagem) : undefined,
        preco_unitario: parseFloat(form.preco_unitario),
      };
      const res = await fetch(`${API}/cotacoes-insumos/${id}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error();
      router.push('/produtor/cotacoes-insumos');
    } catch {
      setErro('Erro ao salvar. Tente novamente.');
    } finally {
      setSaving(false);
    }
  }

  async function excluir() {
    if (!confirm('Excluir esta cotação? Esta ação não pode ser desfeita.')) return;
    setDeleting(true);
    try {
      const res = await fetch(`${API}/cotacoes-insumos/${id}`, { method: 'DELETE', headers });
      if (!res.ok) throw new Error();
      router.push('/produtor/cotacoes-insumos');
    } catch {
      setErro('Erro ao excluir. Tente novamente.');
    } finally {
      setDeleting(false);
    }
  }

  if (loading) return (
    <div className="loading-center" style={{ minHeight: 300 }}>
      <div className="spinner" />
    </div>
  );

  if (!form) return (
    <div className="empty-state" style={{ minHeight: 300 }}>
      <p style={{ color: 'var(--status-red)' }}>{erro || 'Cotação não encontrada.'}</p>
    </div>
  );

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/produtor/cotacoes-insumos" className="btn-icon">
            <ArrowLeft size={16} />
          </Link>
          <div>
            <h1 className="text-xl font-bold flex items-center gap-2" style={{ color: 'var(--ink)' }}>
              <Leaf size={20} style={{ color: 'var(--brand)' }} /> Editar Cotação
            </h1>
            <p className="text-xs mt-0.5" style={{ color: 'var(--ink-dim)' }}>Atualize os dados da cotação</p>
          </div>
        </div>
        <button
          onClick={excluir}
          disabled={deleting}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm transition disabled:opacity-50"
          style={{
            backgroundColor: 'var(--status-red-bg)',
            border: '1px solid rgba(220,38,38,.25)',
            color: 'var(--status-red)',
          }}
        >
          <Trash2 size={14} /> {deleting ? 'Excluindo...' : 'Excluir'}
        </button>
      </div>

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
              <input className="input" value={form.empresa} onChange={set('empresa')} />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="label">Representante</label>
              <input className="input" value={form.representante} onChange={set('representante')} />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="label">Data da Cotação</label>
              <input type="date" className="input" value={form.data_cotacao} onChange={set('data_cotacao')} />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="label">Validade</label>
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
                <option value="">Selecione</option>
                {SEGMENTOS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="label">Produto Comercial <span style={{ color: 'var(--status-red)' }}>*</span></label>
              <input className="input" value={form.produto_comercial} onChange={set('produto_comercial')} />
            </div>
            <div className="flex flex-col gap-1.5 md:col-span-2">
              <label className="label">Princípio Ativo</label>
              <input className="input" value={form.principio_ativo} onChange={set('principio_ativo')} />
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="label">Concentração</label>
              <input type="number" step="0.001" min="0" className="input" value={form.concentracao} onChange={set('concentracao')} />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="label">Unidade Conc.</label>
              <select className="input" value={form.unidade_concentracao} onChange={set('unidade_concentracao')}>
                {UNIDADES_CONC.map((u) => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="label">Volume Embalagem</label>
              <input type="number" step="0.001" min="0" className="input" value={form.volume_embalagem} onChange={set('volume_embalagem')} />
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
              <input type="number" step="0.01" min="0" className="input" value={form.preco_unitario} onChange={set('preco_unitario')} />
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
              <input className="input" value={form.condicao_pagamento} onChange={set('condicao_pagamento')} />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="label">Observações</label>
            <textarea rows={3} className="input" style={{ resize: 'none' }} value={form.observacoes} onChange={set('observacoes')} />
          </div>
        </div>

        {erro && <div className="alert-error">{erro}</div>}

        <div className="flex gap-3 justify-end pb-6">
          <Link href="/produtor/cotacoes-insumos" className="btn-secondary">
            Cancelar
          </Link>
          <button type="submit" disabled={saving} className="btn-primary">
            <Save size={14} /> {saving ? 'Salvando...' : 'Salvar'}
          </button>
        </div>
      </form>
    </div>
  );
}
