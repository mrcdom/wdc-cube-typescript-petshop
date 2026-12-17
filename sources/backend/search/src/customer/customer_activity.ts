/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */

/**
 * A day the customer was active, an element of the document's nested `activity`: the day (`dates.dayNumber`) of a
 * non-cancelled visit of one of their pets or of a paid sale to them, each day once. The situation on a reference day
 * looks for one within the last `INACTIVE_AFTER_DAYS` days up to it: a day after it (a visit scheduled ahead) does not
 * count, as SQL's `situationExpr` reads only the activity up to the day.
 */
export interface CustomerActivity {
  day?: number;
}
