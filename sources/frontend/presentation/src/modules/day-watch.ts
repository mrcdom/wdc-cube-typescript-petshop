/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The day turnover: keeps the last day seen and notifies the subscribers when it changes. The
 * {@link RootPresenter} has one and offers it to the screens (`watchDay`, `checkDay`). It is neither navigation
 * nor screen state: it stays outside the journal, as it was in the root.
 */

/** Subscriptions to the day turnover. */
export class DayWatch {
  /** Whoever wants to know about the day turnover (the screens that show "today"). */
  private readonly watchers = new Set<(today: string) => void>();

  /** `day`: the day the application is in at startup. */
  constructor(private day: string) {}

  /** Subscribes; returns the cancellation. */
  watch(listener: (today: string) => void): () => void {
    this.watchers.add(listener);
    return () => this.watchers.delete(listener);
  }

  /** Checks `today` against the last day seen and, if it turned over, notifies the subscribers. */
  check(today: string): void {
    if (today === this.day) return;
    this.day = today;
    for (const listener of [...this.watchers]) listener(today);
  }
}
