/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Migração 1 (esquema): as tabelas na ordem de criação (as referenciadas antes) e, no fim, as sequências presas
 * às tabelas.
 */
import { ownSeq } from './sql-helpers';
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
import { caixas } from './caixas';
import { vendas } from './vendas';
import { campanhas } from './campanhas';
import { arquivos } from './arquivos';

/** Os comandos da migração 1. */
export const SCHEMA: string[] = [
  ...unidades,
  ...usuarios,
  ...senhas,
  ...especies,
  ...racas,
  ...tutores,
  ...pets,
  ...vacinas,
  ...prontuario,
  ...servicos,
  ...atendimentos,
  ...categorias,
  ...fornecedores,
  ...produtos,
  ...estoque,
  ...movimentos,
  ...pedidos,
  ...caixas,
  ...vendas,
  ...campanhas,
  ...arquivos,

  ...[
    'unidades',
    'usuarios',
    'senhas',
    'racas',
    'tutores',
    'pets',
    'vacinas',
    'prontuario',
    'servicos',
    'atendimentos',
    'categorias',
    'fornecedores',
    'produtos',
    'movimentos',
    'pedidos',
    'caixas',
    'vendas',
    'campanhas',
    'arquivos',
  ].map(ownSeq),
];
