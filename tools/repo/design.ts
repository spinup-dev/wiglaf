// What F05 promises: every color, size, corner, letter, icon, time and name comes from one place. Each check gets paths with their texts,
// and gives one line for each faulty line of code: "path:line what's wrong".
import { command, files, read, readJson } from './run.ts';

export type Files = Record<string, string>;
type Rule = [pattern: RegExp, says: string];

/** The same text with its comments blanked out, so the numbers of the lines stay. A // in an address isn't a comment. */
const withoutComments = (path: string, text: string): string => {
  const blank = (found: string) => found.replace(/[^\n]/g, ' ');
  const blocks = text.replace(/\/\*[\s\S]*?\*\//g, blank);
  if (/\.(css|html|json)$/.test(path)) return blocks;
  if (/\.(ya?ml|toml|example)$/.test(path)) return blocks.replace(/(^|\s)#[^\n]*/g, blank);
  if (path.endsWith('.sql')) return blocks.replace(/--[^\n]*/g, blank);
  return blocks.replace(
    /(^|[^:\w"'`/])\/\/[^\n]*/g,
    (found, before: string) => before + blank(found.slice(before.length)),
  );
};
const look = (all: Files, isOurs: (path: string) => boolean, rulesFor: (path: string) => Rule[]): string[] =>
  Object.entries(all)
    .filter(([path]) => isOurs(path) && !/\.test\.tsx?$/.test(path))
    .flatMap(([path, text]) => {
      const rules = rulesFor(path);
      return withoutComments(path, text)
        .split('\n')
        .flatMap((line, i) => {
          const broken = rules.find(([pattern]) => pattern.test(line));
          return broken ? [`${path}:${i + 1} has ${broken[1]}`] : [];
        });
    });

const MADE_HERE = /^packages\/(tokens|brand)\//;
const IS_CODE = /\.(tsx?|css)$/;
/** Where something is drawn: the web and phone folders of blocks, the apps and the two kits. */
const DRAWS = /^(apps\/|packages\/(ui-web|ui-mobile|block-kit|parts)\/|packages\/.+\/(web|mobile)\/)/;

// ---- MOV-1
const TIME = String.raw`(?<![\w.-])(?!0m?s\b)(?:\d+\.?\d*|\.\d+)m?s\b`;
const IN_CSS: Rule[] = [
  [
    new RegExp(String.raw`(?:transition|animation)[\w-]*\s*:.*${TIME}`),
    'a time of its own. Use var(--time-page) or a class such as time-page',
  ],
  [
    /(?:transition|animation)[\w-]*\s*:.*(?:cubic-bezier\(|\bease(?:-in|-out|-in-out)?\b(?!\))(?<!var\(--ease)|\blinear\b|steps\()/,
    'a curve of its own. Use var(--ease-arrive)',
  ],
];
const IN_CLASSES: Rule[] = [
  [
    /(?<=["'`\s:])-?(?:duration|delay)-(?:\d|\[)/,
    'a time as a class of its own. Use time-page, or the delay of transition()',
  ],
  [
    /(?<=["'`\s:])ease-(?:in|out|in-out|linear|initial|\[[^\]]*\])(?=["'`\s])/,
    'a curve of its own. Use ease-arrive, ease-leave, ease-move or ease-press',
  ],
  [/\banimate-(?:\[|spin|ping|pulse|bounce)/, "one of Tailwind's own animations"],
];
const NUMBER = String.raw`-?(?:\d*[1-9]\d*\.?\d*|\d*\.\d*[1-9]\d*)`;
const IN_CODE: Rule[] = [
  [
    new RegExp(String.raw`\b(?:duration|delay|repeatDelay|staggerChildren|delayChildren)\s*:\s*${NUMBER}\b(?!\s*[/*])`),
    'a time of its own. Use transition() of @app/tokens',
  ],
  [/(?:transition|animation)(?:Duration|Delay)?\s*:\s*['"`][^'"`]*\d/, 'a time of its own in a style'],
  [/\bease\s*:\s*(?:\[|['"`])/, 'a curve of its own. Use transition() of @app/tokens'],
  [/type\s*:\s*['"`](?:spring|inertia)|\bwith(?:Spring|Decay)\(/, 'a spring, which is a curve too'],
  [new RegExp(String.raw`\.animate\(.*,\s*${NUMBER}\s*\)`), 'a time of its own'],
  [new RegExp(String.raw`\bwithDelay\(\s*${NUMBER}\b`), 'a delay of its own'],
  [/\bEasing\.(?!bezier\(\.\.\.)\w+/, 'a curve of its own. Use Easing.bezier(...curves.arrive)'],
  [new RegExp(String.raw`\.(?:duration|delay)\(\s*${NUMBER}\b`), 'a time of its own'],
];
export const movementFaults = (all: Files): string[] =>
  look(
    all,
    (path) => IS_CODE.test(path) && DRAWS.test(path) && !MADE_HERE.test(path),
    (path) => (path.endsWith('.css') ? IN_CSS : [...IN_CLASSES, ...IN_CODE]),
  );

// ---- VIS-2
const COLORS: Rule[] = [
  [
    /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b(?<!href=["'`]#\w{3,8})/i,
    'a color of its own. Use a name from tokens.css',
  ],
  [/\b(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb)\(/, 'a color of its own. Use a name from tokens.css'],
];
const SIZE = String.raw`(?:height|width|(?:min|max)(?:Height|Width)|top|left|right|bottom|start|end|inset\w*|gap|rowGap|columnGap|padding\w*|margin\w*|fontSize|lineHeight|letterSpacing|border(?:\w*Radius|\w*Width)?|size)`;
const IN_STYLES: Rule[] = [
  [/-\[(?:\d*\.)?\d+(?:px|rem|em)?\]|-\[#/, 'a size in brackets. Numbers in a class are px already: h-36'],
  [new RegExp(String.raw`\b${SIZE}\s*:\s*-?(?:[2-9]|\d{2,}|\d*\.\d+)\b(?!%)`), 'a size of its own in a style'],
  [/:\s*['"`][^'"`]*(?<![\w.#])(?:[2-9]|\d{2,}|\d*\.\d+)(?:px|rem|em)\b/, 'a size of its own in a style'],
  [/fontFamily\s*:\s*['"`]|\bfont-\[/, 'a font of its own. Use font-sans or font-mono'],
];
const IN_SHEETS: Rule[] = [
  [/:[^;]*(?<![\w.-])(?:[2-9]|\d{2,}|\d*\.\d+)(?:px|rem|em)\b/, 'a size of its own'],
  [/font-family\s*:(?!\s*(?:var\(|inherit))/, 'a font of its own. Use var(--font-sans)'],
];
export const styleFaults = (all: Files): string[] =>
  look(
    all,
    (path) => IS_CODE.test(path) && DRAWS.test(path) && !MADE_HERE.test(path) && !path.endsWith('.config.ts'),
    (path) => [...COLORS, ...(path.endsWith('.css') ? IN_SHEETS : IN_STYLES)],
  );

// ---- VIS-9
const ICON_SETS =
  /(?:from|import)\s*\(?\s*['"`](?:@mingcute\/|lucide|react-icons|@heroicons\/|@tabler\/icons|@phosphor-icons\/|phosphor-|@expo\/vector-icons|react-native-vector-icons|@iconify|@radix-ui\/react-icons|@fortawesome\/|@mui\/icons)/;
export const iconFaults = (all: Files): string[] => {
  const { meaning } = readJson<{ meaning: Record<string, string> }>('design/icons.json');
  const ours = new Set(Object.keys(meaning));
  const names = [...new Set(Object.values(meaning))].filter((name) => !ours.has(name));
  const rules: Rule[] = [
    [ICON_SETS, 'icons from a package. Use <Icon name="house" />, by what it means'],
    [
      new RegExp(`['"\`](?:${names.join('|')})['"\`]`),
      "MingCute's own name of an icon. Use what it means, from design/icons.json",
    ],
  ];
  return look(
    all,
    (path) => /\.tsx?$/.test(path) && !MADE_HERE.test(path),
    () => rules,
  );
};

// ---- STK-4
const NAME_MAY_STAND =
  /^(packages\/(brand|tokens)\/|design\/|apps\/landing\/|deploy\/\.env\.example$)|\.md$|(^|\/)generated/;
/** Read, not imported: a check uses no package of ours. */
const ourName = (): string => /name: '(\w+)'/.exec(read('packages/brand/domain/name.ts'))?.[1] ?? 'no name';
export const brandFaults = (all: Files): string[] =>
  look(
    all,
    (path) => !NAME_MAY_STAND.test(path),
    () => [
      [new RegExp(ourName(), 'i'), 'the name of the product. Use brand of @app/brand'],
      [/#(?:[0-9a-f]{8}|[0-9a-f]{6})\b/i, 'a color. Use @app/tokens'],
    ],
  );

const PLACES = /^(apps|services|packages|products|crates|contracts)\/.+\.(tsx?|css|html|json|rs|sql)$/;
export const designFaults = (): string[] => {
  const all: Files = Object.fromEntries(files(PLACES).map((path) => [path, read(path)]));
  return [...movementFaults(all), ...styleFaults(all), ...iconFaults(all), ...brandFaults(all)];
};
await command(import.meta.url, designFaults, 'Every color, size, icon, time and name comes from its one place.');
