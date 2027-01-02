/** An event with its number in the actor's list. */
type Numbered = { readonly seq: number };
/** How far this client has come in that list. What arrived too early is held until what's before it is there. */
export type Place<E extends Numbered> = { readonly last: number; readonly held: readonly E[] };
type Step<E extends Numbered> = {
  readonly place: Place<E> /** What may be told now, in order. */;
  readonly give: readonly E[];
};

/** One more event. One that was there already is passed over, and one that comes too early is held. */
export const take = <E extends Numbered>({ last, held }: Place<E>, event: E): Step<E> => {
  if (event.seq <= last || held.some(({ seq }) => seq === event.seq)) return { place: { last, held }, give: [] };
  const waiting = [...held, event].sort((a, b) => a.seq - b.seq);
  const gap = waiting.findIndex(({ seq }, index) => seq !== last + 1 + index);
  const count = gap === -1 ? waiting.length : gap;
  return { place: { last: last + count, held: waiting.slice(count) }, give: waiting.slice(0, count) };
};

/** The server has said everything up to `seq`. A number that's still missing was deleted, so nothing waits for it any more. */
export const finish = <E extends Numbered>({ last, held }: Place<E>, seq: number): Step<E> => ({
  place: { last: Math.max(last, seq, held.at(-1)?.seq ?? 0), held: [] },
  give: held,
});
