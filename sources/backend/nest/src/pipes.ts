/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Pipes de entrada com as mesmas respostas do roteador neutro. O corpo não tem pipe: vai como veio para o Resource,
 * que o valida (`objectBody`/`lenientBody` do núcleo), igual no worker e aqui.
 */
import { Injectable, type PipeTransform } from '@nestjs/common';
import { pathId } from 'petshop-backend-resources';

/** Id numérico do caminho; senão, 404 (o recurso não existe). */
@Injectable()
export class IdPipe implements PipeTransform<string, number> {
  transform(raw: string): number {
    return pathId(raw);
  }
}
