import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../api'

type Unidade = { id: number; nome: string; ativa: boolean; apelidos: { id: number; grafia: string }[] }
type Edicao = { id: number; campo: 'nome' | 'grafia' }

const semAcento = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export default function Unidades() {
  const [lista, setLista] = useState<Unidade[]>([])
  const [busca, setBusca] = useState('')
  const [edicao, setEdicao] = useState<Edicao>()
  const [erro, setErro] = useState('')

  const carregar = () => api<Unidade[]>('/unidades').then(setLista).catch((x) => setErro(x.message))
  useEffect(() => { carregar() }, [])

  async function executar(acao: () => Promise<unknown>) {
    setErro('')
    try {
      await acao()
      await carregar()
      return true
    } catch (x) {
      setErro((x as Error).message)
      return false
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

  async function gravar(e: FormEvent<HTMLFormElement>, u: Unidade, campo: Edicao['campo']) {
    e.preventDefault()
    const texto = String(new FormData(e.currentTarget).get('texto'))
    const ok = await executar(() => (campo === 'nome'
      ? api(`/unidades/${u.id}`, 'PATCH', { nome: texto })
      : api(`/unidades/${u.id}/apelidos`, 'POST', { grafia: texto })))
    // se recusar, o campo fica aberto com o que foi digitado
    if (ok) setEdicao(undefined)
  }

  const alvo = semAcento(busca.trim())
  const visiveis = lista.filter((u) => [u.nome, ...u.apelidos.map((a) => a.grafia)].some((t) => semAcento(t).includes(alvo)))
  const grafias = lista.reduce((n, u) => n + u.apelidos.length, 0)

  return (
    <section className="mx-auto flex max-w-5xl flex-col gap-6">
      <div>
        <h1 className="text-4xl font-bold">Unidades</h1>
        <p className="text-fraco">{lista.length} unidades e {grafias} outras grafias. A grafia serve para juntar nomes escritos de outro jeito.</p>
      </div>

      <div className="cartao">
        <form onSubmit={criar} className="flex flex-wrap items-end gap-3">
          <label className="min-w-0 flex-[1_1_16rem]">Nova unidade<input name="nome" required minLength={2} autoComplete="off" /></label>
          <button className="botao">Adicionar</button>
        </form>
        <label>Procurar unidade<input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} /></label>
      </div>

      {erro && <p role="alert" className="sticky top-2 rounded-[10px] bg-aviso p-3 font-bold text-aviso-txt">{erro}</p>}
      {lista.length > 0 && visiveis.length === 0 && <p role="status">Nenhuma unidade com esse nome.</p>}

      <ul className="flex flex-col gap-3">
        {visiveis.map((u) => (
          <li key={u.id} className="flex flex-col gap-3 rounded-[14px] border-2 border-borda bg-papel px-5 py-4">
            <div className="flex flex-wrap items-center gap-3">
              <strong className="min-w-0 flex-[1_1_14rem] break-words">{u.nome}</strong>
              {!u.ativa && <span className="rounded-full bg-neutro px-4 py-1 font-bold">Desativada</span>}
              <div className="ml-auto flex flex-wrap gap-2">
                <button className="botao-leve" aria-label={`Renomear ${u.nome}`} onClick={() => setEdicao({ id: u.id, campo: 'nome' })}>Renomear</button>
                <button className="botao-leve" aria-label={`${u.ativa ? 'Desativar' : 'Ativar'} ${u.nome}`} onClick={() => executar(() => api(`/unidades/${u.id}`, 'PATCH', { ativa: !u.ativa }))}>
                  {u.ativa ? 'Desativar' : 'Ativar'}
                </button>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {u.apelidos.map((a) => (
                <button
                  key={a.id}
                  className="min-h-[2.75rem] max-w-full cursor-pointer rounded-full bg-neutro px-4 break-words"
                  aria-label={`Remover grafia ${a.grafia}`}
                  onClick={() => executar(() => api(`/unidades/${u.id}/apelidos/${a.id}`, 'DELETE'))}
                >
                  {a.grafia} ×
                </button>
              ))}
              <button className="min-h-[2.75rem] cursor-pointer rounded-full border-2 border-dashed border-borda px-4 font-bold text-forte" aria-label={`Acrescentar grafia a ${u.nome}`} onClick={() => setEdicao({ id: u.id, campo: 'grafia' })}>+ Grafia</button>
            </div>
            {edicao?.id === u.id && (
              <form key={edicao.campo} onSubmit={(e) => gravar(e, u, edicao.campo)} className="flex flex-wrap items-end gap-3 border-t border-linha pt-3">
                <label className="min-w-0 flex-[1_1_16rem]">
                  {edicao.campo === 'nome' ? 'Novo nome' : 'Outra grafia'}
                  <input name="texto" required minLength={2} autoFocus autoComplete="off" defaultValue={edicao.campo === 'nome' ? u.nome : ''} />
                </label>
                <button className="botao">Salvar</button>
                <button type="button" className="botao-leve min-h-[3.4375rem]" onClick={() => { setEdicao(undefined); setErro('') }}>Cancelar</button>
              </form>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
