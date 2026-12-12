import { LogRating, PositiveLog } from '../../core/models';
import { localDayKey } from '../dates';

export interface LogDay {
  /** Local date, YYYY-MM-DD. */
  date: string;
  texts: string[];
  /** A re-rating made that day (the last one, if several); the start rating is not shown here. */
  rating: LogRating | null;
}

/** What was written and re-rated, one block per day, newest day first. */
export function logDays(l: PositiveLog): LogDay[] {
  const days = new Map<string, LogDay>();
  const day = (date: string) => {
    let d = days.get(date);
    if (!d) days.set(date, (d = { date, texts: [], rating: null }));
    return d;
  };
  for (const e of l.entries) day(e.date).texts.push(e.text);
  for (const r of l.ratings.slice(1)) day(localDayKey(new Date(r.at))).rating = r;
  return [...days.values()].sort((a, b) => b.date.localeCompare(a.date));
}

/** First and latest rating, for "oud 90% → 80%, nieuw 10% → 30%". */
export function ratingSpan(l: PositiveLog): { first: LogRating; last: LogRating } {
  return { first: l.ratings[0], last: l.ratings.at(-1)! };
}
