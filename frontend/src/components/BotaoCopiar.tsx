import { useState } from 'react'
import { copiar } from '../copiar'

export default function BotaoCopiar({ obter, rotulo = 'Copiar', de }: { obter: () => string; rotulo?: string; de?: string }) {
  const [estado, setEstado] = useState('')

  async function clicar() {
    const texto = obter()
    if (!texto) return setEstado('Vazio')
    try {
      await copiar(texto)
      setEstado('Copiado')
    } catch {
      setEstado('Falhou')
    }
    setTimeout(() => setEstado(''), 1500)
  }

  return (
    <button type="button" className="botao-leve" onClick={clicar} aria-label={de ? `${rotulo} ${de}` : undefined}>
      <span aria-live="polite">{estado || rotulo}</span>
    </button>
  )
}
