/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Entidades do contrato entre a apresentação e os backends (plano, seção 4.3): o registro como a API
 * o guarda e devolve. Datas em texto ISO (`AAAA-MM-DD` ou `AAAA-MM-DDTHH:MM`),
 * dinheiro em centavos (inteiros), pesos em gramas.
 */

/** Porte do animal (também a chave da tabela de preços). */
export const SIZES = ['P', 'M', 'G', 'GG'] as const;
/** Porte do animal. */
export type AnimalSize = (typeof SIZES)[number];

/** Formas de pagamento: movidas para `petshop-api` (assunto `sales`). */
export { PAYMENT_METHODS, type PaymentMethod } from 'petshop-api';

/** Situações de um atendimento, na ordem do fluxo. */
export const VISIT_STATUSES = ['agendado', 'confirmado', 'em_atendimento', 'pronto', 'entregue', 'cancelado'] as const;
/** Situação de um atendimento. */
export type VisitStatus = (typeof VISIT_STATUSES)[number];

/** Tutor (cliente). */
export interface Customer {
  id: number;
  name: string;
  cpf: string;
  phones: string[];
  email: string;
  cep: string;
  address: string;
  referredBy: number | null;
  marketing: boolean;
  /** Saldo (fiado negativo), em centavos. */
  balance: number;
  createdAt: string;
  unitId: number;
}

/** Espécie. */
export interface Species {
  id: string;
  name: string;
}

/** Raça. */
export interface Breed {
  id: number;
  speciesId: string;
  group: string;
  name: string;
}

/** Pet. */
export interface Pet {
  id: number;
  customerId: number;
  name: string;
  speciesId: string;
  breedId: number | null;
  size: AnimalSize;
  sex: 'M' | 'F';
  coat: string;
  birth: string | null;
  neutered: boolean;
  /** Pesagens, em gramas. */
  weights: { date: string; grams: number }[];
  photoIds: number[];
  mainPhotoId: number | null;
  fatherId: number | null;
  motherId: number | null;
  allergies: string;
}

/** Vacina aplicada. */
export interface Vaccine {
  id: number;
  petId: number;
  name: string;
  date: string;
  batch: string;
  next: string | null;
}

/** Anotação do prontuário. */
export interface MedicalNote {
  id: number;
  petId: number;
  date: string;
  vetId: number;
  /** HTML sanitizado na entrada. */
  html: string;
  attachmentIds: number[];
}

/** Serviço do catálogo. */
export interface Service {
  id: number;
  category: string;
  name: string;
  minutes: number;
  /** Preço por porte, em centavos. */
  prices: Record<AnimalSize, number>;
  color: string;
}

/** Evento da linha do tempo de um atendimento. */
export interface VisitEvent {
  at: string;
  status: VisitStatus;
  userId: number;
  note: string;
}

/** Atendimento na agenda. */
export interface Visit {
  id: number;
  unitId: number;
  petId: number;
  serviceIds: number[];
  professionalId: number;
  start: string;
  end: string;
  status: VisitStatus;
  notes: string;
  events: VisitEvent[];
}

/** Categoria de produto (árvore, com o modelo da ontologia). */
export interface Category {
  id: number;
  parentId: number | null;
  name: string;
  attributes: string[];
  relations: { kind: 'e_um' | 'compativel_com'; targetId: number }[];
}

/** Produto. */
export interface Product {
  id: number;
  sku: string;
  ean: string;
  name: string;
  /** Tipo e marca, sem variante nem tamanho (o nome curto, para gráficos e nuvens); os cadastrados à mão não têm. */
  line?: string;
  categoryId: number;
  tags: string[];
  /** Centavos. */
  price: number;
  /** Centavos. */
  cost: number;
  supplierId: number;
  active: boolean;
}

/** Estoque de um produto numa unidade. */
export interface StockLevel {
  productId: number;
  unitId: number;
  quantity: number;
  minimum: number;
  batch: string;
  expires: string | null;
}

/** Movimento de estoque. */
export interface StockMovement {
  id: number;
  productId: number;
  unitId: number;
  kind: 'entrada' | 'saida' | 'ajuste';
  quantity: number;
  at: string;
  userId: number;
}

/** Fornecedor. */
export interface Supplier {
  id: number;
  name: string;
  cnpj: string;
  contacts: { name: string; phone: string; email: string }[];
  leadDays: number;
}

/** Pedido de compra. */
export interface PurchaseOrder {
  id: number;
  supplierId: number;
  unitId: number;
  status: 'rascunho' | 'enviado' | 'recebido';
  items: { productId: number; quantity: number; cost: number }[];
  createdAt: string;
}

/** Venda e caixa: movidos para `petshop-api` (assuntos `sales` e `cash`). */
export type { CashRegister, Sale } from 'petshop-api';

/** Campanha de e-mail marketing. */
export interface Campaign {
  id: number;
  title: string;
  html: string;
  bannerId: number | null;
  audienceFilter: string;
  recipientIds: number[];
  status: 'rascunho' | 'agendada' | 'enviada';
}
