# Pet shop API (NestJS). Context: the repository root (see compose.yaml). Before the build:
# `pnpm docker:prepare` (packs the framework libraries into vendor/).
#
# 1. build: installs the workspace (with the libraries from vendor/), compiles the domain, the seed, the business layer,
#    the data and the backend, and bundles the server into a single file (dist/main.js, with Nest, Express and pg inside);
# 2. final: just Node and the dist/ folder, as an unprivileged user.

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
