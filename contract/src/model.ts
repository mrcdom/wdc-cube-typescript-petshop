/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Entidades do contrato entre a apresentação e os backends (plano, seção 4.3): o registro como a API
 * o guarda e devolve. Datas em texto ISO (`AAAA-MM-DD` ou `AAAA-MM-DDTHH:MM`),
 * dinheiro em centavos (inteiros), pesos em gramas.
 */
// Porte, tutor, pet, espécie, raça, vacina e prontuário: movidos para `petshop-api` (assuntos `customers` e `pets`).
export { SIZES, type AnimalSize, type Breed, type Customer, type MedicalNote, type Pet, type Species, type Vaccine } from 'petshop-api';

// Situação do atendimento, serviço e atendimento: movidos para `petshop-api` (assunto `schedule`).
export { VISIT_STATUSES } from 'petshop-api';
export type { Service, Visit, VisitEvent, VisitStatus } from 'petshop-api';

/** Formas de pagamento: movidas para `petshop-api` (assunto `sales`). */
export { PAYMENT_METHODS, type PaymentMethod } from 'petshop-api';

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

/** Campanha de e-mail marketing (movida para `petshop-api`). */
export type { Campaign } from 'petshop-api';
