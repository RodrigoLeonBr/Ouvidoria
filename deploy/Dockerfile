# syntax=docker/dockerfile:1
# Construído na máquina de desenvolvimento (deploy/save.ps1); o servidor só carrega a imagem pronta.

# Estágio 1: build do frontend (Vite + TypeScript)
FROM node:22-alpine AS frontend-build
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# Estágio 2: API. O dist do frontend vai junto só para o Dockerfile.web copiá-lo (a API não o serve).
FROM node:22-alpine
WORKDIR /usr/src/app
RUN apk add --no-cache dumb-init
# npm ci com devDependencies: o sequelize-cli roda as migrações no servidor.
# NODE_ENV=production vem depois, senão o npm ci omitiria o sequelize-cli.
COPY package.json package-lock.json ./
RUN npm ci
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3012
COPY .sequelizerc ./
COPY src ./src
COPY scripts/criar-admin.js scripts/cripto.js ./scripts/
COPY --from=frontend-build /app/frontend/dist ./frontend/dist
USER node
EXPOSE 3012
CMD ["dumb-init", "node", "src/index.js"]
