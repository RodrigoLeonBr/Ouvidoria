# Ouvidoria SUS Americana: descritivo para design

Documento para desenhar as telas. Autossuficiente: pode ser colado inteiro numa conversa de design.
Fonte de verdade das regras: `superpowers/specs/2026-12-13-ouvidoria-design.md`.

**Situação:** ✅ = já existe (visual simples) · 🔜 = previsto

## 1. O projeto

Sistema web local para controlar as manifestações das ouvidorias da Saúde de Americana/SP e servir de ponte com o OuvidorSUS (sistema federal). Substitui uma planilha e arquivos `.doc`.

A ponte é **copiar e colar**: não há integração automática. As unidades de saúde não usam este sistema; aqui se registra para onde a manifestação foi, o que voltou e a resposta final que será colada no OuvidorSUS.

- Poucos usuários, uso diário, principalmente em computador na rede local.
- Interface em português do Brasil. Datas dd/mm/aaaa.
- Tarefa principal: digitar, encontrar, acompanhar prazo, copiar.

### Perfis

| Perfil | Acessa |
|---|---|
| Ouvidor | Registros, encaminhamentos, respostas, painel |
| Administrador | Tudo acima, mais usuários, unidades e importação |

### Fluxo do registro

`Rascunho → Registrado → Encaminhado → Em análise → Respondido → Concluído`

| Status | Significado | Ações disponíveis |
|---|---|---|
| Rascunho | Pode ter qualquer campo vazio, sem número REG | Salvar, Registrar (gera REG), Excluir |
| Registrado | Ganhou número REG | Encaminhar, Concluir |
| Encaminhado | Tem encaminhamento aberto | Responder, Em análise, Concluir |
| Em análise | Unidade avisou que está tratando | Responder, Concluir |
| Respondido | Todas as unidades responderam | Gerar carta, Concluir |
| Concluído | Resposta devolvida ao OuvidorSUS | Reabrir |
| Cancelado 🔜 | Criado por engano ou duplicado; mantém o REG | Reativar |

### Regras que afetam o desenho

- **Anônimo ou Sigilo:** aviso visível; nome, endereço, contato não têm botão copiar e não saem em carta, "Copiar tudo" nem impressão. Na lista, aparece "Anônimo"/"Sigilo" no lugar do nome.
- **Alterações não salvas:** aviso na tela; outras ações ficam bloqueadas; ao sair, caixa "Você ainda não salvou" (Continuar editando / Sair sem salvar).
- **Edição simultânea:** mensagem "Registro alterado por outra pessoa. Recarregue."
- **Prazo:** 15 dias corridos por encaminhamento (editável). Prazo legal de referência: 30 dias.
- **Confirmações:** excluir rascunho, remover encaminhamento, substituir texto pela carta.

## 2. Campos

### 2.1 Registro (manifestação)

Obrigatórios para gerar o REG: Classificação, Identificação, Meio. Depois de registrado, também Data do registro.

| Grupo sugerido | Campo | Tipo | Valores / observação |
|---|---|---|---|
| Identificação do registro | REG | automático | Número sequencial; alguns antigos têm sufixo (ex.: 90001-B) |
| | Protocolo | texto | Do OuvidorSUS |
| | Data do registro | data | Preenchida ao registrar |
| | Status | automático | Ver fluxo |
| | Classificação | lista | Solicitação, Reclamação, Elogio, Denúncia, Informação, Sugestão |
| | Identificação | lista | Identificado, Anônimo, Sigilo |
| | Meio | lista | Telefônico, Presencial, E-mail, DOGES, Ouvidoria PMA, 0800, OuvidorSES, 1Doc, Carta |
| Cidadão | Nome | texto | |
| | Sexo | lista | Feminino, Masculino, Não informado |
| | Endereço, Bairro, CEP | texto | |
| | E-mail, Telefone, Celular | texto | |
| Assunto | Unidade citada | texto com sugestões | |
| | Especialidade | texto com sugestões | |
| | Motivo | texto com sugestões | |
| | Medicamento | texto com sugestões | |
| | Assunto | texto | |
| | Relato | texto longo | Campo mais lido |
| Resposta | Resposta para o OuvidorSUS | texto longo | Carta gerada e editável |
| | Data de conclusão | automática | |

Todo campo tem botão **Copiar** (mostra "Copiado", "Vazio" ou "Falhou").

### 2.2 Encaminhamento (um por unidade, vários por registro)

| Campo | Tipo |
|---|---|
| Unidade | lista das unidades ativas |
| Enviado em | data automática |
| Prazo | data (vazio: 15 dias) |
| Respondido em | data |
| Resposta da unidade | texto longo |

Reencaminhar cria nova linha, sem apagar a anterior. Só dá para remover encaminhamento sem resposta.

### 2.3 Histórico

Quando · quem · campo · valor anterior → valor novo. Somente leitura, mais recente primeiro.

### 2.4 Usuário

Nome, Login, Perfil (Ouvidor/Administrador), Ativo. Senha temporária gerada pelo sistema e mostrada uma única vez.

### 2.5 Unidade

Nome, Ativa, Outras grafias (apelidos usados para unificar a importação).

Unidades iniciais: Central de Regulação, Coordenação UBS, Hospital Municipal, Núcleo de Especialidades, Transporte Social, Saúde Bucal, Assistência Farmacêutica, UPA São José, PA Zanaga, UVISA, Farmácia de Ação Judicial, NAC, UPA Dona Rosa, Planejamento, UNACON, UAD, Atenção Especializada, CAPS Adulto, CAPS Infantil, Central 192, CAPS AD, Recursos Humanos, Farmácia Central, Diretoria Administrativa, Fundo Municipal de Saúde, DRS Campinas.

## 3. Telas

Cabeçalho comum: nome do sistema, menu (Painel 🔜, Registros, Usuários, Unidades), nome do usuário, Sair.

### 3.1 Entrar ✅
Login, Senha, botão Entrar, mensagem de erro.

### 3.2 Criar senha ✅
Obrigatória no primeiro acesso. Senha atual, senha nova (10 ou mais caracteres), repetir.

### 3.3 Lista de registros ✅ (destaque de prazo 🔜)
- Botão **Novo registro**.
- Filtros: REG/protocolo/nome, Status, Unidade, Classificação, De, Até. Botão Filtrar.
- Total de resultados.
- Tabela: REG, Data, Status, Classificação, Cidadão, Unidades.
- Paginação de 50.
- 🔜 Destacar prazo **vencido** e **a vencer** (com texto ou ícone, não só cor).

### 3.4 Registro (tela principal) ✅
1. Topo: voltar à lista, "REG nnnnn" ou "Rascunho", selo de status, Copiar tudo, ações do status.
2. Avisos: erro, alterações não salvas, anônimo/sigilo.
3. Formulário do registro (grupos do item 2.1).
4. Resposta para o OuvidorSUS: texto grande, Gerar carta, Copiar, Imprimir carta.
5. Salvar rascunho / Salvar alterações.
6. Encaminhamentos: um cartão por unidade e linha "novo encaminhamento".
7. Histórico recolhido.

Oportunidades para o design: hoje é uma coluna longa; agrupar os campos, mostrar o fluxo de status, manter Salvar sempre à vista e destacar o prazo de cada encaminhamento.

### 3.5 Carta impressa ✅
Só o texto, sem menu nem botões:

```
Americana, {data por extenso}.

Cidadão: {nome}   REG - {reg}  {protocolo}

Conforme a manifestação registrada na Ouvidoria no dia {data_registro} e
encaminhada à unidade {unidade}, que providenciou a seguinte resposta:

{resposta}
```
Com várias unidades, um parágrafo para cada.

### 3.6 Usuários ✅ (administrador)
Formulário de criação; tabela Nome, Login, Perfil; ações Redefinir senha, Ativar/Desativar; aviso com a senha temporária.

### 3.7 Unidades ✅ (administrador)
Adicionar unidade; tabela Unidade, Outras grafias (removíveis), ações Renomear, + Grafia, Ativar/Desativar.

### 3.8 Painel 🔜
Baseado no painel atual "Ouvidoria do SUS de Americana, 2026".

- **Filtros:** unidade responsável, mês inicial, mês final, limpar.
- **Resumo em texto:** total, % fechadas, tempo médio, em aberto, fora do prazo.
- **Indicadores:** registradas; fechadas; em análise e encaminhadas; % fechadas (meta 90%); fechadas no prazo de 15 dias; dentro do prazo legal de 30 dias (Lei 13.460/2017); tempo médio e mediana; elogios por reclamação.
- **Gráficos:** manifestações por mês e situação (barras empilhadas); tempo médio por tipo, mês a mês (linhas, com marca de 15 dias); fechadas por faixa de tempo; em aberto por tempo de espera. Faixas: até 15, 16 a 30, 31 a 60, 61 a 90, mais de 90 dias.
- **Tabelas:** por tipo (total, fechadas, em aberto, % fechadas, tempo médio, mediana, % no prazo); por unidade (total, fechadas, % fechadas, tempo médio, % no prazo, reclamações, elogios; clicar filtra).
- **Rankings:** principais motivos; especialidades e exames mais pedidos; serviços mais citados em reclamações; canais de entrada; perfil (sexo e identificação).

### Sem tela
Importação da planilha e dos `.doc` (🔜) roda por linha de comando.

## 4. Fora do escopo

Integração por API, login das unidades, anexos, envio de e-mail, app de celular.

## 5. Dados para o protótipo

Usar **somente dados inventados** (dados reais são de saúde, protegidos pela LGPD).

| REG | Data | Status | Classificação | Cidadão | Unidade |
|---|---|---|---|---|---|
| 90001 | 01/12/2026 | Encaminhado (vencido) | Reclamação | Maria Exemplo | UPA São José |
| 90002 | 08/12/2026 | Em análise (a vencer) | Solicitação | Sigilo | Central de Regulação |
| 90003 | 10/12/2026 | Respondido | Elogio | João Fictício | Hospital Municipal |
| rascunho | | Rascunho | | | |

## 6. Diretrizes visuais

Público inclui pessoas 60+. Vêm da [auditoria das telas atuais](telas-exemplo/AUDITORIA.md); os exemplos em `telas-exemplo/` já as seguem.

- Letra base 19 px, com controle A− / A+. Alvos de clique de 55 px (mínimo 44). Contraste mínimo 7:1.
- Cores: fundo `#fbfaf6`, papel `#fff`, texto `#14181f`, texto fraco `#3d444f`, borda `#6b7280`, principal `#0b4a38`, principal escuro `#06311f`, destaque claro `#e3f1ea`, aviso `#ffedb0` sobre `#3d2600`, foco `#c25400`.
- Fonte Segoe UI / system-ui. Menu lateral com a página atual destacada. Título próprio em cada tela.
- Palavras do dia a dia; explicar "rascunho", "Em análise", "REG".
- Registro em uma página, em blocos (Cidadão, Assunto, Relato), sem passos; quadro "O que fazer agora" no registro.
- Prazo vencido visível na primeira tela ("Atrasado há N dias"), com texto e não só cor.
- Confirmação que permanece ("✔ Salvo"); erro ao lado do campo; botão Salvar junto do que se preenche.
- Um "Copiar tudo" em destaque; cópia por campo só ao abrir os dados.
- Confirmar "Concluir" em linguagem simples.
- Deve funcionar em 1366×768 e em 375 px, sem rolagem lateral.

Novo encaminhamento é possível em qualquer registro já com REG e não concluído. "Gerar carta" aparece quando há ao menos uma resposta.

Dos exemplos, **entram**: aviso de atraso e contadores na tela inicial. **Não entram**: passos no cadastro, rascunho salvo sozinho, Ajuda, A− / A+. Onde os exemplos mostrarem isso, vale este texto.

## 7. Arquivos e funções

Para quem for implementar o desenho. Stack: React 19 + Vite + TypeScript + Tailwind 4 no navegador; Node 22 + Express + Sequelize + MariaDB na API.

### Telas (`frontend/src/`)

| Arquivo | Função |
|---|---|
| `main.tsx` | Inicia o React com o roteador |
| `App.tsx` | Sessão, cabeçalho, menu, rotas, Sair |
| `pages/Entrar.tsx` | Login |
| `pages/TrocarSenha.tsx` | Senha nova no primeiro acesso |
| `pages/Registros.tsx` | Lista, filtros, paginação |
| `pages/Registro.tsx` | Formulário (`CAMPOS`), ações do status, carta, impressão, histórico |
| `pages/Usuarios.tsx` | Criar, redefinir senha, ativar/desativar |
| `pages/Unidades.tsx` | Criar, renomear, grafias, ativar/desativar |
| `components/Encaminhamentos.tsx` | Encaminhar, responder, remover |
| `components/BotaoCopiar.tsx` | Botão com "Copiado", "Vazio", "Falhou" |
| `components/AvisoSair.tsx` | Caixa "Você ainda não salvou" |
| `api.ts` | `api()`, `br()` (data), `STATUS`, `CLASSIFICACOES`, tipos |
| `copiar.ts` | `copiar()` (com reserva para HTTP), `semNome()` |
| `naoSalvo.ts` | `temAlteracao()`, `telaComAlteracao()` |
| `index.css` | Tailwind e os botões `botao` e `botao-leve` |

### API (`src/`)

| Arquivo | Conteúdo |
|---|---|
| `index.js`, `app.js` | Servidor e montagem das rotas |
| `http.js` | Validação, cookie de sessão, permissões, erros |
| `models.js` | Usuario, Unidade, UnidadeApelido, Manifestacao, Encaminhamento, Historico, Contador |
| `config/db.js`, `db/migrations/` | Conexão e schema |
| `services/manifestacao.js` | `criar`, `editar`, `excluir`, `registrar` (gera REG), `concluir`, `reabrir`, `analise`, `encaminhar`, `responder`, `desfazer`, `calcularStatus` |
| `services/carta.js` | `montarCarta`, `textoCompleto`, `ocultar`, `arrumar` |
| `services/auth.js` | Senha, token, limite de tentativas |
| `services/datas.js` | `hoje`, `somarDias` |
| `services/unidades.js` | `chave` (compara grafias) |
| `scripts/criar-admin.js` | Cria o primeiro administrador |

### Rotas (`/api`)

| Rota | Uso |
|---|---|
| `POST /auth/entrar`, `/auth/sair`, `/auth/senha`; `GET /auth/eu` | Sessão |
| `GET, POST /manifestacoes`; `GET, PUT, DELETE /manifestacoes/:id` | Registros |
| `GET /manifestacoes/sugestoes`, `/manifestacoes/:id/textos` | Sugestões e textos para copiar |
| `POST /manifestacoes/:id/{registrar,analise,concluir,reabrir}` | Fluxo |
| `POST, PATCH, DELETE /manifestacoes/:id/encaminhamentos[/:encId]` | Encaminhamentos |
| `GET, POST, PATCH /unidades`, `.../apelidos` | Unidades |
| `GET, POST, PATCH /usuarios`, `.../redefinir-senha` | Usuários (administrador) |

### Testes (`tests/`)

`auth`, `usuarios`, `unidades`, `manifestacoes`, `carta`, `schema`, `nao-salvo`; `helpers.js` é carregado primeiro.

## 8. Decisões de 19/12/2026 (desenhar junto)

Valem sobre o que estiver acima. Nada disto existe ainda no sistema.

### Início (primeira tela, menu "Início")
Quatro contadores que abrem a lista filtrada: **Atrasados** (só 2026), **A vencer** (3 dias ou menos), **Para devolver** (respondidos, não concluídos), **Sem encaminhamento**.

### Lista
Busca também em assunto e relato. Botão **Exportar** (CSV do resultado filtrado, sem nome, contato nem relato).

### Registro
- **Cancelar registro**: motivo obrigatório; qualquer ouvidor; pode reativar.
- **Carta da Ouvidoria** quando não há encaminhamento: "Conforme a manifestação registrada na Ouvidoria no dia {data_registro}, informamos:" e texto livre.
- **Concluir** com pendência pede confirmação dizendo o que falta.
- Aviso de **protocolo repetido**, com link para o outro registro, sem bloquear.
- Aviso quando passa de **30 dias** sem conclusão (Lei 13.460/2017).

### Carta impressa
Cabeçalho "Prefeitura Municipal de Americana / Secretaria de Saúde / Ouvidoria do SUS", sem brasão. Assinatura com nome e cargo.

### Menu e usuários
**Trocar senha** no menu. Cadastro de usuário ganha o campo **Cargo**. Não há telas de Ajuda nem de Listas.

### Painel
Para os dois perfis, imprimível. Tempo conta do registro à conclusão, em dias corridos. Registro com várias unidades conta uma vez no total e uma vez em cada unidade. Cancelados ficam de fora.
