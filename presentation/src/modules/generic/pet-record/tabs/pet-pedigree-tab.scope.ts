/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope da aba "Genealogia" da ficha do pet: o pet e os ascendentes (até os bisavós) e os filhos.
 */
import { Observable, observe, Scope } from 'wdc-cube';

/** Um nó da árvore (dados para leitura; a view monta a árvore do widget). */
export interface PedigreeItem {
  /** Identidade do nó NA ÁRVORE (o caminho: `p`, `p.pai`, `p.pai.mae`): o mesmo animal pode aparecer duas vezes. */
  key: string;
  /** Id do pet, ou `undefined` (ascendente desconhecido). */
  petId: number | undefined;
  /** "Pai", "Mãe", "Avô paterno"... (vazio na raiz). */
  role: string;
  name: string;
  /** "Labrador · 2019". */
  detail: string;
  sex: 'M' | 'F';
  photoUrl: string;
  /** Pai e mãe, nesta ordem (os desconhecidos vêm como nó vazio até a 1ª geração). */
  parents: PedigreeItem[];
}

/** Um filho. */
export interface OffspringItem {
  petId: number;
  name: string;
  detail: string;
  photoUrl: string;
}

/** Aba "Genealogia". */
@Observable
export class PetPedigreeTabScope extends Scope {
  @observe() tree?: PedigreeItem;
  @observe() offspring: OffspringItem[] = [];
  @observe() loading = false;
  @observe() error?: string;
  /** Ascendentes conhecidos (sem o próprio pet). */
  @observe() knownCount = 0;

  /** Abre outro pet na ficha (um ascendente ou filho). */
  onOpenPet = Scope.ASYNC_ACTION_NUMBER;
  onRetry = Scope.ASYNC_ACTION;
}
