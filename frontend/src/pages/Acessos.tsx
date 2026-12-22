import { useEffect, useState, type FormEvent } from 'react'
import { api, type Usuario } from '../api'

type Item = { id: number; em: string; acao: 'ver' | 'copiar'; usuario: string; reg: string | null }
const ACOES = { ver: 'Abriu', copiar: 'Copiou texto' }

export default function Acessos() {
  const [pessoas, setPessoas] = useState<Usuario[]>([])
  const [filtro, setFiltro] = useState({ usuario: '', de: '', ate: '' })
  const [pagina, setPagina] = useState(1)
  const [dados, setDados] = useState<{ total: number; itens: Item[] }>()
  const [erro, setErro] = useState('')

  useEffect(() => { api<Usuario[]>('/usuarios').then(setPessoas).catch(() => {}) }, [])
  useEffect(() => {
    setErro('')
    const qs = new URLSearchParams({ ...filtro, pagina: String(pagina) })
    api<{ total: number; itens: Item[] }>(`/acessos?${qs}`).then(setDados).catch((x) => setErro(x.message))
  }, [filtro, pagina])

  function filtrar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.currentTarget)) as typeof filtro
    setPagina(1)
    setFiltro(f)
  }

  const paginas = Math.max(1, Math.ceil((dados?.total ?? 0) / 50))

  return (
    <section className="mx-auto flex max-w-5xl flex-col gap-6">
      <div>
        <h1 className="text-4xl font-bold">Acessos aos registros</h1>
        <p className="text-fraco">Quem abriu ou copiou cada registro e quando. Mostra o REG, nunca o nome do cidadão.</p>
      </div>
      <form onSubmit={filtrar} className="cartao grid grid-cols-[repeat(auto-fit,minmax(min(12rem,100%),1fr))] items-end gap-4">
        <label>Pessoa
          <select name="usuario" defaultValue="">
            <option value="">Todas</option>
            {pessoas.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
          </select>
        </label>
        <label>De<input name="de" type="date" /></label>
        <label>Até<input name="ate" type="date" /></label>
        <button className="botao">Filtrar</button>
      </form>
      {erro && <p role="alert" className="rounded-[10px] bg-aviso p-3 font-bold text-aviso-txt">{erro}</p>}
      {!dados ? <p role="status">Carregando…</p> : dados.total === 0 ? <p role="status" className="cartao">Nenhum acesso nesse período.</p> : (
        <ul className="flex flex-col gap-3">
          {dados.itens.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center gap-x-6 gap-y-1 rounded-[14px] border-2 border-borda bg-papel px-5 py-3">
              <strong className="w-32 tabular-nums">{a.reg ?? 'rascunho'}</strong>
              <span className="min-w-0 flex-[1_1_12rem] break-words">{a.usuario}</span>
              <span>{ACOES[a.acao]}</span>
              <span className="text-fraco tabular-nums">{new Date(a.em).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-center gap-3">
        <button className="botao-leve" disabled={pagina <= 1} onClick={() => setPagina(pagina - 1)}>Anterior</button>
        <span>Página {pagina} de {paginas}</span>
        <button className="botao-leve" disabled={pagina >= paginas} onClick={() => setPagina(pagina + 1)}>Próxima</button>
      </div>
    </section>
  )
}
