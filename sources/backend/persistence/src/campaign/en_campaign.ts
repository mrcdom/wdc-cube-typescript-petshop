/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Sequence, Table } from 'wdc-persistence-sql';

/** The `campaigns` table. */
export class EnCampaign extends Table {
  static readonly EN_CAMPAIGN = new EnCampaign();

  constructor(alias?: string) {
    super('campaigns', alias);
  }

  readonly ID = this.column<number>('id', { primaryKey: true });
  readonly TITLE = this.column<string>('title');
  readonly TITLE_PT = this.column<string | null>('title_pt');
  readonly TITLE_IT = this.column<string | null>('title_it');
  readonly HTML = this.column<string>('html');
  readonly HTML_PT = this.column<string | null>('html_pt');
  readonly HTML_IT = this.column<string | null>('html_it');
  readonly BANNER_ID = this.column<number | null>('banner_id');
  readonly AUDIENCE_FILTER = this.column<string>('audience_filter');
  readonly STATUS = this.column<string>('status');
}

/** The table, without alias (writes). */
export const EN_CAMPAIGN = EnCampaign.EN_CAMPAIGN;

/** The key's sequence. */
export const SQ_CAMPAIGN = new Sequence('campaigns_id_seq');
