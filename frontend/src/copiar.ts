// navigator.clipboard só existe em HTTPS ou localhost; a rede local é HTTP.
export async function copiar(texto: string) {
  if (window.isSecureContext && navigator.clipboard) return navigator.clipboard.writeText(texto)
  const area = document.createElement('textarea')
  area.value = texto
  area.style.position = 'fixed'
  area.style.opacity = '0'
  document.body.append(area)
  area.select()
  const ok = document.execCommand('copy')
  area.remove()
  if (!ok) throw new Error('Não foi possível copiar')
}

// Mesma regra de src/services/carta.js: Anônimo e Sigilo saem sem o nome.
export function semNome(texto: string, identificacao: unknown, nome: unknown) {
  const alvo = String(nome ?? '').trim()
  if (!alvo || (identificacao !== 'Anônimo' && identificacao !== 'Sigilo')) return texto
  const seguro = alvo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+')
  return texto.replace(new RegExp(seguro, 'gi'), '[identificação removida]')
}
