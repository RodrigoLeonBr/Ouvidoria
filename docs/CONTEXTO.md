# Contexto do projeto

Para retomar o trabalho sem o histórico da conversa. Atualizado em 19/12/2026.

## O problema

O servidor de arquivos da Ouvidoria da Saúde está fora. Os registros viviam em planilha e `.doc`. Este sistema controla localmente os registros e é a ponte (copiar e colar) com o OuvidorSUS. As unidades recebem pelo OuvidorSUS e não usam o sistema.

## Onde estamos

| Fase | Situação |
|---|---|
| 1. Base: login, usuários, unidades | concluída e verificada no navegador |
| 2. Registro, REG, encaminhamento, resposta, cópia, carta | concluída e verificada no navegador ([plano](superpowers/plans/2026-12-13-fase2-registro.md)) |
| 3. Importação da planilha e dos `.doc` | concluída em 20/12/2026: 2.295 registros, 228 com carta; ver abaixo |
| 4. Prazos e painel | não iniciada |
| 5. Produção | não iniciada; `DEPLOY.md` ainda não testado |
| LGPD: termo, senha, sessão, anonimização, trilha | concluída em 22/12/2026 ([plano](superpowers/plans/2026-12-22-lgpd-acesso.md)) |

Git na `main`, remoto `origin` em https://github.com/RodrigoLeonBr/Ouvidoria (repositório público: nunca versionar dado de cidadão nem segredo).

Pendente com o dono: criar o próprio administrador (`npm run criar-admin -- <login> <nome>`). As contas `demo` e `demo.ouvidor` do banco local estão desativadas.

## Decisões

- Node + React (escolha do dono), como o projeto OSS, com menos camadas: rotas, serviços só onde há regra, modelos.
- Sem integração por API com o OuvidorSUS, sem Redis, sem IA, sem e-mail.
- Senha própria por pessoa; sessão em cookie, revalidada no banco a cada requisição (`sessao_versao`).
- Gravações exigem o cabeçalho `X-Ouvidoria`, porque outros apps da máquina contam como mesmo site.

- Visual (19/12/2026): opção A do protótipo, paleta azul, perfis de aparência claro/escuro definidos pelo administrador. Implementado em 19/12/2026 (na `main`): tema, menu lateral, tela Aparência. Depois, no mesmo dia: registro em blocos, lista, usuários e unidades em cartões, letra A−/A+ por usuário, Início, Painel e Trocar senha no menu. Ficam: "O que fazer agora", cancelar registro, carta da Ouvidoria, cargo/assinatura, exportar CSV, aviso de protocolo repetido e dos 30 dias, gráfico de tempo médio por tipo. O Painel ainda não foi conferido com o painel atual (depende da importação).
- **LGPD (22/12/2026):** termo versionado com aceite anual (`aceite_termo`), trilha de quem abriu cada registro (`acesso_registro`, só o administrador lê; também registra quem altera/encaminha, pois essas rotas devolvem a ficha), nomes anonimizados nas listas (iniciais; `XXXX` em Sigilo), tela protegida após 3 min parado, sessão de 30 min deslizantes (teto 8 h), senha de 12+ caracteres com regras. Spec: `superpowers/specs/2026-12-22-lgpd-acesso-design.md`. Texto do termo é minuta: o DPO e o jurídico validam antes da produção.
- **Pendências do DPO:** prazo de retenção da trilha de acesso, ROPA/RIPD, política de descarte, direitos dos titulares (tramitam pelo OuvidorSUS).
- **Apache do `E:\docker`** monta `E:\xampp\htdocs` inteiro; `.htaccess` no projeto e na raiz do htdocs dão 403 em `.env`, planilha e dumps. Conferir com `curl` ao criar dump novo.

## Aprendizados

- **Situação e prazos:** a regra está em `src/services/situacao.js` e repetida em `frontend/src/prazo.ts`; mudar as duas.
- **Cores:** `frontend/src/tema.css` é cópia de `docs/design/tema.css`; mudar os dois.
- **Cópia na tela:** botão novo que copie texto livre passa por `semNome` (`frontend/src/copiar.ts`), mesma regra de `src/services/carta.js`.
- **Alteração de registro:** sempre por `alterar()` em `src/services/manifestacao.js` (trava, `versao`, histórico).
- **Ordem nos testes:** carregar `tests/helpers.js` antes de qualquer `src/`. Ao contrário, o teste roda no banco de desenvolvimento e apaga os usuários. `helpers` agora recusa outro banco.
- **`npm audit`:** 7 alertas moderados vêm de dependências indiretas do Sequelize e da CLI; a correção automática rebaixa versões. Não aplicar `--force`.
- **`.doc` antigos:** `antiword -m UTF-8.txt` (no Git Bash) lê com acentos certos.
- **Arquivos `ok`:** são cópias ou quase cópias do `.doc` de mesmo número.
- **Navegador:** os erros 401 (antes do login) e 409 (grafia repetida) no console são esperados.

## Dados da planilha (contagens de 13/12/2026)

2.307 linhas com REG, de 43383 a 45685, sem repetição; há sufixos (`43419-B`, `45060-2`, `45263b`). As linhas 45674 a 45685 são pré-numeração: o último preenchido é 45673. Prazo usado: 15 dias. 33 grafias de unidade. 228 REGs têm `.doc`.

## Importação (fase 3)

`ANTIWORD=/mingw64/bin/antiword npm run importar -- "tabela registro_2026.xlsx" "11 - novembro" --usuario <login> [--gravar]`. Sem `--gravar` só relata. Rodar de novo não duplica nem sobrescreve; lista diferenças. Gravados 2.295 registros (os 12 números pré-impressos, 45674 a 45685, ficam de fora); contador em 45673, próximo 45674. Não há cartas de resposta nos `.doc`. Data do registro = data do encaminhamento; datas impossíveis ficam em branco (4 registros sem data nem encaminhamento). "Unidade citada" entra como escrita na planilha. Backup anterior: `../ouvidoria-antes-da-importacao.sql`.

**Fase 3b (20/12/2026): cartas de `velho/2026`.** `npm run importar -- "tabela registro_2026.xlsx" "velho/2026" --usuario <login> --completar [--gravar]` (com `ANTIWORD` como acima). Desce em todas as subpastas; `cadastro de respostas` = cartas de resposta, o resto = encaminhamento; o REG vem do nome do arquivo (`45060-2` e `450602` são o mesmo). Com `--completar`, registro existente só recebe campo vazio (nunca sobrescreve, sem histórico, `versao` igual) e a resposta vai em `encaminhamento.resposta`. Gravado: 2.294 registros com relato, 2.119 respostas. Ficaram de fora: 9 cartas de outro modelo (sem interpretar, listadas no relatório), 4 REGs com resposta mas sem encaminhamento (datas impossíveis na planilha), 5 REGs com resposta de duas unidades (textos juntos; revisar: 43682, 44839, 45019, 45020, 45040). `velho/` guarda 2020 a 2025 também (uma planilha por ano), não importados; está no `.gitignore`. Backup: `../ouvidoria-antes-da-fase3b.sql`.

## Onde ler

- [Especificação](superpowers/specs/2026-12-13-ouvidoria-design.md), fonte de verdade
- [Fases](superpowers/plans/2026-12-13-roadmap.md)
- [Plano da fase 1](superpowers/plans/2026-12-13-fase1-base.md)
- [Guia de design](design/README.md) e [plano para aplicá-lo](superpowers/plans/2026-12-19-aplicar-design.md)
- [Deploy](DEPLOY.md)
