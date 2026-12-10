/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Recursos `/unidades` e `/usuarios`: o que se grava de uma unidade e de um usuário.
 */
import type { Unit } from './model';
import type { Profile } from './session';

/** O que se altera de uma unidade. */
export type UnitChanges = Partial<Pick<Unit, 'name' | 'monthlyGoal' | 'hours' | 'holidays'>>;

/** O que se grava de um usuário. */
export interface UserDraft {
  name: string;
  login?: string;
  profile: Profile;
  unitIds: number[];
  password?: string;
}
