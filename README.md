# Ouvidoria SUS Americana

Registro, acompanhamento e resposta das manifestações de ouvidoria, com apoio ao lançamento no OuvidorSUS.

Situação: fases 1 e 2 prontas (login, usuários, unidades, registros, encaminhamentos, respostas e carta).

## Rodar

Precisa de Node 22, MariaDB e um `.env` (modelo em `.env.example`).

```bash
npm ci
npm --prefix frontend ci
npm run migrar
npm run criar-admin -- seu.login Seu Nome
npm run dev:api   # terminal 1
npm run dev:web   # terminal 2, http://localhost:8085
```

- [Especificação](docs/superpowers/specs/2026-12-13-ouvidoria-design.md)
- [Fases](docs/superpowers/plans/2026-12-13-roadmap.md)
- [Deploy](docs/DEPLOY.md)
