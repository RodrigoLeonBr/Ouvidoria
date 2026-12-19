# Guia de design da Ouvidoria

Consultar **antes de criar ou mudar qualquer tela**. Regras de negócio: [especificação](../superpowers/specs/2026-12-13-ouvidoria-design.md). Se os dois divergirem, vale a especificação.

## Arquivos

| Onde | O quê |
|---|---|
| [tema.css](tema.css) | Cores (4 paletas, claro e escuro) e nomes para o Tailwind |
| [exemplos/index.html](exemplos/index.html) | Telas aprovadas, abrem no navegador, dados inventados |
| [fontes/](fontes/) | Originais do canvas (`.dc.html`), para reimportar ou editar |

Canvas (privado): https://claude.ai/artifact/7DXRANxPtz4kP1sjRMHJPk

Os exemplos mostram **aparência**, não regra. Contadores, gráficos e nomes são fictícios. O exemplo de usuários e unidades mostra o conteúdo; o cabeçalho azul gigante dele ainda não foi aprovado. As telas de administrador usam fontes da internet (Inter, Space Grotesk, Bricolage) só no protótipo: no sistema, usar Segoe UI.

## Dois públicos, um sistema

- **Ouvidoras (muitas 60+):** simples e prático. Uma coisa principal por tela, palavras do dia a dia. Modelo: `ouvidora-inicio-*` e `ouvidora-registro-*`.
- **Administrador (painel):** mais denso e marcante (números grandes, gráficos). Modelo: `admin-painel-*`. Mesmas cores e componentes.

## Cores

Nunca escrever cor fixa (`#123a6b`, `bg-blue-700`, `text-slate-900`). Usar os nomes:

| Uso | Classes |
|---|---|
| Fundo da página / cartão | `bg-bg` / `bg-papel` |
| Texto / texto secundário | `text-texto` / `text-fraco` |
| Borda de campo e cartão / divisória | `border-borda` / `border-linha` |
| Botão principal | `bg-pri text-pri-txt` |
| Título colorido, botão secundário, link | `text-forte` |
| Menu lateral / item atual | `bg-menu text-menu-txt` / `bg-ativo text-ativo-txt` |
| Destaque calmo (respondido, status) | `bg-suave text-suave-txt` |
| Atrasado / a vencer | `bg-aviso text-aviso-txt` / `bg-aviso2 text-aviso-txt` |
| Sem ação pendente | `bg-neutro text-texto` |
| Foco do teclado | `outline-foco` (já no estilo base) |
| Séries de gráfico | `bg-s1`, `bg-s2` (nessa ordem) |

Paleta e fundo vêm do perfil de aparência que o administrador aplica: `data-paleta` e `data-fundo` no `<html>`. Padrão: azul, claro. Toda tela nova deve ser conferida em **claro e escuro**.

## Letra e medidas

| Item | Valor |
|---|---|
| Fonte | `'Segoe UI', system-ui, sans-serif` (sem fonte da internet: rede local) |
| Texto | 19 px; no tamanho padrão nada abaixo de 16 px (painel: mínimo 14 px). Cada pessoa ajusta com A− / A+ no menu (70% a 150%, gravado no usuário): usar `rem`, não `px`, em letra |
| Título da tela | 36 px, negrito |
| Título de bloco | 26 px |
| Botão e campo | altura 55 px no tamanho padrão (mínimo 44), em `rem`: acompanham o A− / A+ |
| Botão principal da tela | 60 a 64 px |
| Espaço entre blocos / dentro do bloco | 24 px / 16 px |
| Cantos | campo e botão 10 px; cartão 14 px |
| Borda | 2 px |

Contraste de texto: 7:1 nas telas das ouvidoras (mínimo aceitável no painel: 4,5:1).

## Estrutura da tela

- Menu lateral com a página atual destacada; em tela estreita o menu passa para cima do conteúdo. Funciona em 1366×768 e 375 px, sem rolagem lateral.
- Um título por tela. Ação principal no alto, visível sem rolar.
- Formulário em blocos com título (Cidadão, Assunto, Relato), em uma página, sem passos.
- Botão Salvar logo abaixo do que se preenche.
- Listas das ouvidoras em cartões (número, pessoa, situação, um botão). Tabela só no painel e na administração, dentro de `overflow-x-auto`.

## Responsivo

Toda tela funciona de 375 px a telas largas, **sem rolagem lateral** na página. Conferir em 375×812, 768×1024 e 1366×768.

| Parte | Tela larga | Estreita (até 860 px) |
|---|---|---|
| Menu | coluna de 250 px | faixa no alto, itens lado a lado com texto (sem ícone "hambúrguer"); nome do usuário sai |
| Margem do conteúdo | 28 a 40 px | 16 px |
| Contadores e campos | várias colunas (`auto-fit`, mínimo 210 a 260 px) | uma coluna |
| Cartão de registro | tudo numa linha | quebra em linhas, botão por último |
| Tabela (painel e administração) | inteira | rola dentro da própria caixa (`overflow-x-auto`) |
| Título grande (administração) | 72 px | 40 px |

- Preferir `flex-wrap` e `grid` com `auto-fit` a larguras fixas; em linha flexível, `min-w-0` no conteúdo.
- No celular o texto continua com 19 px e os alvos com 55 px (mínimo 44).
- Impressão da carta não muda com a largura.

## Componentes

| Componente | Receita |
|---|---|
| Botão principal | classe `botao` |
| Botão secundário | classe `botao-leve` |
| Cartão / bloco | classe `cartao` |
| Situação | selo arredondado com **texto** ("Atrasado há 3 dias"), nunca só cor |
| "O que fazer agora" | faixa `bg-aviso` no alto do registro: situação, próxima ação em uma frase, um botão |
| Contadores do Início | número grande, nome, explicação; clicável e com `aria-pressed` |
| Confirmação | "✔ Salvo" / "✔ Copiado" que permanece, com `role="status"` |
| Erro | ao lado do campo, `role="alert"`, dizendo o que fazer |
| Caixa de confirmação | linguagem simples, botões com verbo ("Sair sem salvar", não "OK") |

As classes `botao`, `botao-leve` e `cartao` entram no código pelo [plano de aplicação](../superpowers/plans/2026-12-19-aplicar-design.md).

## Texto

- Português do Brasil, data dd/mm/aaaa.
- Verbo no botão: "Novo registro", "Guardar resposta", "Copiar tudo".
- Explicar na tela: "REG", "rascunho", "Em análise".
- Anônimo ou Sigilo: aparece a palavra no lugar do nome, sem botão de copiar dado pessoal.

## Não usar

Tela de Ajuda, cadastro em passos, salvamento automático, emoji como ícone, ícone sem texto, informação só por cor, texto cinza claro, ação escondida em "passar o mouse".

## Checklist de tela nova

1. Parte do exemplo mais parecido em `exemplos/`.
2. Só cores de `tema.css`; conferida em claro, escuro e em outra paleta.
3. Alvos ≥ 44 px, foco visível, todo campo com rótulo, tudo acessível por teclado.
4. Sem rolagem lateral em 1366×768 e 375 px.
5. Atraso, erro e sucesso escritos em palavras.
6. Sigilo e anônimo sem dados pessoais em cópia e impressão.
