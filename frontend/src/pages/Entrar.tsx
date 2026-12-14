import { useState, type FormEvent } from 'react'
import { api, type Usuario } from '../api'

export default function Entrar({ aoEntrar }: { aoEntrar: (u: Usuario) => void }) {
  const [erro, setErro] = useState('')

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setErro('')
    const dados = Object.fromEntries(new FormData(e.currentTarget))
    try {
      aoEntrar(await api<Usuario>('/auth/entrar', 'POST', dados))
    } catch (x) {
      setErro((x as Error).message)
    }
  }

  return (
    <form onSubmit={enviar} className="mx-auto mt-24 flex max-w-xs flex-col gap-3 p-4">
      <h1 className="text-xl font-bold">Ouvidoria SUS Americana</h1>
      <label>Login<input name="login" autoComplete="username" required autoFocus /></label>
      <label>Senha<input name="senha" type="password" autoComplete="current-password" required /></label>
      {erro && <p role="alert" className="text-sm text-red-700">{erro}</p>}
      <button className="botao">Entrar</button>
    </form>
  )
}
