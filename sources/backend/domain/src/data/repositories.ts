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
import type {
  Breed,
  Campaign,
  CashRegister,
  Category,
  Customer,
  MedicalNote,
  Pet,
  Product,
  PurchaseOrder,
  Sale,
  Service,
  Species,
  StockLevel,
  StockMovement,
  Supplier,
  Unit,
  User,
  Vaccine,
  Visit,
} from 'petshop-shared-api';
import type { Criteria, Repository } from 'wdc-framework-domain';
import type {
  BreedCriteria,
  CampaignCriteria,
  CashRegisterCriteria,
  CategoryCriteria,
  CustomerCriteria,
  FileRecordCriteria,
  MedicalNoteCriteria,
  PasswordCriteria,
  PetCriteria,
  ProductCriteria,
  PurchaseOrderCriteria,
  SaleCriteria,
  ServiceCriteria,
  SpeciesCriteria,
  StockLevelCriteria,
  StockMovementCriteria,
  SupplierCriteria,
  UnitCriteria,
  UserCriteria,
  VaccineCriteria,
  VisitCriteria,
} from './criteria';
import type { FileRecord, PasswordRecord } from './schema';

/** O repositório do pet shop: o do framework, mais o que os serviços precisam. */
export interface PetshopRepository<E, C extends Criteria, K> extends Repository<E, C, K> {
  /**
   * Leitura INTERNA do servidor: todas as linhas que atendem ao critério, na ordem pedida, SEM o teto do `RowCap`.
   * Para os serviços que varrem coleções grandes (estoque, vendas, relatórios). Não serve para listar ao cliente.
   */
  list(criteria: C): Promise<E[]>;
  /** Inclui ou substitui pela chave; devolve a entidade como o contexto a vê. */
  save(bean: E): Promise<E>;
  /**
   * Opcional: carimbo de versão da tabela (`owner` identifica a tabela guardada, comum a todos os contextos;
   * `version` muda a cada escrita). A memória oferece; o SQL não (sem carimbo, os caches de `shared-data.ts` não
   * guardam e recalculam sempre).
   */
  version?(): VersionStamp;
}

/** Carimbo de versão de uma tabela (ver `PetshopRepository.version`). */
export interface VersionStamp {
  readonly owner: object;
  readonly version: number;
}

/** Repositório de chave numérica gerada (a sequência da tabela). */
export interface SequencedRepository<E extends { id: number }, C extends Criteria> extends PetshopRepository<E, C, number> {
  /** Inclui com o próximo id da sequência; devolve a entidade como o contexto a vê. */
  create(fields: Omit<E, 'id'>): Promise<E>;
}

/**
 * Chave do estoque: produto × unidade (um nível por produto em cada unidade). Na memória a tabela guarda pela chave
 * numérica `stockKey(productId, unitId)` (a do diário, compatível com o de antes); no SQL, chave primária composta.
 */
export interface StockLevelKey {
  productId: number;
  unitId: number;
}

export type UnitRepository = SequencedRepository<Unit, UnitCriteria>;
export type UserRepository = SequencedRepository<User, UserCriteria>;
/** Senhas trocadas (chave = id do usuário; sem registro vale a senha da demonstração). */
export type PasswordRepository = PetshopRepository<PasswordRecord, PasswordCriteria, number>;
/** Espécies: chave textual (`cao`, `gato`...). */
export type SpeciesRepository = PetshopRepository<Species, SpeciesCriteria, string>;
export type BreedRepository = SequencedRepository<Breed, BreedCriteria>;
export type CustomerRepository = SequencedRepository<Customer, CustomerCriteria>;
export type PetRepository = SequencedRepository<Pet, PetCriteria>;
export type VaccineRepository = SequencedRepository<Vaccine, VaccineCriteria>;
export type MedicalNoteRepository = SequencedRepository<MedicalNote, MedicalNoteCriteria>;
export type ServiceRepository = SequencedRepository<Service, ServiceCriteria>;
export type VisitRepository = SequencedRepository<Visit, VisitCriteria>;
export type CategoryRepository = SequencedRepository<Category, CategoryCriteria>;
export type SupplierRepository = SequencedRepository<Supplier, SupplierCriteria>;
export type ProductRepository = SequencedRepository<Product, ProductCriteria>;
export type StockLevelRepository = PetshopRepository<StockLevel, StockLevelCriteria, StockLevelKey>;
export type StockMovementRepository = SequencedRepository<StockMovement, StockMovementCriteria>;
export type PurchaseOrderRepository = SequencedRepository<PurchaseOrder, PurchaseOrderCriteria>;
export type SaleRepository = SequencedRepository<Sale, SaleCriteria>;
export type CashRegisterRepository = SequencedRepository<CashRegister, CashRegisterCriteria>;
export type CampaignRepository = SequencedRepository<Campaign, CampaignCriteria>;
/** Registros dos arquivos enviados (o conteúdo fica no `FileStore`). */
export type FileRecordRepository = SequencedRepository<FileRecord, FileRecordCriteria>;
