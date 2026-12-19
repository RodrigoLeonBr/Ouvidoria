import { useState, type FormEvent } from 'react'
import { api, type Usuario } from '../api'

export default function TrocarSenha({ aoTrocar, voluntaria }: { aoTrocar: (u: Usuario) => void; voluntaria?: boolean }) {
  const [feito, setFeito] = useState(false)
  const [erro, setErro] = useState('')

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setErro('')
    setFeito(false)
    const form = e.currentTarget
    const { atual, nova, repetida } = Object.fromEntries(new FormData(e.currentTarget))
    if (nova !== repetida) return setErro('As senhas novas não conferem')
    try {
      aoTrocar(await api<Usuario>('/auth/senha', 'POST', { atual, nova }))
      form.reset()
      setFeito(true)
    } catch (x) {
      setErro((x as Error).message)
    }
  }

  return (
    <form onSubmit={enviar} className={`mx-auto flex max-w-sm flex-col gap-3 ${voluntaria ? '' : 'mt-24 p-4'}`}>
      <h1 className="text-4xl font-bold">{voluntaria ? 'Trocar senha' : 'Crie sua senha'}</h1>
      <label>Senha atual<input name="atual" type="password" autoComplete="current-password" required autoFocus /></label>
      <label>Senha nova (10 ou mais caracteres)<input name="nova" type="password" autoComplete="new-password" minLength={10} maxLength={72} required /></label>
      <label>Repita a senha nova<input name="repetida" type="password" autoComplete="new-password" required /></label>
      {erro && <p role="alert" className="font-bold">{erro}</p>}
      <button className="botao">Salvar</button>
      {feito && <p role="status" className="font-bold">✔ Senha trocada</p>}
    </form>
  )
}
