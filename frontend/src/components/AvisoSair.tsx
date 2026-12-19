import { useEffect, useRef, type RefObject } from 'react'
import { useBlocker } from 'react-router-dom'
import { telaComAlteracao } from '../naoSalvo'

// `liberado` marca as saídas feitas pelo próprio sistema (rascunho recém-salvo ou excluído).
export default function AvisoSair({ liberado }: { liberado: RefObject<boolean> }) {
  const janela = useRef<HTMLDialogElement>(null)
  const bloqueio = useBlocker(({ currentLocation, nextLocation }) => (
    currentLocation.pathname !== nextLocation.pathname && !liberado.current && telaComAlteracao()
  ))

  useEffect(() => {
    if (bloqueio.state === 'blocked') janela.current?.showModal()
    else janela.current?.close()
  }, [bloqueio.state])

  // Fechar a aba ou recarregar: o navegador só permite o aviso dele.
  useEffect(() => {
    const avisar = (e: BeforeUnloadEvent) => { if (telaComAlteracao()) e.preventDefault() }
    window.addEventListener('beforeunload', avisar)
    return () => window.removeEventListener('beforeunload', avisar)
  }, [])

  return (
    <dialog
      ref={janela}
      aria-labelledby="aviso-sair"
      // `open`: o close de um aviso anterior chega atrasado e não pode cancelar o atual.
      onClose={(e) => !e.currentTarget.open && bloqueio.state === 'blocked' && bloqueio.reset()}
      className="m-auto max-w-md rounded-[14px] border-2 border-borda bg-papel p-6 text-texto backdrop:bg-black/50 print:hidden"
    >
      <h2 id="aviso-sair" className="text-2xl font-bold">Você ainda não salvou</h2>
      <p className="my-3">Se sair agora, o que você digitou será perdido.</p>
      <div className="flex flex-wrap gap-3">
        <button type="button" className="botao" onClick={() => bloqueio.reset?.()}>Continuar editando</button>
        <button type="button" className="botao-leve" onClick={() => bloqueio.proceed?.()}>Sair sem salvar</button>
      </div>
    </dialog>
  )
}
