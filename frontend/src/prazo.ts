// Situação de um registro em palavras. Mesma regra de src/services/situacao.js.
import { STATUS, type Resumo } from './api'

export const hoje = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
const dias = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000)
const plural = (n: number) => `${n} ${n === 1 ? 'dia' : 'dias'}`

export function situacao(m: Resumo): { texto: string; cor: string } {
  const neutro = 'bg-neutro text-texto'
  if (m.status === 'respondido') return { texto: 'Respondido: devolver', cor: 'bg-suave text-suave-txt' }
  if (m.status === 'registrado') return { texto: 'Falta encaminhar', cor: neutro }
  if (m.status === 'rascunho' || m.status === 'concluido') return { texto: STATUS[m.status], cor: neutro }

  const [prazo] = m.encaminhamentos.filter((e) => !e.dataResposta).map((e) => e.prazo).sort()
  if (prazo) {
    const faltam = dias(hoje(), prazo)
    if (faltam < 0 && (m.dataRegistro ?? '') >= '2026-01-01') return { texto: `Atrasado há ${plural(-faltam)}`, cor: 'bg-aviso text-aviso-txt' }
    if (faltam >= 0 && faltam <= 3) return { texto: faltam ? `Vence em ${plural(faltam)}` : 'Vence hoje', cor: 'bg-aviso2 text-texto' }
  }
  return { texto: STATUS[m.status], cor: 'bg-suave text-suave-txt' }
}
