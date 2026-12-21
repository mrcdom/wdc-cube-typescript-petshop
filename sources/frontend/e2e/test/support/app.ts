/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The pet shop as a user drives it: open the build, sign in, go to a section; and the demo API's state, read as the
 * page reads the API (the service worker, or the router in the page).
 */
import { expect, type Locator, type Page } from '@playwright/test';
import { dataRows } from './grid';
import type { Texts } from './texts';

/** Which self-contained build a test opens. */
export type Build = 'served' | 'disk';

/** The menu's sections (`sections.<key>` in the catalogs). */
export type Section =
  | 'dashboard'
  | 'schedule'
  | 'customers'
  | 'pets'
  | 'pos'
  | 'sales'
  | 'cash'
  | 'services'
  | 'products'
  | 'stock'
  | 'suppliers'
  | 'campaigns'
  | 'reports'
  | 'breeds'
  | 'settings';

/** The search side, as `GET /api/_demo/state` reports it. */
export interface SearchState {
  engine: string;
  state: string;
  indexes: { index: string; documents: number }[];
}

/** What `GET /api/_demo/state` answers (the part the tests read). */
export interface DemoState {
  counts: Record<string, number>;
  search: SearchState | null;
}

export class App {
  constructor(
    readonly page: Page,
    readonly build: Build,
    readonly texts: Texts,
    private readonly url: string,
  ) {}

  /** The page's main region (the sign-in, or the section's body). */
  get main(): Locator {
    return this.page.getByRole('main');
  }

  /** The section's title. */
  get title(): Locator {
    return this.main.getByRole('heading', { level: 1 });
  }

  /** The line below the title (the lists' totals). */
  get subtitle(): Locator {
    return this.title.locator('xpath=following-sibling::p[1]');
  }

  /** The list's total, from the line below the title, once it is written (while loading, it says so). */
  async total(): Promise<number> {
    let total = NaN;
    await expect(async () => {
      const text = (await this.subtitle.innerText()).split('·')[0]!;
      expect(text).toMatch(/\d/);
      total = this.texts.parseNumber(text);
    }).toPass();
    return total;
  }

  /** Opens the build, at the sign-in. */
  async open(): Promise<void> {
    await this.page.goto(this.url);
    await expect(this.page.getByRole('button', { name: this.texts.t('account.signIn') })).toBeVisible();
  }

  /** Opens the build and signs in; waits for the shell and its first section (the dashboard). */
  async signIn(login = 'ana', password = 'petshop'): Promise<void> {
    await this.open();
    const { t } = this.texts;
    await this.page.getByRole('textbox', { name: t('account.user') }).fill(login);
    await this.page.getByRole('textbox', { name: t('account.password') }).fill(password);
    await this.page.getByRole('button', { name: t('account.signIn') }).click();
    await expect(this.page.getByRole('navigation', { name: t('shell.sections') })).toBeVisible();
    await expect(this.title).toHaveText(t('dashboard.title'));
  }

  /** Goes to a section through the menu and waits for its title. */
  async section(section: Section, title: string | RegExp = this.texts.t(`sections.${section}`)): Promise<void> {
    const { t } = this.texts;
    await this.page
      .getByRole('navigation', { name: t('shell.sections') })
      .getByRole('link', { name: t(`sections.${section}`), exact: true })
      .click();
    await expect(this.title).toHaveText(title);
  }

  /** The cash register screen's status line (`cash.status.<key>`). */
  cashStatus(key: 'open' | 'closed' | 'notOpenToday' | 'noneThisDay'): Locator {
    return this.main.getByText(this.texts.t(`cash.status.${key}`), { exact: true });
  }

  /**
   * On the cash register screen, the day's register as the demo has it, once it is shown: not opened yet (a day the
   * store does not open, or a day after the build's, where the demo's data ends) or already open (on the days the store
   * opens, the demo's day has its register opened in the morning). The tests take either: they run on any day.
   */
  async todaysRegister(): Promise<'notOpenToday' | 'open'> {
    // read once the day is loaded: until then the screen says "not opened yet" (the history comes in the same answer,
    // and the last 30 days always have registers)
    const history = this.main.getByRole('table', { name: this.texts.t('cash.last30') });
    await expect(dataRows(history).first()).toBeVisible();
    await expect(this.main.locator('[aria-busy="true"]')).toHaveCount(0);
    await expect(this.cashStatus('open').or(this.cashStatus('notOpenToday'))).toBeVisible();
    return (await this.cashStatus('open').isVisible()) ? 'open' : 'notOpenToday';
  }

  /** Goes to the cash register and opens the day's register, unless the demo's day already has it open. */
  async openTodaysRegister(): Promise<void> {
    await this.section('cash');
    if ((await this.todaysRegister()) === 'notOpenToday') {
      await this.main.getByRole('button', { name: this.texts.t('cash.openRegister') }).click();
    }
    await expect(this.cashStatus('open')).toBeVisible();
  }

  /** The demo API's state. */
  async demoState(): Promise<DemoState> {
    // relative to the page: the served build's service worker and the disk build's router both answer `api/...`
    return this.page.evaluate(async () => {
      const response = await fetch('api/_demo/state');
      if (!response.ok) throw new Error(`GET api/_demo/state: ${response.status}`);
      return (await response.json()) as DemoState;
    });
  }

  /** Waits for the search index built in the background at each start of the API. */
  async searchReady(): Promise<SearchState> {
    await expect.poll(async () => (await this.demoState()).search?.state, { timeout: 30_000 }).toBe('ready');
    return (await this.demoState()).search!;
  }
}
