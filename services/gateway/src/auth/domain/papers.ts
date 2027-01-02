import type { Me } from '@app/protocol';

/** One of our own papers in the version that counts now. */
export type Paper = Me['mustAgree'][number];
export type Agreed = Pick<Paper, 'document' | 'version'>;

const isSame = (a: Agreed, b: Agreed): boolean => a.document === b.document && a.version === b.version;

/** The papers that still wait for a yes. */
export const stillDue = (papers: readonly Paper[], agreed: readonly Agreed[]): readonly Paper[] =>
  papers.filter((paper) => !agreed.some((one) => isSame(one, paper)));

/** Only a yes to a paper that counts now is one. Old versions and made-up ones are left out. */
export const thatCount = (papers: readonly Paper[], agreed: readonly Agreed[]): readonly Agreed[] =>
  papers
    .filter((paper) => agreed.some((one) => isSame(one, paper)))
    .map(({ document, version }) => ({ document, version }));
