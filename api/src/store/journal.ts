/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O diário de alterações: o que mudou sobre a base gerada, por coleção e chave (a última escrita
 * vale), mais os blobs enviados e a configuração da demo. No worker é o IndexedDB (idb-journal.ts);
 * nos testes, a memória (MemoryJournal), que também simula o "F5" (outra instância da API sobre o
 * mesmo diário).
 */
import type { CollectionName, Key } from './schema';

/** Uma alteração: o registro novo, ou `null` se foi excluído. */
export interface Change {
  collection: CollectionName;
  key: Key;
  value: unknown;
}

/** Configuração da demo, persistida. */
export interface DemoConfig {
  /** Latência mínima, em ms. */
  latencyMin: number;
  /** Latência máxima, em ms. */
  latencyMax: number;
  /** Taxa de falha simulada (0 a 1). */
  failRate: number;
}

/** Estado persistido além das alterações. */
export interface JournalMeta {
  /** Data-âncora da base (o "hoje" da geração), `AAAA-MM-DD`. */
  anchor: string;
  /** Versão da semente que gerou a base (outra versão invalida o diário). */
  seedVersion: number;
  config: DemoConfig;
}

/** Conteúdo de um arquivo enviado. */
export interface StoredBlob {
  id: number;
  type: string;
  data: ArrayBuffer;
}

/** Onde as alterações ficam guardadas. */
export interface Journal {
  /** Lê tudo (na partida do worker). */
  load(): Promise<{ meta: JournalMeta | undefined; changes: Change[] }>;
  /** Grava alterações (numa transação). */
  write(changes: readonly Change[]): Promise<void>;
  /** Grava o estado da demo. */
  writeMeta(meta: JournalMeta): Promise<void>;
  /** Guarda um blob. */
  putBlob(blob: StoredBlob): Promise<void>;
  /** Lê um blob. */
  getBlob(id: number): Promise<StoredBlob | undefined>;
  /** Apaga alterações e blobs (o estado da demo fica). */
  clear(): Promise<void>;
  /** Tamanho aproximado do diário (alterações e bytes de blobs). */
  size(): Promise<{ changes: number; blobBytes: number }>;
}

const changeId = (change: { collection: string; key: Key }) => `${change.collection}/${String(change.key)}`;

/** Diário em memória (testes; e reserva quando não há IndexedDB). */
export class MemoryJournal implements Journal {
  readonly #changes = new Map<string, Change>();
  readonly #blobs = new Map<number, StoredBlob>();
  #meta: JournalMeta | undefined;

  async load(): Promise<{ meta: JournalMeta | undefined; changes: Change[] }> {
    return { meta: this.#meta && structuredClone(this.#meta), changes: [...this.#changes.values()].map((c) => structuredClone(c)) };
  }

  async write(changes: readonly Change[]): Promise<void> {
    for (const change of changes) this.#changes.set(changeId(change), structuredClone(change));
  }

  async writeMeta(meta: JournalMeta): Promise<void> {
    this.#meta = structuredClone(meta);
  }

  async putBlob(blob: StoredBlob): Promise<void> {
    this.#blobs.set(blob.id, blob);
  }

  async getBlob(id: number): Promise<StoredBlob | undefined> {
    return this.#blobs.get(id);
  }

  async clear(): Promise<void> {
    this.#changes.clear();
    this.#blobs.clear();
  }

  async size(): Promise<{ changes: number; blobBytes: number }> {
    let blobBytes = 0;
    for (const blob of this.#blobs.values()) blobBytes += blob.data.byteLength;
    return { changes: this.#changes.size, blobBytes };
  }
}

export { changeId };
