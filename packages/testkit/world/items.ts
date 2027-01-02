import type { CardModel, Ref } from '../../protocol/src/index.ts';

const slug = (name: string): string =>
  name
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** item://<block>/<type>/<id>. A name gives the same address each time. */
export const refOf = (kind: `${string}/${string}`, name: string): Ref => `item://${kind}/${slug(name)}` as Ref;

export const cardOf = (ref: Ref, title: string, ...lines: readonly (string | undefined)[]): CardModel => ({
  ref,
  title,
  lines: lines.filter((line): line is string => Boolean(line)),
  buttons: [],
});

/** Puts a wrong address in the open at once, in place of a card that quietly draws something else. */
export const byRef = (cards: readonly CardModel[]): Record<Ref, CardModel> => {
  const items: Record<Ref, CardModel> = {};
  for (const card of cards) {
    if (items[card.ref]) throw new Error(`Two things in the world have the address ${card.ref}`);
    items[card.ref] = card;
  }
  return items;
};
