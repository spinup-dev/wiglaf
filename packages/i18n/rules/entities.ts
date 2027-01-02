/** The named entities of JSX that draw a sign. Those that draw a letter, such as &eacute;, are left as they are, and so is a name that nobody knows. */
const SIGNS = new Set(
  (
    'quot amp lt gt apos iexcl cent curren brvbar sect uml copy laquo not reg macr deg plusmn sup1 sup2 sup3 acute para ' +
    'middot cedil raquo frac14 frac12 frac34 iquest times divide circ tilde ndash mdash lsquo rsquo sbquo ldquo rdquo ' +
    'bdquo dagger Dagger bull hellip permil prime Prime lsaquo rsaquo oline frasl weierp trade larr uarr rarr darr harr ' +
    'crarr lArr uArr rArr dArr hArr forall part exist empty nabla isin notin ni prod sum minus lowast radic prop infin ' +
    'ang and or cap cup int there4 sim cong asymp ne equiv le ge sub sup nsub sube supe oplus otimes perp sdot lceil ' +
    'rceil lfloor rfloor lang rang loz spades clubs hearts diams'
  ).split(' '),
);
const SPACES = new Set(['nbsp', 'ensp', 'emsp', 'thinsp', 'shy', 'zwnj', 'zwj', 'lrm', 'rlm']);
const MONEY = new Map([
  ['pound', '£'],
  ['yen', '¥'],
  ['euro', '€'],
]);
const ENTITY = /&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi;
const LAST_CODE_POINT = 0x10ffff;

const numbered = (code: number): string | undefined =>
  code <= LAST_CODE_POINT ? String.fromCodePoint(code) : undefined;

const named = (name: string): string | undefined => {
  if (SPACES.has(name)) return ' ';
  return MONEY.get(name) ?? (SIGNS.has(name) ? '·' : undefined);
};

const drawn = (decimal?: string, hex?: string, name?: string): string | undefined => {
  if (decimal !== undefined) return numbered(Number(decimal));
  return hex === undefined ? named(name ?? '') : numbered(Number.parseInt(hex, 16));
};

/** The text between two tags as it's drawn, a sign for a sign, and as long as it was so that each place in it stays the same. */
export const drawnText = (text: string): string =>
  text.replace(ENTITY, (whole, decimal?: string, hex?: string, name?: string) =>
    (drawn(decimal, hex, name) ?? whole).padEnd(whole.length),
  );
