/** What deleting a 5G record takes with it, and what stays. */
export interface DeleteCounts {
  /** Deleted with the record. */
  challenges: number;
  arrows: number;
  /** Kept, only the link to the record goes. */
  experiments: number;
  circles: number;
  /** Positive data logs made from its arrows (optional for older callers). */
  logs?: number;
}

type Translate = (key: string, params?: Record<string, unknown>) => string;

const P = 'fiveG.detail.';

/**
 * The confirm text for deleting a record. It names exactly what goes along (and what stays),
 * and only mentions those when there are any, so a plain record gets the plain question.
 */
export function deleteMessage(n: DeleteCounts, t: Translate): string {
  const count = (kind: string, c: number) =>
    t(`${P}count.${kind}${c === 1 ? 'One' : 'Many'}`, { count: c });
  const join = (parts: string[]) => parts.join(` ${t(P + 'and')} `);
  const gone = [
    ...(n.challenges ? [count('challenge', n.challenges)] : []),
    ...(n.arrows ? [count('arrow', n.arrows)] : []),
  ];
  const kept = [
    ...(n.experiments ? [count('experiment', n.experiments)] : []),
    ...(n.circles ? [count('circle', n.circles)] : []),
    ...(n.logs ? [count('log', n.logs)] : []),
  ];
  const ask = gone.length
    ? t(P + 'confirmDeleteWith', { list: join(gone) })
    : t(P + 'confirmDelete');
  if (!kept.length) return ask;
  const one = n.experiments + n.circles + (n.logs ?? 0) === 1;
  return `${ask} ${t(P + (one ? 'confirmKeepsOne' : 'confirmKeeps'), { list: join(kept) })}`;
}
