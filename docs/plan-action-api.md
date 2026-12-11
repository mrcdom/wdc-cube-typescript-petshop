# Plano: API por ações (XxxVerbo / XxxVerboResource)

A API REST do pet shop deixa de ser descrita por tipos soltos (`contract/`) e objetos de acesso por assunto
(`presentation/**/*.api.ts`) e passa a ser descrita por **uma classe por ação**. A mesma classe é o cliente (no
apresentador) e a base do servidor (`XxxVerboResource`, no worker e no Nest). A semântica da API não muda: as
rotas, os corpos e as respostas continuam os de hoje; muda a forma de declarar e de chamar.

## Pacote `sources/shared/api/` (petshop-shared-api)

Substitui `contract/`. Roda em qualquer lugar (sem DOM, sem Node): o navegador, o service worker e o Node o usam.

```
api/src/
  rest_types.ts            tipos e estruturas comuns a toda a API: Session, RestOutcome, RestError (estruturada),
                           RestBinary, Page, SortTerm, TaskStatus, erros comuns (sessão, acesso, validação...)
  http/HttpClient.ts       o singleton (interface + INSTANCE substituível) e o envio (método, caminho, corpo, sessão)
  http/fetch-client.ts     implementação sobre fetch (navegador e worker; Node 18+ também)
  customers/
    customer_types.ts      tipos e erros comuns do assunto (CustomerRow, CustomerErrors...)
    CustomerQuery.ts       uma ação: classe + namespace com os tipos/erros só dela + Outcome
    CustomerGet.ts  CustomerCreate.ts  CustomerUpdate.ts  CustomerDelete.ts ...
  pets/  schedule/  catalog/  stock/  suppliers/  sales/  cash/  campaigns/  reports/  units/  session/  demo/  files/
  index.ts                 reexporta tudo
```

### Convenções

- **Nomes:** classe `RecursoVerbo` em inglês, verbo de uma lista fixa (`Query` lista/pesquisa, `Get` um,
  `Create`, `Update`, `Delete`) ou o verbo do negócio (`CashRegisterClose`, `VisitReschedule`,
  `PaymentAuthorize`, `ProductImport`). Arquivo com o nome da classe; tipos do assunto em `xxx_types.ts`.
- **Tipos e erros de uma ação:** no `namespace` com o nome da ação, no mesmo arquivo (`CustomerUpdate.Fields`,
  `CustomerUpdate.Errors.CpfTaken`, `CustomerUpdate.Outcome`).
- **Parâmetros fluentes:** métodos que preenchem e devolvem `this` (`.unit(1).search('ana').page(0, 25)`).
- **Rota declarada na ação:** `static readonly route = { method, path }` e `static readonly profiles` (quem pode
  chamar; ausente = qualquer sessão; `public` = sem sessão). O cliente monta o pedido a partir dela; o worker e o
  Nest a usam para rotear e para a guarda de perfil.
- **`run(session)`:** no cliente envia pelo `HttpClient` e devolve o `Outcome`. Falha de negócio ou de rede é
  **lançada** como `RestError` (com `code`, `status`, `message` já no idioma da sessão, e a definição estruturada
  que permite `error.is(CustomerUpdate.Errors.CpfTaken)`).
- **`Outcome`:** cada ação define o seu, estendendo `RestOutcome` (`elapsedMs`, `status`, e o que vier em cabeçalho
  de resposta já convertido em campo — o apresentador nunca lê cabeçalho HTTP).
- **`Session`:** o que as ações precisam para executar: token de acesso, idioma (`Accept-Language`), base da API;
  o `HttpClient` a converte em cabeçalhos. No servidor, a sessão é reconstruída dos cabeçalhos com o usuário já
  validado (`ServerSession`: token + usuário + idioma + relógio).

### Respostas e envios que não são JSON

- **Arquivo que desce** (CSV, recibo HTML, anexo): `Outcome` com `content: Blob`, `contentType`, `fileName`.
- **Imagem que o `<img>` busca** (foto, SVG do produto, logo): a ação oferece `url(session)` em vez de `run`.
- **Envio de arquivos** (fotos, anexos, CSV): `.file(blob, nome)` na ação; o cliente envia `multipart`.
- **Tarefa demorada** (pagamento, importação): `Outcome` com `taskId`; `TaskGet` lê a situação.
- **No servidor**, o `Resource` que entrega arquivo devolve `RestBinary { bytes, contentType, fileName }`; o
  worker e o Nest o convertem em resposta HTTP.

## Servidor: `XxxVerboResource`

Em `sources/backend/resources/src/resources/<assunto>/XxxVerboResource.ts`: `class CustomerUpdateResource extends CustomerUpdate`,
com as dependências no construtor (`PetshopData` e o que mais precisar) e `run(session: ServerSession)` que valida
a entrada, mapeia valores próprios da ação, confere o que depende dos dados (unidade do usuário, situação...), age
sobre os repositórios e devolve o `Outcome`. Mapeamentos de tipos comuns ficam num lugar comum do assunto
(`sources/backend/resources/src/resources/<assunto>/<assunto>_mapping.ts`).

- **Worker:** o roteador do core monta a tabela a partir das classes de ação (`route`, `profiles`), cria o
  `Resource`, preenche com os parâmetros do pedido e chama `run`. Some a tabela de rotas `{ run(ctx) }` de hoje.
- **Nest:** um controlador por assunto; cada método instancia o `Resource`, injeta as dependências, adapta
  `@Param/@Query/@Body` à forma fluente da ação, chama `run` e entrega o `Outcome`. Some o adaptador genérico.
- **Apresentação:** os `*.api.ts` somem; os presenters fazem `await new CustomerUpdate().withId(id)....run(session)`.

## Ordem

1. Base: `sources/shared/api/` (rest_types, HttpClient, RestError, Session, Outcome, RestBinary, a classe base de ação),
   `ServerSession`, roteador do worker e infraestrutura do Nest sobre ações; os assuntos `session` e `units`
   convertidos de ponta a ponta (ação, Resource, controlador, presenters) como referência.
2. Os demais assuntos em paralelo, cada um de ponta a ponta.
3. Remoção de `contract/`, dos `*.api.ts`, da tabela `{ run(ctx) }` e do adaptador genérico do Nest.

## Estado: concluído

Os três passos estão feitos. Toda rota da API é uma ação de `petshop-shared-api` com o seu Resource no núcleo e o seu
método num controlador do Nest; a apresentação só chama ações. Sumiram `contract/` (os pacotes dependem de
`petshop-shared-api`), os `*.api.ts` da apresentação (e o envio próprio do `HttpClient` dela, que ficou com a base, o token
e o 401), as rotas `{ run(ctx) }` escritas à mão (o `Route` do roteador neutro agora só vem de `actionRoute`) e o
adaptador genérico do Nest (no lugar dele, um `FallbackController` que só responde 404/405 com as mensagens do
roteador neutro).

### Assuntos e ações (100)

| Assunto     | Ações                                                                                                                                                                       |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `session`   | SessionCreate, SessionDelete, SessionGet, SessionRecover                                                                                                                    |
| `units`     | UnitGet, UnitQuery, UnitUpdate, UserCreate, UserDelete, UserGet, UserQuery, UserUpdate                                                                                      |
| `files`     | FileCreate, FileGet                                                                                                                                                         |
| `demo`      | PetImageGet, ProductImageGet, AvatarImageGet, CustomerImageGet, BannerImageGet, UnitLogoGet, TaskGet, DemoConfigGet, DemoConfigUpdate, DemoStateGet, DemoRestore            |
| `customers` | CepGet, CustomerCreate, CustomerDelete, CustomerGet, CustomerHistoryGet, CustomerPetQuery, CustomerQuery, CustomerUpdate                                                    |
| `pets`      | BreedQuery, MedicalNoteCreate, MedicalNoteQuery, PedigreeGet, PetCreate, PetDelete, PetGet, PetPhotoCreate, PetQuery, PetUpdate, SpeciesQuery, VaccineQuery, VaccineReplace |
| `schedule`  | FreeSlotQuery, ServiceCategoryQuery, ServiceCreate, ServicePriceUpdate, ServiceQuery, ServiceUpdate, VisitCreate, VisitEventCreate, VisitGet, VisitQuery, VisitUpdate       |
| `catalog`   | CategoryQuery, CategoryUpdate, ProductCreate, ProductDelete, ProductGet, ProductImport, ProductQuery, ProductUpdate, TagQuery                                               |
| `stock`     | InventoryCreate, StockLevelUpdate, StockMovementCreate, StockMovementQuery, StockQuery                                                                                      |
| `suppliers` | PurchaseOrderCreate, PurchaseOrderQuery, PurchaseOrderUpdate, SupplierCreate, SupplierDelete, SupplierGet, SupplierQuery, SupplierUpdate                                    |
| `sales`     | PaymentAuthorize, SaleCreate, SaleExport, SaleGet, SaleQuery, SaleReceiptGet, SaleUpdate                                                                                    |
| `cash`      | CashMovementCreate, CashRegisterClose, CashRegisterCreate, CashRegisterGet, CashRegisterQuery                                                                               |
| `campaigns` | CampaignAudience, CampaignCreate, CampaignDelete, CampaignGet, CampaignQuery, CampaignUpdate                                                                                |
| `reports`   | DashboardGet, ReportGet, ReportQuery                                                                                                                                        |

### Ajudantes comuns (depois da junção dos assuntos)

- **Consulta e unidade no servidor:** `sources/backend/resources/src/rest/params.ts` — `queryText`, `queryId`, `queryDate`,
  `queryChoice`, `queryPage` (página, tamanho e ordenação) e `queryUnit`/`assertUnit`, todos sobre `queryParams` da
  ação. A unidade inexistente ou de outro usuário responde com os erros comuns `RestErrors.UnitMissing`
  (`request.unit_missing`) e `RestErrors.NotYourUnit` (`request.not_your_unit`).
- **Corpo cru:** um Resource com `static textBody = true` recebe o corpo que não é `multipart` como o texto que veio,
  sem olhar o `Content-Type` (a importação de produtos; o Nest lê `req.rawBody`).
- **Nest:** `withQuery(resource, @Query())` em `sources/backend/nest/src/actions.ts`, para as listas com muitos filtros.
- **Testes da apresentação:** `mockAction` e `holdAction` (`sources/frontend/presentation-test/src/harness.ts`).
- **Imagens:** a ação de endereço (`PetImageGet().id(id).url(apiSession())`) quando o cliente monta o caminho;
  `apiUrl(caminho)` só para os caminhos que a própria API devolve (`photoUrl` de pet).

## Base (passo 1)

- `sources/shared/api/` (petshop-shared-api) com a base (`rest_types.ts`, `rest_action.ts`, `http/HttpClient.ts`,
  `http/fetch-client.ts`) e os assuntos `session` e `units` convertidos primeiro, como referência. (`contract/`
  reexportou do `sources/shared/api/` o que ia para lá até o fim; a sessão do usuário é `UserSession`, que a apresentação chama de
  `Session` em `domain/`.)
- Núcleo: `sources/backend/resources/src/rest/server-session.ts` (`ServerSession`), `sources/backend/resources/src/rest/resource.ts` (`ResourceDeps`,
  `ResourceClass`, `fail`, `objectBody`/`lenientBody`/`pathId`, `responseOf`, `actionRoute`) e os Resources em
  `sources/backend/resources/src/resources/session/` e `sources/backend/resources/src/resources/units/`. Sumiram `sources/backend/resources/src/services/*` e as rotas
  `{ run(ctx) }` desses dois assuntos. Depois, `files` também (referência de multipart e de ação de endereço).
- Nest: `sources/backend/nest/src/actions.ts` (`@Action`, `@CurrentSession`, `@Deps`, `execute`); a guarda lê os perfis da
  ação; o filtro trata `RestError`; o corpo não tem pipe (o Resource valida).
- Apresentação: `apiSession()` (infra/http.ts) dá a sessão das ações; `ApiError` é o próprio `RestError` (nome
  antigo mantido); `SessionApi` sumiu; `SettingsApi` só tem a demonstração. Testes: `mockAction` (harness.ts).

### Decisões tomadas na implementação

- **Os sacos de parâmetros são públicos** (`pathParams`, `queryParams`, `body`): os métodos fluentes os preenchem
  no cliente; o worker os preenche com o texto do pedido (`fillFromRequest`) e o Nest pelos mesmos métodos fluentes.
  O Resource **sempre valida** (o id do caminho com `pathId`, o corpo com `objectBody`/`lenientBody`), então chegar
  número ou texto dá no mesmo e a validação mora num lugar só.
- **Setters de corpo inteiro substituem o corpo como veio** (`fields(...)`, `changes(...)`): o Nest passa o
  `@Body()` cru por eles, e um corpo malformado (`BAD_JSON`, lista) chega ao Resource intacto e recebe o mesmo 400.
- **`encode`/`decode` explícitos em cada ação**: o Outcome tem campos com nome (`unit`, `users`, `session`), e o
  par `decode` (cliente) / `encode` (servidor) diz como o corpo e os cabeçalhos viram esses campos. O estado de
  sucesso (201, 204) vem do Resource (`this.outcome(campos, 201)`).
- **Erros estruturados com `reason`**. O corpo de erro é `{ code, message, reason? }`: `code` e `message` como
  sempre (quem só lê `code` não muda); `reason` é o identificador específico do erro declarado
  (`users.login_taken`), em minúsculas com `_`, prefixado pelo assunto. `restError(status, code, reason?)`;
  `def.is(erro)` compara pela `reason` quando a definição tem uma, senão por estado e código (os genéricos de
  `RestErrors`, sem `reason`, casam com qualquer erro do tipo). No servidor, `fail(def, 'chave.da.mensagem')` lança
  com a mensagem traduzida e a `reason` da definição; o worker e o filtro do Nest a põem no corpo. Os erros de
  validação de campo que vêm dos ajudantes (`str`, `int`, `invalid`...) continuam genéricos (`RestErrors.Validation`).
- **`HttpClient` de `petshop-shared-api`**: `HttpClient.INSTANCE` (substituível) guarda a base (`baseUrl`) e um aviso de
  falhas (`onFailure`); o envio é de um transporte (`fetchTransport` por padrão). A apresentação liga o 401 a
  `onUnauthorized` por esse aviso; o `HttpClient` antigo da apresentação delega a base a ele.
- **Nest sem `@Res()` à mão**: `@Action(X)` declara a resposta como "não é do Nest"; o `WebResponseInterceptor`
  escreve a `Response` do Outcome depois do commit, como já fazia com o adaptador genérico.
- **Multipart igual nos dois backends**: o Resource recebe `multipart/form-data` em `body` como `FormData` da
  Fetch API. O worker o lê do `Request`; o middleware do Nest, dos bytes do corpo (por um `Request`). Ilegível vira
  `BAD_FORM`; `formBody(this.body)` devolve o `FormData` ou responde 400 (`files.not_multipart`). No cliente,
  `fileField(nome, blob, arquivo)`/`formField` montam o `FormData`.
- **Ações de endereço (`RestUrlAction`)**: imagens e arquivos que o navegador busca sozinho. O cliente só chama
  `url(session)` (base + caminho + consulta; `run` lança). São públicas (`profiles = 'public'`) e sem simulação
  (`simulated = false`), porque o `<img>` não manda o token nem cabeçalhos — o mesmo de hoje: `/img/*` e
  `/arquivos/:id` não pedem sessão. No servidor o Resource devolve `RestBinary`, e o `encode` pode acrescentar
  cabeçalhos (`Content-Disposition`, `Cache-Control`, CSP). Exemplo: `FileGet`. `static simulated` também vale
  para as demais ações (o worker e o Nest o leem).
- **Mensagens do próprio cliente** (sem rede, erro fora do formato) saem em pt/en/it conforme `session.locale`.

## Como converter um assunto

O roteiro que a conversão seguiu (as menções a `contract/` e às rotas antigas são históricas: não existem mais). Para
uma ação nova, valem os passos 1 a 3, 5, 7 e 8.

Exemplo: `units` (já convertido; copie dele). Para cada rota do assunto em `sources/backend/resources/src/resources/<arquivo>.ts`:

1. **Tipos do assunto** — crie `sources/shared/sources/shared/api/src/<assunto>/<assunto>_types.ts` com as entidades e os tipos de gravação do
   assunto (mova-os de `contract/src/*.ts`) e os erros do assunto. **Todo erro declarado de assunto ou de ação tem
   `reason`**: `XxxErrors = { NotFound: restError(404, 'nao_encontrado', 'customers.not_found'), ... }`, um por caso
   que a tela possa querer separar (mesmo estado e código, `reason` diferente). Só os genéricos de validação de
   campo reaproveitam `RestErrors.Validation` sem `reason`.
   Em `contract/`, troque as definições movidas por `export type { ... } from 'petshop-shared-api'`.
2. **Ações** — um arquivo por rota, `sources/shared/sources/shared/api/src/<assunto>/<Recurso><Verbo>.ts`: rota e perfis estáticos, métodos
   fluentes (um por parâmetro de caminho/consulta; para o corpo, `fields(...)` que substitui o corpo e, se ajudar,
   setters por campo com `bodyField`), `decode`/`encode` e o `namespace` com `Fields`, `Outcome` e `Errors`.
   Exporte no `index.ts` do assunto e em `sources/shared/api/src/index.ts`.
3. **Resources** — `sources/backend/resources/src/resources/<assunto>/<Ação>Resource.ts`: `extends` a ação, `constructor(private readonly
deps: ResourceDeps)`, `override async run(session: ServerSession)`. Traga o corpo da função `run(ctx)` antiga:
   `ctx.data` → `this.deps.data`, `ctx.user` → `session.currentUser`, `ctx.server` → `this.deps.server`,
   `ctx.i18n` → `session.i18n`, `idParam(ctx)` → `pathId(this.pathParams['id'])`, `bodyOf(ctx)` →
   `objectBody(this.body)`, `ctx.request.formData()` → `formBody(this.body)`, `ctx.query.get('x')` →
   `this.queryParams['x']` (texto). Erros declarados: sempre `fail(Ação.Errors.X, 'chave')` (leva a `reason`);
   `invalid`/`badRequest` só para validação genérica de campo. Devolva
   `this.outcome({ campos }, estado)`. Arquivo: `this.outcome({ file: { bytes, contentType, fileName } })` com
   `encode` devolvendo `body: outcome.file` (`RestBinary`). Imagem ou arquivo que o navegador busca (`<img src>`,
   link): a ação estende `RestUrlAction` (pública, sem simulação; o cliente usa `url(session)`); ver `FileGet`.
   Envio de arquivos: métodos fluentes com `fileField` e, para o servidor, `form(form: FormData)`; ver `FileCreate`. Leituras comuns a várias ações do assunto: em
   `<assunto>_mapping.ts`. Liste os Resources em `<ASSUNTO>_RESOURCES` no `index.ts` da pasta.
4. **Worker** — em `sources/backend/resources/src/router.ts`, troque `...xxxRoutes` por `...XXX_RESOURCES.map(actionRoute)` (mesma
   posição: a ordem de busca importa) e apague o arquivo antigo de rotas. Exporte a pasta em `sources/backend/resources/src/index.ts`.
5. **Nest** — `sources/backend/nest/src/<assunto>/<assunto>.controller.ts`: um `@Controller` por prefixo de caminho; cada
   método com `@Get/@Post...`, `@Action(Ação)`, `@CurrentSession()`, `@Deps()`, `@Param('id', IdPipe)`,
   `@Query('x')`, `@Body()` (cru) e `return execute(new AçãoResource(deps).id(id).fields(body as Ação.Fields),
session)`. Multipart: `@Body()` já é o `FormData` (`.form(body as FormData)`). Registre o módulo em `app.module.ts` **antes** de `FallbackModule`. Rota pública: a ação diz
   (`profiles = 'public'`); rota sem simulação: `@NoSimulation()`.
6. **Apresentação** — troque cada `XxxApi.INSTANCE.metodo(...)` por `(await new Ação()...run(apiSession())).campo`
   e apague o `*.api.ts` (ou a parte dele) e a sua exportação no `index.ts` do módulo. `caught instanceof ApiError`
   continua valendo (é `RestError`); código novo pode usar `Ação.Errors.X.is(caught)` (pela `reason`). Endereço de
   imagem: `new XxxImageGet().id(id).url(apiSession())` no lugar de montar `${baseUrl}/img/...` à mão.
7. **Testes** — `presentation-test`: troque `vi.spyOn(XxxApi.INSTANCE, 'metodo').mockResolvedValue(v)` por
   `mockAction(Ação, (action) => ({ campo: v }))`, e `toHaveBeenCalledWith(1, {...})` por
   `toHaveBeenCalledWith(expect.objectContaining({ pathParams: { id: 1 }, body: {...} }))`. `sources/backend/test`: a suíte comum
   não muda (a semântica é a mesma); acrescente em `test/common/actions.test.ts` (ou num arquivo do assunto) um
   teste pelas ações (`new Ação()....run({ token, baseUrl: BASE })`) com os erros estruturados (`is` e `reason`).
   Testes que comparam o corpo de erro exato (`toEqual({ code, message })`) passam a incluir a `reason`.
8. `pnpm clean && pnpm typecheck && pnpm test && pnpm build`.

### Antes e depois (`PUT /unidades/:id`)

Ação (`sources/shared/api/src/units/UnitUpdate.ts`), nova:

```ts
export class UnitUpdate extends RestAction<UnitUpdate.Outcome> {
  static override readonly route: RestRoute = { method: 'PUT', path: '/unidades/:id' };
  static override readonly profiles: RestProfiles = ['gerente'] satisfies Profile[];
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }
  name(name: string): this {
    return this.bodyField('name', name);
  }
  changes(changes: UnitChanges): this {
    this.body = changes;
    return this;
  }
  protected override decode(reply: RestReply) {
    return this.decoded(reply, { unit: reply.body as Unit });
  }
  override encode(outcome: UnitUpdate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.unit };
  }
}
export namespace UnitUpdate {
  export type Fields = UnitChanges;
  export interface Outcome extends RestOutcome {
    unit: Unit;
  }
  export const Errors = { NotFound: UnitErrors.UnitNotFound, NotYourUnit: UnitErrors.Forbidden, Invalid: UnitErrors.Invalid } as const;
}
```

Servidor, antes (rota + serviço):

```ts
{ method: 'PUT', path: '/unidades/:id', profiles: ['gerente'], run: async (ctx) => units.updateUnit(ctx, idParam(ctx), await bodyOf(ctx)) }
```

depois (`sources/backend/resources/src/resources/units/UnitUpdateResource.ts`):

```ts
export class UnitUpdateResource extends UnitUpdate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }
  override async run(session: ServerSession): Promise<UnitUpdate.Outcome> {
    const caller = { data: this.deps.data, user: session.currentUser };
    const id = pathId(this.pathParams['id']);
    const body = objectBody(this.body);
    const unit = await findUnit(caller, id);
    await assertUnit(caller, unit.id);
    // ... validação dos campos e gravação ...
    return this.outcome({ unit: saved });
  }
}
```

Nest, antes:

```ts
@Put(':id') @Profiles(...P.updateUnit)
update(@CurrentCaller() caller: Caller, @Param('id', IdPipe) id: number, @Body(ObjectBodyPipe) body: JsonBody): Promise<Unit> {
  return unitService.updateUnit(caller, id, body);
}
```

depois:

```ts
@Put(':id') @Action(UnitUpdate)
update(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number, @Body() body: unknown): Promise<Response> {
  return execute(new UnitUpdateResource(deps).id(id).changes(body as UnitUpdate.Fields), session);
}
```

Presenter, antes: `const unit = await SettingsApi.INSTANCE.saveUnit(this.owner.unitId, { name, monthlyGoal: goal });`
depois: `const { unit } = await new UnitUpdate().id(this.owner.unitId).name(name).monthlyGoal(goal).run(apiSession());`

Teste da apresentação, antes:
`saveUnit: vi.spyOn(api, 'saveUnit').mockImplementation(async (_id, changes) => ({ ...UNIT, ...changes }))` e
`expect(saveUnit).toHaveBeenCalledWith(1, expect.objectContaining({ holidays }))`; depois:
`saveUnit: mockAction(UnitUpdate, (action) => ({ unit: { ...UNIT, ...(action.body as object) } }))` e
`expect(saveUnit).toHaveBeenCalledWith(expect.objectContaining({ pathParams: { id: 1 }, body: expect.objectContaining({ holidays }) }))`.

### Assuntos restantes (86 rotas)

| Assunto (`sources/shared/api/src/…`) | Arquivo de rotas de hoje | Rotas | Quais                                                                                                                                                                                                 |
| ------------------------------------ | ------------------------ | ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `customers`                          | `customers.ts`           | 8     | `GET/POST /tutores`, `GET/PUT/DELETE /tutores/:id`, `GET /tutores/:id/pets`, `GET /tutores/:id/historico`, `GET /cep/:cep`                                                                            |
| `pets`                               | `customers.ts`           | 13    | `GET/POST /pets`, `GET/PUT/DELETE /pets/:id`, `GET/PUT /pets/:id/vacinas`, `GET/POST /pets/:id/prontuario`, `POST /pets/:id/fotos` (envio), `GET /pets/:id/genealogia`, `GET /especies`, `GET /racas` |
| `schedule`                           | `schedule.ts`            | 11    | `GET/POST /agenda`, `GET /agenda/livres`, `GET/PATCH /agenda/:id`, `POST /agenda/:id/eventos`, `GET /servicos/categorias`, `GET/POST /servicos`, `PUT /servicos/:id`, `PATCH /servicos/precos`        |
| `catalog`                            | `catalog.ts`             | 9     | `GET/POST /produtos`, `GET/PUT/DELETE /produtos/:id`, `POST /produtos/importar` (envio + tarefa), `GET/PUT /categorias`, `GET /tags`                                                                  |
| `stock`                              | `catalog.ts`             | 5     | `GET /estoque`, `GET/POST /estoque/movimentos`, `POST /estoque/inventario`, `PUT /estoque/:produto/:unidade`                                                                                          |
| `suppliers`                          | `catalog.ts`             | 8     | `GET/POST /fornecedores`, `GET/PUT/DELETE /fornecedores/:id`, `GET/POST /fornecedores/:id/pedidos`, `PUT /fornecedores/:id/pedidos/:pedido`                                                           |
| `sales`                              | `sales.ts`               | 7     | `GET/POST /vendas`, `GET /vendas/exportacao` (arquivo), `GET/PATCH /vendas/:id`, `POST /vendas/:id/pagamentos` (tarefa), `GET /vendas/:id/recibo` (texto)                                             |
| `cash`                               | `sales.ts`               | 5     | `GET/POST /caixas`, `GET /caixas/:id`, `POST /caixas/:id/movimentos`, `POST /caixas/:id/fechamento`                                                                                                   |
| `campaigns`                          | `campaigns.ts`           | 6     | `GET/POST /campanhas`, `GET/PUT/DELETE /campanhas/:id`, `POST /campanhas/:id/publico`                                                                                                                 |
| `reports`                            | `reports.ts`             | 3     | `GET /painel`, `GET /relatorios`, `GET /relatorios/:nome`                                                                                                                                             |
| `demo`                               | `demo.ts`                | 11    | `GET /img/{pet,produto,avatar,tutor,banner,unidade}/:file` (imagens: `url(session)`), `GET /tarefas/:id` (`TaskGet`), `GET/PUT /_demo/config`, `POST /_demo/restaurar`, `GET /_demo/estado`           |

`files` já está convertido (referência de multipart e de `RestUrlAction`). As rotas `{ run(ctx) }` que guardam
envios (`POST /pets/:id/fotos`) usam `saveUploads(ctx)`; ao converter, passe a `storeUploads(caller,
formBody(this.body))` de `sources/backend/resources/src/resources/files/uploads.ts`.
