# The pet shop SPA served by nginx, which forwards /api to the backend (the compose `api` service). Context: the
# repository root.

FROM node:24-slim AS build
RUN npm install -g pnpm@11.3.0
WORKDIR /repo
COPY . .
RUN pnpm install --frozen-lockfile --filter "petshop-frontend-app-spa..."
RUN pnpm --filter petshop-frontend-presentation run build && pnpm --filter petshop-frontend-app-spa run build

FROM nginx:1-alpine AS web
COPY sources/frontend/app-spa/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/sources/frontend/app-spa/build /usr/share/nginx/html
EXPOSE 80
