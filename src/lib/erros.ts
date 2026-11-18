// Extrai a mensagem de erro vinda da API (axios) de forma segura.
export function mensagemErro(e: unknown, fallback = 'Não foi possível concluir a ação'): string {
  const err = e as { response?: { data?: { message?: string } } }
  return err?.response?.data?.message || fallback
}
