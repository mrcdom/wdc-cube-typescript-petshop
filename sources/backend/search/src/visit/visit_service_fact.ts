/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */

/**
 * A service line of a visit, an element of the document's nested `services`: the service and, said again in each
 * element (an aggregate over a nested list reads only the elements' fields), the visit's unit and the pet's size.
 */
export interface VisitServiceFact {
  /** Position in the visit, from 1. */
  position?: number;
  /** Absent for a line without a service. */
  serviceId?: number;
  /** The visit's unit. */
  unitId?: number;
  /** The pet's size (today's, as SQL joins it); absent when the pet is gone. */
  petSize?: string;
  /** The line as one comparable number: the visit's key × `LINE_SPAN` + the position. */
  line?: number;
}
