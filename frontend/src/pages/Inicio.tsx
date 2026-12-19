import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, br, type Resumo, type Usuario } from '../api'
import CartaoRegistro from '../components/CartaoRegistro'
import { hoje } from '../prazo'

const CONTADORES = [
  { chave: 'atrasado', nome: 'Atrasados', explica: 'Passou do prazo', cor: 'bg-aviso text-aviso-txt' },
  { chave: 'vencer', nome: 'A vencer', explica: 'Em 3 dias ou menos', cor: 'bg-aviso2 text-texto' },
  { chave: 'devolver', nome: 'Para devolver', explica: 'Já responderam', cor: 'bg-suave text-suave-txt' },
  { chave: 'sem', nome: 'Sem encaminhamento', explica: 'Falta enviar', cor: 'bg-papel text-texto' },
]

export default function Inicio({ usuario }: { usuario: Usuario }) {
  const [totais, setTotais] = useState<Record<string, number>>()
  const [filtro, setFiltro] = useState('pendente')
  const [dados, setDados] = useState<{ total: number; itens: Resumo[] }>()
  const [erro, setErro] = useState('')

  useEffect(() => { api<Record<string, number>>('/manifestacoes/contadores').then(setTotais).catch((x) => setErro(x.message)) }, [])
  useEffect(() => {
    // só a resposta do último clique vale
    let vale = true
    setDados(undefined)
    api<{ total: number; itens: Resumo[] }>(`/manifestacoes?situacao=${filtro}`)
      .then((d) => { if (vale) setDados(d) })
      .catch((x) => { if (vale) setErro(x.message) })
    return () => { vale = false }
  }, [filtro])

  const titulo = CONTADORES.find((c) => c.chave === filtro)?.nome ?? 'O que precisa de você'
  const hora = Number(new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', timeZone: 'America/Sao_Paulo' }).format(new Date()))
  const saudacao = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite'

  return (
    <section className="mx-auto flex max-w-5xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-4xl font-bold">{saudacao}, {usuario.nome.split(' ')[0]}</h1>
          <p className="text-fraco">{br(hoje())}</p>
        </div>
        <Link className="botao" to="/registros/novo">Novo registro</Link>
      </div>

      {erro && <p role="alert" className="rounded-[10px] bg-aviso p-3 font-bold text-aviso-txt">{erro}</p>}

      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(13rem,100%),1fr))] gap-4">
        {CONTADORES.map((c) => (
          <button
            key={c.chave}
            type="button"
            aria-pressed={filtro === c.chave}
            onClick={() => setFiltro(filtro === c.chave ? 'pendente' : c.chave)}
            className={`cursor-pointer rounded-[14px] px-5 py-4 text-left ${c.cor} ${filtro === c.chave ? 'border-4 border-texto' : 'border-2 border-borda'}`}
          >
            <span className="block text-5xl leading-none font-extrabold">{totais?.[c.chave] ?? '…'}</span>
            <strong className="block">{c.nome}</strong>
            {c.explica}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[1.625rem] font-bold">{titulo}</h2>
          {filtro !== 'pendente' && <button type="button" className="botao-leve" onClick={() => setFiltro('pendente')}>Mostrar tudo que está pendente</button>}
        </div>
        {!dados ? (!erro && <p role="status">Carregando…</p>) : dados.total === 0 ? (
          <p role="status" className="cartao">Nada pendente aqui. Para consultar os demais, abra Registros.</p>
        ) : (
          <>
            {dados.total > dados.itens.length && <p className="text-fraco">Mostrando os {dados.itens.length} mais recentes de {dados.total}.</p>}
            <ul className="flex flex-col gap-3">{dados.itens.map((m) => <CartaoRegistro key={m.id} m={m} />)}</ul>
          </>
        )}
      </div>
    </section>
  )
}
