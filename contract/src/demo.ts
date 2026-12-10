/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Controles da demonstração (`/_demo`): latência, falhas simuladas, estado e restauração da base.
 */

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
