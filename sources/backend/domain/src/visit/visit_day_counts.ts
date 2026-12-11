/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */

/** The visits of one day whose first service is the same (`VisitRepository.countsByDay`). */
export interface VisitDayCounts {
  /** `YYYY-MM-DD` (the day of `start`). */
  day: string;
  /** The service of the visit's first line (position 1); `null` for a visit without services. */
  firstServiceId: number | null;
  count: number;
}
