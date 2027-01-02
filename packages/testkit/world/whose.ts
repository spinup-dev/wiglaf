// The one rule of who sees what. A maker says whose each thing is, and nothing of a world goes out but through lookAs().
import { RIGHTS, type Right, type Role } from '../../protocol/src/index.ts';
import type { Story } from './story.ts';

/** Whose a thing is: everyone's who works at Lantern, those with a right, or a few people by their first names. The last
 *  two are outside: whoever holds the invitation, and someone who comes for the first time and has a workspace of their own. */
export type Whose = 'team' | { right: Right } | readonly string[] | 'invited' | 'newcomer';
/** A thing may be there more than once, and then the first one that the person may see is theirs. */
export type Owned<T> = { whose: Whose; it: T };
export const own = <T>(whose: Whose, things: readonly T[]): Owned<T>[] => things.map((it) => ({ whose, it }));

export const MEERA: Whose = ['Meera'];

export type Viewer = { name: string | null; place: Role | 'invited' | 'newcomer' };
const firstName = (name: string): string | undefined => name.split(' ')[0];

/** 'Dev Shah' and 'Dev' are the same person. Nobody signed in may still hold an invitation, as on the page Invited. */
export const viewerOf = ({ people }: Story, as: string | null): Viewer => {
  if (as === null) return { name: null, place: 'invited' };
  const person = people.find(({ name }) => name === as || firstName(name) === as);
  if (!person) return { name: as, place: 'newcomer' };
  return { name: firstName(person.name) ?? as, place: person.state === 'invited' ? 'invited' : person.role };
};

const maySee = ({ name, place }: Viewer, whose: Whose): boolean => {
  if (whose === 'invited' || whose === 'newcomer') return place === whose;
  if (place === 'invited' || place === 'newcomer') return false;
  if (whose === 'team') return true;
  return 'right' in whose ? RIGHTS[whose.right][place] === 'yes' : name !== null && whose.includes(name);
};

const idsOf = (it: object): string[] =>
  ['id', 'ref', 'handId'].flatMap((key) => {
    const id: unknown = Reflect.get(it, key);
    return typeof id === 'string' ? id : [];
  });

/** Two things with one name that the same people see are a mistake, and would quietly hide each other. */
const firstOfEach = <T extends object>(rows: readonly Owned<T>[]): T[] => {
  const before = new Map<string, string>();
  return rows.flatMap(({ whose, it }) => {
    const [id] = idsOf(it);
    if (id === undefined) return [it];
    const same = before.get(id);
    if (same === JSON.stringify(whose)) throw new Error(`Two things in the world are called ${id}`);
    if (same === undefined) before.set(id, JSON.stringify(whose));
    return same === undefined ? [it] : [];
  });
};

/** Takes out the id of anything that isn't shown, wherever it stands: in a helper, a channel, a run. */
const withoutIds = (value: unknown, hidden: ReadonlySet<string>): unknown => {
  const isHidden = (one: unknown): boolean => typeof one === 'string' && hidden.has(one);
  if (Array.isArray(value)) return value.filter((one) => !isHidden(one)).map((one) => withoutIds(one, hidden));
  if (typeof value !== 'object' || value === null) return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([, one]) => !isHidden(one))
      .map(([key, one]) => [key, withoutIds(one, hidden)]),
  );
};

type Everything = Readonly<Record<string, readonly Owned<object>[]>>;
type Shown<W extends Everything> = { [L in keyof W]: W[L] extends readonly Owned<infer T>[] ? T[] : never };

/** Everything there is, as one person sees it. */
export const lookAs = <W extends Everything>(viewer: Viewer, everything: W): Shown<W> => {
  const shown = Object.fromEntries(
    Object.entries(everything).map(([list, rows]) => [
      list,
      firstOfEach(rows.filter(({ whose }) => maySee(viewer, whose))),
    ]),
  );
  const ids = new Set(Object.values(shown).flat().flatMap(idsOf));
  const all = Object.values(everything).flatMap((rows) => rows.flatMap(({ it }) => idsOf(it)));
  return withoutIds(shown, new Set(all.filter((id) => !ids.has(id)))) as Shown<W>;
};
