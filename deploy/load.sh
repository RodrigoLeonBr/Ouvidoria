#!/bin/sh
# Servidor fraco: carrega as imagens prontas e sobe tudo. NÃO compila nada.
# Pré: ouvidoria-deploy.tar + docker-compose.yml + .env no diretório ATUAL (a pasta pacote/).
# Uso: cd /opt/ouvidoria && sh load.sh
set -e

TAR=ouvidoria-deploy.tar

[ -f "$TAR" ]               || { echo "faltou $TAR"; exit 1; }
[ -f docker-compose.yml ]   || { echo "faltou docker-compose.yml"; exit 1; }
[ -f .env ]                 || { echo "faltou .env (copie de env.example e preencha DB_PASS e JWT_SECRET)"; exit 1; }

echo "==> docker load $TAR (api + web + banco)"
docker load -i "$TAR"

# a API só fica saudável com as tabelas criadas, e o web espera a API saudável:
# por isso banco e API sobem primeiro, migra-se, e só depois sobe o web.
echo "==> subindo banco e API"
SERVICOS=$(docker compose config --services | grep -v '^web$')
docker compose up -d $SERVICOS

echo "==> migrar o banco (tenta de novo enquanto o banco inicia)"
i=0
until docker compose exec -T api npx sequelize-cli db:migrate; do
  i=$((i + 1))
  [ "$i" -lt 30 ] || { echo "migração falhou; veja: docker compose logs db api"; exit 1; }
  sleep 4
done

echo "==> subindo o web (espera a API ficar saudável)"
docker compose up -d --wait --wait-timeout 180

# disco curto: remove imagens antigas que ficaram sem tag
docker image prune -f >/dev/null

PORTA=$(sed -n 's/^WEB_PORT=\([0-9]*\).*/\1/p' .env | tail -n 1)
echo "OK -> app em http://<SERVIDOR>:${PORTA:-8085}"
echo "Primeiro acesso: docker compose exec api node scripts/criar-admin.js <login> <nome completo>"
echo "Levar os dados do desenvolvimento: bash db-import.sh <arquivo.sql.gz.enc>"
