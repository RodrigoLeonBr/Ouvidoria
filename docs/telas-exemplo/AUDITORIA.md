# Auditoria das telas atuais (13/12/2026)

Skills usadas: `ux-older-people`, `ux-heuristics`, `better-accessibility`. Medições em Edge, janela 1366×768, dados inventados.

**Nota de usabilidade (ux-heuristics): 3/10.** Há um problema que faz perder trabalho e três que atrapalham as tarefas principais.

## Números

| Tela | Letra | Controles abaixo de 44 px | Botões "Copiar" | Altura da página |
|---|---|---|---|---|
| Entrar | 14 px | 3 de 3 | 0 | 1 tela |
| Lista | 14 px | 14 de 14 (menor: 19 px) | 0 | 1 tela |
| Novo registro | 14 px | 44 de 46 | 20 | 1.381 px |
| Registro | 14 px | 56 de 59 | 21 | 1.848 px (2,4 telas) |

Referência para 60+: letra de 18 px, alvo de 44 px no computador, contraste 7:1.

## Problemas, do mais grave ao menor

| Grav. (0–4) | Onde | Problema | Proposta |
|---|---|---|---|
| 4 | Registro | Sair da tela pelo menu ou por "← Lista" com texto não salvo apaga o que foi digitado, sem aviso | **Corrigido em 13/12/2026:** o sistema avisa antes de sair. Falta: salvar rascunho sozinho |
| 3 | Registro | Cerca de 20 campos sem agrupamento; não se sabe o que fazer agora | Passos no cadastro; quadro "O que fazer agora" |
| 3 | Lista, registro | Prazo vencido não aparece em lugar nenhum (destaque estava previsto para a fase 4) | "Atrasado há N dias" na primeira tela |
| 3 | Todas | Salvar, salvar resposta e encaminhar não confirmam que deu certo | Mensagem "✔ Salvo" que permanece |
| 3 | Todas | Letra 14 px e botões pequenos | 19 px, botões de 55 px, controle A− / A+ |
| 2 | Registro | 21 botões "Copiar" iguais competem com o resto | Um "Copiar tudo"; cópia por campo só ao abrir os dados |
| 2 | Registro | "Salvar alterações" fica no meio da página; erro aparece só no topo | Botão junto do que se preenche; erro ao lado do campo (WCAG 3.3.1) |
| 2 | Registro | "Concluir" age sem pedir confirmação | Confirmar em linguagem simples |
| 2 | Todas | Menu não mostra onde se está (sem `aria-current`); título da aba é sempre igual (WCAG 2.4.2) | Item destacado e título por tela |
| 1 | Lista | 6 filtros antes dos resultados | Um campo de busca e 3 botões grandes |
| 1 | Geral | Termos como "rascunho", "Em análise", "REG, protocolo" sem explicação | Frases curtas do dia a dia |

## Já está bom

Rótulos visíveis em todos os campos, controles nativos do navegador, ordem do teclado lógica, foco visível, tema claro, datas dd/mm/aaaa.

## Não verificado

Leitor de tela, zoom de 200% nas telas atuais, uso real pelos dois servidores.

## Telas de exemplo

Abrir com dois cliques: `1-inicio.html`, `2-novo-registro.html`, `3-acompanhar.html`, `4-como-esta-hoje.html` (fotos do sistema atual, para comparar). Os `.png` servem para imprimir.

Medido nos exemplos: contraste mínimo 9,8:1, menor alvo 55 px, sem rolagem lateral (1366 e 375 px).

Ideias nas telas que **ainda não existem** no sistema: rascunho salvo sozinho, aviso de atraso, contadores da tela inicial, "Ajuda", A− / A+. Não seguimos à risca: botões de 64 px e barra inferior (pensados para celular) e microfone nos campos.

## Roteiro para mostrar aos dois servidores

Sem explicar antes, pedir e só observar:

1. "Uma senhora ligou reclamando. Registre."
2. "O que está atrasado hoje?"
3. "Chegou a resposta do PA. Guarde no sistema."
4. "Ache o registro da Maria."

Anotar onde a pessoa para, pergunta ou clica errado. Perguntar no fim: a letra está boa? Que palavra não entendeu?
