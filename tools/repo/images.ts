// Which images a Dockerfile or a compose file asks for, for check:stack (STK-1).

/** What an image stands after: in a compose file, in FROM, and where a step takes files from another image. */
const IMAGE =
  /(?:(?:^|[,{])[ \t]*(?:image|"image"|'image')[ \t]*:\s*|^[ \t]*(?:FROM\s+(?:--\S+\s+)*|COPY\s+(?:--\S+\s+)*?--from=|RUN\s+(?:--\S+\s+)*?--mount=\S*?\bfrom=))["']?((?:\$\{[^}]*\}|[^\s"'#,}])+)/gim;
const ARG = /^\s*ARG\s+(\w+)=["']?([^\s"']+)/gim;

/** Puts what is known in place of a name: the value of its ARG, or else what stands in when nothing is set, as in ${NODE:-node:20}. */
const filled = (image: string, known: Map<string, string>): string => {
  const next = image.replace(
    /\$\{(\w+)(?::?-([^${}]*))?\}|\$(\w+)/g,
    (whole, name, standIn, short) => known.get(name ?? short) ?? standIn ?? whole,
  );
  return next === image ? next : filled(next, known);
};
const argsIn = (text: string): Map<string, string> => {
  const known = new Map<string, string>();
  for (const [, name = '', value = ''] of text.matchAll(ARG)) known.set(name, filled(value, known));
  return known;
};

export type Image = { image: string; tag?: string | undefined };
/** docker.io/library/postgres:17@sha256:... is postgres, 17. A name that stays open, such as ${VERSION:?}, becomes $VERSION. */
const parts = (whole: string): Image => {
  const short = whole.replace(/\$\{(\w+)[^}]*\}/g, '$$$1').replace(/^docker\.io\/(library\/)?/, '');
  const [, image = short, tag] = /^([^@]+?)(?::([^:/@]+))?(?:@.+)?$/.exec(short) ?? [];
  return { image, tag };
};
/** One of ours gets its name and its version at a release. So it begins with an open name, and no version stands beside it. */
const isOurs = (whole: string): boolean => {
  const { image, tag } = parts(whole);
  return image.startsWith('$') && !whole.includes('@') && (!tag || /^v?\$/.test(tag));
};

/** Every image of someone else. A name from "AS build", and the number of a step, is none. */
export const imagesIn = (text: string): Image[] => {
  const known = argsIn(text);
  const steps = new Set(['scratch', ...[...text.matchAll(/\sAS\s+(\S+)/gi)].map((m) => m[1])]);
  return [...text.matchAll(IMAGE)]
    .map(([, written = '']) => filled(written, known))
    .filter((whole) => !steps.has(whole) && !/^\d+$/.test(whole) && !isOurs(whole))
    .map(parts);
};
