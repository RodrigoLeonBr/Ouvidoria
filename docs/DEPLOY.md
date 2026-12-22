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

## Acesso seguro (LGPD)

- `.env` de produção também precisa de `LGPD_CONTROLADOR`, `LGPD_ENCARREGADO_NOME`, `LGPD_ENCARREGADO_CONTATO` (e `LGPD_INCIDENTE_CONTATO`, opcional). Sem elas o termo mostra "não informado" e a API avisa na subida.
- `HOST=0.0.0.0` só dentro do container; em desenvolvimento a API e o Vite escutam apenas em 127.0.0.1.
- `INATIVIDADE_MIN` (padrão 30) é o tempo sem uso até a sessão cair; o teto absoluto é 8 h.
- `JWT_SECRET` com 32 caracteres ou mais; a API recusa subir com menos.
- O servidor web não pode publicar `.env`, planilhas nem dumps (hoje, `.htaccess` em `E:\xampp\htdocs`; no nginx, `deny`). Em produção, servir só o `dist/` do frontend.
- Discos, dumps e backups com dado de saúde: disco cifrado (BitLocker), backup cifrado e cópia fora da máquina; descartar o que não for mais necessário.
- Mudar o texto do termo: editar `src/termo/conteudo.js` e subir `VERSAO`. Todos aceitam de novo no próximo acesso.
