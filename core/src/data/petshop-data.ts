/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O que os serviços recebem (`ctx.data`): os repositórios no contexto do pedido, as transações e os arquivos. E o
 * que um backend entrega ao roteador (`PetshopBackend`): os dados por contexto, a vez de atender e os controles da
 * demonstração.
 */
import type { TransactionService } from 'wdc-framework-domain';
import type { Locale } from '../i18n/i18n';
import type { Store } from '../legacy/store';
import type { DataContext } from './context';
import type {
  BreedRepository,
  CampaignRepository,
  CashRegisterRepository,
  CategoryRepository,
  CustomerRepository,
  FileRecordRepository,
  MedicalNoteRepository,
  PasswordRepository,
  PetRepository,
  ProductRepository,
  PurchaseOrderRepository,
  SaleRepository,
  ServiceRepository,
  SpeciesRepository,
  StockLevelRepository,
  StockMovementRepository,
  SupplierRepository,
  UnitRepository,
  UserRepository,
  VaccineRepository,
  VisitRepository,
} from './repositories';
import type { CollectionName } from './schema';

/** Conteúdo de um arquivo enviado. */
export interface StoredBlob {
  id: number;
  type: string;
  data: ArrayBuffer;
}

/** Onde ficam os conteúdos dos arquivos (fotos, anexos, logos); o registro vai ao `fileRecords`. */
export interface FileStore {
  put(blob: StoredBlob): Promise<void>;
  get(id: number): Promise<StoredBlob | undefined>;
}

/** Os dados de um pedido. */
export interface PetshopData {
  readonly context: DataContext;
  readonly transactions: TransactionService;
  readonly files: FileStore;

  readonly units: UnitRepository;
  readonly users: UserRepository;
  readonly passwords: PasswordRepository;
  readonly species: SpeciesRepository;
  readonly breeds: BreedRepository;
  readonly customers: CustomerRepository;
  readonly pets: PetRepository;
  readonly vaccines: VaccineRepository;
  readonly medicalNotes: MedicalNoteRepository;
  readonly services: ServiceRepository;
  readonly visits: VisitRepository;
  readonly categories: CategoryRepository;
  readonly suppliers: SupplierRepository;
  readonly products: ProductRepository;
  readonly stock: StockLevelRepository;
  readonly stockMovements: StockMovementRepository;
  readonly purchaseOrders: PurchaseOrderRepository;
  readonly sales: SaleRepository;
  readonly cashRegisters: CashRegisterRepository;
  readonly campaigns: CampaignRepository;
  readonly fileRecords: FileRecordRepository;

  /** Os mesmos dados vistos noutro idioma (conteúdo gerado num idioma fixo, como o desenho do produto). */
  withLocale(locale: Locale): PetshopData;

  /** TEMPORÁRIO: área ainda não migrada. O acesso antigo (`ctx.db`) sobre as mesmas tabelas, no idioma do contexto. */
  readonly legacy: Store;
}

/** Configuração da demonstração (persistida pelo backend). */
export interface DemoConfig {
  /** Latência mínima, em ms. */
  latencyMin: number;
  /** Latência máxima, em ms. */
  latencyMax: number;
  /** Taxa de falha simulada (0 a 1). */
  failRate: number;
}

/** Configuração padrão da demo: 150 a 600 ms, sem falhas. */
export const DEFAULT_CONFIG: DemoConfig = { latencyMin: 150, latencyMax: 600, failRate: 0 };

/** Estado da base da demonstração. */
export interface DemoState {
  /** Data-âncora da semente. */
  anchor: string;
  seedVersion: number;
  /** Tempo da última geração (ms). */
  seedMs: number;
  config: DemoConfig;
}

/** Os controles da demonstração (`/_demo`). */
export interface DemoControl {
  state(): Promise<DemoState>;
  setConfig(config: DemoConfig): Promise<void>;
  /** Restaura a base: apaga as alterações e os arquivos e gera de novo com a âncora de hoje. */
  restore(): Promise<DemoState>;
  /** Registros por coleção. */
  counts(): Promise<Record<CollectionName, number>>;
  /** Tamanho do que foi gravado além da semente. */
  storage(): Promise<{ changes: number; blobBytes: number }>;
}

/** Um backend: o que o roteador neutro precisa. */
export interface PetshopBackend {
  /** Prepara a base (gera ou carrega na 1ª vez). */
  ready(): Promise<void>;
  /**
   * Atende um pedido. Na memória, dentro de `exclusive()` (um pedido de cada vez: o serviço de transações tem um
   * único fluxo); num servidor, direto.
   */
  serve<T>(work: () => Promise<T>): Promise<T>;
  /** Os dados no contexto de um pedido. */
  open(context: DataContext): PetshopData;
  readonly demo: DemoControl;
}
