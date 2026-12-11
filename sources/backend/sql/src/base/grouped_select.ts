/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * An aggregate statement: a `Select` (the grouped values and the sums, the tables, the conditions) followed by its
 * `GROUP BY` and `ORDER BY`. The framework's `Select` has no `GROUP BY` (see docs/plan-repositories.md, the framework
 * gaps); the clauses name the select list's positions (`GROUP BY 1, 2`), the fields already rendered there.
 */
import { Statement, type RenderContext, type Select } from 'wdc-framework-sql';

export class GroupedSelect extends Statement {
  /**
   * @param select the select list, tables and conditions (without an order)
   * @param groupBy the positions of the select list to group by (from 1)
   * @param orderBy the order, as positions with an optional direction (`'1'`, `'3 DESC'`)
   */
  constructor(
    readonly select: Select,
    readonly groupBy: readonly number[],
    readonly orderBy: readonly string[],
  ) {
    super();
  }

  render(ctx: RenderContext): string {
    const order = this.orderBy.length ? ` ORDER BY ${this.orderBy.join(', ')}` : '';
    return `${this.select.render(ctx)} GROUP BY ${this.groupBy.join(', ')}${order}`;
  }
}
