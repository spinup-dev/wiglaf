import type { Redactor } from '../../protocol/src/index.ts';
import type { PortSuite } from './clock.ts';
import { assert } from './expect.ts';

type Found = ReturnType<Redactor['clean']>['found'][number];

/** POL-4: the last digit of a real card number fits the others. An order number's rarely does. */
const isLuhn = (text: string): boolean => {
  const digits = [...text.replace(/\D/g, '')].reverse().map(Number);
  const sum = digits.reduce(
    (all, digit, i) => all + (i % 2 ? Math.floor((digit * 2) / 10) + ((digit * 2) % 10) : digit),
    0,
  );
  return digits.length >= 13 && sum % 10 === 0;
};

/** The common shapes only. The real one (K10) knows many more, and also keys in base64. */
const SHAPES: readonly { kind: Found['kind']; shape: RegExp; isReal?: (text: string) => boolean }[] = [
  {
    kind: 'key',
    shape:
      /\b(?:sk-[\w-]{20,}|gh[opsu]_\w{20,}|github_pat_\w{20,}|xox[abprs]-[\w-]{10,}|AKIA[A-Z0-9]{16}|AIza[\w-]{30,})/g,
  },
  { kind: 'key', shape: /\beyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]{10,}/g },
  { kind: 'card', shape: /\b\d(?:[ -]?\d){12,18}\b/g, isReal: isLuhn },
  {
    kind: 'government',
    shape: /(?<![\d][ -]?|\w)(?:\d{4} \d{4} \d{4}|\d{3}-\d{2}-\d{4}|[A-Z]{5}\d{4}[A-Z])(?![ -]?\d|\w)/g,
  },
];

const clean: Redactor['clean'] = (text) => {
  const hits = SHAPES.flatMap(({ kind, shape, isReal = () => true }) =>
    [...text.matchAll(shape)]
      .filter(([hit]) => isReal(hit))
      .map(({ index, 0: hit }): Found => ({ kind, at: [index, index + hit.length] })),
  ).sort((a, b) => a.at[0] - b.at[0]);
  const found = hits.filter(({ at }, i) => hits.slice(0, i).every((before) => before.at[1] <= at[0]));
  let end = 0;
  const kept = found.map(({ kind, at }) => {
    const piece = `${text.slice(end, at[0])}[${kind}]`;
    end = at[1];
    return piece;
  });
  return { text: kept.join('') + text.slice(end), found };
};

/** What could still be the start of something: the last word, and digits in groups. It waits for the next piece. */
const OPEN_END = /(?:\d[\d -]*)?\S*$/;

/** `at` are places in the text that was given. In its place stands the kind, such as "[key]". */
export const fakeRedactor = (): Redactor => ({
  clean,
  stream: () => {
    let rest = '';
    return new TransformStream<string, string>({
      transform: (piece, out) => {
        const all = rest + piece;
        const cut = all.search(OPEN_END);
        rest = all.slice(cut);
        if (cut > 0) out.enqueue(clean(all.slice(0, cut)).text);
      },
      flush: (out) => {
        if (rest) out.enqueue(clean(rest).text);
      },
    });
  },
});

const KEY = `sk-or-v1-${'a1b2'.repeat(16)}`;

export const redactorSuite: PortSuite<Redactor> = async (make) => {
  const redactor = await make();
  assert(redactor.clean('hello').text === 'hello', 'Redactor.clean must leave plain words alone');
  const text = `The key is ${KEY}.`;
  const cleaned = redactor.clean(text);
  assert(!cleaned.text.includes(KEY), 'Redactor.clean must remove a key');
  const [hit] = cleaned.found;
  assert(hit?.kind === 'key' && text.slice(...hit.at) === KEY, 'Redactor.clean must say where the key was');
  const source = new ReadableStream<string>({
    start: (out) => {
      for (const piece of ['The key is ', KEY.slice(0, 20), KEY.slice(20), '. Bye']) out.enqueue(piece);
      out.close();
    },
  });
  const pieces: string[] = [];
  for await (const piece of source.pipeThrough(redactor.stream())) pieces.push(piece);
  const all = pieces.join('');
  assert(!all.includes(KEY.slice(20)), 'Redactor.stream must remove a key that comes in two pieces');
  assert(all.startsWith('The key is ') && all.endsWith('Bye'), 'Redactor.stream must keep the words around it');
};
