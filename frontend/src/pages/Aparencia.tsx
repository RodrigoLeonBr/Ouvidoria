import { useEffect, useState } from 'react'
import { api } from '../api'
import { carregarTema, type Aparencia as Tema } from '../tema'

type Dados = Tema & { nome: string }
type Perfil = Dados & { id: number; emUso: boolean }

const PALETAS: Record<string, string> = { azul: 'Azul', verde: 'Verde', roxo: 'Roxo', grafite: 'Grafite' }
const FUNDOS: Record<string, string> = { claro: 'Claro', escuro: 'Escuro' }
const borda = (ligado: boolean) => (ligado ? 'border-4 border-texto' : 'border-2 border-borda')
const escolha = 'flex min-h-[3.4375rem] cursor-pointer items-center gap-2 rounded-[10px] px-5 font-bold'

export default function Aparencia() {
  const [perfis, setPerfis] = useState<Perfil[]>([])
  const [id, setId] = useState<number>()
  const [form, setForm] = useState<Dados>({ nome: '', paleta: 'azul', fundo: 'claro' })
  const [aviso, setAviso] = useState('')
  const [erro, setErro] = useState('')

  function escolher({ id, nome, paleta, fundo }: Perfil) {
    setId(id)
    setForm({ nome, paleta, fundo })
    setAviso('')
    setErro('')
  }

  const mudar = (parte: Partial<Dados>) => {
    setForm((f) => ({ ...f, ...parte }))
    setAviso('')
  }

  useEffect(() => {
    api<Perfil[]>('/aparencia')
      .then((lista) => {
        setPerfis(lista)
        const atual = lista.find((p) => p.emUso) ?? lista[0]
        if (atual) escolher(atual)
      })
      .catch((x) => setErro(x.message))
  }, [])

  async function fazer(acao: () => Promise<Perfil>, mensagem: string) {
    setErro('')
    setAviso('')
    try {
      const salvo = await acao()
      setPerfis(await api<Perfil[]>('/aparencia'))
      escolher(salvo)
      await carregarTema()
      setAviso(mensagem)
    } catch (x) {
      setErro((x as Error).message)
    }
  }

  const aplicar = () => fazer(async () => {
    const salvo = await api<Perfil>(`/aparencia/${id}`, 'PATCH', form)
    await api(`/aparencia/${id}/aplicar`, 'POST')
    return salvo
  }, '✔ Aplicado para todos')

  const salvarNovo = () => fazer(() => {
    const repetido = perfis.some((p) => p.nome === form.nome.trim())
    const nome = repetido ? `${form.nome.trim().slice(0, 52)} (cópia)` : form.nome
    return api<Perfil>('/aparencia', 'POST', { ...form, nome })
  }, '✔ Perfil salvo')

  return (
    <div className="flex flex-wrap items-start gap-5">
      <section className="flex min-w-0 flex-[1_1_420px] flex-col gap-5">
        <div>
          <h1 className="text-4xl font-bold">Aparência do sistema</h1>
          <p className="text-fraco">O perfil aplicado vale para todas as pessoas, em todas as telas.</p>
        </div>

        <div className="cartao">
          <h2 className="text-2xl font-bold">Perfis salvos</h2>
          {perfis.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={p.id === id}
              onClick={() => escolher(p)}
              className={`flex min-h-[3.75rem] cursor-pointer items-center gap-3 rounded-[10px] bg-papel px-4 py-2 text-left ${borda(p.id === id)}`}
            >
              <span aria-hidden="true" data-paleta={p.paleta} data-fundo="claro" className="size-9 shrink-0 rounded-full border-2 border-borda bg-pri" />
              <span className="min-w-0 flex-1">
                <strong>{p.nome}</strong><br />
                <span className="text-fraco">{PALETAS[p.paleta]}, fundo {p.fundo}</span>
              </span>
              {p.emUso && <strong>✔ Em uso</strong>}
            </button>
          ))}
        </div>

        <form className="cartao" onSubmit={(e) => { e.preventDefault(); aplicar() }}>
          <h2 className="text-2xl font-bold">Editar perfil</h2>
          <label>Nome do perfil<input required minLength={2} maxLength={60} value={form.nome} onChange={(e) => mudar({ nome: e.target.value })} /></label>
          <fieldset>
            <legend className="mb-1 font-bold">Cor principal</legend>
            <div className="flex flex-wrap gap-2">
              {Object.entries(PALETAS).map(([v, r]) => (
                <button key={v} type="button" aria-pressed={form.paleta === v} onClick={() => mudar({ paleta: v })} className={`${escolha} bg-papel ${borda(form.paleta === v)}`}>
                  <span aria-hidden="true" data-paleta={v} data-fundo="claro" className="size-7 rounded-lg bg-pri" />
                  {r}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-1 font-bold">Fundo</legend>
            <div className="flex flex-wrap gap-2">
              {Object.entries(FUNDOS).map(([v, r]) => (
                // a borda fica no invólucro: dentro do botão as cores são as do fundo que ele mostra
                <span key={v} className={`rounded-[12px] ${borda(form.fundo === v)}`}>
                  <button type="button" data-fundo={v} aria-pressed={form.fundo === v} onClick={() => mudar({ fundo: v })} className={`${escolha} bg-bg text-texto`}>{r}</button>
                </span>
              ))}
            </div>
          </fieldset>
          <div className="flex flex-wrap items-center gap-3 border-t border-linha pt-4">
            <button className="botao" disabled={!id}>Aplicar para todos</button>
            <button type="button" className="botao-leve min-h-[3.4375rem]" onClick={salvarNovo}>Salvar como novo perfil</button>
            <span role="status" className="font-bold">{aviso}</span>
          </div>
          {erro && <p role="alert" className="font-bold">{erro}</p>}
        </form>
      </section>

      <section aria-label="Prévia" data-paleta={form.paleta} data-fundo={form.fundo} className="min-w-0 flex-[1_1_420px] overflow-hidden rounded-[14px] border-2 border-borda bg-bg text-texto">
        <p className="px-4 py-2 font-bold">Prévia: como as ouvidoras vão ver</p>
        {/* só desenho: nada aqui é clicável */}
        <div className="flex flex-wrap">
          <div className="flex flex-[1_0_150px] flex-col gap-2 bg-menu px-3 py-4 text-menu-txt">
            <strong>Ouvidoria SUS</strong>
            <span className="rounded-lg bg-ativo p-2 font-bold text-ativo-txt">Início</span>
            <span className="p-2">Registros</span>
            <span className="p-2">Painel</span>
          </div>
          <div className="flex min-w-0 flex-[999_1_240px] flex-col gap-3 p-5">
            <div className="text-[1.75rem] font-bold">Bom dia, Rosa</div>
            <span className="self-start rounded-[10px] bg-pri px-5 py-3 font-bold text-pri-txt">Novo registro</span>
            <div className="flex flex-wrap gap-2">
              <div className="min-w-[130px] flex-1 rounded-xl bg-aviso p-3 text-aviso-txt"><div className="text-4xl font-extrabold">1</div>Atrasado</div>
              <div className="min-w-[130px] flex-1 rounded-xl bg-suave p-3 text-suave-txt"><div className="text-4xl font-extrabold">1</div>Para devolver</div>
            </div>
            <div className="flex flex-wrap items-center gap-2 rounded-xl border-2 border-borda bg-papel p-3">
              <strong className="text-[1.375rem]">90001</strong>
              <span className="flex-1">Maria Exemplo</span>
              <span className="rounded-lg bg-pri px-4 py-2 font-bold text-pri-txt">Abrir</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
