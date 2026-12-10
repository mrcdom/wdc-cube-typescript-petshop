/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * As coleções da base (plano, seção 4.3). Os registros são os tipos do contrato
 * (`petshop-presentation/domain`); as poucas coleções só da API (senhas, arquivos) estão aqui.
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
  VisitEvent,
} from 'petshop-presentation/domain';
import type { WithTranslations } from './localized';

/** Senha trocada de um usuário (sem registro: vale a senha da demonstração). */
export interface PasswordRecord {
  /** Id do usuário. */
  id: number;
  hash: string;
}

/** Arquivo enviado (foto, anexo, logo); o conteúdo fica no armazenamento de blobs. */
export interface FileRecord {
  id: number;
  name: string;
  type: string;
  size: number;
  createdAt: string;
  userId: number | null;
}

/** As coleções e o tipo dos registros (com as colunas de tradução dos campos traduzíveis: ver `localized.ts`). */
export interface Collections {
  unidades: Unit;
  usuarios: User;
  senhas: PasswordRecord;
  especies: WithTranslations<Species, 'name'>;
  racas: WithTranslations<Breed, 'name' | 'group'>;
  tutores: Customer;
  pets: WithTranslations<Pet, 'coat' | 'allergies'>;
  vacinas: WithTranslations<Vaccine, 'name'>;
  prontuario: WithTranslations<MedicalNote, 'html'>;
  servicos: WithTranslations<Service, 'name'>;
  atendimentos: WithTranslations<Omit<Visit, 'events'>, 'notes'> & { events: WithTranslations<VisitEvent, 'note'>[] };
  categorias: WithTranslations<Category, 'name' | 'attributes'>;
  fornecedores: Supplier;
  produtos: WithTranslations<Product, 'name' | 'line'>;
  estoque: StockLevel;
  movimentos: StockMovement;
  pedidos: PurchaseOrder;
  vendas: Sale;
  caixas: Omit<CashRegister, 'movements'> & { movements: WithTranslations<CashRegister['movements'][number], 'note'>[] };
  campanhas: WithTranslations<Campaign, 'title' | 'html'>;
  arquivos: FileRecord;
}

/** Nome de coleção. */
export type CollectionName = keyof Collections;

/** Chave de um registro. */
export type Key = number | string;

/** Chave de cada coleção: `id`, exceto o estoque (produto × unidade). */
export function keyOf<N extends CollectionName>(name: N, record: Collections[N]): Key {
  if (name === 'estoque') {
    const level = record as StockLevel;
    return stockKey(level.productId, level.unitId);
  }
  return (record as { id: Key }).id;
}

/** Chave do estoque de um produto numa unidade. */
export function stockKey(productId: number, unitId: number): number {
  return productId * 10 + unitId;
}

/** Todas as coleções, na ordem de geração. */
export const COLLECTION_NAMES: readonly CollectionName[] = [
  'unidades', 'usuarios', 'senhas', 'especies', 'racas', 'tutores', 'pets', 'vacinas', 'prontuario', 'servicos',
  'atendimentos', 'categorias', 'fornecedores', 'produtos', 'estoque', 'movimentos', 'pedidos', 'vendas', 'caixas',
  'campanhas', 'arquivos',
];

/** Base gerada: os registros de cada coleção. */
export type SeedData = { [N in CollectionName]: Collections[N][] };
