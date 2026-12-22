import { useEffect, useRef } from 'react'
import { api } from '../api'

const PARADO_MS = 3 * 60 * 1000
const PING_MS = 4 * 60 * 1000
const EVENTOS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'] as const

// Cobre a tela depois de 3 min sem uso. Enquanto a pessoa trabalha, avisa o servidor de tempos em tempos
// (a sessão cai com 30 min sem requisição, mesmo com alguém digitando um registro longo).
export default function ProtecaoTela({ coberta, aoMudar }: { coberta: boolean; aoMudar: (c: boolean) => void }) {
  // guarda quem tinha o foco antes de cobrir (na renderização, antes do botão da tela protegida tomar o foco)
  const antes = useRef<Element | null>(null)
  if (coberta && !antes.current) antes.current = document.activeElement
  useEffect(() => {
    if (coberta || !antes.current) return
    const el = antes.current as HTMLElement
    antes.current = null
    if (document.contains(el)) el.focus()
  }, [coberta])

  useEffect(() => {
    let timer = 0
    let ultimoPing = Date.now()
    const armar = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => aoMudar(true), PARADO_MS)
    }
    const atividade = () => {
      if (coberta) return
      armar()
      if (Date.now() - ultimoPing > PING_MS) {
        ultimoPing = Date.now()
        api('/auth/eu').catch(() => {})
      }
    }
    if (!coberta) armar()
    EVENTOS.forEach((e) => window.addEventListener(e, atividade, { passive: true }))
    return () => {
      window.clearTimeout(timer)
      EVENTOS.forEach((e) => window.removeEventListener(e, atividade))
    }
  }, [coberta, aoMudar])

  if (!coberta) return null
  const descobrir = () => aoMudar(false)
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tela protegida"
      className="fixed inset-0 z-50 flex items-center justify-center bg-bg p-6 text-center"
      onClick={descobrir}
      // preventDefault: sem isso o Enter ainda ativa, no keypress, o botão que recebeu o foco de volta ("Ocultar tela") e cobre de novo
      onKeyDown={(e) => { e.preventDefault(); descobrir() }}
    >
      <div className="flex max-w-md flex-col items-center gap-4">
        <h2 className="text-3xl font-bold">Tela protegida</h2>
        <p className="text-fraco">Ficou um tempo sem uso, então os dados foram escondidos. Nada foi perdido.</p>
        <button className="botao" autoFocus onClick={descobrir}>Mostrar a tela</button>
      </div>
    </div>
  )
}
