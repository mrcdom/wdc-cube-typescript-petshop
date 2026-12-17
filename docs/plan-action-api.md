# Plan: action-based API (XxxVerb / XxxVerbImpl)

The pet shop's REST API stops being described by loose types (`contract/`) and per-subject access objects
(`presentation/**/*.api.ts`) and becomes described by **one class per action**. The same class is the client (in the
presenter) and the server base (`XxxVerbResource`, in the worker and in Nest; since the listener step,
`XxxVerbImpl` — see the last section). The API semantics do not change: the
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
  rest_action.ts           the action base (RestAction, RestUrlAction): route, profiles, reply, constructor object, request
  rest_fields.ts           the field decorators (path, query, body, part) and the declared fields (fieldsOf)
  rest_codec.ts            the codec interfaces (ParamCodec, BodyCodec, PartCodec), Upload, ParamError, BAD_JSON/BAD_FORM
  rest_reply.ts            the common response shapes (Reply.body, Reply.empty, Reply.task, Reply.fields)
  codecs/                  one file per codec: text, id, num, day, choice, flag, list, range, page, size, sort, svgFile,
                           object, lenient, array, rawText, files/file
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
- **Parameters as typed fields:** each parameter is a field of the class with a decorator that says how it travels
  (see [Fields, codecs and Reply](#fields-codecs-and-reply)); the caller gives them in the constructor
  (`new CustomerQuery({ unit: 1, search: 'ana', page: 0, size: 25 })`).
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
- **File upload** (photos, attachments, CSV): a `files` field (`[{ content: blob, name }]`, `@part('file', files)`);
  the client sends `multipart`.
- **Long task** (payment, import): `Outcome` with `taskId`; `TaskGet` reads the status.
- **On the server**, the `Resource` that delivers a file returns `RestBinary { bytes, contentType, fileName }`; the
  worker and Nest turn it into an HTTP response.

## Fields, codecs and Reply

The parameters of an action are typed fields declared with standard (TS 5) decorators; the decorator records the field
(where it travels, its name there and its codec) on the class's metadata, which the Resource subclass inherits:

```ts
export class ProductQuery extends RestAction<ProductQuery.Outcome, ProductQuery> {
  static override readonly route: RestRoute = { method: 'GET', path: '/products' };
  static override readonly reply: Reply<ProductQuery.Outcome> = Reply.body('page');

  /** Price range, in cents (`10..50`, in reais, in the URL). */
  @query('price', priceRange) price?: MoneyRange;
  /** Order; empty = by name. */
  @query('sort', sort(PRODUCT_SORT_FIELDS)) sort: readonly SortTerm[] = [];
  // ...
}

export class ProductUpdate extends RestAction<ProductUpdate.Outcome, ProductUpdate> {
  static override readonly route: RestRoute = { method: 'PUT', path: '/products/:id' };
  static override readonly reply: Reply<ProductUpdate.Outcome> = Reply.body('product');

  /** The product. */
  @path('id', id) id!: number;
  /** The fields to save (absent ones stay as they are). */
  @body(object) fields!: ProductUpdate.Fields;
}
```

- **Where:** `@path(name, codec)`, `@query(name, codec)`, `@body(codec)` (the whole body), `@part(name, codec)`
  (parts of a `multipart/form-data` body).
- **Codecs** (`codecs/`, one per file): the client's `encode` (value → text/body/parts; `undefined` = not sent) and the
  server's `decode` (what came → value), which reproduces the API's validation and its errors: `text`, `id` (404 in
  the path, 400 `request.param` in the query), `num` (lenient), `day`, `choice(values)`, `flag`/`flagOn`,
  `list(item)`, `range(error, key)` (reais in the URL, cents in the field), `page`, `size(values)`, `sort(fields)`,
  `svgFile`; bodies `object`, `lenient`, `array`, `rawText`; parts `files`, `file`. A codec fails with a `ParamError`
  (the structured error, the message key and its values); the server translates it.
- **Constructor object:** `new ProductQuery({ search: 'food', size: 50 })`, typed by `ActionInit<A>` (the action's
  own data fields, all optional; the second type parameter of `RestAction` is the action itself). A field initializer
  (`sort = []`) runs after the base constructor, so the base constructor only keeps the object, and each field's
  decorator returns an initializer that takes the object's value in place of the declared one. The query lists the
  parameters in the order of the object's keys, then the others in declaration order.
- **`Reply`:** the common response shapes declared as `static reply`: `Reply.body('field')`, `Reply.empty()`,
  `Reply.task('taskId')` (202 `{ taskId }`), `Reply.fields('a', 'b')`. An action with another shape overrides
  `decode`/`encode` (`FileGet`: headers; `ProductDelete`: a body only when deactivated; `SaleReceiptGet`: the receipt
  file).
- **On the server:** the worker's router (`actionRoute`) and Nest (`@Input()` + `execute`) fill the same fields from
  the request (`fillFromRequest`): each field through its codec; a value that does not decode becomes the field's
  failure, thrown **when the Resource reads the field** — so the order of the responses stays the Resource's (the
  record exists → the body → the fields) and a parameter it does not read never fails. The Resource reads only
  `this.<field>`; no transport helper is left in the Resources.

## Server: `XxxVerbResource`

In `sources/backend/business/src/resources/<subject>/XxxVerbResource.ts`:
`class CustomerUpdateResource extends CustomerUpdate`, with the dependencies in the constructor (`PetshopRepo` and
whatever else it needs) and `run(session: ServerSession)` which validates the input, maps the action's own values,
checks what depends on the data (the user's unit, status...), acts on the repositories and returns the `Outcome`.
Mappings of common types live in a common place of the subject
(`sources/backend/business/src/resources/<subject>/<subject>_mapping.ts`).

- **Worker:** the core router builds the table from the action classes (`route`, `profiles`), creates the `Resource`,
  fills its fields from the request and calls `run`. Today's `{ run(ctx) }` route table goes away.
- **Nest:** one controller per subject; each method instantiates the `Resource` with the dependencies and
  `execute(resource, session, input)` fills its fields (`@Input()`: path, query and body as they came), calls `run`
  and delivers the `Outcome`. The generic adapter goes away.
- **Presentation:** the `*.api.ts` go away; the presenters do
  `await new CustomerUpdate({ id, fields }).run(session)`.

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

- **Lists and unit on the server:** `sources/backend/business/src/rest/params.ts` — `listPage(this, rows, sortable,
defaults)` (the action's `sort`, `size` and `page` fields) and `requestedUnit`/`assertUnit`. A nonexistent unit, or
  one belonging to another user, answers with the common errors `RestErrors.UnitMissing` (`request.unit_missing`) and
  `RestErrors.NotYourUnit` (`request.not_your_unit`). The sortable fields of each list are in the contract
  (`PRODUCT_SORT_FIELDS`, `CUSTOMER_SORT_FIELDS`...), and the Resource's getters are typed by them (`SortableFields`).
- **Raw body:** an action whose body field uses `rawText` receives a non-`multipart` body as the text that came,
  without looking at the `Content-Type` (product import; Nest reads `req.rawBody`).
- **Unvalidated body:** the body field holds the client's type, but on the server it is what came (an object); the
  validators take it through `received(this.fields)` (`validate.ts`).
- **Presentation tests:** `mockAction` and `holdAction` (`sources/frontend/presentation-test/src/harness.ts`);
  `queried({ ... })` (`catalog.fixture.ts`) checks the query an action builds, as it travels.
- **Images:** the address action (`new PetImageGet({ id }).url(apiSession())`) when the client builds the path;
  `apiUrl(path)` only for the paths the API itself returns (a pet's `photoUrl`).

## Base (step 1)

- `sources/shared/api/` (petshop-shared-api) with the base (`rest_types.ts`, `rest_action.ts`, `http/HttpClient.ts`,
  `http/fetch-client.ts`) and the `session` and `units` subjects converted first, as a reference. (`contract/`
  re-exported from `sources/shared/api/` whatever was going there until the end; the user session is `UserSession`,
  which the presentation calls `Session` in `domain/`.)
- Core: `sources/backend/business/src/rest/server-session.ts` (`ServerSession`),
  `sources/backend/business/src/rest/resource.ts` (`ResourceDeps`, `ResourceClass`, `fail`,
  `responseOf`, `actionRoute`; later `fillFromRequest`, which fills the fields) and the Resources in
  `sources/backend/business/src/resources/session/` and `sources/backend/business/src/resources/units/`. Gone are
  `sources/backend/business/src/services/*` and the `{ run(ctx) }` routes of these two subjects. Later, `files` too
  (reference for multipart and for an address action).
- Nest: `sources/backend/nest/src/actions.ts` (`@Action`, `@CurrentSession`, `@Deps`, `@Input`, `execute`); the guard
  reads the action's profiles; the filter handles `RestError`; no pipes (the fields' codecs validate).
- Presentation: `apiSession()` (infra/http.ts) gives the actions' session; `ApiError` is `RestError` itself (old name
  kept); `SessionApi` is gone; `SettingsApi` only has the demo. Tests: `mockAction` (harness.ts).

### Decisions made during implementation

- **(Superseded) The parameter bags** (`pathParams`, `queryParams`, `body`) filled by fluent methods, with the
  Resources converting the text themselves (`pathId`, `objectBody`, `queryText`...): replaced by the typed fields and
  their codecs (see [Fields, codecs and Reply](#fields-codecs-and-reply)). The responses stayed identical: every route,
  with valid and invalid parameters in the three languages, multipart and binary, was captured before and after on
  memory and on Nest + PGlite with no difference, and the requests the client builds were compared the same way.
- **The body as it came**: the body field holds what came (a malformed body becomes `BAD_JSON`, a list stays a list),
  and its codec (`object`, `lenient`, `array`) answers the same 400s.
- **The Outcome's named fields**: `static reply` (`Reply.body('unit')`...) says how the body becomes those fields on the
  client (`decode`) and back on the server (`encode`); an action with headers or another shape overrides them. The
  success status (201, 204) comes from the Resource (`this.outcome(fields, 201)`).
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
- **Multipart the same on both backends**: the worker reads `multipart/form-data` from the `Request`; the Nest
  middleware, from the body bytes (through a `Request`), both as a Fetch API `FormData` (unreadable: `BAD_FORM`). The
  `files` codec fills the field with the file parts (`Upload[]`) or answers 400 (`files.not_multipart`). On the
  client, the field's files become the `FormData`.
- **Address actions (`RestUrlAction`)**: images and files the browser fetches on its own. The client only calls
  `url(session)` (base + path + query; `run` throws). They are public (`profiles = 'public'`) and not simulated
  (`simulated = false`), because the `<img>` sends neither the token nor headers — same as today: `/img/*` and
  `/arquivos/:id` require no session. On the server the Resource returns `RestBinary`, and `encode` may add headers
  (`Content-Disposition`, `Cache-Control`, CSP). Example: `FileGet`. `static simulated` also applies to the other
  actions (the worker and Nest read it). Uploaded files are the exception to "the client builds the address": `FileGet`
  serves only addresses the server signed (`files/<id>?exp=…&sig=…`, 403 `files.forbidden` otherwise), and they reach
  the client in the API responses (`url`, `photoUrl`, `photos`, `attachments`); the generated drawings (`/img/*`) stay
  public.
- **The client's own messages** (no network, error out of format) come out in pt/en/it according to
  `session.locale`.

## How to convert a subject

The walkthrough the conversion followed (the mentions of `contract/` and of the old routes are historical: they no
longer exist). For a new action, steps 1 to 3, 5, 7 and 8 apply.

Example: `units` (already converted; copy from it). For each route of the subject in
`sources/backend/business/src/resources/<file>.ts`:

1. **Subject types** — create `sources/shared/api/src/<subject>/<subject>_types.ts` with the subject's entities and
   write types (move them from `contract/src/*.ts`) and the subject's errors. **Every declared subject or action error
   has a `reason`**: `XxxErrors = { NotFound: restError(404, 'nao_encontrado', 'customers.not_found'), ... }`, one per
   case the screen may want to tell apart (same status and code, different `reason`). Only the generic field
   validation ones reuse `RestErrors.Validation` without `reason`. In `contract/`, replace the moved definitions with
   `export type { ... } from 'petshop-shared-api'`.
2. **Actions** — one file per route, `sources/shared/api/src/<subject>/<Resource><Verb>.ts`: static route, profiles
   and `reply`, the parameters as typed fields with their decorators (one per path/query parameter, `fields` for the
   JSON body, `files` for uploads; aligned by hand: the action files are out of the formatter, `.prettierignore`), and the `namespace` with `Fields`,
   `Outcome` and `Errors`. Export it in the subject's `index.ts` and in `sources/shared/api/src/index.ts`.
3. **Resources** — `sources/backend/business/src/resources/<subject>/<Action>Resource.ts`: `extends` the action,
   `constructor(private readonly deps: ResourceDeps)`, `override async run(session: ServerSession)`. Bring over the
   body of the old `run(ctx)` function: `ctx.repo` → `this.deps.repo`, `ctx.user` → `session.currentUser`,
   `ctx.server` → `this.deps.server`, `ctx.i18n` → `session.i18n`, and every parameter → its field (`this.id`,
   `this.fields`, `this.files`, `this.search`...), already converted and validated by its codec. Declared errors: always
   `fail(Action.Errors.X, 'key')` (it carries the `reason`);
   `invalid`/`badRequest` only for generic field validation. Return `this.outcome({ fields }, status)`. File:
   `this.outcome({ file: { bytes, contentType, fileName } })` with `encode` returning `body: outcome.file`
   (`RestBinary`). Image or file the browser fetches (`<img src>`, link): the action extends `RestUrlAction` (public,
   not simulated; the client uses `url(session)`); see `FileGet`. File upload: a `files` field (`@part('file', files)`);
   see `FileCreate`. Reads common to several actions of the subject: in
   `<subject>_mapping.ts`. List the Resources in `<SUBJECT>_RESOURCES` in the folder's `index.ts`.
4. **Worker** — in `sources/backend/business/src/router.ts`, replace `...xxxRoutes` with
   `...XXX_RESOURCES.map(actionRoute)` (same position: the lookup order matters) and delete the old routes file.
   Export the folder in `sources/backend/business/src/index.ts`.
5. **Nest** — `sources/backend/nest/src/<subject>/<subject>.controller.ts`: one `@Controller` per path prefix; each
   method with `@Get/@Post...`, `@Action(Action)`, `@CurrentSession()`, `@Deps()`, `@Input()` and
   `return execute(new ActionResource(deps), session, input)` (the fields are filled from the request as in the
   worker). Register the module in `app.module.ts` **before**
   `FallbackModule`. Public route: the action says so (`profiles = 'public'`); route without simulation:
   `@NoSimulation()`.
6. **Presentation** — replace each `XxxApi.INSTANCE.method(...)` with `(await new Action({ ... }).run(apiSession())).field`
   and delete the `*.api.ts` (or the part of it) and its export in the module's `index.ts`.
   `caught instanceof ApiError` still holds (it is `RestError`); new code may use `Action.Errors.X.is(caught)` (by the
   `reason`). Image address: `new XxxImageGet({ id }).url(apiSession())` instead of building `${baseUrl}/img/...` by
   hand.
7. **Tests** — `presentation-test`: replace `vi.spyOn(XxxApi.INSTANCE, 'method').mockResolvedValue(v)` with
   `mockAction(Action, (action) => ({ field: v }))`, and `toHaveBeenCalledWith(1, {...})` with
   `toHaveBeenCalledWith(expect.objectContaining({ id: 1, fields: {...} }))` (or `queried({...})` for the query as it
   travels). `sources/backend/test`:
   the common suite does not change (the semantics are the same); add to `test/common/actions.test.ts` (or to a file
   of the subject) a test through the actions (`new Action({ ... }).run({ token, baseUrl: BASE })`) with the structured
   errors (`is` and `reason`). Tests that compare the exact error body (`toEqual({ code, message })`) now include the
   `reason`.
8. `pnpm clean && pnpm typecheck && pnpm test && pnpm build`.

### Before and after (`PUT /unidades/:id`)

Action (`sources/shared/api/src/units/UnitUpdate.ts`), new (in its current form):

```ts
export class UnitUpdate extends RestAction<UnitUpdate.Outcome, UnitUpdate> {
  static override readonly route: RestRoute = { method: 'PUT', path: '/units/:id' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];
  static override readonly reply: Reply<UnitUpdate.Outcome> = Reply.body('unit');

  /** The unit. */
  @path('id', id) id!: number;
  /** The changes: name, monthly goal (cents), hours, holidays. */
  @body(object) fields!: UnitChanges;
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

after (`sources/backend/business/src/resources/units/UnitUpdateResource.ts`):

```ts
export class UnitUpdateResource extends UnitUpdate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }
  override async run(session: ServerSession): Promise<UnitUpdate.Outcome> {
    const caller = { repo: this.deps.repo, user: session.currentUser };
    const id = this.id;
    const body = received(this.fields);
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
update(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
  return execute(new UnitUpdateResource(deps), session, input);
}
```

Presenter, before: `const unit = await SettingsApi.INSTANCE.saveUnit(this.owner.unitId, { name, monthlyGoal: goal });`
after: `const { unit } = await new UnitUpdate({ id: this.owner.unitId, fields: { name, monthlyGoal: goal } }).run(apiSession());`

Presentation test, before:
`saveUnit: vi.spyOn(api, 'saveUnit').mockImplementation(async (_id, changes) => ({ ...UNIT, ...changes }))` and
`expect(saveUnit).toHaveBeenCalledWith(1, expect.objectContaining({ holidays }))`; after:
`saveUnit: mockAction(UnitUpdate, (action) => ({ unit: { ...UNIT, ...action.fields } }))` and
`expect(saveUnit).toHaveBeenCalledWith(expect.objectContaining({ id: 1, fields: expect.objectContaining({ holidays }) }))`.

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
`storeUploads(caller, this.files)` from `sources/backend/business/src/resources/files/uploads.ts`.

## The listener step: implementations instead of subclasses

The Resources (`XxxVerbResource extends XxxVerb`, constructor `(deps)`, overriding `run`) became the actions'
implementations, as in the Java version's `ApiImpl`:

- **The action runs through a listener.** `RestAction.run(session)` hands the action to its class's listener
  (`static listener`). On the client it is the network (`HTTP_LISTENER`: `remote(session)`, the `HttpClient`), so
  the frontend did not change.
- **The server installs its implementations at its boot**, first thing (`installServerApi()`, in `createApi` and in
  Nest's `createPetshopApp`): `XxxVerb.listener = new XxxVerbImpl()` for every action (`SERVER_API`).
- **`ApiImpl<A>`** (`backend/business/src/rest/api-impl.ts`) holds what the implementations share: the listener
  (`run`: a `ServerSession` executes in the process; a client session in the server's JavaScript context — the disk
  build's page API, the backend and presentation tests — goes on over the network) and `install`. The implementation
  is stateless (one for every request) and works in `execute(action, session)`.
- **A request is received as the client runs an action**: a new action of the class, filled from the request by the
  codecs (`fillFromRequest`; Nest's `filled`), run with the request's `ServerSession` (`action.run(session)`, its
  listener: the implementation) and its Outcome adapted to REST by the action's `encode` (`replyOf`) — the worker's
  `actionRoute` and every Nest method. The receipt's file travels in its Outcome (`RestBinary.bytes` may be a `Blob`).
- **The context travels in the session.** The `ServerSession` carries the request's repo (language, clock, user, its
  transaction) and the server; the `(deps)` constructor went away.
- **The server's code runs the actions in the process**: `new CampaignGet({ id }).run(session)` inside an
  implementation is a call, not a request — trusted code, so neither the profiles nor the codecs are checked again,
  and the implementation's errors (`HttpError`) arrive as thrown. `CampaignAudienceImpl` reads its campaign this way.
- **Nest**: `const action = filled(new XxxVerb(), input); return replyOf(action, await action.run(session));`, with
  no `@Deps`: the controllers know the actions, not the implementations.
