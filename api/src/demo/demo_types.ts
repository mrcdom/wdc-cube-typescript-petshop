/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Assunto `demo`: as imagens geradas (`/img/...`), o andamento das tarefas lentas (`/tarefas/:id`) e os controles
 * da demonstração (`/_demo`: latência, falhas simuladas, estado e restauração da base). Imagens e `/_demo` são
 * públicos e não sofrem a latência simulada.
 */
import { restError } from '../rest_types';

/** Configuração da API da demonstração (`/_demo/config`). */
export interface DemoConfig {
  /** Latência mínima, em ms. */
  latencyMin: number;
  /** Latência máxima, em ms. */
  latencyMax: number;
  /** Taxa de falha simulada (0 a 1). */
  failRate: number;
  /** Data-âncora da base gerada. */
  anchor: string;
  /** Versão da semente que gerou a base. */
  seedVersion: number;
}

/** O que se pode mudar na configuração (os campos ausentes ficam como estão). */
export type DemoConfigChanges = Partial<Pick<DemoConfig, 'latencyMin' | 'latencyMax' | 'failRate'>>;

/** Estado da base da demonstração (`/_demo/estado`). */
export interface DemoState {
  anchor: string;
  seedVersion: number;
  seedMs: number;
  /** Latência e falhas configuradas. */
  config: Pick<DemoConfig, 'latencyMin' | 'latencyMax' | 'failRate'>;
  /** Registros por coleção. */
  counts: Record<string, number>;
  /** Alterações guardadas no diário (IndexedDB) e o tamanho dos arquivos enviados. */
  journal: { changes: number; blobBytes: number };
}

/** Resposta de `/_demo/restaurar`: a base volta à gerada pela semente. */
export interface DemoRestored {
  anchor: string;
  seedMs: number;
  counts: Record<string, number>;
}

/** Erros do assunto. */
export const DemoErrors = {
  /** O arquivo pedido não tem a forma `<id>.svg`. */
  BadImageName: restError(404, 'nao_encontrado', 'demo.bad_image_name', 'nome de imagem fora da forma <id>.svg'),
  /** O pet da foto não existe. */
  PetNotFound: restError(404, 'nao_encontrado', 'demo.pet_not_found', 'pet inexistente'),
  /** O produto da imagem não existe. */
  ProductNotFound: restError(404, 'nao_encontrado', 'demo.product_not_found', 'produto inexistente'),
  /** O usuário do avatar não existe. */
  UserNotFound: restError(404, 'nao_encontrado', 'demo.user_not_found', 'usuário inexistente'),
  /** O tutor do avatar não existe. */
  CustomerNotFound: restError(404, 'nao_encontrado', 'demo.customer_not_found', 'tutor inexistente'),
  /** A unidade do logo não existe. */
  UnitNotFound: restError(404, 'nao_encontrado', 'demo.unit_not_found', 'unidade inexistente'),
  /** A tarefa não existe (ou a base foi restaurada). */
  TaskNotFound: restError(404, 'nao_encontrado', 'demo.task_not_found', 'tarefa inexistente'),
  /** Um campo da configuração fora da faixa. */
  OutOfRange: restError(400, 'pedido', 'demo.out_of_range', 'campo fora da faixa'),
  /** Latência máxima menor que a mínima. */
  LatencyInverted: restError(400, 'pedido', 'demo.latency_inverted', 'latencyMax menor que latencyMin'),
} as const;
