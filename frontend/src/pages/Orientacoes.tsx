import { useEffect, useState } from 'react'
import { api } from '../api'
import Secoes, { type Secao } from '../components/Secoes'

type Dados = {
  versao: string
  termo: Secao[]
  orientacoes: Secao[]
  contatos: { controlador: string; encarregado: string; contato: string }
  aceite: { versao: string; aceitoEm: string; situacao: string } | null
}

export default function Orientacoes() {
  const [dados, setDados] = useState<Dados>()
  const [erro, setErro] = useState('')
  useEffect(() => { api<Dados>('/termo').then(setDados).catch((x) => setErro(x.message)) }, [])

  if (erro) return <p role="alert" className="font-bold">{erro}</p>
  if (!dados) return <p role="status">Carregando…</p>
  const { contatos, aceite } = dados

  return (
    <section className="mx-auto flex max-w-3xl flex-col gap-6">
      <h1 className="text-4xl font-bold">Orientações de uso</h1>
      <div className="cartao">
        <h2 className="text-[1.625rem] font-bold">Dúvidas ou problema com dados</h2>
        <p>Encarregado (DPO): <strong>{contatos.encarregado}</strong></p>
        <p>Contato: <strong>{contatos.contato}</strong></p>
        {aceite && (
          <p className="text-fraco">Seu último aceite do termo: {new Date(aceite.aceitoEm).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })} (versão {aceite.versao}).</p>
        )}
      </div>
      <div className="cartao"><Secoes secoes={dados.orientacoes} /></div>
      <details className="cartao">
        <summary className="cursor-pointer text-[1.625rem] font-bold">Termo de uso e confidencialidade (versão {dados.versao})</summary>
        <div className="mt-4"><Secoes secoes={dados.termo} /></div>
      </details>
    </section>
  )
}
