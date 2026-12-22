# Deploy (mesmo modelo do OSS)

> Planejado. Os scripts e o compose nascem na fase 5; este roteiro é revisado quando forem testados.

1. **Na máquina de desenvolvimento:** `pwsh scripts/docker-save.ps1` gera `ouvidoria-deploy.tar`.
2. **Copiar ao servidor:** o `.tar`, `docker-compose.deploy.yml`, `scripts/deploy-load.sh` e o `.env` de produção.
3. **No servidor:** `sh deploy-load.sh` carrega a imagem, sobe e migra.

`.env` de produção: `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASS`, `DB_NAME=ouvidoria`, `JWT_SECRET` (aleatório e diferente do de desenvolvimento), `WEB_PORT=8085`.

- Atrás de proxy: `TRUST_PROXY=1` (senão o bloqueio de login vê o IP do proxy). Com `NODE_ENV=production` o cookie sai só por HTTPS (`COOKIE_SECURE` sobrescreve). O proxy/nginx do frontend deve enviar CSP, `X-Frame-Options` e HSTS.
- Usuário do banco só com direitos sobre `ouvidoria`, nunca `root`.
- Backup diário com `mariadb-dump ouvidoria`, cópia fora da máquina, restauração testada.
- Dados de saúde: preferir HTTPS também na rede interna.
