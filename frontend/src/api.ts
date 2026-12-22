export type Usuario = {
  id: number
  nome: string
  login: string
  perfil: 'administrador' | 'ouvidor'
  ativo: boolean
  trocarSenha: boolean
  tamanhoLetra: number
  termoPendente?: boolean
  termo?: { versao: string | null; aceitoEm: string | null; situacao: string }
}

// Em % do padrão (19 px). A mesma lista vale em src/routes/auth.js.
export const TAMANHOS = [70, 80, 90, 100, 115, 130, 150]

export async function api<T>(caminho: string, metodo = 'GET', corpo?: unknown): Promise<T> {
  const res = await fetch(`/api${caminho}`, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', 'X-Ouvidoria': '1' },
    body: corpo ? JSON.stringify(corpo) : undefined,
  }).catch(() => { throw new Error('Servidor indisponível. Verifique a conexão e tente de novo.') })
  if (res.status === 204) return undefined as T
  const dados = await res.json().catch(() => ({ erro: 'Servidor indisponível' }))
  if (!res.ok) {
    // o termo venceu no meio do trabalho: o App relê a conta e mostra a tela do termo
    if (res.status === 403 && dados.codigo === 'termo') window.dispatchEvent(new Event('termo-pendente'))
    throw Object.assign(new Error(dados.erro), { status: res.status })
  }
  return dados as T
}

export const br = (d?: string | null) => (d ? d.split('-').reverse().join('/') : '')

export const STATUS: Record<string, string> = {
  rascunho: 'Rascunho', registrado: 'Registrado', encaminhado: 'Encaminhado',
  em_analise: 'Em análise', respondido: 'Respondido', concluido: 'Concluído',
}
export const CLASSIFICACOES = ['Solicitação', 'Reclamação', 'Elogio', 'Denúncia', 'Informação', 'Sugestão']

export type Encaminhamento = {
  id: number
  unidadeId: number
  unidade: { nome: string }
  dataEnvio: string
  prazo: string
  dataResposta: string | null
  resposta: string | null
}

export type Manifestacao = {
  id: number
  versao: number
  reg: string | null
  status: string
  dataConclusao: string | null
  encaminhamentos: Encaminhamento[]
  historico: { id: number; quando: string; campo: string; antes: string | null; depois: string | null; usuario: { nome: string } }[]
} & Record<string, unknown>

export type Resumo = {
  id: number
  reg: string | null
  status: string
  classificacao: string | null
  identificacao: string | null
  nome: string | null
  dataRegistro: string | null
  encaminhamentos: { unidade: { nome: string }; prazo: string; dataResposta: string | null }[]
}
