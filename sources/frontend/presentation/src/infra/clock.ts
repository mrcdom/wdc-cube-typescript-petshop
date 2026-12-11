/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The application clock: the single source of "now" and "today". The day is the LOCAL one, the same as the API's (which
 * runs in the service worker, in the same browser). The tests swap the source with `use()`.
 *
 * The day turnover is not observed here: whoever notices it is the application presenter
 * (`RootPresenter.checkDay`), called by the renderer when the person comes back or acts. That way each application
 * has its own subscribers, and the clock remains a pure function of time.
 */
import { localIsoDate, localIsoMinute } from '../domain/format';

const SYSTEM = (): Date => new Date();

/** Application clock. */
export class Clock {
  /** The instance used by the presentation (the tests swap the source). */
  static readonly INSTANCE = new Clock();

  #source: () => Date = SYSTEM;

  /** Now. */
  now(): Date {
    return this.#source();
  }

  /** Today (`YYYY-MM-DD`, local day). */
  today(): string {
    return localIsoDate(this.now());
  }

  /** Now, in the format of the API's dates and times (`YYYY-MM-DDTHH:MM`, local). */
  minute(): string {
    return localIsoMinute(this.now());
  }

  /** Swaps the time source (tests); without an argument, goes back to the system clock. */
  use(source?: () => Date): void {
    this.#source = source ?? SYSTEM;
  }
}
