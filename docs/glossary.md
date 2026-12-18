# Glossary: Portuguese → English rename

Everything in the repository moves to English: code, identifiers, comments, docs, commit messages, **and** the API
contract and stored data (codes, routes, query parameters, error codes, tables, URL segments, storage keys, file
names). What does **not** change: on-screen text (already in the `pt-BR`/`en-US`/`it-IT` catalogs), seed **data**
(names, descriptions, the `*_pt` / `*_it` translation columns), the brand "Patas & Cia", and Brazilian document
acronyms (`cpf`, `cnpj`, `cep`, `pix`).

Counts (`×N`) are the number of lines in `sources/**/*.{ts,tsx}` that contain the quoted literal (`'code'`), taken
with `git grep -wF`; they are a sizing hint, not an exact edit count (the same literal can mean two things, see the
ambiguity notes).

## Rules

- **Vocabulary** follows the English identifiers already in the code: customer (tutor), visit (atendimento),
  cash register (caixa), purchase order (pedido de compra), stock level, stock movement, cash movement, medical note
  (prontuário), pedigree (genealogia), species, breed, unit (unidade/loja), user, campaign, supplier, product,
  category, service, sale, report, dashboard (painel), task. Where the `en-US` catalog says "owner" for tutor, the
  code still says **customer** (identifiers win; the screen text is untouched).
- **Codes** (enum values, ids that are codes, error codes, task kinds, tab ids…): `snake_case`, lowercase, US
  English.
- **REST paths**: plural nouns, `kebab-case`, nesting only where today's API nests. Path parameters in camelCase
  with an `Id` suffix when they are ids (`:productId`). Action segments stay **only where the API already has one**
  (`/closing`, `/import`, `/restore`, `/recover`, `/export`), translated.
- **Schedule routes → `/visits`.** Today `/agenda` is the collection of visits (`VisitQuery`, `VisitCreate`,
  `VisitGet`…), so the resource is named for what it holds: `/visits`, `/visits/:id`, `/visits/:id/events`,
  `/visits/free-slots`. "Schedule" stays as the subject/package name (`schedule/`), as the `ScheduleKeys` place and
  as the `/store/schedule` screen, but it is not a REST resource.
- **Mass nouns** keep the singular where English does: `/stock`, `/session`, `/dashboard`.
- **Query parameters**: camelCase, same word as the field in the API types (`unit`, `status`, `from`, `to`).
- **SQL**: table = collection name, `snake_case` plural (`customers`, `purchase_orders`). Columns are
  already English and do not change.

---

## 1. Domain codes

### 1.1 Profiles — `Profile` / `PROFILES` (`session/session_types.ts`)

| Old           | New            | Count | Note                                                                                  |
| ------------- | -------------- | ----- | ------------------------------------------------------------------------------------- |
| `gerente`     | `manager`      | ×106  |                                                                                       |
| `recepcao`    | `receptionist` | ×58   | person, not the place ("reception")                                                   |
| `veterinario` | `veterinarian` | ×35   |                                                                                       |
| `banho_tosa`  | `groomer`      | ×44   | **ambiguous**: the same literal is also a service category, see 1.12                  |
| `caixa`       | `cashier`      | ×36   | **ambiguous**: `caixa` is also the place segment `/loja/caixa` (cash register screen) |

### 1.2 Visit status — `VisitStatus` / `VISIT_STATUSES` (`schedule/schedule_types.ts`)

| Old              | New           | Count | Note                                      |
| ---------------- | ------------- | ----- | ----------------------------------------- |
| `agendado`       | `scheduled`   | ×23   |                                           |
| `confirmado`     | `confirmed`   |       |                                           |
| `em_atendimento` | `in_progress` | ×15   | en-US label "In progress"                 |
| `pronto`         | `ready`       |       |                                           |
| `entregue`       | `picked_up`   |       | en-US label "Picked up" (not `delivered`) |
| `cancelado`      | `cancelled`   |       | see note on spelling below                |

> **Spelling:** US English writes "canceled", but `sales.already_cancelled` (error reason) and `cancelled` in the
> en-US status counter already use the double `l`. Choice: **`cancelled` everywhere** (one spelling for all codes;
> the error reason does not change).

### 1.3 Sale status — `SaleStatus` (`sales/sale_types.ts`)

| Old         | New         | Count                      |
| ----------- | ----------- | -------------------------- |
| `rascunho`  | `draft`     | ×49 (shared with 1.5, 1.6) |
| `paga`      | `paid`      |                            |
| `cancelada` | `cancelled` |                            |

### 1.4 Payment methods — `PAYMENT_METHODS` (`sales/sale_types.ts`)

| Old        | New          | Count | Note                                                                                                 |
| ---------- | ------------ | ----- | ---------------------------------------------------------------------------------------------------- |
| `dinheiro` | `cash`       | ×9    |                                                                                                      |
| `pix`      | `pix`        |       | proper name, unchanged                                                                               |
| `debito`   | `debit`      | ×8    |                                                                                                      |
| `credito`  | `credit`     | ×15   |                                                                                                      |
| `fiado`    | `on_account` | ×11   | en-US label "On credit"; `on_credit` would clash visually with `credit` (card). Choice: `on_account` |

### 1.5 Purchase order status — `OrderStatus` (`suppliers/supplier_types.ts`)

| Old        | New        |
| ---------- | ---------- |
| `rascunho` | `draft`    |
| `enviado`  | `sent`     |
| `recebido` | `received` |

### 1.6 Campaign status — `CAMPAIGN_STATUSES` (`campaigns/campaign_types.ts`)

| Old        | New         |
| ---------- | ----------- |
| `rascunho` | `draft`     |
| `agendada` | `scheduled` |
| `enviada`  | `sent`      |

### 1.7 Customer situation — `CustomerSituation` (`customers/customer_types.ts`, domain `customer/customer_situation.ts`, SQL `customer-situation.ts`)

| Old       | New        | Count |
| --------- | ---------- | ----- |
| `ativo`   | `active`   | ×21   |
| `inativo` | `inactive` |       |
| `devedor` | `debtor`   | ×13   |

Front-end URL filter codes (`CUSTOMER_STATUSES`, plural as the filter reads): `ativos` → `active`, `inativos` →
`inactive`, `devedores` → `debtors`. **Choice:** drop the plural form and use the API codes directly
(`active | inactive | debtor`); the map `CUSTOMER_STATUSES` becomes the identity and can go away.

### 1.8 Stock status / filter — `StockStatus`, `StockFilter`, `STOCK_FILTERS`

| Old      | New            | Count |
| -------- | -------------- | ----- |
| `ok`     | `ok`           |       |
| `baixo`  | `low`          | ×5    |
| `zerado` | `out_of_stock` | ×8    |
| `alerta` | `alert`        |       |

### 1.9 Stock movement kind — `MovementKind` (`stock/stock_types.ts`), `MOVEMENT_KINDS` (stock-movement.key)

| Old       | New          | Count |
| --------- | ------------ | ----- |
| `entrada` | `in`         | ×15   |
| `saida`   | `out`        | ×9    |
| `ajuste`  | `adjustment` | ×13   |

> Alternative `receipt`/`issue` rejected (receipt already means the sale receipt).

### 1.10 Cash movement kind — `CashMovementKind` (`cash/cash_types.ts`), `MOVEMENT_KINDS` (cash-withdrawal.scope)

| Old          | New          | Count | Note                                                                        |
| ------------ | ------------ | ----- | --------------------------------------------------------------------------- |
| `sangria`    | `withdrawal` | ×14   | en-US "Withdrawal"; error reason `cash.withdrawal_too_high` already uses it |
| `suprimento` | `top_up`     | ×8    | en-US "Top-up"                                                              |

### 1.11 Sale item kind (`sales/sale_types.ts`)

| Old       | New       |
| --------- | --------- |
| `produto` | `product` |
| `servico` | `service` |

### 1.12 Service category ids — domain `service/service_categories.ts`, `SCHEDULE_KINDS`, `SERVICE_CATEGORY_IDS`, `CATEGORY_PROFILE`, `COUNTER_CATEGORIES_EXCLUDED`

| Old          | New             | Note                                                                    |
| ------------ | --------------- | ----------------------------------------------------------------------- |
| `banho`      | `bath`          |                                                                         |
| `tosa`       | `grooming`      |                                                                         |
| `banho_tosa` | `bath_grooming` | profile `banho_tosa` becomes `groomer` (1.1): the two meanings separate |
| `estetica`   | `beauty_care`   | en-US "Beauty care"                                                     |
| `consulta`   | `consultation`  |                                                                         |
| `vacina`     | `vaccination`   | the service, not the vaccine record                                     |
| `hospedagem` | `boarding`      |                                                                         |

### 1.13 Species ids — seed `backend/seed/src/taxonomy.ts`, `SPECIES_IDS` (pet-vocabulary)

| Old      | New       | Count |
| -------- | --------- | ----- |
| `cao`    | `dog`     | ×37   |
| `gato`   | `cat`     | ×24   |
| `ave`    | `bird`    |       |
| `roedor` | `rodent`  |       |
| `reptil` | `reptile` |       |
| `peixe`  | `fish`    |       |

### 1.14 Pet size and sex — `SIZES`, `sex`

`P | M | G | GG` are Portuguese initials (pequeno, médio, grande, gigante). **Choice:** `S | M | L | XL`. Service
prices are keyed by size (`prices.P`…), so the stored JSON of `services.prices` and `EDITABLE_FIELDS` change too.
`sex: 'M' | 'F'` is language-neutral: **unchanged**.

### 1.15 Category relation kind (`catalog/catalog_types.ts`)

| Old              | New               | Count |
| ---------------- | ----------------- | ----- |
| `e_um`           | `is_a`            | ×5    |
| `compativel_com` | `compatible_with` | ×18   |

### 1.16 Report names — `ReportName` (`reports/report_types.ts`), also the `:name` of `GET /reports/:name`

Kebab-case is kept (it is a path segment).

| Old                   | New                 |
| --------------------- | ------------------- |
| `vendas-por-unidade`  | `sales-by-unit`     |
| `vendas-por-forma`    | `sales-by-method`   |
| `vendas-por-vendedor` | `sales-by-seller`   |
| `estados`             | `states`            |
| `catalogo`            | `catalog`           |
| `indicacoes`          | `referrals`         |
| `estoque-valor`       | `stock-value`       |
| `servicos-receita`    | `service-revenue`   |
| `pets-especies`       | `pets-by-species`   |
| `atendimentos-semana` | `visits-by-weekday` |
| `comprados-juntos`    | `bought-together`   |
| `peso`                | `weight`            |

### 1.17 Periods — `SALE_PERIODS`, `REPORT_PERIODS`, `PERIODS` (period-picker)

| Old    | New     |
| ------ | ------- |
| `hoje` | `today` |
| `7d`   | `7d`    |
| `30d`  | `30d`   |
| `mes`  | `month` |
| `90d`  | `90d`   |
| `6m`   | `6m`    |

### 1.18 Task kinds (`server.startTask`)

| Old                 | New              | Where                |
| ------------------- | ---------------- | -------------------- |
| `pagamento`         | `payment`        | PaymentAuthorizeImpl |
| `importar-produtos` | `product_import` | ProductImportImpl    |

### 1.19 Campaign audience filter (stored in `campaigns.audience_filter`, parsed in domain `campaign/campaign_audience.ts`)

Syntax `key=value;key=value`. Keys and values are codes:

| Old key     | New key     | Values                   |
| ----------- | ----------- | ------------------------ |
| `especie`   | `species`   | species ids (1.13)       |
| `unidade`   | `unit`      | unit id                  |
| `marketing` | `marketing` | `1`                      |
| `situacao`  | `situation` | customer situation (1.7) |

Example: `especie=cao;marketing=1` → `species=dog;marketing=1`.

### 1.20 Front-end-only codes (presentation)

| Enum (file)                                   | Old                                                             | New                                                             |
| --------------------------------------------- | --------------------------------------------------------------- | --------------------------------------------------------------- |
| `CashStatus` (cash-lines)                     | `sem_caixa`                                                     | `no_register`                                                   |
|                                               | `aberto`                                                        | `open`                                                          |
|                                               | `fechado`                                                       | `closed`                                                        |
| `DoseStatus` (pet-vaccines-tab.scope)         | `em_dia`                                                        | `up_to_date`                                                    |
|                                               | `proxima`                                                       | `due_soon`                                                      |
|                                               | `vencida`                                                       | `overdue`                                                       |
|                                               | `sem_reforco`                                                   | `no_booster`                                                    |
| `ImportPhase` (product-import.scope)          | `escolher`                                                      | `choosing`                                                      |
|                                               | `enviando`                                                      | `uploading`                                                     |
|                                               | `concluido`                                                     | `done`                                                          |
|                                               | `falhou`                                                        | `failed`                                                        |
| History entry kind (customer-history-tab)     | `atendimento`                                                   | `visit`                                                         |
|                                               | `compra`                                                        | `purchase`                                                      |
| Taxonomy level (breeds.scope)                 | `especie` / `grupo` / `raca`                                    | `species` / `group` / `breed`                                   |
| Tree report kind (report-tab.scope, tree-tab) | `catalogo` / `estoque` / `pets`                                 | `catalog` / `stock` / `pets`                                    |
| `THEMES` (settings/appearance)                | `claro` / `escuro` / `sistema`                                  | `light` / `dark` / `system`                                     |
| `DENSITIES` (settings/appearance)             | `confortavel` / `compacta`                                      | `comfortable` / `compact`                                       |
| `GRAPH_VIEWS` (product-categories.scope)      | `ramo` / `tudo`                                                 | `branch` / `all`                                                |
| `CARD_IDS` (dashboard/cards)                  | `agenda`, `vendas`, `metas`, `campanhas`, `produtos`, `alertas` | `schedule`, `sales`, `goals`, `campaigns`, `products`, `alerts` |
| `SALES_METRICS` (reports/tabs)                | `receita` / `vendas`                                            | `revenue` / `sales`                                             |
| `MAP_METRICS` (reports/tabs)                  | `faturamento` / `tutores`                                       | `revenue` / `customers`                                         |

**Added during the rename** (same rules, found in the code):

| Enum (file)                                                         | Old                                                                                                                                                             | New                                                                                                                                                                                         |
| ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SECTION_IDS` and menu icons (restricted/sections, view `icon.tsx`) | `painel`, `agenda`, `tutores`, `pdv`, `vendas`, `caixa`, `servicos`, `produtos`, `estoque`, `fornecedores`, `campanhas`, `relatorios`, `racas`, `configuracoes` | `dashboard`, `schedule`, `customers`, `pos`, `sales`, `cash`, `services`, `products`, `stock`, `suppliers`, `campaigns`, `reports`, `breeds`, `settings` (same words as the place segments) |
| Product list filter chips (product-list.scope)                      | `busca`, `categoria`, `preco`, `estoque`                                                                                                                        | `search`, `category`, `price`, `stock`                                                                                                                                                      |
| Category graph context menu (product-categories)                    | `focar`, `filha`, `excluir`                                                                                                                                     | `focus`, `add_child`, `delete`                                                                                                                                                              |
| "New record" sentinels (detail presenters)                          | `novo`                                                                                                                                                          | `new`                                                                                                                                                                                       |
| Product import CSV columns (`ProductImport`)                        | `nome`, `categoria`, `preco`, `custo`, `fornecedor`                                                                                                             | `name`, `category`, `price`, `cost`, `supplier` (a data contract)                                                                                                                           |
| CSS classes built from codes (views)                                | `pill-<status>`, `status-<status>`, `situation-<code>`, `sale-<status>`, `stock-<status>`, `--svc-<category>`                                                   | follow the codes of section 1                                                                                                                                                               |

> **i18n catalogs:** many message keys are these codes (`methods: { dinheiro: … }`, `statuses.ativos`,
> `relations: { e_um: … }`, `orderStatus`, `stockFilters`…). The **keys** follow the codes above; the **texts** stay.

---

## 2. REST routes (101 actions)

| Method | Old                                 | New                                       | Action               |
| ------ | ----------------------------------- | ----------------------------------------- | -------------------- |
| POST   | `/sessao`                           | `/session`                                | SessionCreate        |
| GET    | `/sessao`                           | `/session`                                | SessionGet           |
| DELETE | `/sessao`                           | `/session`                                | SessionDelete        |
| POST   | `/sessao/recuperar`                 | `/session/recover`                        | SessionRecover       |
| GET    | `/unidades`                         | `/units`                                  | UnitQuery            |
| GET    | `/unidades/:id`                     | `/units/:id`                              | UnitGet              |
| PUT    | `/unidades/:id`                     | `/units/:id`                              | UnitUpdate           |
| GET    | `/usuarios`                         | `/users`                                  | UserQuery            |
| POST   | `/usuarios`                         | `/users`                                  | UserCreate           |
| GET    | `/usuarios/:id`                     | `/users/:id`                              | UserGet              |
| PUT    | `/usuarios/:id`                     | `/users/:id`                              | UserUpdate           |
| DELETE | `/usuarios/:id`                     | `/users/:id`                              | UserDelete           |
| POST   | `/arquivos`                         | `/files`                                  | FileCreate           |
| GET    | `/arquivos/:id`                     | `/files/:id`                              | FileGet              |
| GET    | `/img/pet/:file`                    | `/img/pet/:file`                          | PetImageGet          |
| GET    | `/img/produto/:file`                | `/img/product/:file`                      | ProductImageGet      |
| GET    | `/img/avatar/:file`                 | `/img/avatar/:file`                       | AvatarImageGet       |
| GET    | `/img/tutor/:file`                  | `/img/customer/:file`                     | CustomerImageGet     |
| GET    | `/img/banner/:file`                 | `/img/banner/:file`                       | BannerImageGet       |
| GET    | `/img/unidade/:file`                | `/img/unit/:file`                         | UnitLogoGet          |
| GET    | `/tarefas/:id`                      | `/tasks/:id`                              | TaskGet              |
| GET    | `/_demo/config`                     | `/_demo/config`                           | DemoConfigGet        |
| PUT    | `/_demo/config`                     | `/_demo/config`                           | DemoConfigUpdate     |
| GET    | `/_demo/estado`                     | `/_demo/state`                            | DemoStateGet         |
| POST   | `/_demo/restaurar`                  | `/_demo/restore`                          | DemoRestore          |
| GET    | `/cep/:cep`                         | `/cep/:cep`                               | CepGet               |
| GET    | `/tutores`                          | `/customers`                              | CustomerQuery        |
| POST   | `/tutores`                          | `/customers`                              | CustomerCreate       |
| GET    | `/tutores/:id`                      | `/customers/:id`                          | CustomerGet          |
| PUT    | `/tutores/:id`                      | `/customers/:id`                          | CustomerUpdate       |
| DELETE | `/tutores/:id`                      | `/customers/:id`                          | CustomerDelete       |
| GET    | `/tutores/:id/historico`            | `/customers/:id/history`                  | CustomerHistoryGet   |
| GET    | `/tutores/:id/pets`                 | `/customers/:id/pets`                     | CustomerPetQuery     |
| GET    | `/especies`                         | `/species`                                | SpeciesQuery         |
| GET    | `/racas`                            | `/breeds`                                 | BreedQuery           |
| GET    | `/pets`                             | `/pets`                                   | PetQuery             |
| POST   | `/pets`                             | `/pets`                                   | PetCreate            |
| GET    | `/pets/:id`                         | `/pets/:id`                               | PetGet               |
| PUT    | `/pets/:id`                         | `/pets/:id`                               | PetUpdate            |
| DELETE | `/pets/:id`                         | `/pets/:id`                               | PetDelete            |
| POST   | `/pets/:id/fotos`                   | `/pets/:id/photos`                        | PetPhotoCreate       |
| GET    | `/pets/:id/genealogia`              | `/pets/:id/pedigree`                      | PedigreeGet          |
| GET    | `/pets/:id/prontuario`              | `/pets/:id/medical-notes`                 | MedicalNoteQuery     |
| POST   | `/pets/:id/prontuario`              | `/pets/:id/medical-notes`                 | MedicalNoteCreate    |
| GET    | `/pets/:id/vacinas`                 | `/pets/:id/vaccines`                      | VaccineQuery         |
| PUT    | `/pets/:id/vacinas`                 | `/pets/:id/vaccines`                      | VaccineReplace       |
| GET    | `/agenda`                           | `/visits`                                 | VisitQuery           |
| POST   | `/agenda`                           | `/visits`                                 | VisitCreate          |
| GET    | `/agenda/livres`                    | `/visits/free-slots`                      | FreeSlotQuery        |
| GET    | `/agenda/:id`                       | `/visits/:id`                             | VisitGet             |
| PATCH  | `/agenda/:id`                       | `/visits/:id`                             | VisitUpdate          |
| POST   | `/agenda/:id/eventos`               | `/visits/:id/events`                      | VisitEventCreate     |
| GET    | `/servicos`                         | `/services`                               | ServiceQuery         |
| POST   | `/servicos`                         | `/services`                               | ServiceCreate        |
| PUT    | `/servicos/:id`                     | `/services/:id`                           | ServiceUpdate        |
| GET    | `/servicos/categorias`              | `/services/categories`                    | ServiceCategoryQuery |
| PATCH  | `/servicos/precos`                  | `/services/prices`                        | ServicePriceUpdate   |
| GET    | `/categorias`                       | `/categories`                             | CategoryQuery        |
| PUT    | `/categorias`                       | `/categories`                             | CategoryUpdate       |
| GET    | `/tags`                             | `/tags`                                   | TagQuery             |
| GET    | `/produtos`                         | `/products`                               | ProductQuery         |
| POST   | `/produtos`                         | `/products`                               | ProductCreate        |
| POST   | `/produtos/importar`                | `/products/import`                        | ProductImport        |
| GET    | `/produtos/:id`                     | `/products/:id`                           | ProductGet           |
| PUT    | `/produtos/:id`                     | `/products/:id`                           | ProductUpdate        |
| DELETE | `/produtos/:id`                     | `/products/:id`                           | ProductDelete        |
| GET    | `/estoque`                          | `/stock`                                  | StockQuery           |
| PUT    | `/estoque/:produto/:unidade`        | `/stock/:productId/:unitId`               | StockLevelUpdate     |
| GET    | `/estoque/movimentos`               | `/stock/movements`                        | StockMovementQuery   |
| POST   | `/estoque/movimentos`               | `/stock/movements`                        | StockMovementCreate  |
| POST   | `/estoque/inventario`               | `/stock/counts`                           | InventoryCreate      |
| GET    | `/fornecedores`                     | `/suppliers`                              | SupplierQuery        |
| POST   | `/fornecedores`                     | `/suppliers`                              | SupplierCreate       |
| GET    | `/fornecedores/:id`                 | `/suppliers/:id`                          | SupplierGet          |
| PUT    | `/fornecedores/:id`                 | `/suppliers/:id`                          | SupplierUpdate       |
| DELETE | `/fornecedores/:id`                 | `/suppliers/:id`                          | SupplierDelete       |
| GET    | `/fornecedores/:id/pedidos`         | `/suppliers/:id/purchase-orders`          | PurchaseOrderQuery   |
| POST   | `/fornecedores/:id/pedidos`         | `/suppliers/:id/purchase-orders`          | PurchaseOrderCreate  |
| PUT    | `/fornecedores/:id/pedidos/:pedido` | `/suppliers/:id/purchase-orders/:orderId` | PurchaseOrderUpdate  |
| GET    | `/vendas`                           | `/sales`                                  | SaleQuery            |
| POST   | `/vendas`                           | `/sales`                                  | SaleCreate           |
| GET    | `/vendas/exportacao`                | `/sales/export`                           | SaleExport           |
| GET    | `/vendas/:id`                       | `/sales/:id`                              | SaleGet              |
| PATCH  | `/vendas/:id`                       | `/sales/:id`                              | SaleUpdate           |
| GET    | `/vendas/:id/recibo`                | `/sales/:id/receipt`                      | SaleReceiptGet       |
| POST   | `/vendas/:id/pagamentos`            | `/sales/:id/payments`                     | PaymentAuthorize     |
| GET    | `/caixas`                           | `/cash-registers`                         | CashRegisterQuery    |
| POST   | `/caixas`                           | `/cash-registers`                         | CashRegisterCreate   |
| GET    | `/caixas/:id`                       | `/cash-registers/:id`                     | CashRegisterGet      |
| POST   | `/caixas/:id/movimentos`            | `/cash-registers/:id/movements`           | CashMovementCreate   |
| POST   | `/caixas/:id/fechamento`            | `/cash-registers/:id/closing`             | CashRegisterClose    |
| GET    | `/campanhas`                        | `/campaigns`                              | CampaignQuery        |
| POST   | `/campanhas`                        | `/campaigns`                              | CampaignCreate       |
| GET    | `/campanhas/:id`                    | `/campaigns/:id`                          | CampaignGet          |
| PUT    | `/campanhas/:id`                    | `/campaigns/:id`                          | CampaignUpdate       |
| DELETE | `/campanhas/:id`                    | `/campaigns/:id`                          | CampaignDelete       |
| POST   | `/campanhas/:id/publico`            | `/campaigns/:id/audience`                 | CampaignAudience     |
| GET    | `/painel`                           | `/dashboard`                              | DashboardGet         |
| GET    | `/relatorios`                       | `/reports`                                | ReportQuery          |
| GET    | `/relatorios/:nome`                 | `/reports/:name`                          | ReportGet            |

Added in the rename: `GET /saude` → `GET /health` (Nest health check, `api` container in Docker).

Unchanged paths: `/pets…` (already English), `/tags`, `/_demo/config`, `/img/pet`, `/img/avatar`, `/img/banner`,
`/cep/:cep`. The worker router follows `route`; the Nest controllers repeat the paths in `@Controller`/`@Get` (and the query names in `@Query`), renamed with them; `docs/` and `README.md` text that quotes the old paths must be updated with them.

Notes:

- `/cep/:cep` stays: CEP is the Brazilian postal code acronym, like `cpf`/`cnpj` in fields, and the action is
  already `CepGet`. (Alternative `/postal-codes/:code` rejected: it would hide that the format is Brazilian.)
- `/img/...` stays as the short English prefix; only the Portuguese sub-segments change. The `photoUrl` that the API
  returns is computed, not stored, so no data migration.
- `/stock/counts` for `InventoryCreate`: the screen is already "stock count" (`stock-count.key`). The action class
  name may become `StockCountCreate` in the identifier pass; the route does not depend on it.

---

## 3. Query parameters

| Old                                                         | New            | Used by (actions)                                                      | Note                                                                                                                         |
| ----------------------------------------------------------- | -------------- | ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `unidade`                                                   | `unit`         | 14 lines; most list actions                                            |                                                                                                                              |
| `situacao`                                                  | `status`       | CampaignQuery, SaleQuery, SaleExport, VisitQuery                       |                                                                                                                              |
| `situacao`                                                  | `situation`    | CustomerQuery                                                          | **ambiguous**: the customer field is `situation`; other subjects use `status`. Choice: follow the field name of each subject |
| `periodo`                                                   | `period`       | SaleQuery, SaleExport, DashboardGet, ReportGet…                        |                                                                                                                              |
| `tutor`                                                     | `customer`     | 3 lines (SaleQuery, PetQuery…)                                         |                                                                                                                              |
| `de`                                                        | `from`         | VisitQuery, StockMovementQuery, CashRegisterQuery…                     |                                                                                                                              |
| `ate`                                                       | `to`           | idem                                                                   |                                                                                                                              |
| `data`                                                      | `date`         | CashRegisterQuery, FreeSlotQuery                                       |                                                                                                                              |
| `especie`                                                   | `species`      | PetQuery, BreedQuery                                                   |                                                                                                                              |
| `porte`                                                     | `animalSize`   | PetQuery                                                               | **added in the rename:** `size` is already the page size of every list, so the pet size filter takes the builder's name      |
| `categoria`                                                 | `category`     | ProductQuery, ServiceQuery, StockQuery                                 |                                                                                                                              |
| `fornecedor`                                                | `supplier`     | ProductQuery                                                           |                                                                                                                              |
| `preco`                                                     | `price`        | ProductQuery (range `min-max`)                                         |                                                                                                                              |
| `estoque`                                                   | `stock`        | ProductQuery (values 1.8)                                              |                                                                                                                              |
| `ativo`                                                     | `active`       | ProductQuery                                                           |                                                                                                                              |
| `alerta`                                                    | `alert`        | StockQuery                                                             |                                                                                                                              |
| `produto`                                                   | `product`      | StockMovementQuery, ReportGet                                          |                                                                                                                              |
| `profissional`                                              | `professional` | VisitQuery, FreeSlotQuery                                              |                                                                                                                              |
| `servicos`                                                  | `services`     | FreeSlotQuery (error reason `schedule.services_param` already English) |                                                                                                                              |
| `tipo`                                                      | `kind`         | VisitQuery (values 1.12)                                               |                                                                                                                              |
| `forma`                                                     | `method`       | SaleQuery, SaleExport (values 1.4)                                     |                                                                                                                              |
| `vendedor`                                                  | `seller`       | SaleQuery, SaleExport                                                  |                                                                                                                              |
| `busca`                                                     | `q`            | 1 line                                                                 | merge with the existing `q` (8 lines)                                                                                        |
| `q`, `page`, `size`, `sort`, `tags`, `tag`, `pet`, `v`, `w` | unchanged      |                                                                        |                                                                                                                              |

The `sort` **values** are API field names, already English. The customer list's URL sort codes are Portuguese
(see 6.3).

---

## 4. Error codes (`RestError.code`, `RestErrors` in `rest_error.ts`)

| Old                                      | New                  | Status | Count                                            |
| ---------------------------------------- | -------------------- | ------ | ------------------------------------------------ |
| `pedido`                                 | `bad_request`        | 400    | ×26 (literal shared with place segment `pedido`) |
| `sessao`                                 | `session`            | 401    | ×5                                               |
| `credenciais`                            | `credentials`        | 401    | ×10                                              |
| `acesso`                                 | `forbidden`          | 403    | ×9                                               |
| `nao_encontrado`                         | `not_found`          | 404    | ×41                                              |
| `metodo`                                 | `method_not_allowed` | 405    | ×3                                               |
| `conflito`                               | `conflict`           | 409    | ×37                                              |
| `vendas_em_rascunho`                     | `draft_sales`        | 409    | ×3                                               |
| `validacao`                              | `validation`         | 422    | ×41                                              |
| `interno`                                | `internal`           | 500    | ×3                                               |
| `falha_simulada`                         | `simulated_failure`  | 500    | ×4                                               |
| `rede`                                   | `network`            | 0      | ×1                                               |
| `sumiu` (test only, `rest-base.test.ts`) | `gone`               | 410    |                                                  |

**Reasons** (`reason`, e.g. `users.login_taken`, `cash.drafts_pending`) are already English: **no change**. The
`description` strings in `restError(...)` (`'tutor inexistente'`…) are comments in Portuguese and become English
with the rest of the comments.

---

## 5. Collections, tables and columns

Same name in the domain (`Collections`, `COLLECTION_NAMES`, `LOAD_ORDER`), in memory (`memory/src/queries/*.ts`), in
SQL (`sql/src/schema/*.ts`, `sql/src/collections/*.ts`), in the demo journal (`demo_change.collection`, IndexedDB
`changes` records) and in the index names (`<table>_<column>`).

| Old                 | New               | Count | Note                                                                   |
| ------------------- | ----------------- | ----- | ---------------------------------------------------------------------- |
| `unidades`          | `units`           | ×13   |                                                                        |
| `usuarios`          | `users`           | ×18   |                                                                        |
| `senhas`            | `passwords`       | ×8    |                                                                        |
| `especies`          | `species`         | ×12   |                                                                        |
| `racas`             | `breeds`          | ×15   |                                                                        |
| `tutores`           | `customers`       | ×40   |                                                                        |
| `pets`              | `pets`            |       | unchanged                                                              |
| `vacinas`           | `vaccines`        | ×17   |                                                                        |
| `prontuario`        | `medical_notes`   | ×18   | singular today (one "record" per pet); the rows are notes, so plural   |
| `servicos`          | `services`        | ×22   |                                                                        |
| `atendimentos`      | `visits`          | ×19   |                                                                        |
| `categorias`        | `categories`      | ×12   |                                                                        |
| `fornecedores`      | `suppliers`       | ×17   |                                                                        |
| `produtos`          | `products`        | ×27   |                                                                        |
| `estoque`           | `stock_levels`    | ×34   | key `product_id/unit_id` (`KEY_TEXT`, `keyOf`); entity is `StockLevel` |
| `movimentos`        | `stock_movements` | ×15   | entity is `StockMovement`; avoids confusion with cash movements        |
| `pedidos`           | `purchase_orders` | ×14   |                                                                        |
| `vendas`            | `sales`           | ×34   |                                                                        |
| `caixas`            | `cash_registers`  | ×12   |                                                                        |
| `campanhas`         | `campaigns`       | ×22   |                                                                        |
| `arquivos`          | `files`           | ×10   |                                                                        |
| `arquivos_conteudo` | `file_contents`   | ×1    | SQL only (`bytea`)                                                     |

Unchanged: `demo_meta`, `demo_change`, `demo_track()`, triggers `<table>_track_*` (follow the table name),
`schema_migrations`, setting `petshop.seeding`, IndexedDB stores `changes`/`blobs`/`meta`.

**Columns:** all are already English (`unit_id`, `customer_id`, `professional_id`, `cash_id`, `audience_filter`…).
The `*_pt` / `*_it` suffixes are locale tags and stay. JSON **contents** that hold codes change with section 1
(`services.prices` keys by size, `sales.items[].kind`, `sales.payments[].method`, `cash_registers.movements[].kind`,
`visits.status`/`events[].status`, `categories.relations[].kind`, `campaigns.audience_filter`,
`users.profile`, `species.id`, `services.category`). These are produced by the seed, so a fresh seed (new
`seed_version`) is enough; no in-place migration of old data is needed for a demo, but the IndexedDB journal and
the SQL database must be reset (bump the seed version).

> Index names: `estoque_unit` → `stock_levels_unit`, `movimentos_product` → `stock_movements_product`,
> `tutores_cpf` → `customers_cpf`, etc. (35 indexes, all `<table>_<suffix>`; suffixes already English).

---

## 6. Front-end places and URL

### 6.1 Place segments (`*.key.ts`, `Place.child('…')`)

| Old             | New               | Place (keys class)                                            |
| --------------- | ----------------- | ------------------------------------------------------------- |
| `conta`         | `account`         | AccountKeys                                                   |
| `entrar`        | `sign-in`         | SignInKeys                                                    |
| `senha`         | `forgot-password` | ForgotPasswordKeys                                            |
| `loja`          | `store`           | RestrictedKeys                                                |
| `painel`        | `dashboard`       | DashboardKeys                                                 |
| `agenda`        | `schedule`        | ScheduleKeys                                                  |
| `atendimento`   | `visit`           | ScheduleVisitKeys                                             |
| `novo`          | `new`             | ScheduleNewKeys, CustomerNewKeys, ServiceNewKeys (×3)         |
| `tutores`       | `customers`       | CustomersKeys                                                 |
| `lista`         | `list`            | CustomerList, PetList, ProductList, SupplierList (×4)         |
| `ficha`         | `detail`          | CustomerDetail, PetDetail, ProductDetail, SupplierDetail (×4) |
| `excluir`       | `delete`          | CustomerDeleteKeys                                            |
| `pet`           | `pet`             | CustomerPetKeys (unchanged)                                   |
| `pets`          | `pets`            | PetsKeys (unchanged)                                          |
| `racas`         | `breeds`          | BreedsKeys                                                    |
| `servicos`      | `services`        | ServicesKeys                                                  |
| `produtos`      | `products`        | ProductsKeys                                                  |
| `categorias`    | `categories`      | ProductCategoriesKeys                                         |
| `importar`      | `import`          | ProductImportKeys                                             |
| `estoque`       | `stock`           | StockKeys                                                     |
| `movimento`     | `movement`        | StockMovementKeys                                             |
| `inventario`    | `count`           | StockCountKeys                                                |
| `fornecedores`  | `suppliers`       | SuppliersKeys                                                 |
| `pedido`        | `order`           | SupplierOrderKeys                                             |
| `pdv`           | `pos`             | PosKeys                                                       |
| `pagamento`     | `payment`         | PosPaymentKeys                                                |
| `recibo`        | `receipt`         | PosReceiptKeys                                                |
| `vendas`        | `sales`           | SalesKeys                                                     |
| `detalhe`       | `detail`          | SaleDetailKeys (aligns with `ficha` → `detail`)               |
| `caixa`         | `cash`            | CashKeys                                                      |
| `sangria`       | `withdrawal`      | CashWithdrawalKeys                                            |
| `fechamento`    | `closing`         | CashClosingKeys                                               |
| `campanhas`     | `campaigns`       | CampaignsKeys                                                 |
| `editor`        | `editor`          | CampaignEditorKeys (unchanged)                                |
| `relatorios`    | `reports`         | ReportsKeys                                                   |
| `configuracoes` | `settings`        | SettingsKeys                                                  |
| `usuario`       | `user`            | SettingsUserKeys                                              |

Example: `/loja/tutores/ficha?…` → `/store/customers/detail?…`; `/conta/entrar` → `/account/sign-in`.

> `caixa` (place) → `cash` (the screen is the cash register of the day, keys class `CashKeys`); `caixa` (profile) →
> `cashier`. Kebab-case for multi-word segments (`sign-in`, `forgot-password`), as REST paths.

### 6.2 URL parameter **values** that are codes

| Parameter (keys class)                           | Old values                                                                             | New values                                                                      |
| ------------------------------------------------ | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| customer tab (`CUSTOMER_TABS`)                   | `dados`, `pets`, `historico`                                                           | `data`, `pets`, `history`                                                       |
| product tab (`PRODUCT_TABS`)                     | `dados`, `estoque`                                                                     | `data`, `stock`                                                                 |
| pet record tab (`PET_RECORD_TABS`)               | `resumo`, `dados`, `vacinas`, `prontuario`, `peso`, `genealogia`, `fotos`              | `summary`, `data`, `vaccines`, `medical_notes`, `weight`, `pedigree`, `photos`  |
| campaign editor tab (`EDITOR_TABS`)              | `conteudo`, `publico`, `previa`                                                        | `content`, `audience`, `preview`                                                |
| settings section (`SETTINGS_SECTIONS`)           | `unidade`, `horarios`, `usuarios`, `aparencia`, `api`                                  | `unit`, `hours`, `users`, `appearance`, `api`                                   |
| report tab (`REPORT_TABS`)                       | `vendas`, `unidades`, `servicos`, `pets`, `catalogo`, `estoque`, `indicacoes`, `cesta` | `sales`, `units`, `services`, `pets`, `catalog`, `stock`, `referrals`, `basket` |
| schedule view (`SCHEDULE_VIEWS`)                 | `dia`, `semana`                                                                        | `day`, `week`                                                                   |
| schedule kind (`SCHEDULE_KINDS`)                 | service category ids                                                                   | see 1.12                                                                        |
| pet list view (`PET_VIEWS`)                      | `cartoes`, `grade`                                                                     | `cards`, `grid`                                                                 |
| pet species / size filter                        | species ids, sizes                                                                     | see 1.13, 1.14                                                                  |
| stock grouping (`STOCK_GROUPINGS`, `esa`)        | `categoria`, `fornecedor`                                                              | `category`, `supplier`                                                          |
| products stock filter (`STOCK_FILTERS`)          | `ok`, `baixo`, `zerado`, `alerta`                                                      | see 1.8                                                                         |
| customer status filter (`CUSTOMER_STATUSES`)     | `ativos`, `inativos`, `devedores`                                                      | `active`, `inactive`, `debtor` (see 1.7)                                        |
| period (`PERIODS`, `SALE_PERIODS`)               | see 1.17                                                                               |                                                                                 |
| payment method, campaign status                  | see 1.4, 1.6                                                                           |                                                                                 |
| stock / cash movement kind                       | see 1.9, 1.10                                                                          |                                                                                 |
| reports metrics (`SALES_METRICS`, `MAP_METRICS`) | see 1.20                                                                               |                                                                                 |

### 6.3 Sort codes in the URL (`CUSTOMER_SORTS`, customers-table)

| Old        | New         |
| ---------- | ----------- |
| `nome`     | `name`      |
| `cpf`      | `cpf`       |
| `desde`    | `since`     |
| `saldo`    | `balance`   |
| `pets`     | `pets`      |
| `unidade`  | `unit`      |
| `situacao` | `situation` |

Other grids already use the API field names (`PRODUCT_SORT_FIELDS`, `SALES_SORTABLE`).

### 6.4 CubeKeys abbreviated parameter names — **no change**

The URL parameter names are opaque codes built from a 2-letter prefix per keys file plus a letter (`pra` = products
search, `esa` = stock grouping, `aga` = schedule…). They carry no language and are guaranteed unique by
construction; renaming them would only break existing links. **Keep them.** Prefixes in use (37):

`ag an at cf cg cl cm cp cx cz ed ei em en es ff fo fp lj pa pc pd pe pf pg pn pr pv pz rc re rs rt sv us vd vt`

Some were chosen from the Portuguese word (`lj` loja, `cx` caixa, `vd` vendas, `fo` fornecedores, `pv`…). They may
optionally be re-derived from the English name in the identifier pass, but only if all are changed at once; the
recommendation is to leave them.

---

## 7. Browser storage keys

| Old                           | New                            | Where                                       |
| ----------------------------- | ------------------------------ | ------------------------------------------- |
| `petshop:aparencia`           | `petshop:appearance`           | settings/appearance.ts (localStorage)       |
| `petshop:categorias:posicoes` | `petshop:categories:positions` | products/categories/category-preferences.ts |
| `petshop:categorias:grafo`    | `petshop:categories:graph`     | idem                                        |
| `petshop:menu`                | `petshop:menu`                 | unchanged                                   |
| `petshop:token`               | `petshop:token`                | unchanged                                   |
| —                             | `petshop:address-key`          | new: the session's address key (session)    |
| `petshop:sw-reload`           | `petshop:sw-reload`            | unchanged (sessionStorage)                  |

The JSON stored under `petshop:appearance` holds `THEMES`/`DENSITIES` codes (1.20). Old keys are simply ignored
after the rename (preferences reset once); no reader for the old key.

> Note: the IndexedDB database `'petshop-shared-api'` (`worker/src/browser-meta.ts`) once held the in-memory
> backend's journal; it now keeps only the server secret and the mark of the browser database (PGlite keeps its own,
> `/pglite/petshop-v<seed version>`). The name stays so the secret survives the update.

---

## 8. Files and folders

| Old                                                                              | New                                                  |
| -------------------------------------------------------------------------------- | ---------------------------------------------------- |
| `docs/levantamento.md`                                                           | `docs/survey.md`                                     |
| `docs/plano-api-acoes.md`                                                        | `docs/plan-action-api.md`                            |
| `docs/plano-backends.md`                                                         | `docs/plan-backends.md`                              |
| `sources/backend/memory/src/queries/<pt-collection>.ts` (21)                     | `…/queries/<en-collection>.ts`, names from section 5 |
| `sources/backend/persistence/src/collections/<pt-collection>.ts` (21)            | `…/collections/<en-collection>.ts`                   |
| `sources/backend/persistence/src/schema/<pt-collection>.ts` (21)                 | `…/schema/<en-collection>.ts`                        |
| `sources/shared/api/src/stock/InventoryCreate.ts` + `InventoryCreateResource.ts` | optional `StockCountCreate*` (identifier pass)       |

The 21 collection files per folder are: `arquivos atendimentos caixas campanhas categorias especies estoque
fornecedores movimentos pedidos produtos prontuario racas senhas servicos tutores unidades usuarios vacinas vendas`
(+ `pets`, unchanged). Every other source file name is already English (views `v-*.tsx`, presenters, keys, CSS,
message catalogs `messages/<subject>/<locale>.ts`).

---

## Totals

| Category (approximate where marked ≈)            | Items renamed        |
| ------------------------------------------------ | -------------------- |
| Domain codes (sections 1.1–1.19, shared/backend) | ≈92                  |
| Front-end-only codes (1.20)                      | ≈38                  |
| REST routes (paths that change, of 101)          | 89                   |
| Query parameters                                 | 23                   |
| Error codes                                      | 13                   |
| Collections / tables                             | 21 (+35 index names) |
| Place segments                                   | 34 (of 37 distinct)  |
| URL parameter values / sort codes (6.2, 6.3)     | ≈44                  |
| Storage keys                                     | 3                    |
| Files / folders                                  | 66                   |

## Added at the stage 2 merge

| Old      | New      | Where                                                                 |
| -------- | -------- | --------------------------------------------------------------------- |
| `'raiz'` | `'root'` | id of the root node of report trees and of the breeds tree (contract) |

## The search side's terms

New English terms of the search side ([search.md](search.md)); no Portuguese name was ever in the code.

| Term                    | Meaning                                                                                                           | Where                                                 |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| search side             | the index beside SQL, a read model of it, kept in step with the writes                                            | `SearchBackend` (domain), `petshop-backend-search`    |
| read model              | data written from the source of truth (SQL) for reading only; never written by the screens                        | docs/search.md                                        |
| document                | one indexed record (`ProductDocument`, `CustomerDocument`…), written from SQL                                     | `search/src/<subject>/<subject>_document.ts`          |
| entry                   | a document as read in one language (`ProductEntry`, `PetEntry`)                                                   | `search/src/<subject>/<subject>_entries.ts`           |
| indexer                 | reads SQL through the domain's repositories and writes the documents (`writeAll`, `reindex`)                      | `XxxIndexer`                                          |
| search repository       | the domain's list reader over the index (`ProductSearchRepository`…): the keys from the index, the rows from SQL  | `XxxSearchRepository`, `rowsByKey`                    |
| list reader             | what a list reads: `PetshopRepo.productList`, `customerList`, `petList` (the index or SQL)                        | domain `XxxListRepository`                            |
| facts                   | the sales and the visits as documents, for the dashboard's and the reports' aggregates (Elasticsearch)            | `PetshopSearchOptions.facts`, `PetshopRepo.analytics` |
| search outbox           | the keys the writes touched (`SearchKeys`), rows written in their transaction, indexed after the commit, retried  | `search_outbox`, `SearchOutbox`                       |
| drain                   | indexing the outbox's rows due and deleting them (after a commit, a retry, the start, the end of a build)         | `PersistenceBackend.#drain`                           |
| claim (of outbox rows)  | the lease a drain takes on the rows it indexes (`FOR UPDATE SKIP LOCKED`): no two processes index the same row    | `search_outbox.claimed_until`, `outbox.claim`         |
| down (search side)      | built, but the engine stopped answering: SQL answers, the commits do not drain, a probe brings it back            | `SearchStatus.state`, `SearchBackend.probe`           |
| sweeper                 | the server's periodic drain of the rows due of any process: the retries of a failure, the rows a process left     | `PersistenceBackendOptions.searchOutbox.sweepMs`      |
| panel read              | the panel's facets that share the list's criteria, read together (one search over the index)                      | `ProductListRepository.panelOf`                       |
| built in the background | the build of the index after the start (the browser; the server when it failed), the readers on SQL until it ends | `PersistenceBackendOptions.searchInBackground`        |
| index version           | the hash of every index's mapping and settings, in the Elasticsearch physical indexes' names                      | `indexVersion()`                                      |
| alias (of an index)     | the logical index's name on Elasticsearch (`petshop-products`) over a physical one (`…-<version>-<stamp>`)        | `elastic_search.ts`, `IndexStore`                     |
| count each              | the panels' count of each value of a filter under the others, in one call (`group`: one aggregate over the index) | `CountEachRepository.countEach`                       |
| moment's minute         | the minutes since 1970 of a `YYYY-MM-DDTHH:MM` text, what the index's ranges over `at` and `start` compare        | `text_minute.ts`, the `minute` field                  |
| oracle                  | the SQL path's answer, which the tests compare the index's with                                                   | `test/search`, `test/common`                          |
