import { useEffect, useState, type FormEvent } from 'react'
import { api, br, type Encaminhamento, type Manifestacao } from '../api'
import BotaoCopiar from './BotaoCopiar'

type Props = {
  m: Manifestacao
  bloqueado: boolean
  limpar: (texto: string) => string
  executar: (acao: () => Promise<Manifestacao>) => void
}

export default function Encaminhamentos({ m, bloqueado, limpar, executar }: Props) {
  const [unidades, setUnidades] = useState<{ id: number; nome: string; ativa: boolean }[]>([])
  useEffect(() => { api<typeof unidades>('/unidades').then(setUnidades).catch(() => {}) }, [])

  const url = `/manifestacoes/${m.id}/encaminhamentos`
  const fechado = m.status === 'concluido'

  function enviar(e: FormEvent<HTMLFormElement>, acao: (dados: Record<string, unknown>) => Promise<Manifestacao>) {
    e.preventDefault()
    const dados = Object.fromEntries(new FormData(e.currentTarget))
    executar(() => acao({ ...dados, versao: m.versao }))
  }

  const remover = (e: Encaminhamento) => {
    if (window.confirm(`Remover o encaminhamento para ${e.unidade.nome}?`)) {
      executar(() => api<Manifestacao>(`${url}/${e.id}?versao=${m.versao}`, 'DELETE'))
    }
  }

  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-4 print:hidden">
      <h2 className="text-[1.625rem] font-bold">Encaminhamentos</h2>
      {m.encaminhamentos.map((e) => (
        <form
          // chave pelos dados salvos: gravar uma linha não apaga o que se digita em outra
          key={`${e.id}|${e.prazo}|${e.dataResposta}|${e.resposta}`}
          onSubmit={(ev) => enviar(ev, (d) => api<Manifestacao>(`${url}/${e.id}`, 'PATCH', d))}
          className="cartao"
        >
          <p><strong>{e.unidade.nome}</strong> · enviado em {br(e.dataEnvio)}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <label>Prazo<input name="prazo" type="date" defaultValue={e.prazo} /></label>
            <label>Respondido em<input name="dataResposta" type="date" defaultValue={e.dataResposta ?? ''} /></label>
          </div>
          <label>Resposta da unidade<textarea name="resposta" rows={4} defaultValue={e.resposta ?? ''} /></label>
          {!fechado && (
            <div className="flex flex-wrap gap-2">
              <button className="botao" disabled={bloqueado}>Salvar resposta</button>
              {!e.dataResposta && (
                <button type="button" className="botao-leve" disabled={bloqueado} onClick={() => remover(e)}>Remover</button>
              )}
              <BotaoCopiar aoCopiar={() => { api(`/manifestacoes/${m.id}/copiou`, 'POST').catch(() => {}) }} obter={() => limpar(e.resposta ?? '')} de={`resposta de ${e.unidade.nome}`} />
            </div>
          )}
        </form>
      ))}
      {!fechado && (
        <form
          key={m.encaminhamentos.length}
          onSubmit={(ev) => enviar(ev, (d) => api<Manifestacao>(url, 'POST', d))}
          className="grid items-end gap-4 rounded-[14px] border-2 border-borda bg-papel p-6 sm:grid-cols-4"
        >
          <label className="sm:col-span-2">Unidade
            <select name="unidadeId" required defaultValue="">
              <option value="" disabled>Escolha</option>
              {unidades.filter((u) => u.ativa).map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
            </select>
          </label>
          <label>Prazo (vazio: 15 dias)<input name="prazo" type="date" /></label>
          <button className="botao" disabled={bloqueado}>Encaminhar</button>
        </form>
      )}
    </section>
  )
}
