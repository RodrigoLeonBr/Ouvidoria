import { useState, type FormEvent } from 'react'
import { api, type Usuario } from '../api'

export default function TrocarSenha({ aoTrocar }: { aoTrocar: (u: Usuario) => void }) {
  const [erro, setErro] = useState('')

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setErro('')
    const { atual, nova, repetida } = Object.fromEntries(new FormData(e.currentTarget))
    if (nova !== repetida) return setErro('As senhas novas não conferem')
    try {
      aoTrocar(await api<Usuario>('/auth/senha', 'POST', { atual, nova }))
    } catch (x) {
      setErro((x as Error).message)
    }
  }

  return (
    <form onSubmit={enviar} className="mx-auto mt-24 flex max-w-xs flex-col gap-3 p-4">
      <h1 className="text-xl font-bold">Crie sua senha</h1>
      <label>Senha atual<input name="atual" type="password" autoComplete="current-password" required autoFocus /></label>
      <label>Senha nova (10 ou mais caracteres)<input name="nova" type="password" autoComplete="new-password" minLength={10} maxLength={72} required /></label>
      <label>Repita a senha nova<input name="repetida" type="password" autoComplete="new-password" required /></label>
      {erro && <p role="alert" className="text-sm text-red-700">{erro}</p>}
      <button className="botao">Salvar</button>
    </form>
  )
}
