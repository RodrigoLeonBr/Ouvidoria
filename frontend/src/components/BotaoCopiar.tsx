import { useState } from 'react'
import { copiar } from '../copiar'

type Props = { obter: () => string; rotulo?: string; de?: string; className?: string; aoCopiar?: () => void }

export default function BotaoCopiar({ obter, rotulo = 'Copiar', de, className = 'botao-leve', aoCopiar }: Props) {
  const [estado, setEstado] = useState('')

  async function clicar() {
    const texto = obter()
    if (!texto) return setEstado('Vazio')
    try {
      await copiar(texto)
      setEstado('Copiado')
      try { aoCopiar?.() } catch { /* o aviso ao servidor não mascara a cópia */ }
    } catch {
      setEstado('Falhou')
    }
    setTimeout(() => setEstado(''), 1500)
  }

  return (
    <button type="button" className={className} onClick={clicar} aria-label={de ? `${rotulo} ${de}` : undefined}>
      <span aria-live="polite">{estado || rotulo}</span>
    </button>
  )
}
