/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Cartão de um pet (lista de pets e aba de pets da ficha do tutor).
 */
import { Observable, observe, Scope } from 'wdc-cube';
import type { AnimalSize } from '../../../../domain/index';

/** Cartão de um pet, reaproveitado por identidade entre as cargas (regra 16). */
@Observable
export class PetCardScope extends Scope {
  @observe() name = '';
  @observe() speciesId = '';
  /** "Cão · Labrador". */
  @observe() kindLabel = '';
  /** "Macho · 3 anos". */
  @observe() detailLabel = '';
  @observe() size: AnimalSize = 'M';
  @observe() sizeLabel = '';
  @observe() customerName = '';
  /** Endereço absoluto da foto principal (ou do retrato gerado). */
  @observe() photoUrl = '';
  @observe() neutered = false;

  /** Abre a ficha do pet. */
  onOpen = Scope.ASYNC_ACTION;
}
