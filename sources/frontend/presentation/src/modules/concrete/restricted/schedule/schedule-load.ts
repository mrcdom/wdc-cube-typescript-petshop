/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The schedule's load as a collaborator of the {@link SchedulePresenter} (as the POS's `PosSearch` is): it RECEIVES the
 * presenter's scope and writes to it only the load's state (`loading`, `failure`); the data that came goes back to
 * the presenter (`loaded`), which keeps it and draws the board. The answer comes in through the presenter's `deliver`
 * (rule 19), the newest winning (rule 6); the signature of the last load requested, and of the one at hand, keep a
 * trip that passes through from reloading (rule 17). The ticket only counts up (rule 18).
 */
import { t } from '../../../../i18n/i18n';
import { ApiError } from '../../../../domain/index';
import { loadSignatureOf } from './schedule-board';
import type { ScheduleData, ScheduleLoaded } from './schedule-data';
import type { ScheduleQuery } from './schedule-query';
import type { ScheduleScope } from './schedule.scope';

/** What the load uses from the presenter: the turn for the answer, and where the data goes. */
export interface ScheduleLoadHost {
  deliver<T>(answer: PromiseLike<T>, apply: (value: T) => unknown, fail?: (caught: unknown) => unknown): Promise<void>;
  /** The data of a load: kept and drawn. */
  loaded(data: ScheduleLoaded): void;
}

/** The schedule's load. */
export class ScheduleLoad {
  /** Request ticket: only counts up and never comes back (rule 18). */
  private pending = 0;
  /** Signature of the last requested load and of the one at hand (rule 17: passing through is not reloading). */
  private requested = '';
  private loadedFor = '';

  constructor(
    private readonly host: ScheduleLoadHost,
    private readonly scope: ScheduleScope,
    private readonly api: ScheduleData,
  ) {}

  /** Loads `query`, unless it is the load requested last. */
  ensure(query: ScheduleQuery): void {
    if (this.signatureOf(query) === this.requested) return;
    this.start(query);
  }

  /** Starts a load; the response takes its turn through `deliver` (rule 19). Never awaited. */
  start(query: ScheduleQuery): void {
    if (!query.unitId) return;
    const token = ++this.pending;
    this.requested = this.signatureOf(query);
    this.scope.loading = true;
    void this.host.deliver(
      this.api.load(query, this.scope.today),
      (loaded) => {
        if (token !== this.pending) return; // lost the race: stays quiet (rule 6)
        this.loadedFor = this.signatureOf(query);
        this.scope.loading = false;
        this.scope.failure = '';
        this.host.loaded(loaded);
      },
      (caught) => {
        if (token !== this.pending) return;
        this.requested = this.loadedFor;
        this.scope.loading = false;
        this.scope.failure = caught instanceof ApiError ? caught.message : t('schedule.loadFailed');
      },
    );
  }

  private signatureOf(query: ScheduleQuery): string {
    return loadSignatureOf(query, this.scope.today);
  }
}
