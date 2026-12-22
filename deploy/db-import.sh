#!/usr/bin/env bash
# Servidor: importa o dump cifrado gerado por db-export.ps1 no banco do Docker (serviço "db").
# SUBSTITUI os dados atuais do banco. Pré: pasta pacote/ com .env e a stack no ar (sh load.sh).
# Uso: bash db-import.sh <arquivo.sql.gz.enc> [-y]      (a senha do arquivo é pedida; ou DUMP_SENHA no ambiente)
set -euo pipefail

ARQ="${1:-}"
[ -n "$ARQ" ] && [ -f "$ARQ" ] || { echo "uso: bash db-import.sh <arquivo.sql.gz.enc> [-y]"; exit 1; }
[ -f docker-compose.yml ] || { echo "rode dentro da pasta pacote/ (onde está o docker-compose.yml)"; exit 1; }

docker compose ps --status running --services | grep -qx db \
  || { echo "o banco do Docker não está rodando (COMPOSE_PROFILES=db no .env? rode sh load.sh antes)"; exit 1; }

if [ "${2:-}" != "-y" ]; then
  echo "ATENÇÃO: isto SUBSTITUI todos os dados atuais do banco pelos do arquivo. Não tem volta."
  printf 'Digite SIM para continuar: '
  read -r r
  [ "$r" = "SIM" ] || { echo "cancelado"; exit 1; }
fi

if [ -z "${DUMP_SENHA:-}" ]; then
  printf 'Senha do arquivo: '
  read -rs DUMP_SENHA
  echo
fi
export DUMP_SENHA

echo "==> decifrando e importando (a senha é conferida antes de qualquer escrita no banco)"
# decifra para o tubo: senha errada ou arquivo adulterado falha no AES-GCM; pipefail impede importar dump pela metade
docker compose exec -T -e DUMP_SENHA api node scripts/cripto.js dec < "$ARQ" \
  | gunzip \
  | docker compose exec -T db sh -c 'MYSQL_PWD="$MARIADB_PASSWORD" exec mariadb -u"$MARIADB_USER" "$MARIADB_DATABASE"'

echo "==> migrar (aplica migrações mais novas que o dump)"
docker compose exec -T api npx sequelize-cli db:migrate

echo "OK: dados importados. Quem estava logado precisa entrar de novo."
