/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Contrato dos dados entre a apresentação e a API (plano, seção 4.3). O cliente define o contrato; a
 * API (petshop-api) importa estes tipos. Datas em texto ISO (`AAAA-MM-DD` ou `AAAA-MM-DDTHH:MM`),
 * dinheiro em centavos (inteiros), pesos em gramas.
 */
import type { Profile } from './session';

/** Porte do animal (também a chave da tabela de preços). */
export const SIZES = ['P', 'M', 'G', 'GG'] as const;
/** Porte do animal. */
export type AnimalSize = (typeof SIZES)[number];

/** Formas de pagamento (vocabulário comum ao PDV e ao filtro de vendas). */
export const PAYMENT_METHODS = ['dinheiro', 'pix', 'debito', 'credito', 'fiado'] as const;
/** Forma de pagamento. */
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

/** Situações de um atendimento, na ordem do fluxo. */
export const VISIT_STATUSES = ['agendado', 'confirmado', 'em_atendimento', 'pronto', 'entregue', 'cancelado'] as const;
/** Situação de um atendimento. */
export type VisitStatus = (typeof VISIT_STATUSES)[number];

/** Unidade da rede. */
export interface Unit {
  id: number;
  name: string;
  city: string;
  state: string;
  lat: number;
  long: number;
  /** Horário por dia da semana (0 = domingo): `['08:00', '18:00']` ou `null` fechado. */
  hours: ([string, string] | null)[];
  /** Feriados (datas ISO). */
  holidays: string[];
  /** Meta mensal de vendas, em centavos. */
  monthlyGoal: number;
}

/** Usuário (cadastro). */
export interface User {
  id: number;
  name: string;
  login: string;
  profile: Profile;
  unitIds: number[];
  initials: string;
  hue: number;
}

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

/** Venda (o rascunho é o carrinho do PDV). */
export interface Sale {
  id: number;
  unitId: number;
  cashId: number | null;
  sellerId: number;
  customerId: number | null;
  status: 'rascunho' | 'paga' | 'cancelada';
  items: { kind: 'produto' | 'servico'; refId: number; quantity: number; price: number; discount: number }[];
  payments: { method: PaymentMethod; amount: number; installments: number }[];
  /** Centavos. */
  total: number;
  at: string;
}

/** Caixa do dia de uma unidade. */
export interface CashRegister {
  id: number;
  unitId: number;
  date: string;
  opening: number;
  movements: { kind: 'sangria' | 'suprimento'; amount: number; at: string; note: string }[];
  closing: number | null;
  difference: number | null;
}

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
