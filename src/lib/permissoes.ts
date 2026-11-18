// Fonte única de verdade das permissões por módulo (usada na Equipe e nos Perfis)

export interface Modulo { key: string; label: string }

export const MODULOS: Modulo[] = [
  { key: 'financeiro', label: 'Financeiro' },
  { key: 'estoque', label: 'Estoque' },
  { key: 'clientes', label: 'Clientes' },
  { key: 'contratos', label: 'Contratos' },
  { key: 'fornecedores', label: 'Fornecedores' },
  { key: 'maquinarios', label: 'Maquinários' },
  { key: 'epis', label: 'EPIs' },
  { key: 'diesel', label: 'Diesel' },
  { key: 'documentos', label: 'Documentos' },
  { key: 'produtor', label: 'Painel Produtor' },
  { key: 'relatorios', label: 'Relatórios' },
]

export const ACOES = ['ver', 'criar', 'editar', 'deletar'] as const
export type Acao = (typeof ACOES)[number]

export type Permissoes = Record<string, Record<string, boolean>>

// Ações válidas por módulo (produtor não deleta; relatórios só visualiza)
export function acoesDoModulo(modulo: string): Acao[] {
  if (modulo === 'relatorios') return ['ver']
  if (modulo === 'produtor') return ['ver', 'criar', 'editar']
  return ['ver', 'criar', 'editar', 'deletar']
}

export function defaultPermissoes(): Permissoes {
  return MODULOS.reduce((acc, m) => ({
    ...acc,
    [m.key]: { ver: false, criar: false, editar: false, deletar: false },
  }), {} as Permissoes)
}

// Preenche módulos ausentes para evitar undefined nos toggles
export function normalizarPermissoes(p?: Permissoes | null): Permissoes {
  const base = defaultPermissoes()
  if (!p) return base
  for (const m of MODULOS) {
    base[m.key] = { ...base[m.key], ...(p[m.key] || {}) }
  }
  return base
}

export function contarModulosVisiveis(p?: Permissoes | null): number {
  if (!p) return 0
  return MODULOS.filter(m => p[m.key]?.ver).length
}
