/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope de `/loja/tutores/lista/novo` (Novo tutor): o formulário do tutor num diálogo.
 */
import { Observable, observe, Scope } from 'wdc-cube';
import type { CustomerFormScope } from '../../customer-form.scope';

/** Diálogo novo tutor (`/loja/tutores/lista/novo`). */
@Observable
export class CustomerNewScope extends Scope {
  /** Título da janela. */
  @observe() title = 'Novo tutor';
  /** O formulário. */
  @observe() form?: CustomerFormScope;

  /** Fecha o diálogo (volta à lista, sem recarregar). */
  onClose = Scope.ASYNC_ACTION;
}
