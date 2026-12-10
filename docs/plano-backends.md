# Plano: dois backends (service worker e NestJS + PostgreSQL 19)

O pet shop passa a ter duas distribuições com a mesma API REST e as mesmas regras:

- **autocontida** (`app-standalone`): views + API num service worker, dados em memória com diário no IndexedDB;
- **cliente-servidor** (`app-spa` + `backend-nest`): SPA comum que fala com um backend NestJS sobre PostgreSQL 19
  (Docker, via Colima nesta máquina).

As regras de negócio existem uma vez só (`core`), sobre interfaces de repositório. Cada backend implementa os
repositórios com uma biblioteca do framework portado do Java (`wdc-framework-*`, em
`wdc-cube-typescript/libs`, ramo `persistence-port`).

## Pacotes

| Pacote | Conteúdo | Depende de |
| --- | --- | --- |
| `contract` | tipos da API REST (feito) | — |
| `presentation`, `views-solid`, `app-standalone`, `app-spa` | como hoje | contract |
| `core` (`petshop-core`) | entidades persistentes, `XxxCriteria` e `XxxRepository` por entidade; serviços (as regras dos recursos de hoje, assíncronas, em transação); validação de entrada; mensagens da API (en/pt/it); geração da semente; a **tabela de rotas** neutra (método, caminho, perfis, função) e o roteador `Request → Response` | contract, wdc-framework-domain |
| `data-memory` | repositórios sobre `wdc-framework-memory`, diário (IndexedDB e memória), o service worker | core, wdc-framework-memory |
| `data-sql` | esquema SQL (migrações), tabelas tipadas, repositórios sobre `wdc-framework-sql`, carga da semente | core, wdc-framework-sql |
| `backend-nest` | aplicativo NestJS: controladores por área que chamam os serviços do `core`, guarda de sessão e perfil, idioma (`Accept-Language`), filtro de exceções → `{ code, message }`; transações por `wdc-framework-persistence` (`pg`); `Dockerfile` e `compose.yaml` (postgres:19 + backend + nginx servindo o `app-spa`) | core, data-sql, wdc-framework-persistence |

`api/` deixa de existir: o que é regra vai para `core`, o que é armazenamento em memória para `data-memory`.

## Decisões

- **Mesma API nos dois lados, provada por teste:** os testes HTTP de hoje (`api/test`) viram uma suíte comum que roda
  contra o roteador do `core` com `data-memory` e contra o `backend-nest` (PGlite no CI; PostgreSQL 19 com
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

1. `core` + `data-memory` com o worker: a distribuição autocontida volta a funcionar igual, agora sobre o framework
   (a suíte HTTP de hoje passa sem mudar resultados).
2. `data-sql` (esquema, repositórios) + suíte HTTP no PGlite.
3. `backend-nest` + Docker compose + `app-spa`; suíte HTTP contra o Nest em PostgreSQL 19; teste no navegador.
4. Documentação (README, `docs/levantamento.md`).

## Estado da fase 1 (base pronta)

```
core/          petshop-core — roteador neutro (route.ts, router.ts, server.ts), http/query/validate, i18n da API,
               util, images, seed (semente determinística), resources (as rotas)
  src/data/    context.ts (DataContext: idioma, hoje/agora, usuário), criteria.ts (21 XxxCriteria),
               repositories.ts (21 XxxRepository + regras comuns), petshop-data.ts (PetshopData, FileStore,
               PetshopBackend, DemoControl), schema.ts (linhas guardadas, com colunas de tradução), localized.ts
data-memory/   petshop-data-memory — tables.ts (MemoryTables + mapeamento dos critérios por idioma),
               repository.ts (MemoryRepository genérico), backend.ts (MemoryBackend: semente + diário, onCommit,
               exclusive; createMemoryApi), journal.ts / idb-journal.ts, worker.ts
api-test/      petshop-api-test — a suíte HTTP comum (roteador do core + data-memory) e os testes da base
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
`campaigns` (cada uma em `core/src/resources/<área>.ts`). **Todas já migraram** (o adaptador `ctx.db` foi removido); o roteiro fica como referência para áreas novas. Passo a passo para uma área:

1. **Troque `ctx.db` por `ctx.data` no arquivo da área.** Cada coleção tem o seu repositório
   (`especies` → `species`, `racas` → `breeds`, `tutores` → `customers`, `vacinas` → `vaccines`,
   `prontuario` → `medicalNotes`, `servicos` → `services`, `atendimentos` → `visits`, `categorias` → `categories`,
   `fornecedores` → `suppliers`, `produtos` → `products`, `estoque` → `stock`, `movimentos` → `stockMovements`,
   `pedidos` → `purchaseOrders`, `vendas` → `sales`, `caixas` → `cashRegisters`, `campanhas` → `campaigns`,
   `arquivos` → `fileRecords`, `unidades` → `units`, `usuarios` → `users`, `senhas` → `passwords`). Tudo é
   assíncrono: `run` vira `async run` e as funções auxiliares devolvem `Promise`.

   | Antes (`ctx.db`) | Depois (`ctx.data`) |
   | --- | --- |
   | `c('x').get(id)` (`undefined`) | `await x.fetchById(id)` (`null`) |
   | `c('x').all()` | `await x.list(new XCriteria())` |
   | `c('x').by('campo', v)` / `all().filter(...)` | `await x.list(new XCriteria().campo().eq(v))` (filtre o que o critério não cobre em memória) |
   | `c('x').all().find(...)` por chave natural | `(await x.fetch(criteria, 0, 1))[0]` |
   | `c('x').all().some(...)` | `(await x.count(criteria)) > 0` |
   | `insert('x', campos)` | `await x.create(campos)` |
   | `put('x', registro)` / `patch(...)` | `await x.save({ ...registro, ...campos })` |
   | `remove('x', id)` | `await x.delete(new XCriteria().xId().eq(id))` |
   | `ctx.server.now()` / `today()` | `ctx.data.context.now()` / `today()` |
   | `unitOf` / `assertUnit` legados | `await unitOf(ctx)` / `await assertUnit(ctx, id)` |
   | `ctx.server.journal.putBlob/getBlob` | `ctx.data.files.put/get` |

2. **Critério que falta:** acrescente o método em `core/src/data/criteria.ts` (na classe da entidade) e o mapeamento
   em `data-memory/src/tables.ts` (`addCriterion(nome, coluna)`; texto traduzível com `t('campo')`; lista com
   `anyItem`). Critério ligado sem mapeamento é recusado (erro), nunca ignorado.
3. **Ajudantes comuns: use `resources/shared-data.ts`** (`customerRow`, `petRow`, `visitRow`, `saleRow`,
   `productRow`, `categoryPath`, `userName`, `lastActivity`, `memo`...): recebem `ctx.data` e devolvem `Promise`
   (`await customerRow(ctx.data, c, today)`). `memo(data, chave, [data.visits, ...], async () => ...)` guarda por versão só se todos os repositórios
   dados oferecerem `version()` (a memória oferece; o SQL não, e então recalcula sempre); liste em `deps` toda
   coleção que o cálculo lê. O `memo` guarda a promessa: chamadas simultâneas (`Promise.all` de linhas) dividem o
   mesmo cálculo.
4. **Nada de `throw` depois de gravar esperando que a gravação fique:** o pedido roda numa transação e o erro a
   desfaz. Validar antes de gravar continua sendo o padrão.
5. **Rode** `pnpm typecheck && pnpm test`. A suíte HTTP (`api-test`) é a prova: as respostas não mudam.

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

`data-sql/` (petshop-data-sql): `migrations.ts` (esquema em migrações versionadas, `migrate(executor)`), `tables.ts`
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
- **Suíte:** `api-test/test/common` roda sobre memória, PGlite e (com `PETSHOP_PG_URL`) PostgreSQL;
  `test/memory` e `test/sql` são os testes próprios de cada um. Cada base de teste é cópia de um modelo semeado.
- **PGlite é uma sessão só:** nenhum fluxo do núcleo usa `requiresNew`; a partida (migração + carga) roda num
  `required`.

Ajustes no núcleo (hipóteses que só a memória sustentava):

- `memo` sem `version()` guarda o cálculo durante o pedido (antes recalculava a cada chamada: `customerRow` de 2400
  tutores relia atendimentos e vendas 2400 vezes).
- `productRows` lê categorias, fornecedores e estoque uma vez (`productRowsOf`), em vez de várias leituras por produto.
- O painel não usa mais o sentinela `'...T23:59\u0000'` (o PostgreSQL recusa o caractere nulo): "depois de hoje" é
  `start >= amanhã`.
