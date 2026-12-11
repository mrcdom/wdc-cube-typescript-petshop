/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scopes da raiz: o corpo, a camada de diálogo e o aviso; e o link, peça comum dos esqueletos.
 */
import { Observable, observe, Scope, type AlertSeverity } from 'wdc-cube';

/** Scope publicado no slot de diálogo: tem título e sabe fechar. */
export type IDialogScope = Scope & {
  /** Título da janela. */
  title: string;
  /** Pedido de fechar (o "X" da janela). */
  onClose: () => Promise<void>;
};

/** Aviso ao usuário (informação ou erro), por cima de tudo. */
@Observable
export class AlertScope extends Scope {
  @observe() severity: AlertSeverity = 'info';
  @observe() title = '';
  @observe() message = '';

  onClose = Scope.ASYNC_ACTION;
}

/** Um link de navegação: rótulo e destino (a ação). */
@Observable
export class LinkScope extends Scope {
  @observe() label = '';

  onSelect = Scope.ASYNC_ACTION;
}

/** Scope da raiz. */
@Observable
export class RootScope extends Scope {
  /** O que ocupa a página: a porta (login) ou a casca da loja. */
  @observe() body?: Scope;
  /** O diálogo-place aberto, na camada modal. */
  @observe() dialog?: IDialogScope;
  /** Mantido: um aviso explica uma falha, e o flip que falhou não pode levá-lo junto (regra 18). */
  @observe({ kept: true }) alert?: AlertScope;
}
