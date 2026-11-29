'use client'
import { useState, useEffect } from 'react'
import { Plus, Edit2, Trash2, MapPin, Ruler } from 'lucide-react'
import api from '@/lib/api'
import Cookies from 'js-cookie'

const SUPER_ADMINS = ['luciancardoso@agroflow.com', 'admin01@agroflow.com']

interface Propriedade {
  id: string
  nome: string
  descricao?: string
  areaTotal?: number
  cidade?: string
  estado?: string
  endereco?: string
  ativa: boolean
}

export default function PropriedadesPage() {
  const [propriedades, setPropriedades] = useState<Propriedade[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<Propriedade | null>(null)
  const [form, setForm] = useState({
    nome: '', descricao: '', areaTotal: '', cidade: '', estado: '', endereco: ''
  })
  const [saving, setSaving] = useState(false)
  const [email, setEmail] = useState('')

  useEffect(() => {
    const u = Cookies.get('user')
    if (u) setEmail(JSON.parse(u).email || '')
  }, [])

  const isSuperAdmin = SUPER_ADMINS.includes(email)
  const canCreate = isSuperAdmin
  const canDelete = isSuperAdmin

  const load = async () => {
    setLoading(true)
    try {
      const r = await api.get('/propriedades')
      setPropriedades(r.data)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const openNew = () => {
    setEditing(null)
    setForm({ nome: '', descricao: '', areaTotal: '', cidade: '', estado: '', endereco: '' })
    setShowForm(true)
  }

  const openEdit = (p: Propriedade) => {
    setEditing(p)
    setForm({
      nome: p.nome,
      descricao: p.descricao || '',
      areaTotal: p.areaTotal ? String(p.areaTotal) : '',
      cidade: p.cidade || '',
      estado: p.estado || '',
      endereco: p.endereco || '',
    })
    setShowForm(true)
  }

  const handleSave = async () => {
    if (!form.nome) return
    setSaving(true)
    try {
      const payload = { ...form, areaTotal: form.areaTotal ? parseFloat(form.areaTotal) : null }
      if (editing) {
        await api.put(`/propriedades/${editing.id}`, payload)
      } else {
        await api.post('/propriedades', payload)
      }
      setShowForm(false)
      load()
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Excluir esta propriedade?')) return
    await api.delete(`/propriedades/${id}`)
    load()
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2" style={{ color: 'var(--ink)' }}>
            <MapPin className="w-6 h-6" style={{ color: 'var(--brand)' }} />
            Propriedades
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--ink-soft)' }}>Gerencie suas fazendas e propriedades rurais</p>
        </div>
        {canCreate && (
          <button onClick={openNew} className="btn-primary">
            <Plus className="w-4 h-4" /> Nova Propriedade
          </button>
        )}
      </div>

      {showForm && (
        <div className="card space-y-4" style={{ padding: 24 }}>
          <h2 className="font-semibold" style={{ color: 'var(--ink)' }}>
            {editing ? 'Editar Propriedade' : 'Nova Propriedade'}
          </h2>
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="label">Nome *</label>
              <input
                value={form.nome}
                onChange={e => setForm(p => ({ ...p, nome: e.target.value }))}
                className="input"
              />
            </div>
            <div>
              <label className="label">Área Total (ha)</label>
              <input
                type="number"
                value={form.areaTotal}
                onChange={e => setForm(p => ({ ...p, areaTotal: e.target.value }))}
                className="input"
              />
            </div>
            <div>
              <label className="label">Estado</label>
              <input
                value={form.estado}
                onChange={e => setForm(p => ({ ...p, estado: e.target.value }))}
                className="input"
              />
            </div>
            <div>
              <label className="label">Cidade</label>
              <input
                value={form.cidade}
                onChange={e => setForm(p => ({ ...p, cidade: e.target.value }))}
                className="input"
              />
            </div>
            <div>
              <label className="label">Endereço</label>
              <input
                value={form.endereco}
                onChange={e => setForm(p => ({ ...p, endereco: e.target.value }))}
                className="input"
              />
            </div>
            <div className="col-span-2">
              <label className="label">Descrição</label>
              <textarea
                value={form.descricao}
                onChange={e => setForm(p => ({ ...p, descricao: e.target.value }))}
                rows={2}
                className="input"
              />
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

      {loading ? (
        <div className="loading-center">
          <div className="spinner" />
        </div>
      ) : propriedades.length === 0 ? (
        <div className="empty-state">
          <MapPin className="w-10 h-10 opacity-30" style={{ color: 'var(--brand)' }} />
          <p className="font-medium" style={{ color: 'var(--ink-dim)' }}>Nenhuma propriedade cadastrada</p>
          {canCreate && (
            <p className="text-sm" style={{ color: 'var(--ink-dim)' }}>Clique em "Nova Propriedade" para começar</p>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {propriedades.map(p => (
            <div key={p.id} className="card space-y-3" style={{ padding: 20 }}>
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-semibold" style={{ color: 'var(--ink)' }}>{p.nome}</h3>
                  {p.cidade && (
                    <p className="text-xs mt-0.5" style={{ color: 'var(--ink-dim)' }}>
                      {p.cidade}{p.estado ? `, ${p.estado}` : ''}
                    </p>
                  )}
                </div>
                <div className="flex gap-1.5">
                  <button onClick={() => openEdit(p)} className="btn-icon" title="Editar">
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  {canDelete && (
                    <button
                      onClick={() => handleDelete(p.id)}
                      className="btn-icon btn-icon-danger"
                      title="Excluir"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
              {p.areaTotal && (
                <div className="flex items-center gap-1.5 text-sm" style={{ color: 'var(--brand)' }}>
                  <Ruler className="w-3.5 h-3.5" />
                  {Number(p.areaTotal).toLocaleString('pt-BR')} ha
                </div>
              )}
              {p.descricao && (
                <p className="text-xs" style={{ color: 'var(--ink-dim)' }}>{p.descricao}</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
