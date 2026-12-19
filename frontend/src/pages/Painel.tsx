import { useEffect, useState } from 'react'
import { api } from '../api'

type Grupo = {
  id?: number; nome: string; total: number; fechadas: number; abertas: number; pctFechadas: number | null
  tempoMedio: number | null; mediana: number | null; no15: number; comTempo: number; reclamacoes: number; elogios: number
}
type Item = { nome: string; n: number }
type Dados = Grupo & {
  ano: number; no30: number; emAndamento: number; foraDoPrazo: number
  porMes: { mes: number; fechadas: number; abertas: number }[]
  esperaAbertas: Item[]; tempoFechadas: Item[]; porTipo: Grupo[]; porUnidade: Grupo[]
  motivos: Item[]; especialidades: Item[]; servicos: Item[]; canais: Item[]; sexo: Item[]; identificacao: Item[]
}

const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
const META = 90
const pct = (parte: number, todo: number) => (todo ? `${Math.round((parte / todo) * 100)}%` : '—')
const val = (n: number | null, sufixo = '') => (n === null ? '—' : `${n}${sufixo}`)

const Bloco = ({ titulo, children, largo }: { titulo: string; children: React.ReactNode; largo?: boolean }) => (
  <section className={`cartao min-w-0 break-inside-avoid ${largo ? 'col-span-full' : ''}`}>
    <h2 className="text-2xl font-bold">{titulo}</h2>
    {children}
  </section>
)

// Barra única por linha: o número vem escrito, a barra só compara.
function Barras({ itens }: { itens: Item[] }) {
  if (!itens.length) return <p className="text-fraco">Sem dados no período.</p>
  const maior = Math.max(1, ...itens.map((i) => i.n))
  return (
    <ul className="flex flex-col gap-2">
      {itens.map((i) => (
        <li key={i.nome} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)_3ch] items-center gap-3">
          <span className="break-words">{i.nome}</span>
          <span aria-hidden="true"><span className="block h-4 rounded-r bg-s1 print:[print-color-adjust:exact]" style={{ width: `${(i.n / maior) * 100}%` }} /></span>
          <strong className="text-right tabular-nums">{i.n}</strong>
        </li>
      ))}
    </ul>
  )
}

function Tabela({ titulo, linhas, aoEscolher }: { titulo: string; linhas: Grupo[]; aoEscolher?: (g: Grupo) => void }) {
  if (!linhas.length) return <p className="text-fraco">Sem dados no período.</p>
  return (
    <div className="overflow-x-auto">
      <table className="w-full tabular-nums">
        <thead><tr><th>{titulo}</th><th>Total</th><th>Fechadas</th><th>Em aberto</th><th>% fechadas</th><th>Tempo médio</th><th>Mediana</th><th>% em 15 dias</th><th>Reclamações</th><th>Elogios</th></tr></thead>
        <tbody>
          {linhas.map((g) => (
            <tr key={g.id ?? g.nome}>
              <td>{aoEscolher ? <button type="button" className="min-h-[2.75rem] cursor-pointer text-left font-bold text-forte underline" onClick={() => aoEscolher(g)}>{g.nome}</button> : g.nome}</td>
              <td>{g.total}</td><td>{g.fechadas}</td><td>{g.abertas}</td><td>{val(g.pctFechadas, '%')}</td>
              <td>{val(g.tempoMedio, ' d')}</td><td>{val(g.mediana, ' d')}</td><td>{pct(g.no15, g.comTempo)}</td>
              <td>{g.reclamacoes}</td><td>{g.elogios}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function PorMes({ meses }: { meses: Dados['porMes'] }) {
  const maior = Math.max(1, ...meses.map((m) => m.fechadas + m.abertas))
  const cor = 'w-full print:[print-color-adjust:exact]'
  return (
    <>
      <p className="flex flex-wrap gap-4">
        <span className="flex items-center gap-2"><span aria-hidden="true" className="size-4 rounded bg-s1" />Fechadas</span>
        <span className="flex items-center gap-2"><span aria-hidden="true" className="size-4 rounded bg-s2" />Em aberto</span>
      </p>
      <div aria-hidden="true" className="flex items-end gap-1">
        {meses.map((m) => (
          <div key={m.mes} title={`${MESES[m.mes - 1]}: ${m.fechadas} fechadas, ${m.abertas} em aberto`} className="flex min-w-0 flex-1 flex-col items-center gap-1">
            <span className="text-base tabular-nums">{m.fechadas + m.abertas || ''}</span>
            <div className="flex h-44 w-full max-w-7 flex-col justify-end gap-0.5">
              {m.abertas > 0 && <span className={`${cor} rounded-t bg-s2`} style={{ height: `${(m.abertas / maior) * 100}%` }} />}
              {m.fechadas > 0 && <span className={`${cor} bg-s1 ${m.abertas ? '' : 'rounded-t'}`} style={{ height: `${(m.fechadas / maior) * 100}%` }} />}
            </div>
            <span className="text-base text-fraco">{MESES[m.mes - 1]}</span>
          </div>
        ))}
      </div>
      <details>
        <summary className="cursor-pointer font-bold text-forte">Ver em números</summary>
        <table className="w-full tabular-nums">
          <thead><tr><th>Mês</th><th>Fechadas</th><th>Em aberto</th></tr></thead>
          <tbody>{meses.map((m) => <tr key={m.mes}><td>{MESES[m.mes - 1]}</td><td>{m.fechadas}</td><td>{m.abertas}</td></tr>)}</tbody>
        </table>
      </details>
    </>
  )
}

export default function Painel() {
  const anoAtual = new Date().getFullYear()
  const inicial = { ano: String(anoAtual), de: '1', ate: '12', unidade: '' }
  const [f, setF] = useState(inicial)
  const [unidades, setUnidades] = useState<{ id: number; nome: string }[]>([])
  const [d, setD] = useState<Dados>()
  const [erro, setErro] = useState('')

  useEffect(() => { api<{ id: number; nome: string }[]>('/unidades').then(setUnidades).catch(() => {}) }, [])
  useEffect(() => {
    let vale = true
    const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v))
    api<Dados>(`/painel?${qs}`)
      .then((x) => { if (vale) { setD(x); setErro('') } })
      .catch((x) => { if (vale) setErro(x.message) })
    return () => { vale = false }
  }, [f])

  const campo = (nome: keyof typeof f, rotulo: string, opcoes: [string, string][]) => (
    <label>{rotulo}
      <select value={f[nome]} onChange={(e) => {
        const novo = { ...f, [nome]: e.target.value }
        // o mês inicial nunca passa do final
        if (Number(novo.de) > Number(novo.ate)) Object.assign(novo, nome === 'de' ? { ate: novo.de } : { de: novo.ate })
        setF(novo)
      }}>
        {opcoes.map(([v, r]) => <option key={v} value={v}>{r}</option>)}
      </select>
    </label>
  )
  const meses = MESES.map((m, i): [string, string] => [String(i + 1), m])
  const unidade = unidades.find((u) => String(u.id) === f.unidade)

  const numeros = d && [
    ['Fechadas', val(d.pctFechadas, '%'), d.pctFechadas === null ? `Meta: ${META}%` : d.pctFechadas >= META ? `Meta de ${META}% batida` : `Faltam ${Math.ceil((d.total * META) / 100) - d.fechadas} para a meta de ${META}%`],
    ['Fechadas em até 15 dias', pct(d.no15, d.comTempo), `${d.no15} de ${d.comTempo}`],
    ['Dentro de 30 dias (Lei 13.460)', pct(d.no30, d.comTempo), `${d.no30} de ${d.comTempo}`],
    ['Tempo médio · mediana', `${val(d.tempoMedio)} · ${val(d.mediana)}`, 'dias corridos'],
    ['Registradas', String(d.total), `${d.fechadas} fechadas`],
    ['Em análise ou encaminhadas', String(d.emAndamento), `${d.abertas} em aberto no total`],
    ['Elogios por reclamação', d.reclamacoes ? (d.elogios / d.reclamacoes).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) : '—', `${d.elogios} elogios, ${d.reclamacoes} reclamações`],
  ]

  return (
    <section className="mx-auto flex max-w-6xl flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-4xl font-bold">Painel {f.ano}</h1>
          {d && (
            <p className="text-fraco">
              {unidade ? `${unidade.nome}: ` : ''}{d.total} manifestações · {val(d.pctFechadas, '%')} fechadas · tempo médio {val(d.tempoMedio, ' dias')} · {d.abertas} em aberto · {d.foraDoPrazo} há mais de 30 dias
            </p>
          )}
        </div>
        <button type="button" className="botao print:hidden" onClick={() => window.print()}>Imprimir</button>
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(11rem,100%),1fr))] items-end gap-3 print:hidden">
        {campo('ano', 'Ano', Array.from({ length: 4 }, (_, i): [string, string] => [String(anoAtual - i), String(anoAtual - i)]))}
        {campo('de', 'De', meses)}
        {campo('ate', 'Até', meses)}
        {campo('unidade', 'Unidade', [['', 'Todas'], ...unidades.map((u): [string, string] => [String(u.id), u.nome])])}
        <button type="button" className="botao-leve min-h-[3.4375rem]" onClick={() => setF(inicial)}>Limpar</button>
      </div>

      {erro && <p role="alert" className="rounded-[10px] bg-aviso p-3 font-bold text-aviso-txt">{erro}</p>}
      {!d ? (!erro && <p role="status">Carregando…</p>) : d.total === 0 ? (
        <p role="status" className="cartao">Nenhuma manifestação registrada neste período. Rascunhos não contam.</p>
      ) : (
        <>
          <dl className="grid grid-cols-[repeat(auto-fit,minmax(min(14rem,100%),1fr))] gap-4">
            {numeros!.map(([nome, valor, nota]) => (
              <div key={nome} className="break-inside-avoid rounded-[14px] border-2 border-borda bg-papel px-5 py-4">
                <dt className="font-bold">{nome}</dt>
                <dd className="text-5xl leading-tight font-extrabold text-forte">{valor}</dd>
                <dd className="text-fraco">{nota}</dd>
              </div>
            ))}
          </dl>

          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(22rem,100%),1fr))] gap-4">
            <Bloco titulo="Por mês e situação" largo><PorMes meses={d.porMes} /></Bloco>
            <Bloco titulo="Em aberto por tempo de espera (dias)"><Barras itens={d.esperaAbertas} /></Bloco>
            <Bloco titulo="Fechadas por tempo (dias)"><Barras itens={d.tempoFechadas} /></Bloco>
            <Bloco titulo="Por unidade · clique para filtrar" largo>
              <Tabela titulo="Unidade" linhas={d.porUnidade} aoEscolher={(g) => setF({ ...f, unidade: String(g.id) })} />
            </Bloco>
            <Bloco titulo="Por tipo" largo><Tabela titulo="Tipo" linhas={d.porTipo} /></Bloco>
            <Bloco titulo="Principais motivos"><Barras itens={d.motivos} /></Bloco>
            <Bloco titulo="Especialidades e exames mais pedidos"><Barras itens={d.especialidades} /></Bloco>
            <Bloco titulo="Serviços mais citados em reclamações"><Barras itens={d.servicos} /></Bloco>
            <Bloco titulo="Canais de entrada"><Barras itens={d.canais} /></Bloco>
            <Bloco titulo="Sexo"><Barras itens={d.sexo} /></Bloco>
            <Bloco titulo="Identificação"><Barras itens={d.identificacao} /></Bloco>
          </div>
        </>
      )}
    </section>
  )
}
