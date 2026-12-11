/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope de `/store/customers/detail/delete` (Excluir tutor): a confirmação.
 */
import { t } from '../../../../../../i18n/i18n';
import { Observable, observe, Scope } from 'wdc-cube';
import type { CustomerDetailScope } from '../customer-detail.scope';

/** Diálogo excluir tutor (`/store/customers/detail/delete`). */
@Observable
export class CustomerDeleteScope extends Scope {
  /** Título da janela. */
  @observe() title = t('customers.delete.title');
  /** Tutor (do endereço). */
  @observe() customer?: number;
  /**
   * O cabeçalho da ficha por baixo do diálogo: o nome e a contagem de pets são lidos dele, e não
   * copiados — num link colado, a ficha ainda está carregando quando o diálogo abre.
   */
  @observe() card?: CustomerDetailScope;
  @observe() deleting = false;
  /** O perfil pode excluir. */
  @observe() allowed = false;
  /** A exclusão foi recusada (mantida: explica a falha, regra 18). */
  @observe({ kept: true }) error?: string;

  /** Exclui de vez. */
  onConfirm = Scope.ASYNC_ACTION;
  /** Fecha o diálogo (volta à ficha, sem recarregar). */
  onClose = Scope.ASYNC_ACTION;

  /** Nome do tutor. */
  get name(): string {
    return this.card?.name ?? '';
  }

  get petCount(): number {
    return this.card?.petCount ?? 0;
  }

  /** O texto da pergunta. */
  get question(): string {
    return t('customers.delete.question', { who: this.name || t('customers.delete.thisCustomer'), pets: this.petCount });
  }
}
