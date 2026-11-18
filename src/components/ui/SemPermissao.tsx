import { ShieldX } from 'lucide-react'

export default function SemPermissao() {
  return (
    <div style={{
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
      minHeight: '60vh', textAlign: 'center', padding: '0 16px',
    }}>
      <div style={{
        padding: 20, borderRadius: '50%',
        backgroundColor: 'var(--status-red-bg)',
        border: '1px solid var(--status-red)',
        marginBottom: 24,
      }}>
        <ShieldX size={40} style={{ color: 'var(--status-red)' }} />
      </div>
      <h2 style={{ fontSize: 18, fontWeight: 700, color: 'var(--ink)', marginBottom: 8 }}>
        Acesso não autorizado
      </h2>
      <p style={{ fontSize: 13, color: 'var(--ink-dim)', maxWidth: 360 }}>
        Você não tem permissão para acessar este módulo. Entre em contato com o administrador do sistema para solicitar acesso.
      </p>
    </div>
  )
}
