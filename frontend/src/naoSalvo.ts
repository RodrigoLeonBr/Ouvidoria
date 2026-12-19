// Compara o que está na tela com o que veio salvo, em todos os formulários de uma vez.
type Campo = {
  value?: string
  defaultValue?: string
  options?: ArrayLike<{ selected: boolean; defaultSelected: boolean }>
}

export function temAlteracao(raiz: { querySelectorAll(seletor: string): Iterable<unknown> } | null) {
  if (!raiz) return false
  return ([...raiz.querySelectorAll('input, textarea, select')] as Campo[]).some((c) => (c.options
    ? Array.from(c.options).some((o) => o.selected !== o.defaultSelected)
    : c.value !== c.defaultValue))
}

// Telas com texto a proteger marcam o contêiner com data-guardar.
export const telaComAlteracao = () => temAlteracao(document.querySelector('[data-guardar]'))
