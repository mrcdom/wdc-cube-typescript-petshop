/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Assunto `catalog` no servidor: os Resources de produtos, categorias, tags e a importação de planilha (a tabela que o roteador do worker usa).
 */
import type { ResourceClass } from '../../rest/resource';
import { CategoryQueryResource } from './CategoryQueryResource';
import { CategoryUpdateResource } from './CategoryUpdateResource';
import { ProductCreateResource } from './ProductCreateResource';
import { ProductDeleteResource } from './ProductDeleteResource';
import { ProductGetResource } from './ProductGetResource';
import { ProductImportResource } from './ProductImportResource';
import { ProductQueryResource } from './ProductQueryResource';
import { ProductUpdateResource } from './ProductUpdateResource';
import { TagQueryResource } from './TagQueryResource';

export {
  CategoryQueryResource,
  CategoryUpdateResource,
  ProductCreateResource,
  ProductDeleteResource,
  ProductGetResource,
  ProductImportResource,
  ProductQueryResource,
  ProductUpdateResource,
  TagQueryResource,
};

/** Os Resources do assunto, na ordem de busca do roteador. */
export const CATALOG_RESOURCES: readonly ResourceClass[] = [
  ProductQueryResource,
  ProductGetResource,
  ProductCreateResource,
  ProductUpdateResource,
  ProductDeleteResource,
  ProductImportResource,
  CategoryQueryResource,
  CategoryUpdateResource,
  TagQueryResource,
];
