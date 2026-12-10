/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O mapeamento declarado de cada coleção.
 */
import type { CollectionName } from 'petshop-backend-domain';
import type { CollectionDef } from './collection-def';
import { unidades } from './unidades';
import { usuarios } from './usuarios';
import { senhas } from './senhas';
import { especies } from './especies';
import { racas } from './racas';
import { tutores } from './tutores';
import { pets } from './pets';
import { vacinas } from './vacinas';
import { prontuario } from './prontuario';
import { servicos } from './servicos';
import { atendimentos } from './atendimentos';
import { categorias } from './categorias';
import { fornecedores } from './fornecedores';
import { produtos } from './produtos';
import { estoque } from './estoque';
import { movimentos } from './movimentos';
import { pedidos } from './pedidos';
import { vendas } from './vendas';
import { caixas } from './caixas';
import { campanhas } from './campanhas';
import { arquivos } from './arquivos';

export type { CollectionDef } from './collection-def';

/** As coleções, por nome. */
export const COLLECTIONS: Record<CollectionName, CollectionDef> = {
  unidades,
  usuarios,
  senhas,
  especies,
  racas,
  tutores,
  pets,
  vacinas,
  prontuario,
  servicos,
  atendimentos,
  categorias,
  fornecedores,
  produtos,
  estoque,
  movimentos,
  pedidos,
  vendas,
  caixas,
  campanhas,
  arquivos,
};
