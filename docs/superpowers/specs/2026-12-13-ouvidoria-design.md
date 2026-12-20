# Ouvidoria SUS Americana — especificação de desenho (13/12/2026)

## Objetivo

Controlar localmente os registros das ouvidorias da Saúde e servir de ponte com o OuvidorSUS. Substitui a planilha `tabela registro_2026.xlsx` e os arquivos `.doc` do servidor de arquivos, que está fora do ar.

As unidades **não** usam este sistema: recebem a manifestação pelo OuvidorSUS. Aqui se registra para onde foi, o que voltou e a resposta normalizada que retorna ao OuvidorSUS. Não há integração por API; a ponte é copiar e colar.

## Decisões

| Tema | Decisão |
|---|---|
| Stack | Node 22 + Express + Sequelize (mysql2) + React 19 + Vite + TypeScript + Tailwind 4, como no OSS |
| Banco | MariaDB (`app-db`), banco `ouvidoria` |
| Portas dev | API 3012, Vite 8085 (proxy `/api`) |
| Produção | Outro servidor, imagem Docker pronta (`docker save`), porta única 8085 |
| Sem | Redis, filas, websockets, IA, envio de e-mail |

## Perfis

- **administrador**: usuários, unidades, importação. Classificação e Meio são listas fixas no código.
- **ouvidor**: registros, encaminhamentos, respostas, painel.

Cada pessoa tem login e senha próprios (bcrypt, mínimo 10 caracteres, troca obrigatória no primeiro acesso). O administrador cria usuários e redefine senhas. Sessão por JWT em cookie `httpOnly`, `SameSite=Strict`. Login com limite de tentativas.

## Fluxo do registro

`rascunho → registrado → encaminhado → em_analise → respondido → concluido`

- **rascunho**: salvo com qualquer campo vazio, sem número REG. Editável. Único estado que pode ser excluído.
- **registrado**: recebe o REG seguinte (transação com trava, sem repetição).
- **encaminhado**: ao menos um encaminhamento aberto.
- **em_analise**: a unidade avisou que está tratando.
- **respondido**: todos os encaminhamentos têm resposta.
- **concluido**: resposta devolvida ao OuvidorSUS; guarda `data_conclusao`. Pode ser reaberto, com registro no histórico.
- **cancelado**: registro com REG criado por engano ou duplicado. Qualquer ouvidor cancela, com motivo obrigatório; mantém o REG, fica fora dos indicadores e pode ser reativado (volta à situação anterior). Tudo no histórico.

Registro pode ser atualizado em qualquer estado; toda alteração vai para o histórico (quem, quando, campo, valor anterior).

Encaminhamento é uma linha por unidade: data, prazo (padrão data + 15 dias corridos, editável), data e texto da resposta. Reencaminhar cria nova linha; a anterior permanece. Encaminhamento **sem resposta** pode ser removido (engano), com registro no histórico. Registrar (gerar REG) exige classificação, identificação e meio.

## Dados

| Tabela | Campos principais |
|---|---|
| `usuario` | nome, login, senha_hash, perfil, ativo, trocar_senha, sessao_versao |
| `unidade` | nome, ativa |
| `unidade_apelido` | grafia da planilha → unidade_id |
| `manifestacao` | reg (texto, único, nulo no rascunho), protocolo, status, classificacao, identificacao, sexo, meio, nome, endereco, bairro, cep, email, telefone, celular, assunto, relato, motivo, medicamento, unidade_citada, especialidade, resposta_final, data_registro, data_conclusao, criado_por, versao |
| `encaminhamento` | manifestacao_id, unidade_id, data_envio, prazo, data_resposta, resposta |
| `historico` | manifestacao_id, usuario_id, quando, campo, antes, depois |
| `contador` | numeração do REG (início 45673; a fase 3 ajusta após importar) |

- `reg` é texto porque há sufixos (`43419-B`, `45060-2`, `45263b`).
- Classificação: Solicitação, Reclamação, Elogio, Denúncia, Informação, Sugestão.
- Identificação: Identificado, Anônimo, Sigilo.
- Meio: Telefônico, Presencial, E-mail, DOGES, Ouvidoria PMA, 0800, OuvidorSES, 1Doc, Carta.
- Motivo, medicamento e especialidade: texto livre com sugestão dos valores já usados.

## Ponte com o OuvidorSUS

- Todo campo exibido tem botão **copiar**; a tela tem **copiar tudo**.
- `navigator.clipboard` só existe em HTTPS ou `localhost`. Na rede local por HTTP, usar `document.execCommand('copy')` como reserva.
- **Resposta normalizada**, montada a partir das respostas das unidades e editável antes de copiar:

```
Americana, {data por extenso}.

Cidadão: {nome}   REG - {reg}  {protocolo}

Conforme a manifestação registrada na Ouvidoria no dia {data_registro} e
encaminhada à unidade {unidade}, que providenciou a seguinte resposta:

{resposta}
```

  Com várias unidades, um parágrafo "encaminhada à unidade X…" para cada. Limpeza automática: espaços repetidos, linhas em branco em excesso, assinatura de e-mail não é removida (o ouvidor revisa).
- **Anônimo ou Sigilo**: carta, "copiar tudo" e texto de encaminhamento saem sem nome, endereço, e-mail e telefone; os botões de copiar da tela também retiram o nome. O nome digitado em relato e respostas é substituído; partes do nome e outros dados no texto não são detectados: o ouvidor revisa.
- Imprimir a carta pelo navegador (CSS de impressão).

## Telas

1. Entrar / trocar senha.
2. Lista: busca por REG, protocolo, nome, assunto, relato; filtros por status, unidade, classificação, período; destaque de prazo vencido e a vencer.
3. Registro: formulário (rascunho), encaminhamentos, respostas, resposta final, histórico.
4. Painel: indicadores do artefato "Ouvidoria do SUS de Americana, 2026" (a ler no plano da fase 4).
5. Administração: usuários, unidades e apelidos.

## Importação

Script de linha de comando, repetível sem duplicar (chave = `reg`).

- Planilha: abas mensais; ignorar `Plan1`, `Plan2` e linhas só com número (45674–45685 são pré-numeração). Próximo REG: **45674**, se a planilha não avançar até a virada.
- Status: Fechado → concluido; Encaminhado e Reencaminhado → encaminhado; Em análise → em_analise; vazio → registrado.
- Unidades: unificar grafias pela tabela de apelidos (33 grafias).
- `.doc` (228 REGs, todos presentes na planilha): extrair com `antiword` dados do cidadão, assunto, relato e relato. Medido em 19/12/2026: a pasta `11 - novembro` só tem cartas de encaminhamento, mas `velho/<ano>/cadastro de respostas` tem as de resposta: o texto depois de "providenciou a seguinte resposta:" vai em `encaminhamento.resposta` (fase 3b). Arquivos `ok` são cópias ou quase cópias (nas amostras, só muda a assinatura); usar um por REG.
- Planilha não tem data do registro: usa-se a data do encaminhamento. Data impossível (antes de 2025 ou no futuro) fica em branco e sai no relatório.
- Relatório ao final: importados, ignorados, `.doc` não interpretados.

## Erros e segurança

- Validação na entrada da API (zod); consultas sempre parametrizadas pelo ORM.
- Edição simultânea: a API recusa gravação sobre versão antiga (coluna `versao`; `atualizado_em` só tem precisão de segundo) e a tela avisa.
- Dados de saúde (LGPD): planilha, `.doc`, `.env` e dumps fora do git; nada é enviado a serviço externo; logs sem relato nem dados do cidadão.
- Backup diário do banco (`mariadb-dump`), descrito em `docs/DEPLOY.md`.

## Testes

`node:test` contra o banco `ouvidoria_test`: numeração REG, transições de status, permissão por perfil, carta normalizada (inclusive sigilo), leitura da planilha.

## Fora do escopo

Integração por API com OuvidorSUS, login de unidades, anexos, envio de e-mail, app de celular.

## Decisões de 19/12/2026 (revisão de funções e telas)

Ainda não implementadas.

- **Cancelar registro**: ver Fluxo do registro.
- **Carta da Ouvidoria**, para resposta sem encaminhamento: mesma abertura da carta normal e "Conforme a manifestação registrada na Ouvidoria no dia {data_registro}, informamos:" seguido de texto livre.
- **Carta impressa**: cabeçalho "Prefeitura Municipal de Americana / Secretaria de Saúde / Ouvidoria do SUS", sem brasão; assinatura com nome e cargo de quem imprime. `usuario` ganha o campo **cargo**.
- **Concluir com pendência** continua permitido, com confirmação que diz o que falta.
- **Trocar a própria senha** pelo menu, a qualquer momento.
- **Protocolo repetido**: avisa, com link para o registro existente, sem bloquear.
- **Exportar CSV** do resultado filtrado: REG, protocolo, data, status, classificação, meio, unidades, prazo, data de conclusão, assunto, motivo. Sem nome, contato nem relato.
- **Prazos**: "a vencer" = faltam 3 dias ou menos. Aviso no registro quando passa de 30 dias da data do registro sem conclusão (Lei 13.460/2017).
- **Início** (primeira tela): contadores Atrasados, A vencer, Para devolver (respondidos não concluídos) e Sem encaminhamento, cada um abrindo a lista filtrada. Atrasados conta só registros de 2026; os anteriores continuam pesquisáveis.
- **Registro**: uma página em blocos (Cidadão, Assunto, Relato), sem passos. Salvar manual com aviso ao sair; sem salvamento automático.
- Sem tela Ajuda, sem tela Listas. Letra base 19 px; A− / A+ no menu, gravado como preferência de cada usuário (decisão de 19/12/2026, substitui "sem A− / A+").
- **Painel**: os dois perfis, imprimível pelo navegador. Tempo de atendimento e prazos de 15/30 dias contam da data do registro até a conclusão, em dias corridos (conferir com o painel atual na fase 4). Registro com várias unidades conta uma vez no total e uma vez em cada unidade.
- **Importação**: rodar de novo não sobrescreve registro existente; traz os novos e lista as diferenças no relatório.

## Decisões de 19/12/2026 (visual e aparência)

Ainda não implementadas. Protótipo: [Ouvidoria SUS — opções de design](https://claude.ai/artifact/7DXRANxPtz4kP1sjRMHJPk) (privado, só o dono abre; dados inventados).

- **Telas das ouvidoras**: opção A (menu lateral; Início com os quatro contadores filtrando a lista; Registro em blocos com o quadro "O que fazer agora" e "Copiar tudo"). Letra base 19 px, alvos de 55 px (mínimo 44). A opção B (Início por tarefas) foi descartada.
- **Painel**: desenho "Admin 1", em versão clara e escura.
- **Paleta padrão**: azul (principal `#123a6b`, principal escuro `#0a2444`, destaque claro `#e3ecfa`; no fundo escuro, principal `#9cc2ff`). Substitui o verde sugerido no descritivo de telas.
- **Perfis de aparência**: nome, cor principal (azul, verde, roxo ou grafite) e fundo (claro ou escuro). Só o administrador cria, edita e aplica, numa tela "Aparência" com prévia. Um perfil fica em uso e vale para todas as pessoas e telas; não há escolha individual.
- **Implementação**: tabela de perfis de aparência por migração nova (um em uso); todos leem o perfil em uso, só o administrador grava; cores como variáveis CSS consumidas pelo Tailwind, sem cor fixa nas telas. Aviso, atraso e foco não mudam com a paleta (só com o fundo claro/escuro).
