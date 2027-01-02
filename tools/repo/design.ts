// What F05 promises: every color, size, corner, letter, icon, time and name comes from one place. Each check gets paths with their texts,
// and gives one line for each faulty line of code: "path:line what's wrong". Code is read as code, by the parser of Vite, and CSS value by value.
import { type ESTree, parseSync, Visitor } from 'vite';
import { command, files, read, readJson } from './run.ts';

export type Files = Record<string, string>;
/** Where in the text, and what's wrong there. */
type Fault = [at: number, says: string];
/** Every pattern looks for all its places, so each has the sign g. */
type Rule = [pattern: RegExp, says: string];

const look = (all: Files, isOurs: (path: string) => boolean, faultsOf: (path: string, text: string) => Fault[]) =>
  Object.entries(all)
    .filter(([path]) => isOurs(path) && !/\.test\.tsx?$/.test(path))
    .flatMap(([path, text]) => {
      const lines = new Map<number, string>();
      for (const [at, says] of faultsOf(path, text)) {
        const line = text.slice(0, at).split('\n').length;
        if (!lines.has(line)) lines.set(line, says);
      }
      return [...lines].sort(([a], [b]) => a - b).map(([line, says]) => `${path}:${line} has ${says}`);
    });
const inText = (rules: Rule[], text: string, from = 0): Fault[] =>
  rules.flatMap(([pattern, says]) => [...text.matchAll(pattern)].map((m): Fault => [from + m.index, says]));

// ---- Comments. Each language that isn't TypeScript: its strings, which stay, and its comments.
const COMMENTS: [path: RegExp, pattern: RegExp][] = [
  [/\.css$/, /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\/\*[\s\S]*?\*\//g],
  [/\.rs$/, /"(?:\\[\s\S]|[^"\\])*"|'(?:\\.|[^'\\])'|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g],
  [/\.sql$/, /'[^']*'|\/\*[\s\S]*?\*\/|--[^\n]*/g],
  [/\.json$/, /"(?:\\.|[^"\\])*"|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g],
  [/\.(ya?ml|toml|example)$/, /(?<!\S)#[^\n]*/g],
  [/\.html$/, /<!--[\s\S]*?-->/g],
];
const blank = (found: string): string => found.replace(/[^\n]/g, ' ');
/** The same text with its comments blanked out, so every place stays where it is. */
const withoutComments = (path: string, text: string): string => {
  if (/\.[cm]?[jt]sx?$/.test(path))
    return parseSync(path, text).comments.reduce(
      (left, { start, end }) => left.slice(0, start) + blank(left.slice(start, end)) + left.slice(end),
      text,
    );
  const pattern = COMMENTS.find(([kind]) => kind.test(path))?.[1];
  return pattern ? text.replace(pattern, (found) => (/^["']/.test(found) ? found : blank(found))) : text;
};

// ---- CSS
type Value = { name: string; value: string; at: number };
/** Each 'name: value' of a sheet, however many lines it takes, and each @media and its like. A selector has no value. */
const valuesOf = (path: string, text: string): Value[] => {
  const sheet = withoutComments(path, text);
  return [...sheet.matchAll(/(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[^;{}"'])+/g)].flatMap(({ 0: piece, index }) => {
    const name = /^\s*(@[\w-]+|[\w-]+(?=\s*:))/.exec(piece)?.[0];
    const isSelector = sheet[index + piece.length] === '{' && !piece.trim().startsWith('@');
    return name && !isSelector ? [{ name: name.trim(), value: piece.slice(name.length), at: index + name.length }] : [];
  });
};

// ---- TypeScript
type Node = ESTree.Node;
/** What an expression may turn out to be, as far as it's written there: both ways of a condition, the parts of a sum. A name is no leaf.
 * A number beside * is one too, unless it only changes the unit or takes a share. In 'x / 1000' only x counts. */
const leavesOf = (node: Node | null, isFactor: (n: number) => boolean = () => false): Node[] => {
  const all = (...nodes: (Node | null)[]) => nodes.flatMap((one) => leavesOf(one, isFactor));
  switch (node?.type) {
    case 'Literal':
    case 'TemplateLiteral':
      return [node];
    case 'ConditionalExpression':
      return all(node.consequent, node.alternate);
    case 'LogicalExpression':
      return all(node.left, node.right);
    case 'ArrayExpression':
      return all(...node.elements);
    case 'UnaryExpression':
      return all(node.argument);
    case 'ParenthesizedExpression':
    case 'TSAsExpression':
    case 'TSSatisfiesExpression':
    case 'TSNonNullExpression':
      return all(node.expression);
    case 'BinaryExpression':
      if (node.operator === '/') return all(node.left);
      if (node.operator === '*')
        return all(node.left, node.right).filter((leaf) => !isFactor(numberOf(leaf) ?? Number.NaN));
      return /^[+-]$/.test(node.operator) ? all(node.left, node.right) : [];
    default:
      return [];
  }
};
const numberOf = (node: Node): number | undefined =>
  node.type === 'Literal' && typeof node.value === 'number' ? node.value : undefined;
const textOf = (node: Node): string | undefined => {
  if (node.type === 'TemplateLiteral') return node.quasis.map(({ value }) => value.raw).join(' ');
  return node.type === 'Literal' && typeof node.value === 'string' ? node.value : undefined;
};
const nameOf = (node: Node): string => {
  if (node.type === 'Identifier' || node.type === 'JSXIdentifier') return node.name;
  return node.type === 'MemberExpression' ? nameOf(node.property) : (textOf(node) ?? '');
};
type Visits = ConstructorParameters<typeof Visitor>[0];
/** Walks through one file. Each text in it, a class or a style, goes through 'texts'. What's between two tags is for people, and no text of this kind. */
const inCode = (texts: Rule[], visits: (add: (node: Node, says: string) => void) => Visits) => {
  return (path: string, text: string): Fault[] => {
    const found: Fault[] = [];
    new Visitor({
      ...visits((node, says) => found.push([node.start, says])),
      Literal: (node) => void found.push(...inText(texts, textOf(node) ?? '', node.start + 1)),
      TemplateElement: (node) => void found.push(...inText(texts, node.value.raw, node.start)),
    }).visit(parseSync(path, text).program);
    return found;
  };
};

const MADE_HERE = /^packages\/(tokens|brand)\//;
/** Where something is drawn: the web and phone folders of blocks, the apps and the two kits. */
const DRAWS = /^(apps\/|packages\/(ui-web|ui-mobile|block-kit|parts)\/|packages\/.+\/(web|mobile)\/).*\.(tsx?|css)$/;
const draws = (path: string): boolean => DRAWS.test(path) && !MADE_HERE.test(path);

// ---- MOV-1
const OWN_TIME = 'a time of its own. Use transition() of @app/tokens, var(--time-page) or the class time-page';
const OWN_CURVE = 'a curve of its own. Use transition() of @app/tokens, var(--ease-arrive) or the class ease-arrive';
const SPRING = 'a spring, which is a curve too. Use transition() of @app/tokens';
const NO_TIME = "no time, so it takes Reanimated's own. Use transition()";
const MOVES: Rule[] = [
  [/(?<![\w.]|\w-)(?!0m?s\b)(?:\d+\.?\d*|\.\d+)m?s\b/g, OWN_TIME],
  [/cubic-bezier\(|steps\(|(?<![\w-])(?:ease(?:-in|-out|-in-out)?|linear)(?![\w-])/g, OWN_CURVE],
];
const MOVING_CLASSES: Rule[] = [
  [/(?<=^|[\s:])(?:duration|delay)-[\d[]/g, OWN_TIME],
  [/(?<=^|[\s:])ease-(?:(?:in|out|in-out|linear|initial)(?=\s|$)|\[)/g, OWN_CURVE],
  [/(?<=^|[\s:])animate-(?:\[|spin|ping|pulse|bounce)/g, "one of Tailwind's own animations"],
];
const TIMES =
  /^(?:(?:transition|animation)?(?:duration|delay)|repeatDelay|staggerChildren|delayChildren|visualDuration)$/i;
/** A time is never a share of another one. 1000 only makes seconds of it. */
const ownTime = (node: Node | null | undefined): Node | undefined =>
  leavesOf(node ?? null, (n) => n === 1000).find((leaf) => numberOf(leaf));
const ownMove = (name: string, value: Node): string | undefined => {
  const has = (pattern: RegExp) => leavesOf(value).some((leaf) => (textOf(leaf) ?? '').search(pattern) >= 0);
  if (TIMES.test(name) && ownTime(value)) return OWN_TIME;
  if (/^(?:transition|animation|easing$)/.test(name)) return MOVES.find(([pattern]) => has(pattern))?.[1];
  if (name === 'ease' && leavesOf(value).length) return OWN_CURVE;
  const isSpring = name === 'type' ? has(/^(?:spring|inertia)$/) : /^(?:stiffness|damping|bounce)$/.test(name);
  return isSpring && leavesOf(value).length ? SPRING : undefined;
};
/** Which argument of a call is a time. With a dot: what something else has, such as FadeIn.duration(). */
const TIME_AT: Record<string, number> = { '.duration': 0, '.delay': 0, withDelay: 0, stagger: 0, '.animate': 1 };
const timingFault = (config: Node | undefined): string | undefined => {
  if (!config) return NO_TIME;
  if (config.type === 'ObjectExpression') {
    const timed = config.properties.some(
      (property) => property.type === 'Property' && nameOf(property.key) === 'duration',
    );
    return timed ? undefined : NO_TIME;
  }
  return ownTime(config) ? OWN_TIME : undefined;
};
const ownCall = ({ callee, arguments: given }: ESTree.CallExpression): string | undefined => {
  const name = nameOf(callee);
  if (/^(?:withSpring|withDecay|useSpring|springify)$/.test(name)) return SPRING;
  if (name === 'withTiming') return timingFault(given[1]);
  if (name === 'bezier' && given[0]?.type !== 'SpreadElement') return 'a curve of its own. Use ...curves.arrive';
  const at = TIME_AT[callee.type === 'MemberExpression' ? `.${name}` : name];
  return ownTime(given[at ?? given.length]) ? OWN_TIME : undefined;
};
const movesInCode = inCode(MOVING_CLASSES, (add) => ({
  Property: (node) => {
    const says = ownMove(nameOf(node.key), node.value);
    if (says) add(node, says);
  },
  CallExpression: (node) => {
    const says = ownCall(node);
    if (says) add(node, says);
  },
  MemberExpression: (node) => {
    if (nameOf(node.object) === 'Easing' && nameOf(node.property) !== 'bezier')
      add(node, 'a curve of its own. Use Easing.bezier(...curves.arrive)');
  },
}));
const movesInSheet = (path: string, text: string): Fault[] =>
  valuesOf(path, text).flatMap(({ name, value, at }) => {
    if (name === '@apply') return inText(MOVING_CLASSES, value, at);
    return /^(?:transition|animation)/.test(name) ? inText(MOVES, value, at) : [];
  });
export const movementFaults = (all: Files): string[] =>
  look(all, draws, (path, text) => (path.endsWith('.css') ? movesInSheet : movesInCode)(path, text));

// ---- VIS-2
const OWN_COLOR = 'a color of its own. Use a name from tokens.css';
const OWN_SIZE = 'a size of its own. Numbers in a class are px already: h-36, border-picked, max-side:';
const OWN_FONT = 'a font of its own. Use font-sans or font-mono';
/** What a text of code or a value of CSS can't hold. A # after a letter or a / is a place on a page, and in url(#a) the name of a drawing. */
const LOOKS: Rule[] = [
  [/(?<![\w&/]|url\()#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b/gi, OWN_COLOR],
  [/\b(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb)\(/g, OWN_COLOR],
  [/(?<![a-z\d.#]|[a-z\d]-)(?:[2-9]|\d{2,}|\d*\.\d+)(?:px|rem|em)(?![a-z\d])/gi, OWN_SIZE],
];
const LOOKING_CLASSES: Rule[] = [
  [/-\[(?:\d*\.)?\d+(?:px|rem|em)?\]/g, OWN_SIZE],
  [/(?<=^|[\s:])font-\[/g, OWN_FONT],
];
const COLORED = /color$|^(?:background|fill|stroke)$/i;
const COLOR_WORD = /^\s*(?!(?:transparent|currentcolor|none|auto|inherit|initial|unset|revert)\b)[a-z]+\s*$/;
const SIZES =
  /^(?:height|width|(?:min|max)(?:Height|Width)|top|left|right|bottom|inset\w*|gap|rowGap|columnGap|padding\w*|margin\w*|fontSize|lineHeight|letterSpacing|border(?:\w*Radius|\w*Width)?)$/;
/** Half or double a named size is still that size. 0 is nothing, and 1 a line. */
const ownSize = (value: Node): boolean =>
  leavesOf(value, (n) => n <= 2).some((leaf) => ![undefined, 0, 1].includes(numberOf(leaf)));
const ownLook = (name: string, value: Node, isInStyle: boolean): string | undefined => {
  const isSize = SIZES.test(name) || (isInStyle && /^(?:start|end)$/.test(name));
  const texts = leavesOf(value).flatMap((leaf) => textOf(leaf) ?? []);
  if (isSize && ownSize(value)) return OWN_SIZE;
  if (name === 'fontFamily' && texts.length) return OWN_FONT;
  return isInStyle && COLORED.test(name) && texts.some((text) => COLOR_WORD.test(text)) ? OWN_COLOR : undefined;
};
const looksInCode = (path: string, text: string): Fault[] => {
  const styles: Node[] = [];
  const links: Node[] = [];
  const isIn = (places: Node[], at: number) => places.some(({ start, end }) => start <= at && at < end);
  const sort = (name: string, node: Node | null) => {
    if (node && /style(?:sheet)?$/i.test(name)) styles.push(node);
    if (node && name === 'href') links.push(node);
  };
  const found = inCode([...LOOKING_CLASSES, ...LOOKS], (add) => ({
    JSXAttribute: (node) => sort(nameOf(node.name), node.value),
    CallExpression: (node) => {
      if (node.callee.type === 'MemberExpression') sort(nameOf(node.callee.object), node);
    },
    Property: (node) => {
      const name = nameOf(node.key);
      sort(name, node.value);
      const says = ownLook(name, node.value, isIn(styles, node.start));
      if (says) add(node, says);
    },
  }))(path, text);
  return found.filter(([at]) => !isIn(links, at));
};
const looksInSheet = (path: string, text: string): Fault[] =>
  valuesOf(path, text).flatMap(({ name, value, at }) => {
    if (name === '@apply') return inText([...LOOKING_CLASSES, ...LOOKS], value, at);
    const isFont = name === 'font-family' && !/^\s*:\s*(?:var\(|inherit)/.test(value);
    const isColor = COLORED.test(name) && COLOR_WORD.test(value.replace(':', ''));
    return [
      ...inText(LOOKS, value, at),
      ...(isFont ? [[at, OWN_FONT] as Fault] : []),
      ...(isColor ? [[at, OWN_COLOR] as Fault] : []),
    ];
  });
export const styleFaults = (all: Files): string[] =>
  look(
    all,
    (path) => draws(path) && !path.endsWith('.config.ts'),
    (path, text) => (path.endsWith('.css') ? looksInSheet : looksInCode)(path, text),
  );

// ---- VIS-9
const ICON_SETS =
  /(?:from|import)\s*\(?\s*['"`](?:@mingcute\/|lucide|react-icons|@heroicons\/|@tabler\/icons|@phosphor-icons\/|phosphor-|@expo\/vector-icons|react-native-vector-icons|@iconify|@radix-ui\/react-icons|@fortawesome\/|@mui\/icons)/g;
export const iconFaults = (all: Files): string[] => {
  const { meaning } = readJson<{ meaning: Record<string, string> }>('design/icons.json');
  const ours = new Set(Object.keys(meaning));
  const names = [...new Set(Object.values(meaning))].filter((name) => !ours.has(name));
  const rules: Rule[] = [
    [ICON_SETS, 'icons from a package. Use <Icon name="house" />, by what it means'],
    [
      new RegExp(`['"\`](?:${names.join('|')})['"\`]`, 'g'),
      "MingCute's own name of an icon. Use what it means, from design/icons.json",
    ],
  ];
  return look(
    all,
    (path) => /\.tsx?$/.test(path) && !MADE_HERE.test(path),
    (path, text) => inText(rules, withoutComments(path, text)),
  );
};

// ---- STK-4
const NAME_MAY_STAND =
  /^(packages\/(brand|tokens)\/|design\/|apps\/landing\/|deploy\/\.env\.example$)|\.md$|(^|\/)generated/;
/** Read, not imported: a check uses no package of ours. */
const ourName = (): string => /name: '(\w+)'/.exec(read('packages/brand/domain/name.ts'))?.[1] ?? 'no name';
/** A key that names a trade from @app/brand, as in a Record<Trade, Hue>, is that package's name and not the product's in copy. */
const withoutTradeKeys = (path: string, text: string): string => {
  if (!/\.[cm]?[jt]sx?$/.test(path)) return text;
  const keys: [number, number][] = [];
  new Visitor({
    Property: (node) => {
      if (!node.computed && node.key.type === 'Identifier' && node.key.name.toLowerCase() === ourName().toLowerCase())
        keys.push([node.key.start, node.key.end]);
    },
  }).visit(parseSync(path, text).program);
  return keys.reduce(
    (left, [start, end]) => left.slice(0, start) + blank(left.slice(start, end)) + left.slice(end),
    text,
  );
};
export const brandFaults = (all: Files): string[] => {
  const rules: Rule[] = [
    [new RegExp(ourName(), 'gi'), 'the name of the product. Use brand of @app/brand'],
    [/#(?:[0-9a-f]{8}|[0-9a-f]{6})\b/gi, 'a color. Use @app/tokens'],
  ];
  return look(
    all,
    (path) => !NAME_MAY_STAND.test(path),
    (path, text) => inText(rules, withoutTradeKeys(path, withoutComments(path, text))),
  );
};

const PLACES = /^(apps|services|packages|products|crates|contracts)\/.+\.(tsx?|css|html|json|rs|sql)$/;
export const designFaults = (): string[] => {
  const all: Files = Object.fromEntries(files(PLACES).map((path) => [path, read(path)]));
  return [...movementFaults(all), ...styleFaults(all), ...iconFaults(all), ...brandFaults(all)];
};
await command(import.meta.url, designFaults, 'Every color, size, icon, time and name comes from its one place.');
