export type Files = Record<string, string>;

export type Token = {
  kind: 'word' | 'ident' | 'string' | 'symbol';
  value: string;
  line: number;
};
