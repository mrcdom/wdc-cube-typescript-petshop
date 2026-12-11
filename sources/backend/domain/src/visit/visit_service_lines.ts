/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { AnimalSize } from 'petshop-shared-api';

/** The service lines of one unit's visits, per service and size of the pet (`VisitRepository.serviceLines`). */
export interface VisitServiceLines {
  unitId: number;
  serviceId: number;
  /** The pet's size (today's, not the visit's). */
  size: AnimalSize;
  /** How many lines. */
  lines: number;
  /**
   * The first line of the group in the unit (the smallest visit key, then the line's position): lets the caller keep
   * the order in which the sizes first appear.
   */
  firstVisitId: number;
  firstPosition: number;
}
