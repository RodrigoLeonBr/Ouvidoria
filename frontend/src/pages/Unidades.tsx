import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../api'

type Unidade = { id: number; nome: string; ativa: boolean; apelidos: { id: number; grafia: string }[] }

export default function Unidades() {
  const [lista, setLista] = useState<Unidade[]>([])
  const [erro, setErro] = useState('')

  const carregar = () => api<Unidade[]>('/unidades').then(setLista).catch((x) => setErro(x.message))
  useEffect(() => { carregar() }, [])

  async function executar(acao: () => Promise<unknown>) {
    setErro('')
    try {
      await acao()
      await carregar()
    } catch (x) {
      setErro((x as Error).message)
    }
  }

  function criar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    executar(async () => {
      await api('/unidades', 'POST', Object.fromEntries(new FormData(form)))
      form.reset()
    })
  }

  function renomear(u: Unidade) {
    const nome = window.prompt('Novo nome da unidade', u.nome)
    if (nome) executar(() => api(`/unidades/${u.id}`, 'PATCH', { nome }))
  }

  function apelidar(u: Unidade) {
    const grafia = window.prompt(`Outra grafia de ${u.nome}`)
    if (grafia) executar(() => api(`/unidades/${u.id}/apelidos`, 'POST', { grafia }))
  }

  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-xl font-bold">Unidades</h1>
      <form onSubmit={criar} className="flex items-end gap-2">
        <label className="flex-1">Nome<input name="nome" required minLength={2} /></label>
        <button className="botao">Adicionar</button>
      </form>
      {erro && <p role="alert" className="text-sm text-red-700">{erro}</p>}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr><th>Unidade</th><th>Outras grafias</th><th>Ações</th></tr></thead>
          <tbody>
            {lista.map((u) => (
              <tr key={u.id} className={u.ativa ? '' : 'text-slate-400'}>
                <td>{u.nome}</td>
                <td>
                  <div className="flex flex-wrap gap-1">
                    {u.apelidos.map((a) => (
                      <button
                        key={a.id}
                        className="botao-leve"
                        aria-label={`Remover grafia ${a.grafia}`}
                        onClick={() => executar(() => api(`/unidades/${u.id}/apelidos/${a.id}`, 'DELETE'))}
                      >
                        {a.grafia} ×
                      </button>
                    ))}
                  </div>
                </td>
                <td>
                  <div className="flex flex-wrap gap-2">
                    <button className="botao-leve" onClick={() => renomear(u)}>Renomear</button>
                    <button className="botao-leve" onClick={() => apelidar(u)}>+ Grafia</button>
                    <button className="botao-leve" onClick={() => executar(() => api(`/unidades/${u.id}`, 'PATCH', { ativa: !u.ativa }))}>
                      {u.ativa ? 'Desativar' : 'Ativar'}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
