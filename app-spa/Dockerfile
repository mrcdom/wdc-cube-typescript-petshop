# O SPA do pet shop servido pelo nginx, que repassa /api ao backend (serviço `api` do compose). Contexto: a raiz do
# repositório. Antes do build: `pnpm docker:prepare` (o workspace pede as bibliotecas do framework).

FROM node:24-slim AS build
RUN npm install -g pnpm@11.3.0
WORKDIR /repo
COPY . .
RUN node scripts/docker-overrides.mjs
RUN pnpm install --no-frozen-lockfile --filter "petshop-app-spa..."
RUN pnpm --filter petshop-presentation run build && pnpm --filter petshop-app-spa run build

FROM nginx:1-alpine AS web
COPY app-spa/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/app-spa/build /usr/share/nginx/html
EXPOSE 80
