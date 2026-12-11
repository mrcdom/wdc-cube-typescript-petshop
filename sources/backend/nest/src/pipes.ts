/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Input pipes with the same responses as the neutral router. The body has no pipe: it goes as it came to the
 * Resource, which validates it (the core's `objectBody`/`lenientBody`), the same in the worker and here.
 */
import { Injectable, type PipeTransform } from '@nestjs/common';
import { pathId } from 'petshop-backend-resources';

/** Numeric id from the path; otherwise, 404 (the resource does not exist). */
@Injectable()
export class IdPipe implements PipeTransform<string, number> {
  transform(raw: string): number {
    return pathId(raw);
  }
}
