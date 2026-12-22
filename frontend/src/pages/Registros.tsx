import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { api, CLASSIFICACOES, STATUS, type Resumo } from '../api'
import CartaoRegistro from '../components/CartaoRegistro'

const POR_PAGINA = 50
export default function Registros() {
  // Filtros ficam só na memória: nome de cidadão não vai para o endereço nem para o histórico do navegador.
  const [filtro, setFiltro] = useState<Record<string, string>>({})
  const [pagina, setPagina] = useState(1)
  const [dados, setDados] = useState<{ total: number; itens: Resumo[] }>()
  const [unidades, setUnidades] = useState<{ id: number; nome: string }[]>([])
  const [erro, setErro] = useState('')

  useEffect(() => { api<{ id: number; nome: string }[]>('/unidades').then(setUnidades).catch(() => {}) }, [])
  useEffect(() => {
    const qs = new URLSearchParams({ ...filtro, pagina: String(pagina) })
    api<{ total: number; itens: Resumo[] }>(`/manifestacoes?${qs}`)
      .then((d) => { setDados(d); setErro('') })
      .catch((x) => setErro(x.message))
  }, [filtro, pagina])

  function filtrar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const campos = [...new FormData(e.currentTarget)].filter(([, v]) => v !== '')
    setPagina(1)
    setFiltro(Object.fromEntries(campos) as Record<string, string>)
  }

  const filtrado = Object.keys(filtro).length > 0
  const extras = Object.keys(filtro).filter((k) => k !== 'q').length
  const paginas = Math.ceil((dados?.total ?? 0) / POR_PAGINA)

  return (
    <section className="mx-auto flex max-w-5xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-4xl font-bold">Registros</h1>
        <Link className="botao" to="/registros/novo">Novo registro</Link>
      </div>

      <form
        onSubmit={filtrar}
        onReset={() => { setPagina(1); setFiltro({}) }}
        className="cartao"
      >
        <div className="flex flex-wrap items-end gap-3">
          <label className="min-w-0 flex-[1_1_16rem]">REG, protocolo ou nome<input name="q" type="search" autoComplete="off" /></label>
          <button className="botao">Procurar</button>
          {filtrado && <button type="reset" className="botao-leve min-h-[3.4375rem]">Limpar</button>}
        </div>
        <details>
          <summary className="min-h-[2.75rem] cursor-pointer content-center font-bold text-forte">
            Mais filtros{extras > 0 && ` (${extras} em uso)`}
          </summary>
          <div className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(13rem,1fr))] gap-4">
            <label>Status
              <select name="status">
                <option value="">Todos</option>
                {Object.entries(STATUS).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
              </select>
            </label>
            <label>Unidade
              <select name="unidade">
                <option value="">Todas</option>
                {unidades.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
              </select>
            </label>
            <label>Classificação
              <select name="classificacao">
                <option value="">Todas</option>
                {CLASSIFICACOES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
            <label>De<input name="de" type="date" /></label>
            <label>Até<input name="ate" type="date" /></label>
          </div>
        </details>
      </form>

      {erro && <p role="alert" className="rounded-[10px] bg-aviso p-3 font-bold text-aviso-txt">{erro}</p>}
      {!dados ? (!erro && <p role="status">Carregando…</p>) : (
        <div className="flex flex-col gap-3">
          <p role="status" className="text-fraco">
            {dados.total === 0
              ? (filtrado ? 'Nenhum registro encontrado. Confira o que digitou ou use Limpar.' : 'Ainda não há registros. Comece por Novo registro.')
              : `${dados.total} ${dados.total === 1 ? 'registro' : 'registros'}`}
          </p>
          <ul className="flex flex-col gap-3">
            {dados.itens.map((m) => <CartaoRegistro key={m.id} m={m} />)}
          </ul>
        </div>
      )}

      {paginas > 1 && (
        <nav aria-label="Páginas" className="flex flex-wrap items-center gap-3">
          <button className="botao-leve" disabled={pagina === 1} onClick={() => setPagina(pagina - 1)}>Anterior</button>
          <span>Página {pagina} de {paginas}</span>
          <button className="botao-leve" disabled={pagina >= paginas} onClick={() => setPagina(pagina + 1)}>Próxima</button>
        </nav>
      )}
    </section>
  )
}
