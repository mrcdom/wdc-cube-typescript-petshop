/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O contrato das abas da ficha do tutor (filhos dedicados, padrão 9.1): cada aba estende
 * `ChildPresenter<CustomerDetailPresenter, ...>` e implementa este contrato. A ficha é a dona — cria e
 * guarda cada aba, e lhe delega a parte dela de `applyParameters` e `publishParameters`; a aba é
 * liberada com a ficha (a base cuida disso) ou, quando a ficha a descarta, depois que o flip confirma.
 * Qual aba está ativa é parâmetro da ficha (`cfb`), nunca um place.
 */
import type { Scope } from 'wdc-cube';
import type { CustomerDetailKeys } from './customer-detail.key';
import type { CustomerRow } from 'petshop-shared-api';

/** O que uma aba oferece à ficha. */
export interface CustomerTabPresenter<S extends Scope = Scope> {
  readonly scope: S;
  /** Estabelece (ou restabelece) o estado da aba a partir das keys da ficha. */
  applyParameters(keys: CustomerDetailKeys, initialization: boolean): Promise<void>;
  /** A identidade mínima da aba (as abas da ficha não têm parâmetro próprio). */
  publishParameters(keys: CustomerDetailKeys): void;
  /** O tutor carregado (ou recarregado) pela ficha. */
  showCustomer(row: CustomerRow): void;
  /** Libera o que precisa (timer, pedido) e chama `super.release()`. */
  release(): void;
}
