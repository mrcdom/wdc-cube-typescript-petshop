/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * A moment's text (`YYYY-MM-DDTHH:MM`, as the sales' `at` and the visits' `start`) as a number the index compares:
 * the minutes since 1970-01-01T00:00 (no time zone: the text's own clock). SQL compares the texts; the index compares
 * these numbers, with the same answers: a criterion's value of a day alone (`YYYY-MM-DD`) sorts, as a text, after
 * every moment of the day before and before every moment of its own day, so it becomes the half minute before its
 * day's first (`>= '2026-12-04'`, `> '2026-12-04'`: from its first minute; `< '2026-12-04'`, `<= '2026-12-04'`: up
 * to the day before; `= '2026-12-04'`: none). A range over a keyword is the text's on Elasticsearch, but Orama
 * compares only numbers and dates.
 */

/** The minutes of a moment's text (`YYYY-MM-DDTHH:MM`; a day alone, its first minute). */
export function minuteOf(text: string): number {
  const day = Date.UTC(Number(text.slice(0, 4)), Number(text.slice(5, 7)) - 1, Number(text.slice(8, 10)));
  const time = text.length > 10 ? Number(text.slice(11, 13)) * 60 + Number(text.slice(14, 16)) : 0;
  return day / 60_000 + time;
}

/** A criterion's value over a moment's text, as the number its document holds (see the file's comment). */
export function minuteOfCriterion(text: string): number {
  return text.length <= 10 ? minuteOf(text) - 0.5 : minuteOf(text);
}
