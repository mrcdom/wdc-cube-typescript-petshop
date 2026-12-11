/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope de `/store/breeds` (Raças): a árvore espécie → grupo → raça e a raça em foco.
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { t } from '../../../../i18n/i18n';

/** Nó da taxonomia (a mesma árvore desenha a lista e o hiperbólico). */
export interface TaxonNode {
  /** Id do nó no gráfico (`s:dog`, `g:dog:Companhia`, `b:12`). */
  id: string;
  /** Código numérico do nó (para widgets que identificam por número): o id da raça, ou 10000+ / 20000+. */
  code: number;
  name: string;
  /** Pets cadastrados abaixo do nó. */
  pets: number;
  /** `species`, `group` ou `breed`. */
  kind: 'species' | 'group' | 'breed';
  children: TaxonNode[];
}

/** Linha do resumo da raça em foco (chave e valor). */
export type FactRow = readonly [label: string, value: string];

/** Tela raças (`/store/breeds`). */
@Observable
export class BreedsScope extends Scope {
  @observe() title = t('breeds.title');
  /** A raiz da taxonomia (ausente até carregar). */
  @observe() tree?: TaxonNode;
  /** Raça em foco (do endereço). */
  @observe() breedId?: number;
  /** Nó a centralizar no gráfico (a raça em foco, ou o escolhido na árvore). */
  @observe() centerId = 'raiz';
  /** Nome da raça em foco. */
  @observe() focusName = '';
  /** Resumo da raça em foco. */
  @observe() facts: FactRow[] = [];
  @observe() loading = true;
  @observe() error = '';
  /** Total para o subtítulo. */
  @observe() summary = '';

  /** Foca a raça (pelo id). */
  onFocusBreed = Scope.ASYNC_ACTION_NUMBER;
  /** Leva o gráfico a um nó qualquer (espécie, grupo ou raça), pelo id do gráfico. */
  onFocusNode = Scope.ASYNC_ACTION_STRING;
  onRetry = Scope.ASYNC_ACTION;
}
