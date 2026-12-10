/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * As tabelas tipadas (wdc-framework-sql): uma por coleção de `petshop-backend-domain` (`schema.ts`), com uma coluna por campo
 * do registro guardado. O esquema em si (tipos, chaves, índices) está nas migrações (`migrations.ts`); aqui fica o
 * mapeamento campo ↔ coluna que os repositórios e a carga da semente usam, e o dos critérios (`XxxCriteria`) para as
 * colunas.
 *
 * - Nomes: a tabela é o nome da coleção (`tutores`); a coluna é o campo em snake_case (`referredBy` → `referred_by`).
 * - Tipos (`ColumnType`): chaves numéricas `bigint`; inteiros (dinheiro em centavos, pesos em gramas) `integer`;
 *   datas `AAAA-MM-DD` em `date` e instantes `AAAA-MM-DDTHH:MM` em `timestamp(0)`, lidos de volta no mesmo texto
 *   (`to_char`); listas e objetos aninhados em `jsonb`.
 * - Textos traduzíveis (`TRANSLATABLE` do núcleo): a coluna do campo (inglês) e as dos idiomas (`name_pt`,
 *   `name_it`). Nos itens das listas em `jsonb` (`events[].note`), as traduções ficam dentro do JSON.
 */
import { COLLECTION_NAMES, TRANSLATABLE, type CollectionName } from 'petshop-backend-domain';
import { Sequence, Table, type Column } from 'wdc-framework-sql';

/** Tipo lógico de uma coluna (decide a leitura, a gravação e o tipo na carga em lote). */
export type ColumnType = 'id' | 'key' | 'ref' | 'int' | 'float' | 'text' | 'bool' | 'date' | 'ts' | 'json';

/** Uma coluna: o campo do registro, o nome e o tipo. */
export interface ColumnSpec {
  readonly field: string;
  readonly column: string;
  readonly type: ColumnType;
  /** Faz parte da chave primária. */
  readonly key?: boolean;
  /** Campo opcional do registro: `NULL` volta como ausente (`line` dos produtos; as colunas de tradução). */
  readonly optional?: boolean;
}

/** Tipo SQL de cada tipo lógico (o da carga em lote, `jsonb_to_recordset`). */
export const SQL_TYPE: Record<ColumnType, string> = {
  id: 'bigint',
  key: 'text',
  ref: 'bigint',
  int: 'integer',
  float: 'double precision',
  text: 'text',
  bool: 'boolean',
  date: 'date',
  ts: 'timestamp(0)',
  json: 'jsonb',
};

const snake = (field: string) => field.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);

/** Campos de cada coleção, na ordem do contrato: `campo:tipo` (`?` = opcional); a chave primeiro. */
const FIELDS: Record<CollectionName, readonly string[]> = {
  unidades: ['id:id', 'name:text', 'city:text', 'state:text', 'lat:float', 'long:float', 'hours:json', 'holidays:json', 'monthlyGoal:int'],
  usuarios: ['id:id', 'name:text', 'login:text', 'profile:text', 'unitIds:json', 'initials:text', 'hue:int'],
  senhas: ['id:id', 'hash:text'],
  especies: ['id:key', 'name:text'],
  racas: ['id:id', 'speciesId:text', 'group:text', 'name:text', 'size:text?'],
  tutores: [
    'id:id', 'name:text', 'cpf:text', 'phones:json', 'email:text', 'cep:text', 'address:text', 'referredBy:ref', 'marketing:bool',
    'balance:int', 'createdAt:ts', 'unitId:ref',
  ],
  pets: [
    'id:id', 'customerId:ref', 'name:text', 'speciesId:text', 'breedId:ref', 'size:text', 'sex:text', 'coat:text', 'birth:date',
    'neutered:bool', 'weights:json', 'photoIds:json', 'mainPhotoId:ref', 'fatherId:ref', 'motherId:ref', 'allergies:text',
  ],
  vacinas: ['id:id', 'petId:ref', 'name:text', 'date:date', 'batch:text', 'next:date'],
  prontuario: ['id:id', 'petId:ref', 'date:ts', 'vetId:ref', 'html:text', 'attachmentIds:json'],
  servicos: ['id:id', 'category:text', 'name:text', 'minutes:int', 'prices:json', 'color:text'],
  atendimentos: [
    'id:id', 'unitId:ref', 'petId:ref', 'serviceIds:json', 'professionalId:ref', 'start:ts', 'end:ts', 'status:text', 'notes:text',
    'events:json',
  ],
  categorias: ['id:id', 'parentId:ref', 'name:text', 'attributes:json', 'relations:json'],
  fornecedores: ['id:id', 'name:text', 'cnpj:text', 'contacts:json', 'leadDays:int'],
  produtos: [
    'id:id', 'sku:text', 'ean:text', 'name:text', 'line:text?', 'categoryId:ref', 'tags:json', 'price:int', 'cost:int', 'supplierId:ref',
    'active:bool',
  ],
  estoque: ['productId:ref', 'unitId:ref', 'quantity:int', 'minimum:int', 'batch:text', 'expires:date'],
  movimentos: ['id:id', 'productId:ref', 'unitId:ref', 'kind:text', 'quantity:int', 'at:ts', 'userId:ref'],
  pedidos: ['id:id', 'supplierId:ref', 'unitId:ref', 'status:text', 'items:json', 'createdAt:ts'],
  vendas: [
    'id:id', 'unitId:ref', 'cashId:ref', 'sellerId:ref', 'customerId:ref', 'status:text', 'items:json', 'payments:json', 'total:int',
    'at:ts',
  ],
  caixas: ['id:id', 'unitId:ref', 'date:date', 'opening:int', 'movements:json', 'closing:int', 'difference:int'],
  campanhas: ['id:id', 'title:text', 'html:text', 'bannerId:ref', 'audienceFilter:text', 'recipientIds:json', 'status:text'],
  arquivos: ['id:id', 'name:text', 'type:text', 'size:int', 'createdAt:ts', 'userId:ref'],
};

/** A chave de cada coleção: `id`, salvo no estoque (produto × unidade). */
const KEYS: Partial<Record<CollectionName, readonly string[]>> = { estoque: ['productId', 'unitId'] };

/** As colunas de uma coleção: as do registro e, logo depois de cada campo traduzível, as dos idiomas. */
function columnsOf(name: CollectionName): ColumnSpec[] {
  const translatable = new Set((TRANSLATABLE[name] ?? []).filter((spec) => !spec.includes('[]')));
  const keys = KEYS[name] ?? ['id'];
  const out: ColumnSpec[] = [];
  for (const entry of FIELDS[name]) {
    const [field, kind] = entry.split(':') as [string, string];
    const optional = kind.endsWith('?');
    const type = kind.replace('?', '') as ColumnType;
    out.push({ field, column: snake(field), type, ...(keys.includes(field) && { key: true }), ...(optional && { optional }) });
    if (translatable.has(field)) {
      for (const suffix of ['pt', 'it']) out.push({ field: `${field}_${suffix}`, column: `${snake(field)}_${suffix}`, type, optional: true });
    }
  }
  return out;
}

/** A tabela de uma coleção: as colunas pelo nome da coluna. */
export abstract class PetshopTable extends Table {
  abstract readonly collection: CollectionName;
  abstract readonly specs: readonly ColumnSpec[];
  /** As colunas, pelo nome da coluna. */
  abstract readonly cols: Readonly<Record<string, Column<unknown>>>;
}

function tableClass(name: CollectionName, specs: readonly ColumnSpec[]): new (alias?: string) => PetshopTable {
  return class extends PetshopTable {
    readonly collection = name;
    readonly specs = specs;
    readonly cols: Record<string, Column<unknown>> = {};
    constructor(alias?: string) {
      super(name, alias);
      for (const spec of specs) this.cols[spec.column] = this.column<unknown>(spec.column, { primaryKey: !!spec.key });
    }
  };
}

/** O mapeamento de uma coleção. */
export interface TableMapping {
  readonly name: CollectionName;
  readonly specs: readonly ColumnSpec[];
  /** As colunas da chave primária. */
  readonly keys: readonly ColumnSpec[];
  /** Os campos que o registro pode ter (os das colunas). */
  readonly fields: ReadonlySet<string>;
  /** A tabela (sem apelido: a das escritas). */
  readonly table: PetshopTable;
  /** A tabela com um apelido (consultas). */
  as(alias: string): PetshopTable;
  /** A sequência da chave numérica (`<tabela>_id_seq`); `undefined` nas de chave textual ou composta. */
  readonly sequence: Sequence | undefined;
}

function mapping(name: CollectionName): TableMapping {
  const specs = columnsOf(name);
  const Class = tableClass(name, specs);
  const keys = specs.filter((s) => s.key);
  const table = new Class();
  return {
    name,
    specs,
    keys,
    fields: new Set(specs.map((s) => s.field)),
    table,
    as: (alias) => new Class(alias),
    sequence: keys.length === 1 && keys[0]!.type === 'id' ? new Sequence(`${name}_id_seq`) : undefined,
  };
}

/** O mapeamento de todas as coleções. */
export const TABLES = Object.fromEntries(COLLECTION_NAMES.map((name) => [name, mapping(name)])) as Record<CollectionName, TableMapping>;

/**
 * Como os critérios de cada coleção (`XxxCriteria` do núcleo) chegam às colunas: o nome do critério → o campo do
 * registro (a coluna dele). `anyItem:<campo>` = algum item da lista `jsonb` atende (`usuarios.unitId`: `unitIds`
 * contém a unidade). `situation:` = a situação do tutor (`customer-situation.ts`). Texto traduzível compara no idioma do contexto (ver `repository.ts`).
 */
export const CRITERIA: Record<CollectionName, Readonly<Record<string, string>>> = {
  unidades: { unitId: 'id' },
  usuarios: { userId: 'id', login: 'login', profile: 'profile', unitId: 'anyItem:unitIds' },
  senhas: { userId: 'id' },
  especies: { speciesId: 'id', name: 'name' },
  racas: { breedId: 'id', speciesId: 'speciesId', group: 'group', name: 'name' },
  tutores: {
    customerId: 'id', unitId: 'unitId', cpf: 'cpf', name: 'name', email: 'email', referredBy: 'referredBy', createdAt: 'createdAt',
    balance: 'balance', marketing: 'marketing', situation: 'situation:',
  },
  pets: {
    petId: 'id', customerId: 'customerId', speciesId: 'speciesId', breedId: 'breedId', name: 'name', size: 'size', fatherId: 'fatherId',
    motherId: 'motherId',
  },
  vacinas: { vaccineId: 'id', petId: 'petId', date: 'date', next: 'next' },
  prontuario: { noteId: 'id', petId: 'petId', vetId: 'vetId', date: 'date' },
  servicos: { serviceId: 'id', category: 'category' },
  atendimentos: { visitId: 'id', unitId: 'unitId', petId: 'petId', professionalId: 'professionalId', status: 'status', start: 'start' },
  categorias: { categoryId: 'id', parentId: 'parentId' },
  fornecedores: { supplierId: 'id', name: 'name', cnpj: 'cnpj' },
  produtos: { productId: 'id', categoryId: 'categoryId', supplierId: 'supplierId', sku: 'sku', ean: 'ean', name: 'name', active: 'active' },
  estoque: { productId: 'productId', unitId: 'unitId', quantity: 'quantity' },
  movimentos: { movementId: 'id', productId: 'productId', unitId: 'unitId', kind: 'kind', at: 'at' },
  pedidos: { orderId: 'id', supplierId: 'supplierId', unitId: 'unitId', status: 'status', createdAt: 'createdAt' },
  vendas: { saleId: 'id', unitId: 'unitId', cashId: 'cashId', sellerId: 'sellerId', customerId: 'customerId', status: 'status', at: 'at' },
  caixas: { cashId: 'id', unitId: 'unitId', date: 'date' },
  campanhas: { campaignId: 'id', status: 'status', bannerId: 'bannerId' },
  arquivos: { fileId: 'id', userId: 'userId' },
};

/** A ordem de carga e de esvaziamento (as referenciadas antes das que as referenciam). */
export const LOAD_ORDER: readonly CollectionName[] = [
  'unidades', 'usuarios', 'senhas', 'especies', 'racas', 'tutores', 'pets', 'vacinas', 'prontuario', 'servicos', 'atendimentos',
  'categorias', 'fornecedores', 'produtos', 'estoque', 'movimentos', 'pedidos', 'caixas', 'vendas', 'campanhas', 'arquivos',
];
