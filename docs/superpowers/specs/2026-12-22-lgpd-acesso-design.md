# Termo de uso, senha forte e sessão: acesso seguro (LGPD)

Data: 22/12/2026. Complementa a [especificação principal](2026-12-13-ouvidoria-design.md).

## Objetivo

O sistema guarda dados de saúde de cidadãos. Quem recebe acesso deve, antes de usar, conhecer e aceitar as regras de sigilo, ter senha forte e não deixar sessão aberta. O aceite precisa ser provável perante o encarregado (DPO): qual texto, quem, quando.

## Decisões

- Aceite **versionado, com revalidação anual**: pendente = nunca aceitou, versão antiga ou último aceite há mais de 365 dias.
- Texto em **arquivo no código** (`src/termo/conteudo.js`). Mudar o texto = revisão e commit; subir `VERSAO` força novo aceite. Administrador não edita o texto.
- Histórico em **tabela própria** (`aceite_termo`), não em colunas de `usuario`.
- Contatos do controlador e do encarregado vêm do **`.env`**; trocá-los não exige novo aceite.
- Fora deste ciclo: log de leitura de registros, retenção e descarte, ROPA/RIPD, direitos dos titulares (tramitam pelo OuvidorSUS). Registrar como pendência para o DPO.

## Fluxo

Login → termo pendente? tela **Termo** (bloqueia todo o sistema) → `trocarSenha`? tela de senha → sistema.

Todos os usuários atuais ficam pendentes no próximo login; não há migração de dados. Redefinir senha não apaga aceite.

## Dados

Migração `008-aceite-termo.js`:

| coluna | tipo |
|---|---|
| `id` | inteiro, autoincremento |
| `usuario_id` | FK `usuario.id`, não nulo |
| `versao` | `STRING(20)`, não nulo |
| `aceito_em` | `DATE`, não nulo |
| `ip` | `STRING(45)` |

Índice em (`usuario_id`, `aceito_em`). Só inserção; nunca atualiza nem apaga.

## Backend

**`src/termo/conteudo.js`** exporta `VERSAO` (ex.: `'2026-12-1'`), `termo` e `orientacoes`, ambos listas de `{ titulo, itens: [texto] }`. Os textos usam `{controlador}`, `{encarregado}` e `{contato}`, substituídos na hora de servir. Sem markdown: o frontend renderiza como texto puro.

**`src/services/termo.js`**
- `pendente(usuarioId)`: busca o último aceite; pendente se não existir, `versao !== VERSAO` ou `aceito_em` com mais de 365 dias.
- `aceitar(usuarioId, ip)`: insere o aceite da versão atual.
- `situacao(aceite)`: `em dia | vencido | versão antiga | nunca`, para a lista de usuários.
- `contatos()`: lê `LGPD_CONTROLADOR`, `LGPD_ENCARREGADO_NOME`, `LGPD_ENCARREGADO_CONTATO`, `LGPD_INCIDENTE_CONTATO` (padrão: o do encarregado). Vazio vira "não informado; avise o administrador". `src/index.js` emite `console.warn` na subida se faltar algum.

**Rotas** (`src/routes/termo.js`, montada em `/api/termo` com `exigirSessao` apenas):
- `GET /` → `{ versao, termo, orientacoes, contatos }`.
- `POST /aceitar` com `{ versao, confirmo: true }`; `confirmo` diferente de `true` dá 400, `versao` diferente da atual dá 409. Grava com `req.ip` e responde 204.

**`exigirTermo`** (`src/http.js`): 403 `{ erro: 'Aceite o termo para continuar', codigo: 'termo' }` quando pendente. Entra em `app.js` ao lado de `exigirSenhaTrocada` em unidades, usuários, manifestações e painel. Não se aplica a `/api/auth/*`, `/api/termo` nem `/api/aparencia/atual`.

`POST /api/auth/entrar` e `GET /api/auth/eu` passam a devolver `termoPendente`. `publico()` continua síncrono; o campo é acrescentado nas duas rotas.

**`GET /api/usuarios`** acrescenta `termo: { versao, aceitoEm, situacao }` por usuário, com uma consulta do último aceite de cada um.

## Senha forte

`src/services/senha.js` exporta `problema(senha, { login, nome })`, que devolve a mensagem do primeiro defeito ou `null`. Recusa:
- menos de 12 caracteres (máximo 72, limite do bcrypt);
- senha da lista de comuns (cerca de 100 entradas, pt-BR e en, ignorando maiúsculas);
- contém o login ou parte do nome com 4 letras ou mais;
- um só caractere repetido, ou sequência (`123456…`, `abcdef…`, `qwerty…`).

Usada em `POST /api/auth/senha`; o erro vira 400 com a mensagem. `senhaTemporaria()` e `criar-admin` não mudam.

## Sessão por inatividade

- `emitirToken(u, ini = agora)` assina `{ sub, v, ini }` com `expiresIn` de `INATIVIDADE_MIN` minutos (padrão 30).
- `exigirSessao`: se `agora - ini` passar de 8 h, 401. Senão reemite o cookie com o mesmo `ini` e nova validade (sessão deslizante).
- `abrirSessao` na entrada e na troca de senha usa `ini = agora`. O cookie tem `maxAge` igual ao do token.
- Sem estado novo no banco. O limite absoluto de 8 h continua.

## Frontend

Seguir `docs/design/README.md` e `tema.css` (cores só do tema).
- **`pages/Termo.tsx`**: seções do termo com rolagem, caixa "Li e concordo" que habilita o botão, mostra a versão e a data de vigência. Exibida no lugar do app quando `termoPendente`. Ao aceitar, segue para troca de senha ou sistema.
- **`pages/Orientacoes.tsx`** no menu: orientações práticas, termo vigente em modo leitura, contatos e a data do último aceite da pessoa.
- **`pages/TrocarSenha.tsx`**: dicas de senha (frase-senha, não repetir, não compartilhar, gerenciador) e a mensagem do servidor quando a senha é recusada.
- **`pages/Usuarios.tsx`**: selo de situação do aceite por pessoa.
- **`api.ts`**: resposta 403 com `codigo: 'termo'` volta para a tela do termo; 401 já volta ao login.

## Conteúdo (minuta; validação do DPO e do jurídico antes da produção)

**Termo de uso e confidencialidade**
1. Quem é quem: controlador, encarregado, canal de incidentes.
2. Finalidade e base legal: execução de política pública de saúde e de ouvidoria; LGPD arts. 7º III, 11 II "b" e 23; Lei 13.460/2017.
3. Uso permitido: só para tratar manifestações; consultar apenas o necessário; nada por curiosidade ou interesse pessoal.
4. Proibido: compartilhar login ou senha; foto, print, WhatsApp ou e-mail pessoal com dado de cidadão; levar dado para fora do fluxo (cópia para o OuvidorSUS é o único destino previsto); usar em máquina não confiável; deixar a tela aberta.
5. Anônimo e sigilo: nunca identificar a pessoa em texto copiado ou impresso; revisar o relato antes de copiar.
6. Senha e acesso: pessoal e intransferível; trocar se houver suspeita; sair ao terminar.
7. O que o sistema registra, apenas o que é verdade: autoria e histórico das alterações de registros, e os aceites do termo. Leituras não são registradas hoje.
8. Incidentes: avisar o encarregado na hora (senha vazada, acesso indevido, envio ao destino errado, perda de equipamento).
9. Responsabilidade: sigilo continua após deixar o setor; descumprimento sujeita a sanções administrativas, civis e penais conforme a lei.
10. Vigência: o aceite vale 12 meses ou até nova versão do termo.

**Orientações de uso (guia prático):** como registrar e copiar sem identificar; o que fazer com anônimo e sigilo; sair do sistema; senha forte; reconhecer tentativa de golpe; a quem recorrer.

## Testes

`node:test`, banco `ouvidoria_test`, dados inventados. O helper `criarUsuario` grava aceite da versão atual por padrão (`termo: false` desliga), para os testes existentes não quebrarem.
- Aceite grava versão e IP; 409 com versão errada; 400 sem `confirmo`.
- Pendente (nunca, versão antiga, aceite com mais de 365 dias) bloqueia `/api/manifestacoes` com 403 `codigo: 'termo'`; depois do aceite libera.
- `/api/auth/eu` e `/entrar` devolvem `termoPendente`; `/api/termo` responde mesmo pendente.
- Lista de usuários traz a situação correta.
- Senha fraca recusada (curta, comum, contém login, sequência); senha forte aceita.
- Sessão: token com `ini` de mais de 8 h dá 401; requisição válida reemite cookie; token com `exp` vencido dá 401.
- Contatos vazios aparecem como "não informado".

## Documentação a atualizar

`docs/CONTEXTO.md` (decisões e pendências do DPO), `docs/DEPLOY.md` e `.env.example` (variáveis `LGPD_*` e `INATIVIDADE_MIN`).
