/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O contrato das abas da ficha do pet (filhos dedicados, padrão 9.1): cada aba estende
 * `ChildPresenter<PetRecordPresenter, ...>` e implementa este contrato. A ficha é a dona — cria e
 * guarda cada aba, e lhe delega a parte dela de `applyParameters` e `publishParameters`; a aba é
 * liberada com a ficha (a base cuida disso) ou, quando a ficha a descarta, depois que o flip confirma.
 * Qual aba está ativa é parâmetro da montagem (`pfb`/`cpb`), nunca um place.
 */
import type { Scope } from 'wdc-cube';
import type { PetRow } from '../../concrete/restricted/pets/pets.api';
import type { PetRecordKeys } from './pet-record.contract';

/** O que uma aba oferece à ficha. */
export interface PetRecordTabPresenter<S extends Scope = Scope> {
  readonly scope: S;
  /** Estabelece (ou restabelece) o estado da aba a partir das keys da montagem. */
  applyParameters(keys: PetRecordKeys, initialization: boolean): Promise<void>;
  /** A identidade mínima da aba (as abas não têm parâmetro próprio). */
  publishParameters(keys: PetRecordKeys): void;
  /** O pet carregado (ou recarregado, ou salvo) pela ficha. */
  showPet(pet: PetRow): void;
  /** Libera o que precisa (timer, pedido) e chama `super.release()`. */
  release(): void;
}
