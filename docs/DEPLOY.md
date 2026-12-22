# Deploy (mesmo modelo do OSS)

Testado em 22/12/2026 numa stack isolada: build, `docker load`, migração do zero, login pelo nginx, exportação e importação do banco.

O servidor fraco **não compila nada**: as imagens são construídas na máquina de desenvolvimento, viajam num `.tar` e o servidor só carrega e sobe. Precisa apenas de Docker com Compose v2.

Arquivos em `deploy/`: `Dockerfile` (API + build do frontend), `Dockerfile.web` + `nginx.conf` (web), `docker-compose.yml` (db opcional + api + web), `env.example`, `save.ps1` (dev), `load.sh` e `db-import.sh` (servidor), `db-export.ps1` (dev). O `.dockerignore` da raiz é lista de permissão: planilha, `.doc`, dumps e `.env` nunca entram na imagem.

## Levar o sistema

1. **Dev:** `pwsh deploy/save.ps1` constrói as imagens e monta `deploy/pacote/` (cerca de 210 MB: API, web e MariaDB 11.8 num só `.tar`).
2. **Copiar** a pasta `pacote/` inteira para o servidor (ex.: `/opt/ouvidoria`).
3. **Servidor:** `cp env.example .env`, preencher `DB_PASS`, `JWT_SECRET` (`openssl rand -hex 32`) e `LGPD_*`.
4. **Servidor:** `sh load.sh` carrega as imagens, sobe o banco e a API, migra e só então sobe o web em `http://SERVIDOR:8085`.
5. **Primeiro acesso:** `docker compose exec api node scripts/criar-admin.js <login> <nome completo>` (a senha temporária aparece no terminal).

Atualizar para uma versão nova: repetir 1, 2 e 4 (o `.env` e o volume do banco ficam). O `load.sh` migra sozinho.

## Levar os dados (opcional)

Sem isso o servidor começa vazio. O dump tem dado de saúde de cidadãos, por isso **só viaja cifrado** (AES-256-GCM, `scripts/cripto.js`).

1. **Dev:** `pwsh deploy/db-export.ps1` pede uma senha (12+ caracteres) e gera `deploy/ouvidoria-dados-AAAAMMDD-HHMM.sql.gz.enc`. O dump não passa em claro pelo disco, e o script confere que o arquivo abre.
2. Copiar o arquivo ao servidor, dentro de `pacote/`. **A senha vai por outro canal**, nunca junto do arquivo; não usar e-mail nem pasta sincronizada.
3. **Servidor:** `bash db-import.sh <arquivo>` (pede a senha e a confirmação `SIM`). **Substitui** todos os dados do banco. Senha errada ou arquivo adulterado não grava nada.
4. Depois de importar, apagar o arquivo `.enc` do servidor e do pendrive.

## Variantes e cuidados

- **Banco já instalado no servidor** (em vez do MariaDB do Docker): no `.env`, `COMPOSE_PROFILES=` vazio e `DB_HOST=host.docker.internal`; o `.tar` leva a imagem do banco mesmo assim.
- **HTTPS:** o `env.example` usa `COOKIE_SECURE=false` porque rede interna costuma ser HTTP, e então o cookie de sessão viaja sem TLS. Com dado de saúde, prefira um proxy TLS na frente do nginx (`COOKIE_SECURE=true`, `TRUST_PROXY=2`).
- A porta do banco não é publicada: só a API o alcança. A API roda como usuário `node`, com sistema de arquivos somente leitura e sem capacidades extras.
- O nginx envia CSP, `X-Frame-Options`, `nosniff` e `Referrer-Policy` no HTML; a API envia os dela no JSON.

## Geral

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
