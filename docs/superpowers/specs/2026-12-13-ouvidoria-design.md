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

- **administrador**: usuários, unidades, listas, importação.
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
2. Lista: busca por REG, protocolo, nome; filtros por status, unidade, classificação, período; destaque de prazo vencido e a vencer.
3. Registro: formulário (rascunho), encaminhamentos, respostas, resposta final, histórico.
4. Painel: indicadores do artefato "Ouvidoria do SUS de Americana, 2026" (a ler no plano da fase 4).
5. Administração: usuários, unidades e apelidos.

## Importação

Script de linha de comando, repetível sem duplicar (chave = `reg`).

- Planilha: abas mensais; ignorar `Plan1`, `Plan2` e linhas só com número (45674–45685 são pré-numeração). Próximo REG: **45674**, se a planilha não avançar até a virada.
- Status: Fechado → concluido; Encaminhado e Reencaminhado → encaminhado; Em análise → em_analise; vazio → registrado.
- Unidades: unificar grafias pela tabela de apelidos (33 grafias).
- `.doc` (228 REGs, todos presentes na planilha): extrair com `antiword` dados do cidadão, assunto, relato e, nas cartas de resposta ("providenciou a seguinte resposta"), a resposta. Arquivos `ok` são cópias ou quase cópias (nas amostras, só muda a assinatura); usar um por REG.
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
