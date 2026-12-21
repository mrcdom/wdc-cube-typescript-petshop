/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The test history with the entries a browser keeps: what Back reaches. `TestHistoryManager` (wdc-cube-test) records
 * every address published, but not whether it was pushed or written over the entry on screen
 * (`updateHistory({ replace: true })`), which is what decides where Back lands. This one keeps the entries as the
 * page's history manager does: a new state is pushed; a requested replace, or the update of a turn no gesture started
 * (`background`: the apply of a `deliver`), writes over the current entry while the pathname stays the same; the same
 * state publishes nothing. The page folds a background update into an ordinary one published in the same 16 ms window,
 * which keeps its entry; here every update is published at once, so there is no such window to consider. In plain text, as `token` is (the codec only changes the
 * form). `back()` moves to the previous entry and tells the application, as the browser's Back does.
 */
import type { Application, HistoryUpdateOptions, Place } from 'wdc-cube';
import { TestHistoryManager } from 'wdc-cube-test';

/** The pathname of a token (`/store/products/detail?pda=50` → `/store/products/detail`). */
function pathOf(token: string): string {
  const cut = token.indexOf('?');
  return cut < 0 ? token : token.slice(0, cut);
}

export class BrowserHistory extends TestHistoryManager {
  /** The entries, oldest first; those after `#index` are the ones Forward would reach. */
  #entries: string[] = [];
  #index = -1;

  /** The entries Back reaches, oldest first, ending with the one on screen. */
  get entries(): readonly string[] {
    return this.#entries.slice(0, this.#index + 1);
  }

  override update(app: Application, place: Place, options?: HistoryUpdateOptions): void {
    // the address the browser opened is the first entry (read now: the codec is installed before the start)
    if (this.#index < 0) {
      this.#entries = [this.location];
      this.#index = 0;
    }
    const token = app.newFlipIntent(place).toString();
    const current = this.#entries[this.#index]!;
    if (token !== current) {
      if ((options?.replace || options?.background) && pathOf(token) === pathOf(current)) {
        this.#entries[this.#index] = token;
      } else {
        this.#entries.splice(this.#index + 1, this.#entries.length, token);
        this.#index++;
      }
    }
    super.update(app, place);
  }

  /** The browser's Back: the previous entry, and the application told. */
  back(): void {
    if (this.#index <= 0) throw new Error('There is no entry to go back to');
    this.#index--;
    this.navigate(this.#entries[this.#index]!);
  }
}
