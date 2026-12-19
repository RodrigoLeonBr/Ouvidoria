import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../api'
import { carregarTema, type Aparencia as Tema } from '../tema'

type Perfil = Tema & { id: number; nome: string; emUso: boolean }
const PALETAS = { azul: 'Azul', verde: 'Verde', roxo: 'Roxo', grafite: 'Grafite' }
const NOVO = { nome: '', paleta: 'azul', fundo: 'claro' }

export default function Aparencia() {
  const [perfis, setPerfis] = useState<Perfil[]>([])
  const [form, setForm] = useState<Tema & { id?: number; nome: string }>(NOVO)
  const [aviso, setAviso] = useState('')
  const [erro, setErro] = useState('')

  const listar = () => api<Perfil[]>('/aparencia').then(setPerfis)
  useEffect(() => { listar().catch((x) => setErro(x.message)) }, [])

  async function fazer(acao: () => Promise<unknown>, mensagem: string) {
    setErro(''); setAviso('')
    try {
      await acao()
      await listar()
      await carregarTema()
      setAviso(mensagem)
    } catch (x) { setErro((x as Error).message) }
  }

  function salvar(e: FormEvent) {
    e.preventDefault()
    const { id, nome, paleta, fundo } = form
    fazer(async () => {
      const salvo = await api<Perfil>(id ? `/aparencia/${id}` : '/aparencia', id ? 'PATCH' : 'POST', { nome, paleta, fundo })
      setForm(salvo)
    }, '✔ Perfil salvo')
  }

  return (
    <section className="flex flex-col gap-6">
      <h1 className="text-4xl font-bold">Aparência do sistema</h1>
      <p className="text-fraco">O perfil aplicado vale para todas as pessoas, em todas as telas.</p>

      <div className="cartao">
        <h2 className="text-2xl font-bold">Perfis salvos</h2>
        {perfis.map((p) => (
          <div key={p.id} className="flex flex-wrap items-center gap-3">
            <span className="mr-auto"><strong>{p.nome}</strong> — {PALETAS[p.paleta as keyof typeof PALETAS]}, fundo {p.fundo}</span>
            {p.emUso
              ? <strong>✔ Em uso</strong>
              : <button className="botao" onClick={() => fazer(() => api(`/aparencia/${p.id}/aplicar`, 'POST'), '✔ Aplicado para todos')}>Aplicar para todos</button>}
            <button className="botao-leve" onClick={() => setForm(p)}>Editar</button>
          </div>
        ))}
      </div>

      <form onSubmit={salvar} className="cartao">
        <h2 className="text-2xl font-bold">{form.id ? 'Editar perfil' : 'Novo perfil'}</h2>
        <label>Nome do perfil<input required minLength={2} maxLength={60} value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} /></label>
        <label>Cor principal
          <select value={form.paleta} onChange={(e) => setForm({ ...form, paleta: e.target.value })}>
            {Object.entries(PALETAS).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
          </select>
        </label>
        <label>Fundo
          <select value={form.fundo} onChange={(e) => setForm({ ...form, fundo: e.target.value })}>
            <option value="claro">Claro</option>
            <option value="escuro">Escuro</option>
          </select>
        </label>
        <div className="flex flex-wrap gap-3">
          <button className="botao">Salvar perfil</button>
          {form.id && <button type="button" className="botao-leve" onClick={() => setForm(NOVO)}>Criar outro</button>}
        </div>
      </form>
      <p role="status" className="font-bold">{aviso}</p>
      {erro && <p role="alert" className="font-bold">{erro}</p>}
    </section>
  )
}
