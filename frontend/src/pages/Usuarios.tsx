import { useEffect, useState, type FormEvent } from 'react'
import { api, type Usuario } from '../api'

type ComSenha = Usuario & { senhaTemporaria: string }

const PERFIS = { ouvidor: 'Ouvidor', administrador: 'Administrador' }
const iniciais = (nome: string) => {
  const partes = nome.trim().split(/\s+/)
  return (partes[0][0] + (partes.length > 1 ? partes[partes.length - 1][0] : '')).toUpperCase()
}

const TERMO: Record<string, string> = {
  'em dia': 'Termo em dia', nunca: 'Termo não aceito', 'versão antiga': 'Termo desatualizado', vencido: 'Termo vencido',
}

export default function Usuarios({ eu }: { eu: Usuario }) {
  const [lista, setLista] = useState<Usuario[]>([])
  const [senha, setSenha] = useState<ComSenha>()
  const [erro, setErro] = useState('')

  const carregar = () => api<Usuario[]>('/usuarios').then(setLista).catch((x) => setErro(x.message))
  useEffect(() => { carregar() }, [])

  async function executar(acao: () => Promise<unknown>) {
    setErro('')
    setSenha(undefined)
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
      setSenha(await api<ComSenha>('/usuarios', 'POST', Object.fromEntries(new FormData(form))))
      form.reset()
    })
  }

  function redefinir(u: Usuario) {
    if (!window.confirm(`Criar outra senha para ${u.nome}? A senha atual deixa de funcionar.`)) return
    executar(async () => setSenha(await api<ComSenha>(`/usuarios/${u.id}/redefinir-senha`, 'POST')))
  }

  const ativos = lista.filter((u) => u.ativo).length

  return (
    <section className="mx-auto flex max-w-5xl flex-col gap-6">
      <div>
        <h1 className="text-4xl font-bold">Usuários</h1>
        <p className="text-fraco">{ativos} de {lista.length} podem entrar no sistema.</p>
      </div>

      <form onSubmit={criar} className="cartao">
        <h2 className="text-[1.625rem] font-bold">Novo usuário</h2>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(14rem,100%),1fr))] items-end gap-4">
          <label>Nome<input name="nome" required minLength={3} autoComplete="off" /></label>
          <label>Login<input name="login" required minLength={3} autoComplete="off" /></label>
          <label>Perfil
            <select name="perfil" defaultValue="ouvidor">
              {Object.entries(PERFIS).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
            </select>
          </label>
          <button className="botao">Criar usuário</button>
        </div>
      </form>

      {senha && (
        <p role="status" className="rounded-[14px] bg-aviso px-6 py-4 text-aviso-txt">
          Senha temporária de <strong>{senha.login}</strong>: <strong className="select-all text-2xl break-all">{senha.senhaTemporaria}</strong>
          <br />Anote agora: ela aparece só esta vez.
        </p>
      )}
      {erro && <p role="alert" className="rounded-[10px] bg-aviso p-3 font-bold text-aviso-txt">{erro}</p>}

      <ul className="flex flex-col gap-3">
        {lista.map((u) => (
          <li key={u.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-[14px] border-2 border-borda bg-papel px-5 py-4">
            <span aria-hidden="true" className="flex size-12 shrink-0 items-center justify-center rounded-full bg-suave font-bold text-suave-txt">{iniciais(u.nome)}</span>
            <div className="min-w-0 flex-[1_1_14rem] break-words">
              <strong className="block">{u.nome}{u.id === eu.id && ' (você)'}</strong>
              <span className="text-fraco">{u.login} · {PERFIS[u.perfil]}</span>
            </div>
            <span className={`rounded-full px-4 py-1 font-bold ${u.ativo ? 'bg-suave text-suave-txt' : 'bg-neutro text-texto'}`}>{u.ativo ? 'Ativo' : 'Inativo'}</span>
            {u.termo && (
              <>
              <span
                title={u.termo.aceitoEm ? `Último aceite: ${new Date(u.termo.aceitoEm).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })} (versão ${u.termo.versao})` : 'Nunca aceitou'}
                className={`rounded-full px-4 py-1 font-bold ${u.termo.situacao === 'em dia' ? 'bg-suave text-suave-txt' : 'bg-aviso text-aviso-txt'}`}
              >
                {TERMO[u.termo.situacao]}
              </span>
              {u.termo.aceitoEm && <span className="text-fraco">aceito em {new Date(u.termo.aceitoEm).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })}</span>}
              </>
            )}
            <div className="ml-auto flex flex-wrap gap-2">
              <button className="botao-leve" onClick={() => redefinir(u)}>Redefinir senha</button>
              {u.id !== eu.id && (
                <button className="botao-leve" onClick={() => executar(() => api(`/usuarios/${u.id}`, 'PATCH', { ativo: !u.ativo }))}>
                  {u.ativo ? 'Desativar' : 'Ativar'}
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
