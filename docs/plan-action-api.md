# Plan: action-based API (XxxVerb / XxxVerbResource)

The pet shop's REST API stops being described by loose types (`contract/`) and per-subject access objects
(`presentation/**/*.api.ts`) and becomes described by **one class per action**. The same class is the client (in the
presenter) and the server base (`XxxVerbResource`, in the worker and in Nest). The API semantics do not change: the
routes, bodies and responses remain today's; what changes is how they are declared and called.

> **Names in English:** the routes, profiles and codes quoted below (`/unidades/:id`, `'gerente'`, `/tutores`…) are
> the Portuguese ones of the time; they have since been renamed to English (`/units/:id`, `'manager'`,
> `/customers`…) — see [glossary.md](glossary.md).

## Package `sources/shared/api/` (petshop-shared-api)

Replaces `contract/`. Runs anywhere (no DOM, no Node): the browser, the service worker and Node use it.

```
api/src/
  rest_types.ts            types and structures common to the whole API: Session, RestOutcome, RestError (structured),
                           RestBinary, Page, SortTerm, TaskStatus, common errors (session, access, validation...)
  http/HttpClient.ts       the singleton (interface + replaceable INSTANCE) and the sending (method, path, body, session)
  http/fetch-client.ts     implementation on top of fetch (browser and worker; Node 18+ too)
  customers/
    customer_types.ts      types and errors common to the subject (CustomerRow, CustomerErrors...)
    CustomerQuery.ts       one action: class + namespace with the types/errors that are its alone + Outcome
    CustomerGet.ts  CustomerCreate.ts  CustomerUpdate.ts  CustomerDelete.ts ...
  pets/  schedule/  catalog/  stock/  suppliers/  sales/  cash/  campaigns/  reports/  units/  session/  demo/  files/
  index.ts                 re-exports everything
```

### Conventions

- **Names:** class `ResourceVerb` in English, the verb from a fixed list (`Query` lists/searches, `Get` one, `Create`,
  `Update`, `Delete`) or the business verb (`CashRegisterClose`, `VisitReschedule`, `PaymentAuthorize`,
  `ProductImport`). File named after the class; the subject's types in `xxx_types.ts`.
- **Types and errors of an action:** in the `namespace` named after the action, in the same file
  (`CustomerUpdate.Fields`, `CustomerUpdate.Errors.CpfTaken`, `CustomerUpdate.Outcome`).
- **Fluent parameters:** methods that fill in and return `this` (`.unit(1).search('ana').page(0, 25)`).
- **Route declared in the action:** `static readonly route = { method, path }` and `static readonly profiles` (who may
  call; absent = any session; `public` = no session). The client builds the request from it; the worker and Nest use
  it for routing and for the profile guard.
- **`run(session)`:** on the client it sends through the `HttpClient` and returns the `Outcome`. A business or network
  failure is **thrown** as a `RestError` (with `code`, `status`, `message` already in the session's language, and the
  structured definition that allows `error.is(CustomerUpdate.Errors.CpfTaken)`).
- **`Outcome`:** each action defines its own, extending `RestOutcome` (`elapsedMs`, `status`, and whatever comes in a
  response header already converted into a field — the presenter never reads an HTTP header).
- **`Session`:** what the actions need in order to run: access token, language (`Accept-Language`), API base; the
  `HttpClient` turns it into headers. On the server, the session is rebuilt from the headers with the user already
  validated (`ServerSession`: token + user + language + clock).

### Responses and uploads that are not JSON

- **File going down** (CSV, HTML receipt, attachment): `Outcome` with `content: Blob`, `contentType`, `fileName`.
- **Image the `<img>` fetches** (photo, product SVG, logo): the action offers `url(session)` instead of `run`.
- **File upload** (photos, attachments, CSV): `.file(blob, name)` on the action; the client sends `multipart`.
- **Long task** (payment, import): `Outcome` with `taskId`; `TaskGet` reads the status.
- **On the server**, the `Resource` that delivers a file returns `RestBinary { bytes, contentType, fileName }`; the
  worker and Nest turn it into an HTTP response.

## Server: `XxxVerbResource`

In `sources/backend/resources/src/resources/<subject>/XxxVerbResource.ts`:
`class CustomerUpdateResource extends CustomerUpdate`, with the dependencies in the constructor (`PetshopData` and
whatever else it needs) and `run(session: ServerSession)` which validates the input, maps the action's own values,
checks what depends on the data (the user's unit, status...), acts on the repositories and returns the `Outcome`.
Mappings of common types live in a common place of the subject
(`sources/backend/resources/src/resources/<subject>/<subject>_mapping.ts`).

- **Worker:** the core router builds the table from the action classes (`route`, `profiles`), creates the `Resource`,
  fills it with the request parameters and calls `run`. Today's `{ run(ctx) }` route table goes away.
- **Nest:** one controller per subject; each method instantiates the `Resource`, injects the dependencies, adapts
  `@Param/@Query/@Body` to the action's fluent form, calls `run` and delivers the `Outcome`. The generic adapter goes
  away.
- **Presentation:** the `*.api.ts` go away; the presenters do
  `await new CustomerUpdate().withId(id)....run(session)`.

## Order

1. Base: `sources/shared/api/` (rest_types, HttpClient, RestError, Session, Outcome, RestBinary, the action base
   class), `ServerSession`, the worker router and the Nest infrastructure on top of actions; the `session` and `units`
   subjects converted end to end (action, Resource, controller, presenters) as a reference.
2. The other subjects in parallel, each end to end.
3. Removal of `contract/`, of the `*.api.ts`, of the `{ run(ctx) }` table and of Nest's generic adapter.

## Status: done

The three steps are done. Every API route is an action of `petshop-shared-api` with its Resource in the core and its
method in a Nest controller; the presentation only calls actions. Gone are `contract/` (the packages depend on
`petshop-shared-api`), the presentation's `*.api.ts` (and its own `HttpClient` sending, which kept the base, the token
and the 401), the hand-written `{ run(ctx) }` routes (the neutral router's `Route` now only comes from `actionRoute`)
and Nest's generic adapter (in its place, a `FallbackController` that only answers 404/405 with the neutral router's
messages).

### Subjects and actions (100)

| Subject     | Actions                                                                                                                                                                     |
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

### Common helpers (after the subjects were merged)

- **Query and unit on the server:** `sources/backend/resources/src/rest/params.ts` — `queryText`, `queryId`,
  `queryDate`, `queryChoice`, `queryPage` (page, size and sorting) and `queryUnit`/`assertUnit`, all on the action's
  `queryParams`. A nonexistent unit, or one belonging to another user, answers with the common errors
  `RestErrors.UnitMissing` (`request.unit_missing`) and `RestErrors.NotYourUnit` (`request.not_your_unit`).
- **Raw body:** a Resource with `static textBody = true` receives a non-`multipart` body as the text that came,
  without looking at the `Content-Type` (product import; Nest reads `req.rawBody`).
- **Nest:** `withQuery(resource, @Query())` in `sources/backend/nest/src/actions.ts`, for the lists with many filters.
- **Presentation tests:** `mockAction` and `holdAction` (`sources/frontend/presentation-test/src/harness.ts`).
- **Images:** the address action (`PetImageGet().id(id).url(apiSession())`) when the client builds the path;
  `apiUrl(path)` only for the paths the API itself returns (a pet's `photoUrl`).

## Base (step 1)

- `sources/shared/api/` (petshop-shared-api) with the base (`rest_types.ts`, `rest_action.ts`, `http/HttpClient.ts`,
  `http/fetch-client.ts`) and the `session` and `units` subjects converted first, as a reference. (`contract/`
  re-exported from `sources/shared/api/` whatever was going there until the end; the user session is `UserSession`,
  which the presentation calls `Session` in `domain/`.)
- Core: `sources/backend/resources/src/rest/server-session.ts` (`ServerSession`),
  `sources/backend/resources/src/rest/resource.ts` (`ResourceDeps`, `ResourceClass`, `fail`,
  `objectBody`/`lenientBody`/`pathId`, `responseOf`, `actionRoute`) and the Resources in
  `sources/backend/resources/src/resources/session/` and `sources/backend/resources/src/resources/units/`. Gone are
  `sources/backend/resources/src/services/*` and the `{ run(ctx) }` routes of these two subjects. Later, `files` too
  (reference for multipart and for an address action).
- Nest: `sources/backend/nest/src/actions.ts` (`@Action`, `@CurrentSession`, `@Deps`, `execute`); the guard reads the
  action's profiles; the filter handles `RestError`; the body has no pipe (the Resource validates).
- Presentation: `apiSession()` (infra/http.ts) gives the actions' session; `ApiError` is `RestError` itself (old name
  kept); `SessionApi` is gone; `SettingsApi` only has the demo. Tests: `mockAction` (harness.ts).

### Decisions made during implementation

- **The parameter bags are public** (`pathParams`, `queryParams`, `body`): the fluent methods fill them on the client;
  the worker fills them with the request's text (`fillFromRequest`) and Nest through the same fluent methods. The
  Resource **always validates** (the path id with `pathId`, the body with `objectBody`/`lenientBody`), so receiving a
  number or a text makes no difference and the validation lives in a single place.
- **Whole-body setters replace the body as it came** (`fields(...)`, `changes(...)`): Nest passes the raw `@Body()`
  through them, and a malformed body (`BAD_JSON`, a list) reaches the Resource intact and gets the same 400.
- **Explicit `encode`/`decode` in each action**: the Outcome has named fields (`unit`, `users`, `session`), and the
  `decode` (client) / `encode` (server) pair says how the body and the headers become those fields. The success
  status (201, 204) comes from the Resource (`this.outcome(fields, 201)`).
- **Structured errors with `reason`**. The error body is `{ code, message, reason? }`: `code` and `message` as always
  (whoever reads only `code` does not change); `reason` is the specific identifier of the declared error
  (`users.login_taken`), lowercase with `_`, prefixed by the subject. `restError(status, code, reason?)`;
  `def.is(error)` compares by `reason` when the definition has one, otherwise by status and code (the generic ones in
  `RestErrors`, without `reason`, match any error of that kind). On the server, `fail(def, 'message.key')` throws with
  the translated message and the definition's `reason`; the worker and Nest's filter put it in the body. The field
  validation errors coming from the helpers (`str`, `int`, `invalid`...) remain generic (`RestErrors.Validation`).
- **`HttpClient` of `petshop-shared-api`**: `HttpClient.INSTANCE` (replaceable) holds the base (`baseUrl`) and a
  failure notice (`onFailure`); the sending belongs to a transport (`fetchTransport` by default). The presentation
  wires the 401 to `onUnauthorized` through that notice; the presentation's old `HttpClient` delegates the base to it.
- **Nest without a hand-written `@Res()`**: `@Action(X)` declares the response as "not Nest's"; the
  `WebResponseInterceptor` writes the Outcome's `Response` after the commit, as it already did with the generic
  adapter.
- **Multipart the same on both backends**: the Resource receives `multipart/form-data` in `body` as a Fetch API
  `FormData`. The worker reads it from the `Request`; the Nest middleware, from the body bytes (through a `Request`).
  Unreadable becomes `BAD_FORM`; `formBody(this.body)` returns the `FormData` or answers 400 (`files.not_multipart`).
  On the client, `fileField(name, blob, file)`/`formField` build the `FormData`.
- **Address actions (`RestUrlAction`)**: images and files the browser fetches on its own. The client only calls
  `url(session)` (base + path + query; `run` throws). They are public (`profiles = 'public'`) and not simulated
  (`simulated = false`), because the `<img>` sends neither the token nor headers — same as today: `/img/*` and
  `/arquivos/:id` require no session. On the server the Resource returns `RestBinary`, and `encode` may add headers
  (`Content-Disposition`, `Cache-Control`, CSP). Example: `FileGet`. `static simulated` also applies to the other
  actions (the worker and Nest read it).
- **The client's own messages** (no network, error out of format) come out in pt/en/it according to
  `session.locale`.

## How to convert a subject

The walkthrough the conversion followed (the mentions of `contract/` and of the old routes are historical: they no
longer exist). For a new action, steps 1 to 3, 5, 7 and 8 apply.

Example: `units` (already converted; copy from it). For each route of the subject in
`sources/backend/resources/src/resources/<file>.ts`:

1. **Subject types** — create `sources/shared/api/src/<subject>/<subject>_types.ts` with the subject's entities and
   write types (move them from `contract/src/*.ts`) and the subject's errors. **Every declared subject or action error
   has a `reason`**: `XxxErrors = { NotFound: restError(404, 'nao_encontrado', 'customers.not_found'), ... }`, one per
   case the screen may want to tell apart (same status and code, different `reason`). Only the generic field
   validation ones reuse `RestErrors.Validation` without `reason`. In `contract/`, replace the moved definitions with
   `export type { ... } from 'petshop-shared-api'`.
2. **Actions** — one file per route, `sources/shared/api/src/<subject>/<Resource><Verb>.ts`: static route and
   profiles, fluent methods (one per path/query parameter; for the body, `fields(...)` which replaces the body and, if
   it helps, per-field setters with `bodyField`), `decode`/`encode` and the `namespace` with `Fields`, `Outcome` and
   `Errors`. Export it in the subject's `index.ts` and in `sources/shared/api/src/index.ts`.
3. **Resources** — `sources/backend/resources/src/resources/<subject>/<Action>Resource.ts`: `extends` the action,
   `constructor(private readonly deps: ResourceDeps)`, `override async run(session: ServerSession)`. Bring over the
   body of the old `run(ctx)` function: `ctx.data` → `this.deps.data`, `ctx.user` → `session.currentUser`,
   `ctx.server` → `this.deps.server`, `ctx.i18n` → `session.i18n`, `idParam(ctx)` → `pathId(this.pathParams['id'])`,
   `bodyOf(ctx)` → `objectBody(this.body)`, `ctx.request.formData()` → `formBody(this.body)`, `ctx.query.get('x')` →
   `this.queryParams['x']` (text). Declared errors: always `fail(Action.Errors.X, 'key')` (it carries the `reason`);
   `invalid`/`badRequest` only for generic field validation. Return `this.outcome({ fields }, status)`. File:
   `this.outcome({ file: { bytes, contentType, fileName } })` with `encode` returning `body: outcome.file`
   (`RestBinary`). Image or file the browser fetches (`<img src>`, link): the action extends `RestUrlAction` (public,
   not simulated; the client uses `url(session)`); see `FileGet`. File upload: fluent methods with `fileField` and,
   for the server, `form(form: FormData)`; see `FileCreate`. Reads common to several actions of the subject: in
   `<subject>_mapping.ts`. List the Resources in `<SUBJECT>_RESOURCES` in the folder's `index.ts`.
4. **Worker** — in `sources/backend/resources/src/router.ts`, replace `...xxxRoutes` with
   `...XXX_RESOURCES.map(actionRoute)` (same position: the lookup order matters) and delete the old routes file.
   Export the folder in `sources/backend/resources/src/index.ts`.
5. **Nest** — `sources/backend/nest/src/<subject>/<subject>.controller.ts`: one `@Controller` per path prefix; each
   method with `@Get/@Post...`, `@Action(Action)`, `@CurrentSession()`, `@Deps()`, `@Param('id', IdPipe)`,
   `@Query('x')`, `@Body()` (raw) and
   `return execute(new ActionResource(deps).id(id).fields(body as Action.Fields), session)`. Multipart: `@Body()` is
   already the `FormData` (`.form(body as FormData)`). Register the module in `app.module.ts` **before**
   `FallbackModule`. Public route: the action says so (`profiles = 'public'`); route without simulation:
   `@NoSimulation()`.
6. **Presentation** — replace each `XxxApi.INSTANCE.method(...)` with `(await new Action()...run(apiSession())).field`
   and delete the `*.api.ts` (or the part of it) and its export in the module's `index.ts`.
   `caught instanceof ApiError` still holds (it is `RestError`); new code may use `Action.Errors.X.is(caught)` (by the
   `reason`). Image address: `new XxxImageGet().id(id).url(apiSession())` instead of building `${baseUrl}/img/...` by
   hand.
7. **Tests** — `presentation-test`: replace `vi.spyOn(XxxApi.INSTANCE, 'method').mockResolvedValue(v)` with
   `mockAction(Action, (action) => ({ field: v }))`, and `toHaveBeenCalledWith(1, {...})` with
   `toHaveBeenCalledWith(expect.objectContaining({ pathParams: { id: 1 }, body: {...} }))`. `sources/backend/test`:
   the common suite does not change (the semantics are the same); add to `test/common/actions.test.ts` (or to a file
   of the subject) a test through the actions (`new Action()....run({ token, baseUrl: BASE })`) with the structured
   errors (`is` and `reason`). Tests that compare the exact error body (`toEqual({ code, message })`) now include the
   `reason`.
8. `pnpm clean && pnpm typecheck && pnpm test && pnpm build`.

### Before and after (`PUT /unidades/:id`)

Action (`sources/shared/api/src/units/UnitUpdate.ts`), new:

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

Server, before (route + service):

```ts
{ method: 'PUT', path: '/unidades/:id', profiles: ['gerente'], run: async (ctx) => units.updateUnit(ctx, idParam(ctx), await bodyOf(ctx)) }
```

after (`sources/backend/resources/src/resources/units/UnitUpdateResource.ts`):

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
    // ... field validation and saving ...
    return this.outcome({ unit: saved });
  }
}
```

Nest, before:

```ts
@Put(':id') @Profiles(...P.updateUnit)
update(@CurrentCaller() caller: Caller, @Param('id', IdPipe) id: number, @Body(ObjectBodyPipe) body: JsonBody): Promise<Unit> {
  return unitService.updateUnit(caller, id, body);
}
```

after:

```ts
@Put(':id') @Action(UnitUpdate)
update(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number, @Body() body: unknown): Promise<Response> {
  return execute(new UnitUpdateResource(deps).id(id).changes(body as UnitUpdate.Fields), session);
}
```

Presenter, before: `const unit = await SettingsApi.INSTANCE.saveUnit(this.owner.unitId, { name, monthlyGoal: goal });`
after: `const { unit } = await new UnitUpdate().id(this.owner.unitId).name(name).monthlyGoal(goal).run(apiSession());`

Presentation test, before:
`saveUnit: vi.spyOn(api, 'saveUnit').mockImplementation(async (_id, changes) => ({ ...UNIT, ...changes }))` and
`expect(saveUnit).toHaveBeenCalledWith(1, expect.objectContaining({ holidays }))`; after:
`saveUnit: mockAction(UnitUpdate, (action) => ({ unit: { ...UNIT, ...(action.body as object) } }))` and
`expect(saveUnit).toHaveBeenCalledWith(expect.objectContaining({ pathParams: { id: 1 }, body: expect.objectContaining({ holidays }) }))`.

### Remaining subjects (86 routes)

| Subject (`sources/shared/api/src/…`) | Today's routes file | Routes | Which                                                                                                                                                                                                  |
| ------------------------------------ | ------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `customers`                          | `customers.ts`      | 8      | `GET/POST /tutores`, `GET/PUT/DELETE /tutores/:id`, `GET /tutores/:id/pets`, `GET /tutores/:id/historico`, `GET /cep/:cep`                                                                             |
| `pets`                               | `customers.ts`      | 13     | `GET/POST /pets`, `GET/PUT/DELETE /pets/:id`, `GET/PUT /pets/:id/vacinas`, `GET/POST /pets/:id/prontuario`, `POST /pets/:id/fotos` (upload), `GET /pets/:id/genealogia`, `GET /especies`, `GET /racas` |
| `schedule`                           | `schedule.ts`       | 11     | `GET/POST /agenda`, `GET /agenda/livres`, `GET/PATCH /agenda/:id`, `POST /agenda/:id/eventos`, `GET /servicos/categorias`, `GET/POST /servicos`, `PUT /servicos/:id`, `PATCH /servicos/precos`         |
| `catalog`                            | `catalog.ts`        | 9      | `GET/POST /produtos`, `GET/PUT/DELETE /produtos/:id`, `POST /produtos/importar` (upload + task), `GET/PUT /categorias`, `GET /tags`                                                                    |
| `stock`                              | `catalog.ts`        | 5      | `GET /estoque`, `GET/POST /estoque/movimentos`, `POST /estoque/inventario`, `PUT /estoque/:produto/:unidade`                                                                                           |
| `suppliers`                          | `catalog.ts`        | 8      | `GET/POST /fornecedores`, `GET/PUT/DELETE /fornecedores/:id`, `GET/POST /fornecedores/:id/pedidos`, `PUT /fornecedores/:id/pedidos/:pedido`                                                            |
| `sales`                              | `sales.ts`          | 7      | `GET/POST /vendas`, `GET /vendas/exportacao` (file), `GET/PATCH /vendas/:id`, `POST /vendas/:id/pagamentos` (task), `GET /vendas/:id/recibo` (text)                                                    |
| `cash`                               | `sales.ts`          | 5      | `GET/POST /caixas`, `GET /caixas/:id`, `POST /caixas/:id/movimentos`, `POST /caixas/:id/fechamento`                                                                                                    |
| `campaigns`                          | `campaigns.ts`      | 6      | `GET/POST /campanhas`, `GET/PUT/DELETE /campanhas/:id`, `POST /campanhas/:id/publico`                                                                                                                  |
| `reports`                            | `reports.ts`        | 3      | `GET /painel`, `GET /relatorios`, `GET /relatorios/:nome`                                                                                                                                              |
| `demo`                               | `demo.ts`           | 11     | `GET /img/{pet,produto,avatar,tutor,banner,unidade}/:file` (images: `url(session)`), `GET /tarefas/:id` (`TaskGet`), `GET/PUT /_demo/config`, `POST /_demo/restaurar`, `GET /_demo/estado`             |

`files` is already converted (reference for multipart and for `RestUrlAction`). The `{ run(ctx) }` routes that store
uploads (`POST /pets/:id/fotos`) use `saveUploads(ctx)`; when converting, switch to
`storeUploads(caller, formBody(this.body))` from `sources/backend/resources/src/resources/files/uploads.ts`.
