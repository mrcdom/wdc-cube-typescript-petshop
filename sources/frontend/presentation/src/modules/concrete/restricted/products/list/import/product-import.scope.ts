/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope de `/loja/produtos/lista/importar`: escolher a planilha, acompanhar a tarefa do servidor e
 * ler o resultado (incluídos, alterados e as linhas recusadas).
 */
import { t } from '../../../../../../i18n/i18n';
import { Observable, observe, Scope } from 'wdc-cube';

/** Fases da importação. */
export type ImportPhase = 'escolher' | 'enviando' | 'concluido' | 'falhou';

/** Uma linha recusada da planilha. */
export interface ImportErrorRow {
  line: number;
  message: string;
}

/** As colunas que a planilha aceita, para a explicação. */
export const IMPORT_COLUMNS: readonly { name: string; required: boolean; note: string }[] = (
  [
    ['sku', false],
    ['nome', true],
    ['categoria', true],
    ['preco', true],
    ['custo', false],
    ['fornecedor', false],
    ['ean', false],
    ['tags', false],
  ] as const
).map(([name, required]) => ({
  name,
  required,
  // os nomes das colunas são da planilha (não se traduzem); a explicação, sim
  get note() {
    return t(`products.import.columns.${name}`);
  },
}));

/** Diálogo de importação de produtos. */
@Observable
export class ProductImportScope extends Scope {
  @observe() title = t('products.import.title');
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
    return this.progress === 0
      ? t('products.import.sending', { file: this.fileName })
      : t('products.import.importing', { file: this.fileName, progress: this.progress });
  }

  /** "12 incluídos, 3 alterados, 2 linhas recusadas". */
  get summary(): string {
    const parts = [t('products.import.created', { count: this.created }), t('products.import.updated', { count: this.updated })];
    if (this.errors.length) parts.push(t('products.import.rejected', { count: this.errors.length }));
    return parts.join(', ');
  }
}
