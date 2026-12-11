/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * As keys da raiz e a base de todas as keys do pet shop.
 *
 * Cada keys declara o próprio place a partir do place das keys que estende
 * (`static readonly place = Pai.place.child('segmento', fábrica)`): as classes são a árvore de places.
 * Os NOMES de parâmetros e atributos vivem em cada arquivo de keys, numa tabela local (`P`, `A`), e
 * todo nome começa com o PREFIXO de duas letras do arquivo, único no aplicativo (regra 9). O teste
 * `key-names.test.ts` garante a regra.
 */
import { CubeKeys, Place, type ScopeSlot } from 'wdc-cube';
import type { RootPresenter } from './root.presenter';

/** Prefix of this file's names — unique in the application. */
const PREFIX = 'rt';

/**
 * Os slots de composição: o único nome repetido de propósito. Cada nível do caminho assume a
 * paternidade visual e reescreve o MESMO nome para o nível seguinte se encaixar onde ele decidir —
 * por isso cada presenter lê o slot em toda chamada.
 */
const A = {
  /** Onde o nível de baixo publica o scope (o corpo do nível de cima). */
  parentSlot: `${PREFIX}a`,
  /** Onde um diálogo-place publica o scope (a camada modal da raiz). */
  dialogSlot: `${PREFIX}b`,
} as const;

/** Keys da raiz: o place raiz e os slots. */
export class RootKeys extends CubeKeys<RootPresenter> {
  static readonly place = Place.ROOT;

  /** Slot do corpo, oferecido pelo nível de cima. */
  get parentSlot(): ScopeSlot {
    return this._intent.getScopeSlot(A.parentSlot);
  }

  set parentSlot(value: ScopeSlot) {
    this._intent.setScopeSlot(A.parentSlot, value);
  }

  /** Slot dos diálogos (camada modal), oferecido pela raiz. */
  get dialogSlot(): ScopeSlot {
    return this._intent.getScopeSlot(A.dialogSlot);
  }

  set dialogSlot(value: ScopeSlot) {
    this._intent.setScopeSlot(A.dialogSlot, value);
  }
}
