/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope de `/loja/fornecedores/ficha`: o cadastro (nome, CNPJ, prazo, contatos) e os pedidos de
 * compra do fornecedor.
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { t } from '../../../../../i18n/i18n';
import { isValidCnpj, type OrderGridRow } from '../supplier-format';

/** Um contato, como a grade o edita. */
export interface ContactRow {
  /** Identidade da linha na grade. */
  key: string;
  name: string;
  phone: string;
  email: string;
}

/** Campo de contato editável. */
export type ContactField = 'name' | 'phone' | 'email';

/** Tela da ficha do fornecedor. */
@Observable
export class SupplierDetailScope extends Scope {
  /** Id do fornecedor; `undefined` na inclusão. */
  @observe() supplier?: number;
  @observe() loading = false;
  @observe() saving = false;
  @observe() error?: string;
  /** Aviso da última gravação (fica, mesmo se um flip falhar: regra 18). */
  @observe({ kept: true }) notice?: string;
  @observe() submitted = false;
  @observe() dirty = false;

  @observe() title = '';
  @observe() name = '';
  /** Só os dígitos (o campo tem máscara). */
  @observe() cnpj = '';
  @observe() leadDaysText = '';
  @observe() contacts: ContactRow[] = [];
  @observe() productCount = 0;
  @observe() orders: OrderGridRow[] = [];
  @observe() ordersLoading = false;

  onSyncName = Scope.SYNC_ACTION_STRING;
  onSyncCnpj = Scope.SYNC_ACTION_STRING;
  onSyncLead = Scope.SYNC_ACTION_STRING;
  /** Um contato editado: chave da linha, campo e valor. */
  onEditContact = Scope.ASYNC_ACTION_THREE<string, ContactField, string>();
  onAddContact = Scope.ASYNC_ACTION;
  onRemoveContact = Scope.ASYNC_ACTION_STRING;
  onSave = Scope.ASYNC_ACTION;
  onDiscard = Scope.ASYNC_ACTION;
  onDelete = Scope.ASYNC_ACTION;
  onBack = Scope.ASYNC_ACTION;
  onOpenOrder = Scope.ASYNC_ACTION_NUMBER;
  onNewOrder = Scope.ASYNC_ACTION;

  get isNew(): boolean {
    return this.supplier === undefined;
  }

  get heading(): string {
    return this.isNew ? t('suppliers.newSupplier') : this.title || t('suppliers.supplier');
  }

  get nameError(): string | null {
    return this.submitted && !this.name.trim() ? t('suppliers.detail.nameRequired') : null;
  }

  get cnpjError(): string | null {
    if (!this.submitted && this.cnpj.replace(/\D/g, '').length < 14) return null;
    return isValidCnpj(this.cnpj) ? null : t('suppliers.detail.cnpjInvalid');
  }

  get leadError(): string | null {
    const text = this.leadDaysText.trim();
    if (!this.submitted && !text) return null;
    const days = Number(text);
    return /^\d{1,3}$/.test(text) && days <= 120 ? null : t('suppliers.detail.leadRange');
  }

  get contactsError(): string | null {
    return this.contacts.some((c) => !c.name.trim()) ? t('suppliers.detail.contactNameRequired') : null;
  }

  get openOrders(): number {
    return this.orders.filter((order) => order.status !== 'received').length;
  }

  /** "38 produtos · 2 pedidos em aberto". */
  get summary(): string {
    if (this.isNew) return t('suppliers.detail.newRecord');
    return t('suppliers.detail.summary', { products: this.productCount, open: this.openOrders });
  }

  get canSave(): boolean {
    return !this.saving && !this.loading && (this.dirty || this.isNew);
  }

  get canDelete(): boolean {
    return !this.isNew && this.productCount === 0 && this.orders.length === 0;
  }
}
