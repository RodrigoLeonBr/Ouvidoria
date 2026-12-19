import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, br, CLASSIFICACOES, STATUS, type Manifestacao } from '../api'
import AvisoSair from '../components/AvisoSair'
import BotaoCopiar from '../components/BotaoCopiar'
import Encaminhamentos from '../components/Encaminhamentos'
import { semNome } from '../copiar'

type Campo = { nome: string; rotulo: string; tipo?: 'date' | 'area' | 'escolha' | 'sugestao'; opcoes?: string[] }

const CAMPOS: Campo[] = [
  { nome: 'protocolo', rotulo: 'Protocolo' },
  { nome: 'dataRegistro', rotulo: 'Data do registro', tipo: 'date' },
  { nome: 'classificacao', rotulo: 'Classificação', tipo: 'escolha', opcoes: CLASSIFICACOES },
  { nome: 'identificacao', rotulo: 'Identificação', tipo: 'escolha', opcoes: ['Identificado', 'Anônimo', 'Sigilo'] },
  { nome: 'meio', rotulo: 'Meio', tipo: 'escolha', opcoes: ['Telefônico', 'Presencial', 'E-mail', 'DOGES', 'Ouvidoria PMA', '0800', 'OuvidorSES', '1Doc', 'Carta'] },
  { nome: 'sexo', rotulo: 'Sexo', tipo: 'escolha', opcoes: ['Feminino', 'Masculino', 'Não informado'] },
  { nome: 'nome', rotulo: 'Nome do cidadão' },
  { nome: 'endereco', rotulo: 'Endereço' },
  { nome: 'bairro', rotulo: 'Bairro' },
  { nome: 'cep', rotulo: 'CEP' },
  { nome: 'email', rotulo: 'E-mail' },
  { nome: 'telefone', rotulo: 'Telefone' },
  { nome: 'celular', rotulo: 'Celular' },
  { nome: 'unidadeCitada', rotulo: 'Unidade citada', tipo: 'sugestao' },
  { nome: 'especialidade', rotulo: 'Especialidade', tipo: 'sugestao' },
  { nome: 'motivo', rotulo: 'Motivo', tipo: 'sugestao' },
  { nome: 'medicamento', rotulo: 'Medicamento', tipo: 'sugestao' },
  { nome: 'assunto', rotulo: 'Assunto' },
  { nome: 'relato', rotulo: 'Relato', tipo: 'area' },
]
const OCULTOS = ['nome', 'endereco', 'bairro', 'cep', 'email', 'telefone', 'celular']

export default function Registro() {
  const { id } = useParams()
  const irPara = useNavigate()
  const form = useRef<HTMLFormElement>(null)
  const liberado = useRef(false)
  const [m, setM] = useState<Manifestacao | null>(null)
  const [textos, setTextos] = useState<{ completo: string; carta: string | null }>({ completo: '', carta: null })
  const [sugestoes, setSugestoes] = useState<Record<string, string[]>>({})
  const [identificacao, setIdentificacao] = useState('')
  const [sujo, setSujo] = useState(false)
  const [erro, setErro] = useState('')

  function receber(novo: Manifestacao | null) {
    liberado.current = false
    setM(novo)
    setIdentificacao(String(novo?.identificacao ?? ''))
    setSujo(false)
    setErro('')
  }

  useEffect(() => { api<Record<string, string[]>>('/manifestacoes/sugestoes').then(setSugestoes).catch(() => {}) }, [])
  useEffect(() => {
    receber(null)
    if (id) api<Manifestacao>(`/manifestacoes/${id}`).then(receber).catch((x) => setErro(x.message))
  }, [id])
  useEffect(() => {
    if (m) api<typeof textos>(`/manifestacoes/${m.id}/textos`).then(setTextos).catch(() => {})
  }, [m?.id, m?.versao])

  async function executar(acao: () => Promise<Manifestacao>) {
    try {
      receber(await acao())
    } catch (x) {
      setErro((x as Error).message)
    }
  }

  function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const dados = Object.fromEntries(new FormData(e.currentTarget))
    executar(async () => {
      if (m) return api<Manifestacao>(`/manifestacoes/${m.id}`, 'PUT', { ...dados, versao: m.versao })
      const novo = await api<Manifestacao>('/manifestacoes', 'POST', dados)
      liberado.current = true
      irPara(`/registros/${novo.id}`, { replace: true })
      return novo
    })
  }

  const acao = (nome: string) => m && executar(() => api<Manifestacao>(`/manifestacoes/${m.id}/${nome}`, 'POST', { versao: m.versao }))

  async function excluir() {
    if (!m || !window.confirm('Excluir este rascunho? Não há como desfazer.')) return
    try {
      await api(`/manifestacoes/${m.id}?versao=${m.versao}`, 'DELETE')
      liberado.current = true
      irPara('/registros')
    } catch (x) {
      setErro((x as Error).message)
    }
  }

  const digitado = (nome: string) => (form.current?.elements.namedItem(nome) as HTMLInputElement | null)?.value ?? ''
  const semIdentificacao = identificacao === 'Anônimo' || identificacao === 'Sigilo'

  const limpar = (texto: string) => semNome(texto, identificacao, digitado('nome'))

  function usarCarta() {
    const campo = form.current?.elements.namedItem('respostaFinal') as HTMLTextAreaElement | null
    if (!campo || !textos.carta) return
    if (campo.value && !window.confirm('Substituir o texto atual pela carta gerada?')) return
    campo.value = textos.carta
    setSujo(true)
  }

  if (id && !m) return <p role="status">{erro || 'Carregando…'}</p>

  const registrado = !!m && m.status !== 'rascunho'

  return (
    <section className="flex flex-col gap-4" data-guardar>
      <AvisoSair liberado={liberado} />
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <Link to="/registros" className="underline">← Lista</Link>
        <h1 className="text-4xl font-bold">{m?.reg ? `REG ${m.reg}` : 'Rascunho'}</h1>
        {m && <span className="rounded-full bg-suave px-3 py-1 font-bold text-suave-txt">{STATUS[m.status]}</span>}
        <span className="ml-auto flex flex-wrap gap-2">
          {m && <BotaoCopiar rotulo="Copiar tudo" obter={() => textos.completo} />}
          {m?.status === 'rascunho' && <button type="button" className="botao" disabled={sujo} onClick={() => acao('registrar')}>Registrar (gerar REG)</button>}
          {m?.status === 'rascunho' && <button type="button" className="botao-leve" onClick={excluir}>Excluir</button>}
          {m?.status === 'encaminhado' && <button type="button" className="botao-leve" disabled={sujo} onClick={() => acao('analise')}>Em análise</button>}
          {registrado && m.status !== 'concluido' && <button type="button" className="botao-leve" disabled={sujo} onClick={() => acao('concluir')}>Concluir</button>}
          {m?.status === 'concluido' && <button type="button" className="botao-leve" disabled={sujo} onClick={() => acao('reabrir')}>Reabrir</button>}
        </span>
      </div>
      {erro && <p role="alert" className="font-bold print:hidden">{erro}</p>}
      {sujo && <p role="status" className="rounded-[10px] bg-aviso p-3 font-bold text-aviso-txt print:hidden">Há alterações não salvas. Salve antes das outras ações.</p>}
      {semIdentificacao && (
        <p className="rounded-[10px] bg-aviso p-3 text-aviso-txt print:hidden">
          {identificacao}: não envie dados de identificação. Revise relato e respostas antes de copiar.
        </p>
      )}

      <form
        ref={form}
        key={m ? `${m.id}-${m.versao}` : 'novo'}
        onSubmit={salvar}
        onChange={(e) => {
          setSujo(true)
          const alvo = e.target as unknown as HTMLInputElement
          if (alvo.name === 'identificacao') setIdentificacao(alvo.value)
        }}
        className="grid gap-3 sm:grid-cols-2 print:hidden"
      >
        {CAMPOS.map((c) => {
          const valor = String(m?.[c.nome] ?? '')
          const copiavel = !(semIdentificacao && OCULTOS.includes(c.nome))
          return (
            <div key={c.nome} className={`flex items-end gap-1 ${c.tipo === 'area' ? 'sm:col-span-2' : ''}`}>
              <label className="flex-1">
                {c.rotulo}
                {c.tipo === 'area' ? (
                  <textarea name={c.nome} rows={8} defaultValue={valor} />
                ) : c.tipo === 'escolha' ? (
                  <select name={c.nome} defaultValue={valor}>
                    <option value="" />
                    {[...new Set([...(c.opcoes ?? []), ...(valor ? [valor] : [])])].map((o) => <option key={o}>{o}</option>)}
                  </select>
                ) : (
                  <input name={c.nome} type={c.tipo === 'date' ? 'date' : 'text'} defaultValue={valor} list={c.tipo === 'sugestao' ? `lista-${c.nome}` : undefined} autoComplete="off" />
                )}
              </label>
              {c.tipo === 'sugestao' && (
                <datalist id={`lista-${c.nome}`}>{sugestoes[c.nome]?.map((v) => <option key={v} value={v} />)}</datalist>
              )}
              {copiavel && <BotaoCopiar de={c.rotulo} obter={() => (c.tipo === 'date' ? br(digitado(c.nome)) : limpar(digitado(c.nome)))} />}
            </div>
          )
        })}

        <div className="flex flex-col gap-2 sm:col-span-2">
          <label>Resposta para o OuvidorSUS<textarea name="respostaFinal" rows={12} defaultValue={String(m?.respostaFinal ?? '')} /></label>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="botao-leve" disabled={!textos.carta} onClick={usarCarta}>Gerar carta</button>
            <BotaoCopiar de="resposta final" obter={() => limpar(digitado('respostaFinal'))} />
            <button type="button" className="botao-leve" disabled={sujo || !m?.respostaFinal} onClick={() => window.print()}>Imprimir carta</button>
          </div>
        </div>
        <button className="botao sm:col-span-2">{m ? 'Salvar alterações' : 'Salvar rascunho'}</button>
      </form>

      <pre className="hidden whitespace-pre-wrap font-serif text-base print:block">{String(m?.respostaFinal ?? '')}</pre>

      {registrado && <Encaminhamentos m={m} bloqueado={sujo} limpar={limpar} executar={executar} />}

      {m && m.historico.length > 0 && (
        <details className="print:hidden">
          <summary className="cursor-pointer font-bold">Histórico</summary>
          <ul className="mt-2 flex flex-col gap-1">
            {m.historico.map((h) => (
              <li key={h.id} className="break-words">
                {new Date(h.quando).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })} · {h.usuario.nome} · <strong>{h.campo}</strong>: {h.antes ?? '(vazio)'} → {h.depois ?? '(vazio)'}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}
