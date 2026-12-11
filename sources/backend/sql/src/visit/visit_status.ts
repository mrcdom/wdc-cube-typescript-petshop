/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Visit } from 'petshop-backend-domain';

type VisitStatus = NonNullable<Visit['status']>;
const STATUSES: readonly VisitStatus[] = ['scheduled', 'confirmed', 'in_progress', 'ready', 'picked_up', 'cancelled'];

/** A visit status read from its column (`null` for an unknown text). */
export const visitStatusOf = (text: string): VisitStatus | null => STATUSES.find((s) => s === text) ?? null;
