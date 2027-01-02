const COMMENTS = /\/\*[\s\S]*?\*\/|(?:\/\/|--).*$/gm;
/** What a file declares, each up to the next one: a type, a list of commands, a table. */
const TYPES = /^(?:export )?(?:declare )?(?:interface|type|const) (\w+)/gm;
const TABLES = /^create table (?:if not exists )?(\w+)/gim;
const TYPE_FIELDS = /(?<![\w.'])(\w+)\??\s*:|'([\w.]+)'/g;
const COLUMNS = /(?:^\s*|[(,]\s*)([a-z_]\w*)\s+(?=[a-z])/gim;

/** 'signUps' and 'sign_up' are made of the same two words. */
const partsOf = (name: string): string[] =>
  name
    .replace(/([a-z\d])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(Boolean)
    .map((part) => part.replace(/ies$/, 'y').replace(/s$/, ''));

/** The names of everything the contracts can hold. */
export class ContractFields {
  private readonly owners = new Map<string, Set<string>>();
  private readonly parts = new Set<string>();

  constructor(contracts: Readonly<Record<string, string>>) {
    for (const [path, text] of Object.entries(contracts)) this.read(text.replace(COMMENTS, ''), path.endsWith('.sql'));
  }

  /** Is there a field "MailLine.at"? */
  have(home: string): boolean {
    const [owner = '', field = ''] = home.split('.');
    return this.owners.get(owner)?.has(field) ?? false;
  }

  /** Is a field made of these words, whatever its type is called? */
  know(word: string): boolean {
    return partsOf(word).every((part) => this.parts.has(part));
  }

  private read(text: string, isSql: boolean): void {
    const starts = [...text.matchAll(isSql ? TABLES : TYPES)];
    starts.forEach((start, i) => {
      const body = text.slice(start.index + start[0].length, starts[i + 1]?.index);
      const fields = [...body.matchAll(isSql ? COLUMNS : TYPE_FIELDS)].map(([, a, b]) => a ?? b ?? '');
      this.add(start[1] ?? '', fields);
    });
  }

  private add(owner: string, fields: readonly string[]): void {
    const known = this.owners.get(owner) ?? new Set();
    for (const field of fields) known.add(field);
    this.owners.set(owner, known);
    for (const part of [owner, ...fields].flatMap(partsOf)) this.parts.add(part);
  }
}
