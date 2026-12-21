/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter of `/store/products/list/import`: sends the spreadsheet, follows the server task
 * (`/tasks/:id`) and shows the result; when it finishes, notifies the list (`refresh`). Sending and each progress query
 * are a deliver under one key (rule 19), the apply of each asking for the next: the dialog answers while they wait (stop
 * watching, close). The template spreadsheet is built here (testable without a browser) and handed to the save-file
 * service (rule 14).
 */
import { t } from '../../../../../../i18n/i18n';
import { CubePresenter, NOOP_VOID, untracked, type FlipIntent, type ScopeSlot } from 'wdc-cube';
import { ApiError } from '../../../../../../domain/index';
import { apiSession, FileSaver } from '../../../../../../infra/index';
import { ProductImport, TaskGet, type TaskStatus } from 'petshop-shared-api';
import type { RootPresenter } from '../../../../../root.presenter';
import type { ImportResult } from '../../products.types';
import { ProductListKeys } from '../product-list.key';
import type { ProductListPresenter } from '../product-list.presenter';
import { ProductImportKeys } from './product-import.key';
import { ProductImportScope } from './product-import.scope';

/** Interval of the progress query. */
export const IMPORT_POLL_MS = 400;

/** The key of the import's delivers: a newer one (a new file, or stopping) drops the answer in flight. */
const IMPORT_LOAD = 'import';

/** The template spreadsheet: header and two example rows (one creation and one update). */
export function importTemplateCsv(): string {
  return ['sku;name;category;price;cost;supplier;ean;tags', ';Ração Exemplo Adultos Frango 3 kg;5;89,90;54,00;1;;caes|adulto', 'PC-00001;;;45,90;;;;'].join(
    '\r\n',
  );
}

/** Product import dialog. */
export class ProductImportPresenter extends CubePresenter<RootPresenter, ProductImportScope> {
  /** A field, not only in the keys: read from the keys in applyParameters, but release() needs it to remove the dialog. */
  private dialogSlot: ScopeSlot = NOOP_VOID;
  private list: ProductListPresenter | undefined;

  constructor(app: RootPresenter) {
    // outside the journal: see NEW_SCOPE_NOTE in modules/links.ts
    super(
      app,
      untracked(() => new ProductImportScope()),
    );
  }

  override release(): void {
    // without this, the dialog stays drawn after leaving the path (rule 12); but only if the slot
    // is still its own: from one dialog to another, the new one already holds it when this one leaves (see modules/links.ts).
    // The import in flight needs nothing: a deliver's answer is dropped once its presenter is released, and the next
    // query is asked only by an apply.
    if (this.app.scope.dialog === this.scope) this.dialogSlot(undefined);
    super.release();
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new ProductImportKeys(this.app, intent);
    // on every call: the level above decides the slot and the list (rule 1)
    this.dialogSlot = keys.dialogSlot;
    this.list = keys.list;
    if (initialization) {
      this.scope.onFile = this.action(this.onFile);
      this.scope.onTemplate = this.action(this.onTemplate);
      this.scope.onRestart = this.action(this.onRestart);
      this.scope.onStopWatching = this.action(this.onStopWatching);
      this.scope.onClose = this.action(this.onClose);
    }
    this.dialogSlot(this.scope);
    return true;
  }

  protected async onFile(name: string, content: Blob): Promise<void> {
    if (this.scope.busy) return;
    const scope = this.scope;
    scope.phase = 'uploading';
    scope.fileName = name;
    scope.progress = 0;
    scope.failure = undefined;
    scope.errors = [];
    this.send(name, content);
  }

  protected async onTemplate(): Promise<void> {
    FileSaver.INSTANCE.save('modelo-produtos.csv', new Blob(['﻿', importTemplateCsv()], { type: 'text/csv;charset=utf-8' }));
  }

  protected async onStopWatching(): Promise<void> {
    if (!this.scope.busy) return;
    void this.deliver(IMPORT_LOAD, Promise.resolve(), () => undefined); // a newer deliver under the key: the answer in flight is dropped
    this.scope.phase = 'failed';
    this.scope.failure = t('products.import.stopped');
    this.list?.refresh();
  }

  protected async onRestart(): Promise<void> {
    if (this.scope.busy) return;
    this.scope.phase = 'choosing';
    this.scope.fileName = '';
    this.scope.failure = undefined;
    this.scope.errors = [];
  }

  /** Back to the list, as it is (keys from the state). */
  protected async onClose(): Promise<void> {
    await new ProductListKeys(this.app).flip();
  }

  /** Sends the spreadsheet; its answer, in a turn of its own, starts following the task. */
  private send(name: string, content: Blob): void {
    void this.deliver(
      IMPORT_LOAD,
      () => new ProductImport({ file: { content, name } }).run(apiSession()),
      ({ taskId }) => this.watch(taskId),
      (caught) => {
        this.scope.phase = 'failed';
        this.scope.failure = caught instanceof ApiError ? caught.message : t('products.import.sendFailed');
        if (!(caught instanceof ApiError) || caught.status >= 500 || caught.status === 0) throw caught;
      },
    );
  }

  /**
   * Queries the task's progress; each answer is written in a turn of its own and, while the task runs, waits the interval
   * and asks for the next. The wait is a deliver under the key too, so stopping or closing in it drops it and the next
   * query is never sent.
   */
  private watch(taskId: number): void {
    void this.deliver(
      IMPORT_LOAD,
      () => new TaskGet<ImportResult>({ id: taskId }).run(apiSession()).then((o) => o.task),
      (task) => {
        this.scope.progress = Math.round(task.progress * 100);
        if (task.done) {
          this.finish(task);
          return;
        }
        // the next query comes by the clock
        void this.deliver(
          IMPORT_LOAD,
          () => new Promise<void>((resolve) => setTimeout(resolve, IMPORT_POLL_MS)),
          () => this.watch(taskId),
        );
      },
      (caught) => {
        this.scope.phase = 'failed';
        this.scope.failure = t('products.import.watchFailed');
        this.app.unexpected(t('products.import.watchFailed'), caught);
      },
    );
  }

  private finish(task: TaskStatus<ImportResult>): void {
    if (task.error !== undefined || !task.result) {
      this.scope.phase = 'failed';
      this.scope.failure = task.error ?? t('products.import.notFinished');
      return;
    }
    this.scope.created = task.result.created;
    this.scope.updated = task.result.updated;
    this.scope.errors = task.result.errors.slice(0, 200);
    this.scope.phase = 'done';
    // whoever changed the catalog notifies the list (rule 17)
    if (task.result.created + task.result.updated > 0) this.list?.refresh();
  }
}
