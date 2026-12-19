import { Link } from 'react-router-dom'
import { br, type Resumo } from '../api'
import { situacao } from '../prazo'

export default function CartaoRegistro({ m }: { m: Resumo }) {
  const oculto = m.identificacao === 'Anônimo' || m.identificacao === 'Sigilo'
  const pessoa = (oculto ? m.identificacao : m.nome) || 'Sem nome'
  const detalhes = [m.classificacao, m.encaminhamentos.map((e) => e.unidade.nome).join(', ')].filter(Boolean).join(' · ')
  const { texto, cor } = situacao(m)
  return (
    <li className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-[14px] border-2 border-borda bg-papel px-5 py-4">
      <div className="w-32 shrink-0">
        <strong className="block text-2xl tabular-nums">{m.reg ?? '—'}</strong>
        <span className="text-fraco tabular-nums">{br(m.dataRegistro) || 'sem data'}</span>
      </div>
      <div className="min-w-0 flex-[1_1_14rem] break-words">
        <strong className="block">{pessoa}</strong>
        <span className="text-fraco">{detalhes || 'Sem classificação'}</span>
      </div>
      <span className={`rounded-[10px] px-4 py-1 font-bold ${cor}`}>{texto}</span>
      <Link className="botao ml-auto" to={`/registros/${m.id}`} aria-label={m.reg ? `Abrir REG ${m.reg}` : `Abrir rascunho de ${pessoa}`}>Abrir</Link>
    </li>
  )
}
