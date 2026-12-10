/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os critérios de busca de cada entidade (`XxxCriteria implements Criteria`, do wdc-framework-domain). Cada método
 * devolve o critério do campo, fluente: `new VisitCriteria().unitId().eq(1).start().between(de, ate)`.
 *
 * Os nomes dos critérios (`unitId`, `status`...) são os que os repositórios mapeiam: na memória, pelo
 * `MemoryQueryBuilder.addCriterion(nome, coluna)`; no SQL, pelo `JsonQueryBuilder`. Critério ligado sem mapeamento é
 * recusado (nunca ignorado). Texto traduzível (`name` de raça, produto...) é comparado no idioma do contexto.
 *
 * Os campos aqui são os que os recursos filtram hoje; ao migrar uma área, acrescente o que faltar (e o mapeamento
 * nos repositórios dos backends).
 */
import { ComparableCriterion, Criterion, TextCriterion, type Criteria } from 'wdc-framework-domain';
import type { CampaignStatus, CustomerSituation, Profile, SortTerm, VisitStatus } from 'petshop-shared-api';

type AnyCriterion = Criterion<unknown, unknown>;

/** Base dos critérios do pet shop: guarda os critérios criados, os grupos `anyOf` e a ordenação pedida. */
export abstract class PetshopCriteria implements Criteria {
  /** Ordenação pedida (cada entidade declara as suas); ausente = a ordem da tabela (a de inclusão). */
  orderBy?: string | undefined;
  readonly #all: AnyCriterion[] = [];
  #anyOf: Criteria[] = [];

  protected comparable<T>(name: string): ComparableCriterion<this, T> {
    const criterion = new ComparableCriterion<this, T>(this, name);
    this.#all.push(criterion as AnyCriterion);
    return criterion;
  }

  /** Registra um critério de classe própria (ver `SituationCriterion`). */
  protected own<T extends AnyCriterion>(criterion: T): T {
    this.#all.push(criterion);
    return criterion;
  }

  protected text(name: string): TextCriterion<this> {
    const criterion = new TextCriterion<this>(this, name);
    this.#all.push(criterion as AnyCriterion);
    return criterion;
  }

  /** Grupos alternativos: a linha atende se atender a qualquer um (`OR` entre grupos, `AND` com os demais critérios). */
  withAnyOf(...groups: this[]): this {
    this.#anyOf = [...groups];
    return this;
  }

  withOrderBy(orderBy: string | undefined): this {
    this.orderBy = orderBy;
    return this;
  }

  criterions(): readonly AnyCriterion[] {
    return this.#all;
  }

  anyOf(): readonly Criteria[] {
    return this.#anyOf;
  }
}

export class UnitCriteria extends PetshopCriteria {
  readonly #unitId = this.comparable<number>('unitId');
  unitId() { return this.#unitId; }
}

export class UserCriteria extends PetshopCriteria {
  readonly #userId = this.comparable<number>('userId');
  readonly #login = this.text('login');
  readonly #profile = this.comparable<Profile>('profile');
  /** Trabalha na unidade (`unitIds` contém o valor). */
  readonly #unitId = this.comparable<number>('unitId');
  userId() { return this.#userId; }
  login() { return this.#login; }
  profile() { return this.#profile; }
  unitId() { return this.#unitId; }
}

export class PasswordCriteria extends PetshopCriteria {
  readonly #userId = this.comparable<number>('userId');
  userId() { return this.#userId; }
}

export class SpeciesCriteria extends PetshopCriteria {
  readonly #speciesId = this.comparable<string>('speciesId');
  readonly #name = this.text('name');
  speciesId() { return this.#speciesId; }
  name() { return this.#name; }
}

export class BreedCriteria extends PetshopCriteria {
  readonly #breedId = this.comparable<number>('breedId');
  readonly #speciesId = this.comparable<string>('speciesId');
  readonly #group = this.text('group');
  readonly #name = this.text('name');
  breedId() { return this.#breedId; }
  speciesId() { return this.#speciesId; }
  group() { return this.#group; }
  name() { return this.#name; }
}

/**
 * A situação do tutor (`ativo`, `inativo`, `devedor`) no dia de referência dos critérios (`CustomerCriteria.on`):
 * devedor se o saldo é negativo; senão ativo se a última atividade (atendimento não cancelado de um pet dele ou venda
 * paga, até o dia) ou o cadastro tem no máximo `INACTIVE_AFTER_DAYS` dias; senão inativo (`situationFrom`). Os
 * backends a calculam na consulta (o SQL numa expressão; a memória com a última atividade guardada por versão).
 */
export class SituationCriterion<C> extends Criterion<C, CustomerSituation> {
  readonly #dayOf: () => string | undefined;

  constructor(owner: C, name: string, dayOf: () => string | undefined) {
    super(owner, name);
    this.#dayOf = dayOf;
  }

  /** O dia de referência (`AAAA-MM-DD`). */
  day(): string {
    return customerSituationDay(this.#dayOf());
  }
}

/** O dia de referência da situação, obrigatório para filtrar ou ordenar por ela. */
export function customerSituationDay(day: string | undefined): string {
  if (!day) throw new Error('tutores: situação sem o dia de referência (CustomerCriteria.on)');
  return day;
}

/**
 * Os campos que os repositórios de tutores sabem ordenar (`orderBy`, na forma de `sort`: `situation:asc,balance:desc`),
 * sempre com o desempate pelo id crescente, como o `sortBy` do núcleo. Só valores que comparam igual no banco e no
 * serviço (números, datas ISO, a situação); texto pela ordem do português continua no serviço.
 */
export const CUSTOMER_ORDER_FIELDS = ['id', 'situation', 'balance', 'createdAt'] as const;
export type CustomerOrderField = (typeof CUSTOMER_ORDER_FIELDS)[number];

/** A ordem de tutores como texto (`orderBy`). */
export function customerOrderBy(terms: readonly SortTerm[]): string {
  return terms.map((t) => `${t.field}:${t.desc ? 'desc' : 'asc'}`).join(',');
}

/** Os termos de um `orderBy` de tutores; campo desconhecido é erro. */
export function customerOrderTerms(orderBy: string): { field: CustomerOrderField; desc: boolean }[] {
  return orderBy.split(',').map((part) => {
    const [field, direction] = part.split(':');
    if (!(CUSTOMER_ORDER_FIELDS as readonly string[]).includes(field ?? '') || (direction !== 'asc' && direction !== 'desc')) {
      throw new Error(`tutores: ordem desconhecida: ${orderBy}`);
    }
    return { field: field as CustomerOrderField, desc: direction === 'desc' };
  });
}

export class CustomerCriteria extends PetshopCriteria {
  /** Dia de referência (`AAAA-MM-DD`) da situação, para o critério e a ordem `situation`. */
  situationDay?: string | undefined;
  readonly #customerId = this.comparable<number>('customerId');
  readonly #unitId = this.comparable<number>('unitId');
  readonly #cpf = this.text('cpf');
  readonly #name = this.text('name');
  readonly #email = this.text('email');
  readonly #referredBy = this.comparable<number>('referredBy');
  readonly #createdAt = this.comparable<string>('createdAt');
  readonly #balance = this.comparable<number>('balance');
  readonly #marketing = this.comparable<boolean>('marketing');
  readonly #situation = this.own(new SituationCriterion<this>(this, 'situation', () => this.situationDay));
  marketing() { return this.#marketing; }
  customerId() { return this.#customerId; }
  unitId() { return this.#unitId; }
  cpf() { return this.#cpf; }
  name() { return this.#name; }
  email() { return this.#email; }
  referredBy() { return this.#referredBy; }
  createdAt() { return this.#createdAt; }
  balance() { return this.#balance; }
  /** A situação no dia de `on(dia)`. */
  situation() { return this.#situation; }
  /** O dia de referência da situação. */
  on(day: string): this {
    this.situationDay = day;
    return this;
  }
}

export class PetCriteria extends PetshopCriteria {
  readonly #petId = this.comparable<number>('petId');
  readonly #customerId = this.comparable<number>('customerId');
  readonly #speciesId = this.comparable<string>('speciesId');
  readonly #breedId = this.comparable<number>('breedId');
  readonly #name = this.text('name');
  readonly #size = this.comparable<string>('size');
  readonly #fatherId = this.comparable<number>('fatherId');
  readonly #motherId = this.comparable<number>('motherId');
  petId() { return this.#petId; }
  customerId() { return this.#customerId; }
  speciesId() { return this.#speciesId; }
  breedId() { return this.#breedId; }
  name() { return this.#name; }
  size() { return this.#size; }
  fatherId() { return this.#fatherId; }
  motherId() { return this.#motherId; }
}

export class VaccineCriteria extends PetshopCriteria {
  readonly #vaccineId = this.comparable<number>('vaccineId');
  readonly #petId = this.comparable<number>('petId');
  readonly #date = this.comparable<string>('date');
  readonly #next = this.comparable<string>('next');
  vaccineId() { return this.#vaccineId; }
  petId() { return this.#petId; }
  date() { return this.#date; }
  next() { return this.#next; }
}

export class MedicalNoteCriteria extends PetshopCriteria {
  readonly #noteId = this.comparable<number>('noteId');
  readonly #petId = this.comparable<number>('petId');
  readonly #vetId = this.comparable<number>('vetId');
  readonly #date = this.comparable<string>('date');
  noteId() { return this.#noteId; }
  petId() { return this.#petId; }
  vetId() { return this.#vetId; }
  date() { return this.#date; }
}

export class ServiceCriteria extends PetshopCriteria {
  readonly #serviceId = this.comparable<number>('serviceId');
  readonly #category = this.comparable<string>('category');
  serviceId() { return this.#serviceId; }
  category() { return this.#category; }
}

export class VisitCriteria extends PetshopCriteria {
  readonly #visitId = this.comparable<number>('visitId');
  readonly #unitId = this.comparable<number>('unitId');
  readonly #petId = this.comparable<number>('petId');
  readonly #professionalId = this.comparable<number>('professionalId');
  readonly #status = this.comparable<VisitStatus>('status');
  /** Início, `AAAA-MM-DDTHH:MM` (texto: compara como data). */
  readonly #start = this.comparable<string>('start');
  visitId() { return this.#visitId; }
  unitId() { return this.#unitId; }
  petId() { return this.#petId; }
  professionalId() { return this.#professionalId; }
  status() { return this.#status; }
  start() { return this.#start; }
}

export class CategoryCriteria extends PetshopCriteria {
  readonly #categoryId = this.comparable<number>('categoryId');
  readonly #parentId = this.comparable<number>('parentId');
  categoryId() { return this.#categoryId; }
  parentId() { return this.#parentId; }
}

export class SupplierCriteria extends PetshopCriteria {
  readonly #supplierId = this.comparable<number>('supplierId');
  readonly #name = this.text('name');
  readonly #cnpj = this.text('cnpj');
  supplierId() { return this.#supplierId; }
  name() { return this.#name; }
  cnpj() { return this.#cnpj; }
}

export class ProductCriteria extends PetshopCriteria {
  readonly #productId = this.comparable<number>('productId');
  readonly #categoryId = this.comparable<number>('categoryId');
  readonly #supplierId = this.comparable<number>('supplierId');
  readonly #sku = this.text('sku');
  readonly #ean = this.text('ean');
  readonly #name = this.text('name');
  readonly #active = this.comparable<boolean>('active');
  productId() { return this.#productId; }
  categoryId() { return this.#categoryId; }
  supplierId() { return this.#supplierId; }
  sku() { return this.#sku; }
  ean() { return this.#ean; }
  name() { return this.#name; }
  active() { return this.#active; }
}

export class StockLevelCriteria extends PetshopCriteria {
  readonly #productId = this.comparable<number>('productId');
  readonly #unitId = this.comparable<number>('unitId');
  readonly #quantity = this.comparable<number>('quantity');
  productId() { return this.#productId; }
  unitId() { return this.#unitId; }
  quantity() { return this.#quantity; }
}

export class StockMovementCriteria extends PetshopCriteria {
  readonly #movementId = this.comparable<number>('movementId');
  readonly #productId = this.comparable<number>('productId');
  readonly #unitId = this.comparable<number>('unitId');
  readonly #kind = this.comparable<string>('kind');
  readonly #at = this.comparable<string>('at');
  movementId() { return this.#movementId; }
  productId() { return this.#productId; }
  unitId() { return this.#unitId; }
  kind() { return this.#kind; }
  at() { return this.#at; }
}

export class PurchaseOrderCriteria extends PetshopCriteria {
  readonly #orderId = this.comparable<number>('orderId');
  readonly #supplierId = this.comparable<number>('supplierId');
  readonly #unitId = this.comparable<number>('unitId');
  readonly #status = this.comparable<string>('status');
  readonly #createdAt = this.comparable<string>('createdAt');
  orderId() { return this.#orderId; }
  supplierId() { return this.#supplierId; }
  unitId() { return this.#unitId; }
  status() { return this.#status; }
  createdAt() { return this.#createdAt; }
}

export class SaleCriteria extends PetshopCriteria {
  readonly #saleId = this.comparable<number>('saleId');
  readonly #unitId = this.comparable<number>('unitId');
  readonly #cashId = this.comparable<number>('cashId');
  readonly #sellerId = this.comparable<number>('sellerId');
  readonly #customerId = this.comparable<number>('customerId');
  readonly #status = this.comparable<string>('status');
  readonly #at = this.comparable<string>('at');
  saleId() { return this.#saleId; }
  unitId() { return this.#unitId; }
  cashId() { return this.#cashId; }
  sellerId() { return this.#sellerId; }
  customerId() { return this.#customerId; }
  status() { return this.#status; }
  at() { return this.#at; }
}

export class CashRegisterCriteria extends PetshopCriteria {
  readonly #cashId = this.comparable<number>('cashId');
  readonly #unitId = this.comparable<number>('unitId');
  readonly #date = this.comparable<string>('date');
  cashId() { return this.#cashId; }
  unitId() { return this.#unitId; }
  date() { return this.#date; }
}

export class CampaignCriteria extends PetshopCriteria {
  readonly #campaignId = this.comparable<number>('campaignId');
  readonly #status = this.comparable<CampaignStatus>('status');
  readonly #bannerId = this.comparable<number>('bannerId');
  campaignId() { return this.#campaignId; }
  status() { return this.#status; }
  bannerId() { return this.#bannerId; }
}

export class FileRecordCriteria extends PetshopCriteria {
  readonly #fileId = this.comparable<number>('fileId');
  readonly #userId = this.comparable<number>('userId');
  fileId() { return this.#fileId; }
  userId() { return this.#userId; }
}
