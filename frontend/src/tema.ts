import { api } from './api'

export type Aparencia = { paleta: string; fundo: string }

export function aplicarTema({ paleta, fundo }: Aparencia) {
  Object.assign(document.documentElement.dataset, { paleta, fundo })
}

export const carregarTema = () => api<Aparencia>('/aparencia/atual').then(aplicarTema).catch(() => {})
