import { useEffect, useState } from 'react'
import { api } from '../api'
import Secoes, { type Secao } from '../components/Secoes'

type Dados = { versao: string; termo: Secao[] }

export default function Termo({ aoAceitar }: { aoAceitar: () => Promise<unknown> }) {
  const [dados, setDados] = useState<Dados>()
  const [confirmo, setConfirmo] = useState(false)
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  useEffect(() => { api<Dados>('/termo').then(setDados).catch((x) => setErro(x.message)) }, [])

  async function aceitar() {
    setErro('')
    setEnviando(true)
    try {
      await api('/termo/aceitar', 'POST', { versao: dados!.versao, confirmo: true })
      await aoAceitar()
    } catch (x) {
      setErro((x as Error).message)
      // a versão mudou: mostra o texto novo
      if ((x as { status?: number }).status === 409) api<Dados>('/termo').then(setDados).catch(() => {})
    } finally {
      setEnviando(false)
    }
  }

  const sair = () => api('/auth/sair', 'POST').then(() => window.location.replace('/')).catch((x) => setErro(x.message))

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-4 p-4 py-10">
      <h1 className="text-4xl font-bold">Termo de uso e confidencialidade</h1>
      <p className="text-fraco">Leia com atenção antes de usar o sistema. Ele guarda dados de saúde de cidadãos. Versão {dados?.versao ?? '…'}.</p>
      {erro && <p role="alert" className="rounded-[10px] bg-aviso p-3 font-bold text-aviso-txt">{erro}</p>}
      {dados && (
        <div role="region" tabIndex={0} aria-label="Texto do termo" className="cartao max-h-[55vh] overflow-y-auto">
          <Secoes secoes={dados.termo} />
        </div>
      )}
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" className="size-6" checked={confirmo} onChange={(e) => setConfirmo(e.target.checked)} />
        Li o termo e me comprometo a cumpri-lo.
      </label>
      <div className="flex flex-wrap gap-3">
        <button className="botao" disabled={!confirmo || !dados || enviando} onClick={aceitar}>Aceito e quero continuar</button>
        <button className="botao-leve" onClick={sair}>Não aceito, sair</button>
      </div>
    </main>
  )
}
