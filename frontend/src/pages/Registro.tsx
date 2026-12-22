import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, br, CLASSIFICACOES, STATUS, type Manifestacao } from '../api'
import AvisoSair from '../components/AvisoSair'
import BotaoCopiar from '../components/BotaoCopiar'
import Encaminhamentos from '../components/Encaminhamentos'
import { semNome } from '../copiar'

type Campo = { nome: string; rotulo: string; tipo?: 'date' | 'escolha' | 'sugestao'; opcoes?: string[]; largura?: string }

// Larguras numa grade de 6 colunas, medida pela largura do bloco (não da janela).
const MEIA = 'col-span-6 @lg:col-span-3'
const TERCO = 'col-span-6 @lg:col-span-3 @3xl:col-span-2'
const INTEIRA = 'col-span-6'

const BLOCOS: { titulo: string; campos: Campo[] }[] = [
  {
    titulo: 'Cidadão',
    campos: [
      { nome: 'identificacao', rotulo: 'Identificação', tipo: 'escolha', opcoes: ['Identificado', 'Anônimo', 'Sigilo'], largura: TERCO },
      { nome: 'nome', rotulo: 'Nome do cidadão', largura: 'col-span-6 @3xl:col-span-4' },
      { nome: 'telefone', rotulo: 'Telefone', largura: TERCO },
      { nome: 'celular', rotulo: 'Celular', largura: TERCO },
      { nome: 'sexo', rotulo: 'Sexo', tipo: 'escolha', opcoes: ['Feminino', 'Masculino', 'Não informado'], largura: TERCO },
      { nome: 'email', rotulo: 'E-mail', largura: INTEIRA },
      { nome: 'endereco', rotulo: 'Endereço', largura: INTEIRA },
      { nome: 'bairro', rotulo: 'Bairro', largura: 'col-span-6 @lg:col-span-4' },
      { nome: 'cep', rotulo: 'CEP', largura: 'col-span-6 @lg:col-span-2' },
    ],
  },
  {
    titulo: 'Assunto',
    campos: [
      { nome: 'classificacao', rotulo: 'Classificação', tipo: 'escolha', opcoes: CLASSIFICACOES, largura: TERCO },
      { nome: 'meio', rotulo: 'Como chegou', tipo: 'escolha', opcoes: ['Telefônico', 'Presencial', 'E-mail', 'DOGES', 'Ouvidoria PMA', '0800', 'OuvidorSES', '1Doc', 'Carta'], largura: TERCO },
      { nome: 'dataRegistro', rotulo: 'Data do registro', tipo: 'date', largura: TERCO },
      { nome: 'assunto', rotulo: 'Assunto', largura: 'col-span-6 @3xl:col-span-4' },
      { nome: 'protocolo', rotulo: 'Protocolo', largura: TERCO },
      { nome: 'unidadeCitada', rotulo: 'Unidade citada', tipo: 'escolha', largura: MEIA },
      { nome: 'especialidade', rotulo: 'Especialidade', tipo: 'sugestao', largura: MEIA },
      { nome: 'motivo', rotulo: 'Motivo', tipo: 'sugestao', largura: MEIA },
      { nome: 'medicamento', rotulo: 'Medicamento', tipo: 'sugestao', largura: MEIA },
    ],
  },
]
const OCULTOS = ['nome', 'endereco', 'bairro', 'cep', 'email', 'telefone', 'celular']
// Copiar fica colado ao campo, para não competir com ele.
const COLADO = 'shrink-0 cursor-pointer rounded-r-[10px] border-2 border-l-0 border-borda bg-neutro px-3 font-bold text-forte'

export default function Registro() {
  const { id } = useParams()
  const irPara = useNavigate()
  const form = useRef<HTMLFormElement>(null)
  const liberado = useRef(false)
  const [m, setM] = useState<Manifestacao | null>(null)
  // avisa o servidor que a pessoa copiou dado da ficha (trilha de acesso)
  const copiou = () => { if (m) api(`/manifestacoes/${m.id}/copiou`, 'POST').catch(() => {}) }
  const [textos, setTextos] = useState<{ completo: string; carta: string | null }>({ completo: '', carta: null })
  const [sugestoes, setSugestoes] = useState<Record<string, string[]>>({})
  const [identificacao, setIdentificacao] = useState('')
  const [unidades, setUnidades] = useState<string[]>([])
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
    api<{ nome: string; ativa: boolean }[]>('/unidades')
      .then((l) => setUnidades(l.filter((u) => u.ativa).map((u) => u.nome)))
      .catch(() => {})
  }, [])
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

  function campo(c: Campo) {
    const valor = String(m?.[c.nome] ?? '')
    const copiavel = !(semIdentificacao && OCULTOS.includes(c.nome))
    const idCampo = `campo-${c.nome}`
    // as unidades vêm do cadastro; grafia antiga já gravada continua como opção
    const opcoes = c.nome === 'unidadeCitada' ? unidades : c.opcoes ?? []
    return (
      <div key={c.nome} className={`flex min-w-0 flex-col gap-1 ${c.largura}`}>
        <label htmlFor={idCampo}>{c.rotulo}</label>
        <div className="flex [&>:is(input,select)]:min-w-0 [&>:is(input,select):not(:last-child)]:rounded-r-none">
          {/* a chave refaz a lista quando as unidades chegam depois do registro */}
          {c.tipo === 'escolha' ? (
            <select key={opcoes.length} id={idCampo} name={c.nome} defaultValue={valor}>
              <option value="" />
              {[...new Set([...opcoes, ...(valor ? [valor] : [])])].map((o) => <option key={o}>{o}</option>)}
            </select>
          ) : (
            <input id={idCampo} name={c.nome} type={c.tipo === 'date' ? 'date' : 'text'} defaultValue={valor} list={c.tipo === 'sugestao' ? `lista-${c.nome}` : undefined} autoComplete="off" />
          )}
          {copiavel && <BotaoCopiar aoCopiar={copiou} className={COLADO} de={c.rotulo} obter={() => (c.tipo === 'date' ? br(digitado(c.nome)) : limpar(digitado(c.nome)))} />}
        </div>
        {c.tipo === 'sugestao' && (
          <datalist id={`lista-${c.nome}`}>{sugestoes[c.nome]?.map((v) => <option key={v} value={v} />)}</datalist>
        )}
      </div>
    )
  }

  return (
    <section className="mx-auto flex max-w-5xl flex-col gap-6" data-guardar>
      <AvisoSair liberado={liberado} />
      <header className="flex flex-col gap-2 print:hidden">
        <Link to="/registros" className="self-start font-bold underline underline-offset-4">← Voltar aos registros</Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-4xl font-bold">{m?.reg ? `REG ${m.reg}` : m ? 'Rascunho' : 'Novo registro'}</h1>
          {registrado && <span className="rounded-full bg-suave px-4 py-1 font-bold text-suave-txt">{STATUS[m.status]}</span>}
          <span className="ml-auto flex flex-wrap gap-3">
            {m?.status === 'rascunho' && <button type="button" className="botao-leve" onClick={excluir}>Excluir rascunho</button>}
            {m?.status === 'encaminhado' && <button type="button" className="botao-leve" disabled={sujo} onClick={() => acao('analise')}>Em análise</button>}
            {registrado && m.status !== 'concluido' && <button type="button" className="botao-leve" disabled={sujo} onClick={() => acao('concluir')}>Concluir</button>}
            {m?.status === 'concluido' && <button type="button" className="botao-leve" disabled={sujo} onClick={() => acao('reabrir')}>Reabrir</button>}
            {m && <BotaoCopiar aoCopiar={copiou} rotulo="Copiar tudo" obter={() => textos.completo} />}
            {m?.status === 'rascunho' && <button type="button" className="botao" disabled={sujo} onClick={() => acao('registrar')}>Registrar (gerar REG)</button>}
            {!m && <button form="registro" className="botao">Salvar rascunho</button>}
          </span>
        </div>
        {!registrado && <p className="text-fraco">Para gerar o número REG: preencha Identificação, Classificação e Como chegou, salve o rascunho e clique em Registrar.</p>}
      </header>
      {erro && <p role="alert" className="rounded-[10px] bg-aviso p-3 font-bold text-aviso-txt print:hidden">{erro}</p>}
      {m && sujo && <p role="status" className="rounded-[10px] bg-aviso p-3 font-bold text-aviso-txt print:hidden">Há alterações não salvas. Salve antes das outras ações.</p>}

      <form
        id="registro"
        ref={form}
        key={m ? `${m.id}-${m.versao}` : 'novo'}
        onSubmit={salvar}
        onChange={(e) => {
          setSujo(true)
          const alvo = e.target as unknown as HTMLInputElement
          if (alvo.name === 'identificacao') setIdentificacao(alvo.value)
        }}
        className="flex flex-col gap-6 print:hidden"
      >
        {BLOCOS.map((b) => (
          <div key={b.titulo} className="cartao @container">
            <h2 className="text-[1.625rem] font-bold">{b.titulo}</h2>
            {b.titulo === 'Cidadão' && semIdentificacao && (
              <p className="rounded-[10px] bg-aviso p-3 text-aviso-txt">
                {identificacao}: não envie dados de identificação. Revise relato e respostas antes de copiar.
              </p>
            )}
            <div className="grid grid-cols-6 items-end gap-y-4 @lg:gap-x-4">{b.campos.map(campo)}</div>
          </div>
        ))}

        <div className="cartao">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[1.625rem] font-bold"><label htmlFor="campo-relato">Relato</label></h2>
            <BotaoCopiar aoCopiar={copiou} de="Relato" obter={() => limpar(digitado('relato'))} />
          </div>
          <textarea id="campo-relato" name="relato" rows={8} defaultValue={String(m?.relato ?? '')} />
          <button className="botao self-start">{m ? 'Salvar alterações' : 'Salvar rascunho'}</button>
        </div>

        {/* fechada no cadastro: a resposta vem depois; os campos continuam no formulário */}
        <details className="rounded-[14px] border-2 border-borda bg-papel p-6" open={registrado || !!m?.respostaFinal}>
          <summary className="cursor-pointer text-[1.625rem] font-bold">Resposta para o OuvidorSUS</summary>
          <div className="mt-4 flex flex-col gap-3">
            <textarea aria-label="Resposta para o OuvidorSUS" name="respostaFinal" rows={10} defaultValue={String(m?.respostaFinal ?? '')} />
            <div className="flex flex-wrap gap-3">
              <button type="button" className="botao-leve" disabled={!textos.carta} onClick={usarCarta}>Gerar carta</button>
              <BotaoCopiar aoCopiar={copiou} de="resposta final" obter={() => limpar(digitado('respostaFinal'))} />
              <button type="button" className="botao-leve" disabled={sujo || !m?.respostaFinal} onClick={() => window.print()}>Imprimir carta</button>
              <button className="botao">{m ? 'Salvar alterações' : 'Salvar rascunho'}</button>
            </div>
          </div>
        </details>
      </form>

      <pre className="hidden whitespace-pre-wrap font-serif text-base print:block">{String(m?.respostaFinal ?? '')}</pre>

      {registrado && <Encaminhamentos m={m} bloqueado={sujo} limpar={limpar} executar={executar} />}

      {m && m.historico.length > 0 && (
        <details className="rounded-[14px] border-2 border-borda bg-papel p-6 print:hidden">
          <summary className="cursor-pointer text-[1.625rem] font-bold">Histórico</summary>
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
