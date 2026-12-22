# Acesso seguro (LGPD): termo de uso, senha, sessão, nomes na tela, trilha de acesso e correções de segurança

Data: 22/12/2026. Complementa a [especificação principal](2026-12-13-ouvidoria-design.md).

## Objetivo

O sistema guarda dados de saúde de cidadãos. Quem recebe acesso deve, antes de usar, conhecer e aceitar as regras de sigilo, ter senha forte e não deixar sessão aberta. O aceite precisa ser provável perante o encarregado (DPO): qual texto, quem, quando.

## Decisões

- Aceite **versionado, com revalidação anual**: pendente = nunca aceitou, versão antiga ou último aceite há mais de 365 dias.
- Texto em **arquivo no código** (`src/termo/conteudo.js`). Mudar o texto = revisão e commit; subir `VERSAO` força novo aceite. Administrador não edita o texto.
- Histórico em **tabela própria** (`aceite_termo`), não em colunas de `usuario`.
- Contatos do controlador e do encarregado vêm do **`.env`**; trocá-los não exige novo aceite.
- **Nome na tela é anonimizado** nas listas (Início e Registros); a ficha aberta mostra tudo, mas cada abertura fica registrada (trilha de acesso).
- **Tela esquecida aberta** é tratada por cobertura de privacidade após 3 min parado.
- Fora deste ciclo: retenção e descarte, ROPA/RIPD, direitos dos titulares (tramitam pelo OuvidorSUS). Registrar como pendência para o DPO.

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

## Nome na tela: anonimização das listas

A lista (`GET /api/manifestacoes`, usada em Início e Registros) é anonimizada **no servidor**: o nome completo de quem é Sigilo ou Anônimo nunca chega ao navegador nessas telas.

`src/services/anonimizar.js` exporta `nomeParaLista(m)`:
- `Sigilo` → `'XXXX'`.
- `Anônimo` → `null` (a tela mostra "Anônimo").
- `Identificado` → iniciais de cada parte do nome, em maiúscula, com ponto e ignorando partículas (`de`, `da`, `do`, `das`, `dos`, `e`): "Maria da Silva Souza" → `M. S. S.`; "Ana" → `A.`.
- Nome vazio → `null` ("Sem nome").

A busca por nome (`q`) continua funcionando no servidor; o resultado mostra só as iniciais. A ficha aberta (`GET /api/manifestacoes/:id`) segue completa, pois o trabalho exige, e passa a gerar trilha de acesso. `CartaoRegistro` mostra `m.nome`, e "Anônimo" quando for o caso; o `aria-label` do botão usa o mesmo texto anonimizado. Painel só tem totais, sem nomes.

## Tela esquecida aberta: cobertura de privacidade

`frontend/src/components/ProtecaoTela.tsx`:
- Após 3 minutos sem mouse, teclado, toque ou rolagem, cobre a tela inteira com camada **opaca** (não só desfoque): "Tela protegida por inatividade. Clique ou tecle para continuar." O conteúdo de baixo recebe `inert`, e formulários não salvos permanecem como estão.
- Qualquer clique ou tecla na camada descobre a tela. Não pede senha: a sessão em si cai aos 30 min (seção anterior).
- Botão "Ocultar tela" no menu faz o mesmo na hora.
- Não cobre ao perder o foco da janela: o trabalho consiste em colar o texto no OuvidorSUS em outra aba.

## Trilha de acesso aos registros

Migração `009-acesso-registro.js`: tabela `acesso_registro` (`id`, `usuario_id`, `manifestacao_id`, `acao` `ENUM('ver','copiar')`, `em` `DATE`, `ip` `STRING(45)`). Só inserção.
- `GET /api/manifestacoes/:id` grava `ver`; `GET /api/manifestacoes/:id/textos` grava `copiar`. Listas não gravam.
- Sem ruído: mesma pessoa, mesmo registro e mesma ação em menos de 10 minutos não gera nova linha.
- `GET /api/acessos?usuario=&de=&ate=&pagina=` (administrador): REG, usuário, ação e data. **Nunca** devolve nome do cidadão.
- Tela **Acessos** no menu do administrador (lista paginada com filtros), seguindo o guia de design.
- Não há expurgo automático; prazo de retenção do log fica para o DPO (pendência abaixo).

## Outras falhas encontradas e correções

Achadas na revisão de 22/12/2026.

| # | Gravidade | Falha | Correção |
|---|---|---|---|
| 1 | **Crítica** | O Apache da porta 80 (`app-web`, `E:\docker`) monta `E:\xampp\htdocs` inteiro. Confirmado: `http://localhost/Ouvidoria/.env` (segredo JWT e senha do banco), `…/tabela registro_2026.xlsx` (dados de saúde, 1,9 MB) e `…/../ouvidoria-antes-da-importacao.sql` respondem 200. Hoje só a própria máquina alcança (bind 127.0.0.1), mas qualquer processo local e qualquer mudança futura de bind expõem tudo. | Negar `/Ouvidoria` no Apache (o projeto não é servido por ele: Vite na 8085, API na 3012), por `Require all denied` na configuração de `E:\docker` ou por `.htaccess`. Os arquivos **não são movidos** (são a origem da importação). Conferir depois com `curl` que dá 403. **Aplicado em 22/12/2026:** `.htaccess` na pasta do projeto (nega tudo) e `E:\xampp\htdocs\.htaccess` (nega `*.sql`, `*.dump`, `*.sql.gz` e `.env` em qualquer projeto; fora do git). Verificado: `.env`, planilha e os dois dumps passaram de 200 para 403. |
| 2 | **Alta** | API (`app.listen(porta)`) e Vite (`host: true`) escutam em `0.0.0.0`, acessíveis pela rede, com dados reais no banco de desenvolvimento. | API escuta em `HOST` (padrão `127.0.0.1`; o container de produção define `0.0.0.0`). Vite sem `host: true`. |
| 3 | Alta | Nome completo vai na lista mesmo para Sigilo e Anônimo; só a tela o escondia. | Anonimização no servidor (seção própria). |
| 4 | Média | `POST /auth/sair` só apaga o cookie; o token continua válido até expirar. | Se houver sessão válida, incrementa `sessaoVersao` (encerra a sessão em todos os dispositivos). |
| 5 | Média | `/auth/entrar` não roda bcrypt quando o login não existe ou está inativo, e a diferença de tempo revela logins válidos. | Comparar contra um hash fixo falso nesses casos, sempre gastando o mesmo tempo. |
| 6 | Média | `JWT_SECRET` só é exigido não vazio. | `src/index.js` recusa subir com menos de 32 caracteres. |
| 7 | Média | Campo de busca (`q`) sem `autoComplete="off"`: o navegador pode guardar nomes digitados. | `autoComplete="off"` no campo. |
| 8 | Baixa | Contador de falhas de login cresce sem poda. | Podar entradas vencidas ao registrar nova falha. |
| 9 | Baixa | Ao sair, dados ficam em memória na página aberta. | Depois de `/auth/sair`, recarregar a página (`window.location.replace('/')`). |
| 10 | Baixa | Painel com poucos casos por unidade e mês pode reidentificar pessoa. | Sem mudança: o painel só é visto por usuários autorizados; avaliar com o DPO. |
| 11 | Operacional | Dumps e planilhas com dados de saúde ficam em claro no disco. | Registrar no `DEPLOY.md`: disco cifrado (BitLocker), backups cifrados, cópia fora da máquina, descarte do que não for mais necessário. |

Itens 1 e 11 são de ambiente e processo, não de código da aplicação; ficam em `DEPLOY.md` e `CONTEXTO.md`.

## Conteúdo (minuta; validação do DPO e do jurídico antes da produção)

**Termo de uso e confidencialidade**
1. Quem é quem: controlador, encarregado, canal de incidentes.
2. Finalidade e base legal: execução de política pública de saúde e de ouvidoria; LGPD arts. 7º III, 11 II "b" e 23; Lei 13.460/2017.
3. Uso permitido: só para tratar manifestações; consultar apenas o necessário; nada por curiosidade ou interesse pessoal.
4. Proibido: compartilhar login ou senha; foto, print, WhatsApp ou e-mail pessoal com dado de cidadão; levar dado para fora do fluxo (cópia para o OuvidorSUS é o único destino previsto); usar em máquina não confiável; deixar a tela aberta.
5. Anônimo e sigilo: nunca identificar a pessoa em texto copiado ou impresso; revisar o relato antes de copiar.
6. Senha e acesso: pessoal e intransferível; trocar se houver suspeita; sair ao terminar.
7. O que o sistema registra, apenas o que é verdade: autoria e histórico das alterações de registros, os aceites do termo e **quem abriu cada ficha e quando** (trilha de acesso, vista pelo administrador e pelo encarregado). Consulta sem necessidade de serviço é rastreável.
7a. Texto copiado fica na área de transferência: cole só no destino previsto e não o guarde em outro lugar.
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
- `nomeParaLista`: iniciais com partículas ignoradas, nome de uma palavra, vazio, Sigilo (`XXXX`), Anônimo (`null`). A lista nunca devolve o nome completo de Sigilo ou Anônimo, e a de Identificado só traz iniciais; a ficha (`/:id`) segue completa.
- Trilha: abrir ficha grava `ver`, copiar grava `copiar`, lista não grava, repetição em menos de 10 minutos não duplica, só o administrador acessa `/api/acessos` e a resposta não tem nome do cidadão.
- Sair invalida o token antigo (cookie copiado antes do `sair` dá 401).
- Login inexistente, inativo e senha errada respondem igual (mensagem e status); `index.js` recusa `JWT_SECRET` curto.
- Frontend (verificação no navegador): cobertura aparece após 3 min parado e some com clique; conteúdo não é legível por baixo; Início mostra iniciais e `XXXX`.

## Documentação a atualizar

`docs/CONTEXTO.md` (decisões, exposição do Apache e pendências do DPO: retenção da trilha, ROPA/RIPD), `docs/DEPLOY.md` (`HOST`, disco e backups cifrados) e `.env.example` (variáveis `LGPD_*`, `INATIVIDADE_MIN` e `HOST`).
