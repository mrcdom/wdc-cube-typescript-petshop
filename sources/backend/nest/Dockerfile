# API do pet shop (NestJS). Contexto: a raiz do repositório (ver compose.yaml). Antes do build:
# `pnpm docker:prepare` (empacota as bibliotecas do framework em vendor/).
#
# 1. build: instala o workspace (com as bibliotecas de vendor/), compila o domínio, os recursos, os dados e o backend e empacota o
#    servidor num arquivo só (dist/main.js, com o Nest, o Express e o pg dentro);
# 2. final: só o Node e a pasta dist/, como usuário sem privilégios.

FROM node:24-slim AS build
RUN npm install -g pnpm@11.3.0
WORKDIR /repo
COPY . .
RUN node scripts/docker-overrides.mjs
RUN pnpm install --no-frozen-lockfile --filter "petshop-backend-nest..."
RUN pnpm --filter petshop-backend-nest run build

FROM node:24-alpine AS api
ENV NODE_ENV=production PORT=3000 HOST=0.0.0.0
WORKDIR /app
COPY --from=build /repo/sources/backend/nest/dist ./dist
USER node
EXPOSE 3000
HEALTHCHECK --interval=5s --timeout=3s --start-period=30s --retries=10 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"
CMD ["node", "--enable-source-maps", "dist/main.js"]
