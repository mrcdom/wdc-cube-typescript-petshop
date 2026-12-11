# Patas & Cia — pet shop com wdc-cube

Sistema interno fictício de uma rede de pet shops com 4 unidades, usado como aplicação de referência da
arquitetura [wdc-cube](https://www.npmjs.com/package/wdc-cube) (places, presenters, scopes, endereço derivado do
estado). As views são em **Solid 2** com **Kobalte**. A mesma API REST (regras em `sources/backend`: `domain` e `resources`) tem dois backends, sobre o
framework de persistência WDC (`wdc-framework-*`, por link local de `../wdc-cube-typescript/libs`). Ver
[docs/plano-backends.md](docs/plano-backends.md).

## Duas distribuições

|           | Autocontida (`app-standalone`)                                       | Cliente-servidor (`app-spa` + `backend-nest`)                           |
| --------- | -------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| API       | service worker do próprio navegador                                  | NestJS 12 (Node)                                                        |
| Dados     | memória (`wdc-framework-memory`), alterações num diário no IndexedDB | PostgreSQL 19 (`wdc-framework-sql` + `wdc-framework-persistence`, `pg`) |
| Como sobe | `pnpm dev`                                                           | `docker compose up` (ou o Nest local + `pnpm dev:spa`)                  |

Usuários (senha **`petshop`**): `ana` (gerente), `bruno` (recepção), `carla` (veterinário), `davi` (banho e tosa),
`elisa` (caixa).

### Autocontida

```bash
pnpm install
pnpm dev        # compila a apresentação e os dados em memória, mantém os tsc -w e sobe o Vite
```

Abra <http://127.0.0.1:5181/>. Nada além do navegador: a API roda no service worker.

### Cliente-servidor em Docker (Colima serve)

```bash
pnpm install
pnpm docker:prepare            # empacota as bibliotecas do framework em vendor/ (ver abaixo)
docker compose up -d --build   # db (postgres:19) → api (Nest) → web (nginx com o SPA)
```

Abra <http://localhost:8080/>. Na primeira partida a API cria o esquema e carrega a semente (~1,2 s); as alterações
ficam no volume `petshop_pgdata` (sobrevivem a `docker compose down`; `down -v` apaga). `pnpm docker:up` faz os dois
passos.

> **Schema changes.** The schema is created once per volume (migration 1). After a change to the tables (such as the
> rename of the tables to English), recreate the volume: `docker compose down -v && docker compose up -d --build`.
> The in-browser demo regenerates on its own when the seed version changes; any other PostgreSQL database created
> with the old schema must be dropped and recreated by hand.

| Serviço | Imagem                                                                                                               | Porta no hospedeiro                  |
| ------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| `db`    | `postgres:19`, volume `pgdata`, healthcheck `pg_isready`                                                             | `127.0.0.1:5433` (`PETSHOP_DB_PORT`) |
| `api`   | `sources/backend/nest/Dockerfile`: Node 24 alpine + `dist/` (servidor num arquivo só), healthcheck `GET /api/health` | — (só na rede do compose)            |
| `web`   | `sources/frontend/app-spa/Dockerfile`: nginx com o build do SPA; `/api/` → `api:3000`                                | `8080` (`PETSHOP_WEB_PORT`)          |

Variáveis da API (`sources/backend/nest/src/main.ts`): `DATABASE_URL` (padrão
`postgres://postgres:petshop@127.0.0.1:5432/petshop`), `PG_POOL_MAX` (10), `PORT` (3000), `HOST` (0.0.0.0), `TZ` (o
relógio da demonstração é o local; no compose, `PETSHOP_TZ`, padrão `America/Sao_Paulo`). A latência e a falha
simuladas da demonstração começam desligadas no servidor (ligam-se em Configurações → Demonstração).
`pnpm --filter petshop-backend-nest seed` semeia a base de novo.

**Bibliotecas do framework no Docker.** Enquanto `wdc-framework-*` não estão no npm, os pacotes as pedem por
`link:../../../../wdc-cube-typescript/libs/...`, fora do contexto de build. `pnpm docker:prepare`
(`scripts/docker-prepare.mjs`) roda `pnpm pack` em cada uma para `vendor/<nome>.tgz` (ignorada pelo git;
`WDC_LIBS` muda a pasta de origem), e os Dockerfiles acrescentam, só dentro da imagem, um `overrides` que troca cada
biblioteca pelo pacote de `vendor/` (`scripts/docker-overrides.mjs`). Quando forem publicadas, basta trocar os `link:`
pela versão e apagar esse passo.

### Desenvolvimento do SPA com o Nest

```bash
docker compose up -d db                                                   # só o PostgreSQL, em 127.0.0.1:5433
DATABASE_URL=postgres://postgres:petshop@127.0.0.1:5433/petshop pnpm dev:nest   # API em :3000
pnpm dev:spa                                                              # SPA em http://127.0.0.1:5182/, /api → :3000
```

`pnpm dev:nest` compila e empacota o backend e o sobe (`petshop-backend-nest start:dev`); o Vite do SPA repassa
`/api` para `PETSHOP_API` (padrão `http://127.0.0.1:3000`).

### Verificação

```bash
pnpm typecheck  # todos os pacotes
pnpm test       # apresentação (sem DOM) e a suíte HTTP da API (Node) sobre cada backend
pnpm build
```

A suíte da API (`sources/backend/test`) roda a mesma bateria (`test/common`) sobre cada backend: o roteador do núcleo com a
memória e com o SQL no PGlite, e o **aplicativo Nest** (em processo, por HTTP) sobre o PGlite — sempre; e o SQL e o
Nest num PostgreSQL 19 real quando `PETSHOP_PG_URL` está definida (cada teste trabalha numa cópia de um banco modelo
semeado, apagada no fim):

```bash
docker run -d --rm --name petshop-pg -e POSTGRES_PASSWORD=petshop -p 55433:5432 postgres:19
PETSHOP_PG_URL=postgres://postgres:petshop@127.0.0.1:55433/postgres pnpm test
docker stop petshop-pg
```

## Estrutura

```
sources/
  shared/
    api/                 petshop-shared-api — a API REST por ações: uma classe por rota (cliente e base do servidor),
                         tipos e erros de cada assunto, HttpClient
  backend/
    domain/              petshop-backend-domain — os dados, sem HTTP: contexto de dados, entidades persistentes,
                         colunas de tradução, critérios e repositórios (interfaces), PetshopBackend, semente
    resources/           petshop-backend-resources — o servidor: os Resources (um por ação), sessão do servidor,
                         roteador neutro (Request → Response), validação, mensagens da API (en/pt/it), imagens SVG
    memory/              petshop-backend-memory — repositórios em memória (wdc-framework-memory), diário (interface e
                         versão em memória), a API pronta sobre eles
    sql/                 petshop-backend-sql — esquema PostgreSQL (migrações), tabelas tipadas e repositórios sobre
                         wdc-framework-sql, carga da semente, backend sobre wdc-framework-persistence
    worker/              petshop-backend-worker — o service worker da distribuição autocontida (diário no IndexedDB)
    nest/                petshop-backend-nest — aplicativo NestJS sobre o SQL: um controlador por assunto (as mesmas
                         ações e Resources), guarda de sessão e perfil, contexto por pedido, filtro de exceções,
                         transações; Dockerfile
    test/                petshop-backend-test — suíte HTTP comum (roteador sobre memória e SQL; o Nest)
  frontend/
    presentation/        petshop-frontend-presentation — places, keys, presenters, scopes, domínio (só .ts, sem view)
    presentation-test/   petshop-frontend-presentation-test — testes da apresentação, sem DOM (Vitest + wdc-cube-test)
    views-solid/         petshop-frontend-views-solid — views Solid 2 + Kobalte e a partida comum (código-fonte)
    app-standalone/      petshop-frontend-app-standalone — autocontido: views + API no service worker (`pnpm dev`,
                         porta 5181)
    app-spa/             petshop-frontend-app-spa — SPA comum: views + backend em /api (`pnpm dev:spa`, porta 5182);
                         Dockerfile e nginx.conf da imagem `web`
scripts/                 docker-prepare.mjs / docker-overrides.mjs (bibliotecas do framework no build do Docker)
compose.yaml             db (postgres:19) + api (Nest) + web (nginx)
```

- A **apresentação** compila com `tsc -b` para `lib/` (decoradores legados do wdc-cube); o renderer e os testes
  leem `lib/`.
- As **views** espelham a árvore da apresentação em `src/modules` (`v-xxx.tsx`, cada área com seu
  `registerViews`, reunidos em `view-catalog.ts`). Scope sem view registrada aparece na tela como "Não abriu".

## Licença

MIT — ver [LICENSE](LICENSE).
