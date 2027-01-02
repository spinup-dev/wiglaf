/** What a person reads on a mockup, one text for each box. Pictures, icons and what belongs to the phone itself are left out. */
const TAG = /<!--[\s\S]*?-->|<!doctype[^>]*>|<(\/?)([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/g;
const RAW = /<(script|style|title)\b[\s\S]*?<\/\1\s*>/gi;
const NEVER_CLOSED = new Set(
  'area base br col embed hr img input link meta param path rect circle line source track wbr'.split(' '),
);
/** These stand inside a sentence, so the text goes on through them. */
const IN_A_LINE = new Set('b code em i mark s small strong sub sup time u wbr'.split(' '));
const LEFT_OUT = /\sdata-picture(?=[\s=/]|$)|\sdata-part="system"/;
const LETTERS: Readonly<Record<string, string>> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

const readLetters = (text: string): string =>
  text
    .replace(/&#(x?)([0-9a-f]+);/gi, (_, hex, code) => String.fromCodePoint(Number.parseInt(code, hex ? 16 : 10)))
    .replace(/&(\w+);/g, (whole, name) => LETTERS[name] ?? whole);

const isHidden = (name: string, rest: string): boolean => name === 'svg' || LEFT_OUT.test(` ${rest}`);

class Reader {
  readonly texts: string[] = [];
  private current = '';
  private hidden: string[] = [];

  text(piece: string): void {
    if (this.hidden.length === 0) this.current += piece;
  }

  tag(name: string, rest: string, closes: boolean): void {
    if (!IN_A_LINE.has(name)) this.endText();
    if (NEVER_CLOSED.has(name) || rest.endsWith('/')) return;
    if (this.hidden.length > 0) this.moveWhileHidden(name, closes);
    else if (!closes && isHidden(name, rest)) this.hidden.push(name);
  }

  endText(): void {
    const text = readLetters(this.current).replace(/\s+/g, ' ').trim();
    if (text) this.texts.push(text);
    this.current = '';
  }

  private moveWhileHidden(name: string, closes: boolean): void {
    if (!closes) this.hidden.push(name);
    else if (this.hidden.includes(name)) this.hidden.length = this.hidden.lastIndexOf(name);
  }
}

export const visibleTexts = (html: string): readonly string[] => {
  const page = html.replace(RAW, '');
  const reader = new Reader();
  let from = 0;
  for (const match of page.matchAll(TAG)) {
    reader.text(page.slice(from, match.index));
    from = match.index + match[0].length;
    if (match[2]) reader.tag(match[2].toLowerCase(), match[3] ?? '', match[1] === '/');
  }
  reader.text(page.slice(from));
  reader.endText();
  return reader.texts;
};
