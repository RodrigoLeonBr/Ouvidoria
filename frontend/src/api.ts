export type Usuario = {
  id: number
  nome: string
  login: string
  perfil: 'administrador' | 'ouvidor'
  ativo: boolean
  trocarSenha: boolean
}

export async function api<T>(caminho: string, metodo = 'GET', corpo?: unknown): Promise<T> {
  const res = await fetch(`/api${caminho}`, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', 'X-Ouvidoria': '1' },
    body: corpo ? JSON.stringify(corpo) : undefined,
  })
  if (res.status === 204) return undefined as T
  const dados = await res.json().catch(() => ({ erro: 'Servidor indisponível' }))
  if (!res.ok) throw new Error(dados.erro)
  return dados as T
}
