/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os repositórios de cada entidade (interfaces; os backends implementam). A entidade é o tipo do contrato
 * (`petshop-shared-api`), tal como o pedido a vê: os textos traduzíveis no idioma do contexto, sem as colunas de
 * tradução (ver `localized.ts`).
 *
 * Regras comuns a todos (o que um backend precisa cumprir):
 *
 * - **Projeção:** a entidade inteira. A demonstração não recorta campos; `newProjection()` existe pelo contrato do
 *   framework e o seu resultado é ignorado.
 * - **Ordem:** sem `orderBy`, a ordem da tabela (a de inclusão; no SQL, a chave).
 * - **Teto:** `fetch` segue o `RowCap` (sem `limit`, mais de 1000 linhas é erro). `list` NÃO tem teto: é leitura
 *   interna do servidor (estoque, vendas, relatórios varrem a coleção); nunca devolva o resultado dele direto ao
 *   cliente sem paginar.
 * - **Idioma:** leitura no idioma do contexto (a coluna do idioma, se preenchida; senão a padrão, em inglês);
 *   gravação na coluna do idioma, com as regras de `delocalize`: registro novo vale também para a padrão; texto que
 *   já chega com as colunas (`name_pt`...) é gravado como veio.
 * - **Escrita:** `update` grava a entidade inteira: o que o `newBean` traz substitui; o que não traz fica como estava.
 *   `save` inclui ou substitui (pela chave) e devolve a entidade como o contexto a vê. `create` dá o próximo id da
 *   sequência. `delete` remove as linhas que atendem ao critério.
 * - Escritas acontecem dentro de `transactions.required(...)` (o roteador abre uma por pedido que escreve).
 */

export type { PetshopRepository, VersionStamp } from './petshop_repository';
export type { SequencedRepository } from './sequenced_repository';
export type { StockLevelKey } from './stock_level/stock_level_key';
export type { UnitRepository } from './unit/unit_repository';
export type { UserRepository } from './user/user_repository';
export type { PasswordRepository } from './password/password_repository';
export type { SpeciesRepository } from './species/species_repository';
export type { BreedRepository } from './breed/breed_repository';
export type { CustomerRepository } from './customer/customer_repository';
export type { PetRepository } from './pet/pet_repository';
export type { VaccineRepository } from './vaccine/vaccine_repository';
export type { MedicalNoteRepository } from './medical_note/medical_note_repository';
export type { ServiceRepository } from './service/service_repository';
export type { VisitRepository } from './visit/visit_repository';
export type { CategoryRepository } from './category/category_repository';
export type { SupplierRepository } from './supplier/supplier_repository';
export type { ProductRepository } from './product/product_repository';
export type { StockLevelRepository } from './stock_level/stock_level_repository';
export type { StockMovementRepository } from './stock_movement/stock_movement_repository';
export type { PurchaseOrderRepository } from './purchase_order/purchase_order_repository';
export type { SaleRepository } from './sale/sale_repository';
export type { CashRegisterRepository } from './cash_register/cash_register_repository';
export type { CampaignRepository } from './campaign/campaign_repository';
export type { FileRecordRepository } from './file_record/file_record_repository';
