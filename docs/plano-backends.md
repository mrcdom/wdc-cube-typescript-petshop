# Plano: dois backends (service worker e NestJS + PostgreSQL 19)

O pet shop passa a ter duas distribuições com a mesma API REST e as mesmas regras:

- **autocontida** (`app-standalone`): views + API num service worker, dados em memória com diário no IndexedDB;
- **cliente-servidor** (`app-spa` + `sources/backend/nest`): SPA comum que fala com um backend NestJS sobre PostgreSQL 19
  (Docker, via Colima nesta máquina).

As regras de negócio existem uma vez só (`core`), sobre interfaces de repositório. Cada backend implementa os
repositórios com uma biblioteca do framework portado do Java (`wdc-framework-*`, em
`wdc-cube-typescript/libs`, ramo `persistence-port`).

> **Pastas e pacotes (reorganização):** os projetos estão em `sources/{shared,backend,frontend}`. O antigo `core`
> (`petshop-core`) se dividiu em `sources/backend/domain` (`petshop-backend-domain`: dados, critérios, repositórios,
> semente) e `sources/backend/resources` (`petshop-backend-resources`: Resources, roteador, sessão, i18n); `data-memory`
> é `sources/backend/memory`, sem o service worker, que foi para `sources/backend/worker`; `data-sql` é
> `sources/backend/sql`; `backend-nest` é `sources/backend/nest`; `api-test` é `sources/backend/test`. O texto abaixo
> guarda os nomes da época onde narra a história.

## Pacotes

| Pacote                                                     | Conteúdo                                                                                                                                                                                                                                                                                                           | Depende de                                |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------- |
| `api` (`petshop-shared-api`)                               | a API REST por ações (substituiu `contract`; ver `docs/plano-api-acoes.md`)                                                                                                                                                                                                                                        | —                                         |
| `presentation`, `views-solid`, `app-standalone`, `app-spa` | como hoje                                                                                                                                                                                                                                                                                                          | api                                       |
| `core` (`petshop-core`)                                    | entidades persistentes, `XxxCriteria` e `XxxRepository` por entidade; serviços (as regras dos recursos de hoje, assíncronas, em transação); validação de entrada; mensagens da API (en/pt/it); geração da semente; os Resources (um por ação de `petshop-shared-api`) e o roteador `Request → Response`            | api, wdc-framework-domain                 |
| `sources/backend/memory`                                   | repositórios sobre `wdc-framework-memory`, diário (IndexedDB e memória), o service worker                                                                                                                                                                                                                          | core, wdc-framework-memory                |
| `sources/backend/sql`                                      | esquema SQL (migrações), tabelas tipadas, repositórios sobre `wdc-framework-sql`, carga da semente                                                                                                                                                                                                                 | core, wdc-framework-sql                   |
| `sources/backend/nest`                                     | aplicativo NestJS: controladores por área que chamam os serviços do `core`, guarda de sessão e perfil, idioma (`Accept-Language`), filtro de exceções → `{ code, message }`; transações por `wdc-framework-persistence` (`pg`); `Dockerfile` e `compose.yaml` (postgres:19 + backend + nginx servindo o `app-spa`) | core, data-sql, wdc-framework-persistence |

O `sources/shared/api/` de então (o servidor em memória) deixou de existir: o que era regra foi para `core`, o armazenamento em
memória para `sources/backend/memory`. Hoje `sources/shared/api/` é outro pacote, o `petshop-shared-api` (as ações).

## Decisões

- **Mesma API nos dois lados, provada por teste:** os testes HTTP de hoje (`api/test`) viram uma suíte comum que roda
  contra o roteador do `core` com `sources/backend/memory` e contra o `sources/backend/nest` (PGlite no CI; PostgreSQL 19 com
  `PETSHOP_PG_URL`).
- **Textos traduzíveis:** colunas por idioma (`name`, `name_pt`, `name_it`). O idioma do pedido é contexto da execução
  (no Nest, `AsyncLocalStorage`; no worker, um pedido de cada vez). Na leitura, o campo do mapeamento é a expressão
  `COALESCE(name_pt, name)` (SQL) ou a função equivalente (memória); na gravação, o repositório grava a coluna do
  idioma, com as mesmas regras de hoje (`store/localized.ts`).
- **Ordenação de texto:** colunas de texto com `COLLATE "C"`, como a memória; ordenações "por nome" que a tela mostra
  usam a comparação do idioma no serviço quando o volume é pequeno (como hoje).
- **Semente:** a mesma geração determinística para os dois; o PostgreSQL a carrega na primeira partida (ou por
  `pnpm --filter backend-nest seed`), a memória ao abrir.
- **Transações:** cada pedido que escreve roda em `required`; no worker, dentro de `exclusive()` da memória.
- **Arquivos (fotos, anexos):** worker no IndexedDB (como hoje); Nest numa tabela `bytea` (simples, cabe na
  demonstração).

## Fases

1. ✅ `core` + `sources/backend/memory` com o worker: a distribuição autocontida volta a funcionar igual, agora sobre o
   framework (a suíte HTTP de hoje passa sem mudar resultados).
2. ✅ `sources/backend/sql` (esquema, repositórios) + suíte HTTP no PGlite.
3. ✅ `sources/backend/nest` + Docker compose + `app-spa`; suíte HTTP contra o Nest em PostgreSQL 19; teste no navegador.
   Os serviços tipados e os controladores por área vieram com a API por ações (`docs/plano-api-acoes.md`): um
   controlador por assunto, e o adaptador genérico saiu.
4. Documentação (README, `docs/levantamento.md`).

## Estado da fase 1 (base pronta)

```
core/          (hoje sources/backend/domain + sources/backend/resources) — roteador neutro (route.ts, router.ts, server.ts), http/query/validate, i18n da API,
               util, images, seed (semente determinística), resources (as rotas)
  src/data/    context.ts (DataContext: idioma, hoje/agora, usuário), criteria.ts (21 XxxCriteria),
               repositories.ts (21 XxxRepository + regras comuns), petshop-data.ts (PetshopData, FileStore,
               PetshopBackend, DemoControl), schema.ts (linhas guardadas, com colunas de tradução), localized.ts
sources/backend/memory/   petshop-backend-memory (worker.ts e idb-journal.ts hoje em sources/backend/worker) — tables.ts (MemoryTables + mapeamento dos critérios por idioma),
               repository.ts (MemoryRepository genérico), backend.ts (MemoryBackend: semente + diário, onCommit,
               exclusive; createMemoryApi), journal.ts / idb-journal.ts, worker.ts
sources/backend/test/      petshop-backend-test — a suíte HTTP comum (roteador do core + data-memory) e os testes da base
```

Decisões tomadas na base:

- **Chaves:** `number` (sequência da tabela; `create` dá o próximo id), `string` nas espécies, e no estoque a chave
  `StockLevelKey { productId, unitId }` — na memória a tabela guarda pela chave numérica `stockKey(...)` (a do
  diário, compatível); no SQL será chave primária composta.
- **`list(criteria)` sem teto:** leitura interna dos serviços (estoque, vendas, relatórios). `fetch` segue o `RowCap`
  (sem `limit`, mais de 1000 linhas é `InvalidRequestException`). Listagens ao cliente continuam paginadas.
- **Projeção:** a entidade inteira (a demo não recorta campos); `update` grava a entidade inteira, `save`
  inclui-ou-substitui e devolve a entidade como o contexto a vê.
- **Ordem:** sem `orderBy`, a da tabela (a de inclusão), igual ao `all()` de antes — os resultados não mudam.
- **Transação por pedido:** no `Server.dispatch` do core, toda rota que não é GET roda em
  `data.transactions.required(...)`. Um erro no meio (inclusive `HttpError` de validação) desfaz o que o pedido
  gravou (antes ficava gravado); o commit grava no diário (`onCommit`) antes de a resposta sair. A latência simulada
  acontece fora da vez de atender; no worker, o atendimento roda em `exclusive()`.
- **Idioma:** o `DataContext.locale` vem do `Accept-Language`; os repositórios entregam e gravam no idioma
  (`localize`/`delocalize` do core). Critérios de texto traduzível comparam no idioma (as consultas da memória são
  montadas por idioma). `data.withLocale('pt-BR')` dá os mesmos dados noutro idioma (conteúdo gerado num idioma fixo).

## Como migrar uma área

Áreas migradas: `session`, `units`, `demo`, `files`. Faltam `customers`, `schedule`, `catalog`, `sales`, `reports`,
`campaigns` (cada uma em `sources/backend/resources/src/resources/<área>.ts`). **Todas já migraram** (o adaptador `ctx.db` foi removido); o roteiro fica como referência para áreas novas. Passo a passo para uma área:

1. **Troque `ctx.db` por `ctx.data` no arquivo da área.** Cada coleção tem o seu repositório
   (`especies` → `species`, `racas` → `breeds`, `tutores` → `customers`, `vacinas` → `vaccines`,
   `prontuario` → `medicalNotes`, `servicos` → `services`, `atendimentos` → `visits`, `categorias` → `categories`,
   `fornecedores` → `suppliers`, `produtos` → `products`, `estoque` → `stock`, `movimentos` → `stockMovements`,
   `pedidos` → `purchaseOrders`, `vendas` → `sales`, `caixas` → `cashRegisters`, `campanhas` → `campaigns`,
   `arquivos` → `fileRecords`, `unidades` → `units`, `usuarios` → `users`, `senhas` → `passwords`). Tudo é
   assíncrono: `run` vira `async run` e as funções auxiliares devolvem `Promise`.

   | Antes (`ctx.db`)                              | Depois (`ctx.data`)                                                                          |
   | --------------------------------------------- | -------------------------------------------------------------------------------------------- |
   | `c('x').get(id)` (`undefined`)                | `await x.fetchById(id)` (`null`)                                                             |
   | `c('x').all()`                                | `await x.list(new XCriteria())`                                                              |
   | `c('x').by('campo', v)` / `all().filter(...)` | `await x.list(new XCriteria().campo().eq(v))` (filtre o que o critério não cobre em memória) |
   | `c('x').all().find(...)` por chave natural    | `(await x.fetch(criteria, 0, 1))[0]`                                                         |
   | `c('x').all().some(...)`                      | `(await x.count(criteria)) > 0`                                                              |
   | `insert('x', campos)`                         | `await x.create(campos)`                                                                     |
   | `put('x', registro)` / `patch(...)`           | `await x.save({ ...registro, ...campos })`                                                   |
   | `remove('x', id)`                             | `await x.delete(new XCriteria().xId().eq(id))`                                               |
   | `ctx.server.now()` / `today()`                | `ctx.data.context.now()` / `today()`                                                         |
   | `unitOf` / `assertUnit` legados               | `await unitOf(ctx)` / `await assertUnit(ctx, id)`                                            |
   | `ctx.server.journal.putBlob/getBlob`          | `ctx.data.files.put/get`                                                                     |

2. **Critério que falta:** acrescente o método em `sources/backend/domain/src/data/criteria.ts` (na classe da entidade) e o mapeamento
   em `sources/backend/memory/src/tables.ts` (`addCriterion(nome, coluna)`; texto traduzível com `t('campo')`; lista com
   `anyItem`). Critério ligado sem mapeamento é recusado (erro), nunca ignorado.
3. **Ajudantes comuns: use `resources/shared-data.ts`** (`customerRow`, `petRow`, `visitRow`, `saleRow`,
   `productRow`, `categoryPath`, `userName`, `lastActivity`, `memo`...): recebem `ctx.data` e devolvem `Promise`
   (`await customerRow(ctx.data, c, today)`). `memo(data, chave, [data.visits, ...], async () => ...)` guarda por versão só se todos os repositórios
   dados oferecerem `version()` (a memória oferece; o SQL não, e então recalcula sempre); liste em `deps` toda
   coleção que o cálculo lê. O `memo` guarda a promessa: chamadas simultâneas (`Promise.all` de linhas) dividem o
   mesmo cálculo.
4. **Nada de `throw` depois de gravar esperando que a gravação fique:** o pedido roda numa transação e o erro a
   desfaz. Validar antes de gravar continua sendo o padrão.
5. **Rode** `pnpm typecheck && pnpm test`. A suíte HTTP (`sources/backend/test`) é a prova: as respostas não mudam.

Exemplo (de `units.ts`, `DELETE /usuarios/:id`):

```ts
// antes
run(ctx) {
  const user = getUser(ctx);
  if (user.id === ctx.user.id) throw conflict('units.deleteSelf');
  const now = absMinutes(ctx.server.now());
  const future = ctx.db.c('atendimentos').by('professionalId', user.id).some((v) => v.status !== 'cancelado' && absMinutes(v.start) > now);
  if (future) throw conflict('units.userHasVisits');
  ctx.db.remove('usuarios', user.id);
  ctx.db.remove('senhas', user.id);
  return undefined;
},

// depois
async run(ctx) {
  const user = await getUser(ctx);
  if (user.id === ctx.user.id) throw conflict('units.deleteSelf');
  const now = absMinutes(ctx.data.context.now());
  const visits = await ctx.data.visits.list(new VisitCriteria().professionalId().eq(user.id).status().ne('cancelado'));
  if (visits.some((v) => absMinutes(v.start) > now)) throw conflict('units.userHasVisits');
  await ctx.data.users.delete(new UserCriteria().userId().eq(user.id));
  await ctx.data.passwords.delete(new PasswordCriteria().userId().eq(user.id));
  return undefined;
},
```

E `POST /usuarios`: `ctx.db.c('usuarios').all().some((u) => u.login === login)` virou
`(await ctx.data.users.count(new UserCriteria().login().eq(login))) > 0`, e `ctx.db.insert('usuarios', {...})` virou
`await ctx.data.users.create({...})`.

## Estado da fase 2 (data-sql)

`sources/backend/sql/` (petshop-backend-sql): `migrations.ts` (esquema em migrações versionadas, `migrate(executor)`), `tables.ts`
(tabelas tipadas do wdc-framework-sql, mapeamento campo ↔ coluna e critérios), `repository.ts` (`SqlRepository`, o
mesmo comportamento do repositório em memória), `backend.ts` (`SqlBackend`: transações do `TransactionServiceImpl`,
executor do `TransactionAwareConnectionProvider` com `DataGuard`, carga da semente, demonstração, arquivos `bytea`).

- **jsonb × tabelas filhas:** listas e objetos aninhados (itens e pagamentos das vendas, eventos, movimentos do caixa,
  pesos, telefones, contatos, relações...) ficam em `jsonb`: nenhum critério filtra por campo deles (o único critério
  sobre lista, `usuarios.unitId`, é um `jsonb_array_elements_text`), e os serviços os leem e gravam com o registro.
- **Ordem:** `ORDER BY` a chave; nas espécies (chave textual), a coluna `pos` (identidade = ordem de inclusão).
- **Alterações da demonstração:** `demo_change`, por gatilhos de comando (tabelas de transição), calados na carga.
- **Carga:** um `INSERT ... SELECT FROM jsonb_to_recordset($1)` por lote de 4000 linhas: ~1,2 s no PostgreSQL 19,
  ~1,6 s no PGlite (com os ~0,3 s da geração).
- **Suíte:** `sources/backend/test/test/common` roda sobre memória, PGlite e (com `PETSHOP_PG_URL`) PostgreSQL;
  `test/memory` e `test/sql` são os testes próprios de cada um. Cada base de teste é cópia de um modelo semeado.
- **PGlite é uma sessão só:** nenhum fluxo do núcleo usa `requiresNew`; a partida (migração + carga) roda num
  `required`.

Ajustes no núcleo (hipóteses que só a memória sustentava):

- `memo` sem `version()` guarda o cálculo durante o pedido (antes recalculava a cada chamada: `customerRow` de 2400
  tutores relia atendimentos e vendas 2400 vezes).
- `productRows` lê categorias, fornecedores e estoque uma vez (`productRowsOf`), em vez de várias leituras por produto.
- O painel não usa mais o sentinela `'...T23:59\u0000'` (o PostgreSQL recusa o caractere nulo): "depois de hoje" é
  `start >= amanhã`.

## Estado da fase 3 (backend-nest + Docker)

```
sources/backend/nest/  petshop-backend-nest
  src/create-app.ts                 createPetshopApp({ pool, ... }): SqlBackend + Server do núcleo + AppModule
  src/main.ts / seed.ts             partida (pg.Pool de DATABASE_URL, espera o banco, migra/semeia) / semente de novo
  src/app.module.ts                 provedores globais, middleware, guarda, interceptadores e filtro; áreas em ordem
  src/request-context.ts            AsyncLocalStorage: idioma, relógio, usuário → DataContext → PetshopData
  src/request-context.middleware.ts abre o contexto e lê o corpo (o analisador do Nest fica desligado)
  src/session.guard.ts              token `Bearer demo.<id>.<x>`, perfis (os da ação em `@Action`, ou `@Public`/`@Profiles`)
  src/interceptors.ts               Response do Outcome → Express; latência/falha simuladas; transação `required`
  src/http-error.filter.ts          `{ code, message }` com os estados do roteador neutro
  src/pipes.ts                      IdPipe (404), ObjectBodyPipe (400 badJson/notObject), LenientBodyPipe
  src/session/, src/units/          controladores tipados (@Get/@Post/@Put/@Delete, @Param, @Body, @Headers)
  src/health.controller.ts          GET /api/saude (healthcheck do compose)
  src/<assunto>/                    um controlador por assunto (@Action, @CurrentSession, @Deps → Resource do núcleo)
  src/fallback.controller.ts        404/405 com as mensagens do roteador neutro
  build.mjs                         esbuild: dist/main.js com tudo dentro (a imagem não tem node_modules)
  Dockerfile
sources/frontend/app-spa/Dockerfile, nginx.conf      imagem `web`
compose.yaml                        db (postgres:19, volume, healthcheck) → api (healthy) → web (:8080)
scripts/docker-*.mjs                bibliotecas do framework por vendor/ no build da imagem
```

Decisões:

- **Fronteira núcleo × Nest (histórico; resolvida pela API por ações, `docs/plano-api-acoes.md`: cada rota é uma
  ação com Resource no núcleo e método num controlador do Nest; o adaptador genérico saiu).** Na fase 3, extrair os
  serviços de todas as áreas de uma vez seria reescrever as ~100 rotas (≈3 mil linhas) do núcleo numa fase que é de
  infraestrutura. Ficou assim:
  - `sources/backend/resources/src/services/` — funções `(caller: Caller, id: number, body: Body) → Promise<TipoDoContrato>` com a
    validação e as regras; `Caller = { data, user }` (o `Ctx` do roteador neutro também serve). Feitas: **sessão**
    (`sessionService`) e **unidades/usuários** (`unitService`, com os perfis em `UNIT_PROFILES`). O roteador neutro
    dessas áreas virou só transporte (`resources/session.ts`, `resources/units.ts`), e o Nest tem controladores
    próprios que chamam as mesmas funções.
  - As demais áreas (tutores, agenda, catálogo, vendas, campanhas, relatórios, arquivos, demonstração) passam pelo
    `CoreRoutesController` (`@All('*path')`, registrado por último), que acha a rota na tabela do núcleo e roda
    `run(ctx)` com um `Ctx` montado do pedido. Não é uma casca: o pedido atravessa o mesmo pipeline do Nest (contexto
    por pedido, guarda com os perfis da rota do núcleo, simulação, transação, filtro). O que lhe falta é o Nest
    "ver" cada rota (decoradores, documentação OpenAPI, pipes por parâmetro).
  - **Para terminar, por área:** mover as funções de `resources/<área>.ts` para `services/<área>.ts` com assinatura
    tipada (sem `Ctx`: ids numéricos, corpo como `Body`, consultas como um objeto de filtros lido por uma função de
    transporte comum ao worker e ao Nest), deixar a rota do núcleo como transporte, criar `src/<área>/` no Nest com
    os controladores. Rotas que devolvem `Response` (arquivos, SVG, CSV, 202 das tarefas) precisam de um tipo de
    resultado neutro (`{ status, type, body }`) ou de `@Res()` no controlador. As tarefas lentas (`Server.tasks`) e a
    demonstração (`backend.demo`) podem virar provedores do Nest. Quando todas migrarem, o adaptador genérico sai.
- **Contexto por pedido:** `AsyncLocalStorage` com o idioma (`Accept-Language`), o relógio (do `Server` do núcleo:
  os testes fixam hoje/agora) e o usuário; os dados são abertos nele (`backend.open(DataContext)`) e reabertos com o
  usuário quando a guarda autentica.
- **Corpo:** o analisador do Nest fica desligado; o middleware lê o corpo inteiro e tenta JSON sem olhar o
  `Content-Type` (a regra do roteador neutro). Só quem exige objeto recusa JSON malformado.
- **Transação:** interceptador; todo pedido que não é GET roda em `data.transactions.required` (o
  `TransactionServiceImpl` do framework). A `Response` do núcleo só é escrita no Express depois do commit.
- **Simulação da demonstração** desligada por padrão no servidor (`SERVER_DEMO_CONFIG`, só na primeira carga; a
  configuração gravada no banco vale).
- **Empacotamento:** o núcleo e os dados são publicados com importações relativas sem extensão (resolução
  "Bundler"), que o Node não segue. O tsc gera `lib/` (tipos; a suíte da API lê) e o esbuild gera `dist/main.js` com
  tudo dentro, inclusive o Nest e o pg (3,6 MB): a imagem final é `node:24-alpine` + `dist/`.
- **Bibliotecas do framework no Docker:** `vendor/` por `pnpm pack` + `overrides` só na imagem (ver o README).
- **Builder clássico:** o Docker do Colima nesta máquina não tem o buildx; os Dockerfiles não usam recursos do
  BuildKit (cache de montagem).
- **Prova:** `sources/backend/test` roda `test/common` contra o Nest em processo (porta livre, `fetch`) sobre o PGlite (sempre)
  e o PostgreSQL 19 (`PETSHOP_PG_URL`).

Leituras uma a uma (apontadas na fase 2), medidas no Nest + PostgreSQL 19 e resolvidas com versões em lote das linhas
(`customerRows`, `petRows`, `saleRows`, e o `/estoque` lendo produtos, categorias e fornecedores uma vez):

| Rota                                | Antes  | Depois                 |
| ----------------------------------- | ------ | ---------------------- |
| `GET /tutores` (2400)               | 1,3 s  | 0,2 s                  |
| `GET /pets` (3600)                  | 5,1 s  | 0,03 s                 |
| `GET /vendas`, `/vendas/exportacao` | 16 s   | 0,1 s                  |
| `GET /estoque` (5000)               | 5,1 s  | 0,03 s                 |
| `GET /produtos`                     | 0,04 s | (já em lote na fase 2) |

As demais rotas GET ficaram abaixo de 0,1 s. Resolvido depois:

- **Consultas concorrentes na mesma conexão.** O pg avisava (`DeprecationWarning`: "client.query() when the client is
  already executing a query", recusado no pg 9) por `Promise.all` de leituras do núcleo dentro de transações (login,
  linhas de tutor, relatórios...): todas usam a conexão da transação, que só executa uma consulta por vez. O executor
  do `SqlBackend` passou a enfileirar as consultas de cada conexão (`sources/backend/sql/src/serial-executor.ts`): o núcleo
  continua neutro (fora de transação o paralelismo pelo pool é real), e o tempo não muda (a conexão já era
  sequencial; o pg enfileirava sozinho). O lugar natural seria a `PgConnection` do `wdc-framework-persistence`. A
  suíte sobre o PostgreSQL falha se o pg receber uma consulta com outra na fila (`sources/backend/test/test/support/backends.ts`).
- **Situação do tutor na consulta.** `CustomerCriteria.situation()` (no dia de `on(dia)`) e a ordem `orderBy`
  (`situation`, `balance`, `createdAt`, `id`, com desempate pelo id): o SQL traduz numa expressão (saldo, cadastro e as
  últimas atividades em subconsultas por índice, `customer-situation.ts`); a memória calcula com a última atividade
  guardada pela versão das tabelas. `GET /tutores` pede ao repositório só a página quando não há busca e a ordem é
  dessas; senão filtra no repositório e ordena no serviço (texto pela ordem do português). A carga da semente roda
  `ANALYZE` (sem estatísticas, as subconsultas por linha não usavam os índices).

| Rota (Nest + PostgreSQL 19)                   | Antes  | Depois |
| --------------------------------------------- | ------ | ------ |
| `GET /tutores` (nome)                         | 246 ms | 10 ms  |
| `GET /tutores?situacao=devedor`               | 266 ms | 23 ms  |
| `GET /tutores?situacao=inativo&sort=name:asc` | 240 ms | 21 ms  |
| `GET /tutores?sort=situation:asc`             | 226 ms | 24 ms  |
| `GET /tutores?q=silva`                        | 226 ms | 9 ms   |

As demais (`/vendas`, `/pets`, `/estoque`, `/produtos`, `/painel`, relatórios) ficaram iguais com a fila.
