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
