/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Presenter de `/loja/produtos/lista/importar`: envia a planilha, acompanha a tarefa do servidor
 * (`/tarefas/:id`) e mostra o resultado; ao terminar, avisa a lista (`refresh`). A planilha de modelo
 * é montada aqui (testável sem navegador) e entregue ao serviço de salvar arquivo (regra 14).
 */
import { t } from '../../../../../../i18n/i18n';
import { CubePresenter, NOOP_VOID, untracked, type FlipIntent, type ScopeSlot } from 'wdc-cube';
import { ApiError } from '../../../../../../domain/index';
import { apiSession, FileSaver } from '../../../../../../infra/index';
import { ProductImport, TaskGet } from 'petshop-shared-api';
import type { RootPresenter } from '../../../../../root.presenter';
import type { ImportResult } from '../../products.types';
import { ProductListKeys } from '../product-list.key';
import type { ProductListPresenter } from '../product-list.presenter';
import { ProductImportKeys } from './product-import.key';
import { ProductImportScope } from './product-import.scope';

/** Intervalo da consulta do andamento. */
export const IMPORT_POLL_MS = 400;

/** A planilha de modelo: cabeçalho e duas linhas de exemplo (uma inclusão e uma alteração). */
export function importTemplateCsv(): string {
  return ['sku;nome;categoria;preco;custo;fornecedor;ean;tags', ';Ração Exemplo Adultos Frango 3 kg;5;89,90;54,00;1;;caes|adulto', 'PC-00001;;;45,90;;;;'].join(
    '\r\n',
  );
}

/** Diálogo de importação de produtos. */
export class ProductImportPresenter extends CubePresenter<RootPresenter, ProductImportScope> {
  /** Campo, e não só das keys: lido das keys em applyParameters, mas o release() precisa dele para tirar o diálogo. */
  private dialogSlot: ScopeSlot = NOOP_VOID;
  private list: ProductListPresenter | undefined;
  private pending = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(app: RootPresenter) {
    // fora do diário: ver NEW_SCOPE_NOTE em modules/links.ts
    super(
      app,
      untracked(() => new ProductImportScope()),
    );
  }

  override release(): void {
    clearTimeout(this.timer);
    ++this.pending; // uma consulta em voo não escreve mais
    // sem isso, o diálogo continua desenhado depois de sair do caminho (regra 12); mas só se o slot
    // ainda é dele: de um diálogo a outro, o novo já o ocupa quando este sai (ver modules/links.ts)
    if (this.app.scope.dialog === this.scope) this.dialogSlot(undefined);
    super.release();
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new ProductImportKeys(this.app, intent);
    // em toda chamada: quem decide o slot e a lista é o nível de cima (regra 1)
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
    scope.phase = 'enviando';
    scope.fileName = name;
    scope.progress = 0;
    scope.failure = undefined;
    scope.errors = [];
    const token = ++this.pending;
    try {
      const { taskId } = await new ProductImport().file(content, name).run(apiSession());
      if (token === this.pending) this.watch(taskId, token);
    } catch (caught) {
      scope.phase = 'falhou';
      scope.failure = caught instanceof ApiError ? caught.message : t('products.import.sendFailed');
      if (!(caught instanceof ApiError) || caught.status >= 500 || caught.status === 0) throw caught;
    }
  }

  protected async onTemplate(): Promise<void> {
    FileSaver.INSTANCE.save('modelo-produtos.csv', new Blob(['﻿', importTemplateCsv()], { type: 'text/csv;charset=utf-8' }));
  }

  protected async onStopWatching(): Promise<void> {
    if (!this.scope.busy) return;
    clearTimeout(this.timer);
    ++this.pending; // a consulta em voo não escreve mais
    this.scope.phase = 'falhou';
    this.scope.failure = t('products.import.stopped');
    this.list?.refresh();
  }

  protected async onRestart(): Promise<void> {
    if (this.scope.busy) return;
    this.scope.phase = 'escolher';
    this.scope.fileName = '';
    this.scope.failure = undefined;
    this.scope.errors = [];
  }

  /** Volta à lista, como ela está (keys a partir do estado). */
  protected async onClose(): Promise<void> {
    await new ProductListKeys(this.app).flip();
  }

  /** Consulta o andamento até terminar; cada resposta chega pela fila (`deliver`, regra 19). */
  private watch(taskId: number, token: number): void {
    void this.deliver(
      new TaskGet<ImportResult>()
        .id(taskId)
        .run(apiSession())
        .then((o) => o.task),
      (task) => {
        if (token !== this.pending) return;
        this.scope.progress = Math.round(task.progress * 100);
        if (!task.done) {
          this.timer = setTimeout(() => this.watch(taskId, token), IMPORT_POLL_MS);
          return;
        }
        if (task.error !== undefined || !task.result) {
          this.scope.phase = 'falhou';
          this.scope.failure = task.error ?? t('products.import.notFinished');
          return;
        }
        this.scope.created = task.result.created;
        this.scope.updated = task.result.updated;
        this.scope.errors = task.result.errors.slice(0, 200);
        this.scope.phase = 'concluido';
        // quem mudou o catálogo avisa a lista (regra 17)
        if (task.result.created + task.result.updated > 0) this.list?.refresh();
      },
      (caught) => {
        if (token !== this.pending) return;
        this.scope.phase = 'falhou';
        this.scope.failure = t('products.import.watchFailed');
        this.app.unexpected(t('products.import.watchFailed'), caught);
      },
    );
  }
}
