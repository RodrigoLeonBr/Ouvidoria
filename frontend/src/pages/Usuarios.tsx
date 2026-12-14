import { useEffect, useState, type FormEvent } from 'react'
import { api, type Usuario } from '../api'

type ComSenha = Usuario & { senhaTemporaria: string }

export default function Usuarios({ eu }: { eu: Usuario }) {
  const [lista, setLista] = useState<Usuario[]>([])
  const [aviso, setAviso] = useState('')
  const [erro, setErro] = useState('')

  const carregar = () => api<Usuario[]>('/usuarios').then(setLista).catch((x) => setErro(x.message))
  useEffect(() => { carregar() }, [])

  async function executar(acao: () => Promise<unknown>) {
    setErro('')
    setAviso('')
    try {
      await acao()
      await carregar()
    } catch (x) {
      setErro((x as Error).message)
    }
  }

  const mostrarSenha = (u: ComSenha) =>
    setAviso(`Senha temporária de ${u.login}: ${u.senhaTemporaria} (aparece só agora)`)

  function criar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    executar(async () => {
      mostrarSenha(await api<ComSenha>('/usuarios', 'POST', Object.fromEntries(new FormData(form))))
      form.reset()
    })
  }

  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-xl font-bold">Usuários</h1>
      <form onSubmit={criar} className="grid items-end gap-2 sm:grid-cols-4">
        <label>Nome<input name="nome" required minLength={3} /></label>
        <label>Login<input name="login" required minLength={3} autoComplete="off" /></label>
        <label>Perfil
          <select name="perfil" defaultValue="ouvidor">
            <option value="ouvidor">Ouvidor</option>
            <option value="administrador">Administrador</option>
          </select>
        </label>
        <button className="botao">Criar</button>
      </form>
      {aviso && <p role="status" className="rounded bg-amber-100 p-3 text-sm select-all">{aviso}</p>}
      {erro && <p role="alert" className="text-sm text-red-700">{erro}</p>}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr><th>Nome</th><th>Login</th><th>Perfil</th><th>Ações</th></tr></thead>
          <tbody>
            {lista.map((u) => (
              <tr key={u.id} className={u.ativo ? '' : 'text-slate-400'}>
                <td>{u.nome}</td>
                <td>{u.login}</td>
                <td>{u.perfil}</td>
                <td>
                  <div className="flex flex-wrap gap-2">
                    <button
                      className="botao-leve"
                      onClick={() => executar(async () => mostrarSenha(await api<ComSenha>(`/usuarios/${u.id}/redefinir-senha`, 'POST')))}
                    >
                      Redefinir senha
                    </button>
                    {u.id !== eu.id && (
                      <button className="botao-leve" onClick={() => executar(() => api(`/usuarios/${u.id}`, 'PATCH', { ativo: !u.ativo }))}>
                        {u.ativo ? 'Desativar' : 'Ativar'}
                      </button>
                    )}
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
