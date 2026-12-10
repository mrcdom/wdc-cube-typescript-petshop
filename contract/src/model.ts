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

// Catálogo, estoque e fornecedores: movidos para `petshop-api` (assuntos `catalog`, `stock` e `suppliers`).
export type { Category, Product, PurchaseOrder, StockLevel, StockMovement, Supplier } from 'petshop-api';

/** Venda e caixa: movidos para `petshop-api` (assuntos `sales` e `cash`). */
export type { CashRegister, Sale } from 'petshop-api';

/** Campanha de e-mail marketing (movida para `petshop-api`). */
export type { Campaign } from 'petshop-api';
