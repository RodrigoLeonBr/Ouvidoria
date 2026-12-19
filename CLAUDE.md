# CLAUDE.md

## O que é

Controle local das ouvidorias da Saúde de Americana/SP e ponte (copiar e colar) com o OuvidorSUS. Unidades não usam o sistema. UI em pt-BR, datas dd/mm/aaaa, fuso America/Sao_Paulo.

- Para retomar: `docs/CONTEXTO.md` (estado, decisões, aprendizados); atualizar ao fim de cada fase
- Especificação: `docs/superpowers/specs/2026-12-13-ouvidoria-design.md` (fonte de verdade)
- Fases: `docs/superpowers/plans/2026-12-13-roadmap.md`
- Produção: `docs/DEPLOY.md`
- **Telas:** antes de criar ou mudar qualquer tela, seguir `docs/design/README.md` (cores só de `docs/design/tema.css`, exemplos em `docs/design/exemplos/`)

## Estado

Fases 1 (login, usuários, unidades) e 2 (registro, REG, encaminhamento, resposta, cópia, carta) concluídas em 13/12/2026. Próximo: planejar a fase 3 (importação).

- `npm test` (recria o banco `ouvidoria_test`; testes carregam `tests/helpers.js` antes dos modelos)
- `npm run migrar`, `npm run dev:api`, `npm run dev:web` (http://localhost:8085)
- `npm run criar-admin -- <login> <nome completo>`

## Stack

Node 22 + Express + Sequelize/mysql2 + React 19 + Vite + TypeScript + Tailwind 4, MariaDB. Mesma stack do OSS (`E:\xampp\htdocs\oss`) com menos camadas: routes → services (só onde há regra) → models. API 3012, Vite 8085, banco `ouvidoria` no `app-db`. Sem Redis.

## Fluxo de trabalho

superpowers: um plano por fase → execução com TDD → verificação antes de dar por pronto. Schema só muda por migração nova; não editar migração aplicada.

## Dados sensíveis (LGPD)

`tabela registro_2026.xlsx`, `*.doc`, `11 - novembro/` e `demandas recebidas doges.xlsx` têm dados de saúde de cidadãos.

- Nunca no git, em teste, seed, commit, log ou serviço externo. Testes usam dados inventados.
- Não apagar nem mover: são a origem da importação.
- Manifestação anônima ou sigilosa sai sem identificação em qualquer texto copiado ou impresso.

## Regras do domínio

- REG é texto (há sufixos), único, gerado só ao sair do rascunho. Próximo após a importação: 45674.
- Prazo padrão: 15 dias corridos.
- Encaminhar a várias unidades = uma linha por unidade; reencaminhar não apaga.
