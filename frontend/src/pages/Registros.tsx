import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { api, br, CLASSIFICACOES, STATUS, type Resumo } from '../api'

export default function Registros() {
  // Filtros ficam só na memória: nome de cidadão não vai para o endereço nem para o histórico do navegador.
  const [filtro, setFiltro] = useState<Record<string, string>>({})
  const [pagina, setPagina] = useState(1)
  const [dados, setDados] = useState<{ total: number; itens: Resumo[] }>({ total: 0, itens: [] })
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

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <h1 className="text-xl font-bold">Registros</h1>
        <Link className="botao ml-auto" to="/registros/novo">Novo registro</Link>
      </div>
      <form onSubmit={filtrar} className="grid items-end gap-2 sm:grid-cols-4">
        <label>REG, protocolo ou nome<input name="q" /></label>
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
        <button className="botao">Filtrar</button>
      </form>
      {erro && <p role="alert" className="text-sm text-red-700">{erro}</p>}
      <p className="text-sm">{dados.total} registro(s)</p>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr><th>REG</th><th>Data</th><th>Status</th><th>Classificação</th><th>Cidadão</th><th>Unidades</th></tr></thead>
          <tbody>
            {dados.itens.map((m) => (
              <tr key={m.id}>
                <td><Link className="font-semibold text-blue-700 underline" to={`/registros/${m.id}`}>{m.reg ?? 'rascunho'}</Link></td>
                <td>{br(m.dataRegistro)}</td>
                <td>{STATUS[m.status]}</td>
                <td>{m.classificacao}</td>
                <td>{m.identificacao === 'Anônimo' || m.identificacao === 'Sigilo' ? m.identificacao : m.nome}</td>
                <td>{m.encaminhamentos.map((e) => e.unidade.nome).join(', ')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex gap-2">
        <button className="botao-leve" disabled={pagina === 1} onClick={() => setPagina(pagina - 1)}>Anterior</button>
        <button className="botao-leve" disabled={pagina * 50 >= dados.total} onClick={() => setPagina(pagina + 1)}>Próxima</button>
      </div>
    </section>
  )
}
