/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope de `/loja/produtos/lista/importar`: escolher a planilha, acompanhar a tarefa do servidor e
 * ler o resultado (incluídos, alterados e as linhas recusadas).
 */
import { Observable, observe, Scope } from 'wdc-cube';

/** Fases da importação. */
export type ImportPhase = 'escolher' | 'enviando' | 'concluido' | 'falhou';

/** Uma linha recusada da planilha. */
export interface ImportErrorRow {
  line: number;
  message: string;
}

/** As colunas que a planilha aceita, para a explicação. */
export const IMPORT_COLUMNS: readonly { name: string; required: boolean; note: string }[] = [
  { name: 'sku', required: false, note: 'código existente: altera o produto; vazio: inclui' },
  { name: 'nome', required: true, note: 'até 120 caracteres' },
  { name: 'categoria', required: true, note: 'id de uma categoria final' },
  { name: 'preco', required: true, note: 'em reais (12,90)' },
  { name: 'custo', required: false, note: 'em reais; vazio: 60% do preço' },
  { name: 'fornecedor', required: false, note: 'id do fornecedor' },
  { name: 'ean', required: false, note: 'EAN-13 válido' },
  { name: 'tags', required: false, note: 'separadas por | (caes|premium)' },
];

/** Diálogo de importação de produtos. */
@Observable
export class ProductImportScope extends Scope {
  @observe() title = 'Importar produtos de planilha';
  @observe() phase: ImportPhase = 'escolher';
  @observe() fileName = '';
  /** Andamento, de 0 a 100. */
  @observe() progress = 0;
  @observe() created = 0;
  @observe() updated = 0;
  @observe() errors: ImportErrorRow[] = [];
  /** Motivo da falha (fica, mesmo se um flip falhar: regra 18). */
  @observe({ kept: true }) failure?: string;

  readonly columns = IMPORT_COLUMNS;

  /** Envia a planilha escolhida (nome e conteúdo). */
  onFile = Scope.ASYNC_ACTION_TWO<string, Blob>();
  /** Salva a planilha de modelo. */
  onTemplate = Scope.ASYNC_ACTION;
  /** Parar de acompanhar a tarefa (a importação segue no servidor). */
  onStopWatching = Scope.ASYNC_ACTION;
  /** Escolher outra planilha (volta ao começo). */
  onRestart = Scope.ASYNC_ACTION;
  /** Fecha o diálogo (volta à lista). */
  onClose = Scope.ASYNC_ACTION;

  get busy(): boolean {
    return this.phase === 'enviando';
  }

  /** "Enviando produtos.csv…" / "Importando: 40%". */
  get status(): string {
    if (this.phase !== 'enviando') return '';
    return this.progress === 0 ? `Enviando ${this.fileName}…` : `Importando ${this.fileName}: ${this.progress}%`;
  }

  /** "12 incluídos, 3 alterados, 2 linhas recusadas". */
  get summary(): string {
    const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
    const parts = [plural(this.created, 'incluído', 'incluídos'), plural(this.updated, 'alterado', 'alterados')];
    if (this.errors.length) parts.push(plural(this.errors.length, 'linha recusada', 'linhas recusadas'));
    return parts.join(', ');
  }
}
