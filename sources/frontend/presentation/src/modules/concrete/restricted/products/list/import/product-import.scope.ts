/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of `/store/products/list/import`: choosing the spreadsheet, following the server task and
 * reading the result (created, updated and the refused rows).
 */
import { t } from '../../../../../../i18n/i18n';
import { Observable, observe, Scope } from 'wdc-cube';

/** Import phases. */
export type ImportPhase = 'choosing' | 'uploading' | 'done' | 'failed';

/** A refused row of the spreadsheet. */
export interface ImportErrorRow {
  line: number;
  message: string;
}

/** The columns the spreadsheet accepts, for the explanation. */
export const IMPORT_COLUMNS: readonly { name: string; required: boolean; note: string }[] = (
  [
    ['sku', false],
    ['name', true],
    ['category', true],
    ['price', true],
    ['cost', false],
    ['supplier', false],
    ['ean', false],
    ['tags', false],
  ] as const
).map(([name, required]) => ({
  name,
  required,
  // the column names belong to the spreadsheet (they are not translated); the explanation is
  get note() {
    return t(`products.import.columns.${name}`);
  },
}));

/** Product import dialog. */
@Observable
export class ProductImportScope extends Scope {
  @observe() title = t('products.import.title');
  @observe() phase: ImportPhase = 'choosing';
  @observe() fileName = '';
  /** Progress, from 0 to 100. */
  @observe() progress = 0;
  @observe() created = 0;
  @observe() updated = 0;
  @observe() errors: ImportErrorRow[] = [];
  /** Reason for the failure (stays, even if a flip fails: rule 18). */
  @observe({ kept: true }) failure?: string;

  readonly columns = IMPORT_COLUMNS;

  /** Sends the chosen spreadsheet (name and content). */
  onFile = Scope.ASYNC_ACTION_TWO<string, Blob>();
  /** Saves the template spreadsheet. */
  onTemplate = Scope.ASYNC_ACTION;
  /** Stop following the task (the import goes on on the server). */
  onStopWatching = Scope.ASYNC_ACTION;
  /** Choose another spreadsheet (back to the start). */
  onRestart = Scope.ASYNC_ACTION;
  /** Closes the dialog (back to the list). */
  onClose = Scope.ASYNC_ACTION;

  get busy(): boolean {
    return this.phase === 'uploading';
  }

  /** "Enviando produtos.csv…" / "Importando: 40%". */
  get status(): string {
    if (this.phase !== 'uploading') return '';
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
