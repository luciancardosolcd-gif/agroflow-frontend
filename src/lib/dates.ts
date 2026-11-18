// Utilidades de data seguras quanto a fuso horário.
// Datas "YYYY-MM-DD" (date-only) são tratadas como LOCAL, não UTC,
// evitando o clássico "1 dia a menos" do new Date("YYYY-MM-DD").

// Formata 'YYYY-MM-DD' (ou ISO) como dd/mm/aaaa sem deslocar o fuso.
export function formatarData(valor?: string | null): string {
  if (!valor) return '—'
  const somenteData = String(valor).split('T')[0]
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(somenteData)
  if (m) return `${m[3]}/${m[2]}/${m[1]}`
  const dt = new Date(valor)
  return isNaN(dt.getTime()) ? '—' : dt.toLocaleDateString('pt-BR')
}

// Hoje no fuso LOCAL, em 'YYYY-MM-DD' (bom para value padrão de <input type="date">).
export function hojeLocal(): string {
  const d = new Date()
  const off = d.getTimezoneOffset() * 60000
  return new Date(d.getTime() - off).toISOString().split('T')[0]
}

// Dias até a data 'YYYY-MM-DD' vencer (negativo = já venceu; null = sem data).
export function diasAteVencer(valor?: string | null): number | null {
  if (!valor) return null
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(valor).split('T')[0])
  if (!m) return null
  const alvo = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  const hoje = new Date()
  hoje.setHours(0, 0, 0, 0)
  return Math.floor((alvo.getTime() - hoje.getTime()) / 86400000)
}
