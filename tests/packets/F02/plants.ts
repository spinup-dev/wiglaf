// Plants one change in a JSON Schema, in the message with which a person says yes. It finds that message wherever the document keeps it,
// written out in its place or under a name of its own.
type Json = Record<string, unknown>;
export type Plant = (doc: unknown) => unknown;
const MESSAGE = 'decide_approval';

const isObject = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const everyNode = (value: unknown): Json[] => {
  if (typeof value !== 'object' || value === null) return [];
  return [...(isObject(value) ? [value] : []), ...Object.values(value).flatMap(everyNode)];
};
const allows = (schema: unknown, word: string): boolean =>
  isObject(schema) && (schema.const === word || (Array.isArray(schema.enum) && schema.enum.includes(word)));
const fieldsOf = (node: Json): Json => (isObject(node.properties) ? node.properties : {});
/** Every place that has the whole message. A document that holds one for each side has two. */
const messagesIn = (doc: unknown): Json[] => {
  const found = everyNode(doc).filter((node) => allows(fieldsOf(node).type, MESSAGE));
  if (!found.length) throw new Error(`not built: F02. The JSON Schema has no object whose type is ${MESSAGE}`);
  return found;
};
const mustOf = (node: Json): string[] => (Array.isArray(node.required) ? (node.required as string[]) : []);
const inEach =
  (edit: (message: Json) => void): Plant =>
  (doc) => {
    for (const message of messagesIn(doc)) edit(message);
    return doc;
  };

export const take = (field: string): Plant =>
  inEach((message) => {
    delete fieldsOf(message)[field];
    message.required = mustOf(message).filter((name) => name !== field);
  });
export const add = (field: string, schema: Json): Plant =>
  inEach((message) => {
    message.properties = { ...fieldsOf(message), [field]: schema };
  });
export const change = add;
export const mustHave = (field: string): Plant =>
  inEach((message) => {
    message.required = [...mustOf(message), field];
  });
export const rename = (from: string, to: string): Plant =>
  inEach((message) => {
    const { [from]: schema, ...others } = fieldsOf(message);
    message.properties = { ...others, [to]: schema };
    message.required = mustOf(message).map((name) => (name === from ? to : name));
  });

const follow = (doc: unknown, schema: unknown): unknown => {
  const way = isObject(schema) ? schema.$ref : undefined;
  if (typeof way !== 'string' || !way.startsWith('#/')) return schema;
  const keys = way
    .slice(2)
    .split('/')
    .map((key) => decodeURIComponent(key).replaceAll('~1', '/').replaceAll('~0', '~'));
  return keys.reduce<unknown>((at, key) => (at as Json | undefined)?.[key], doc);
};
/** The lists of an "either this or that", and where in each one this stands. */
const choicesWith = (doc: unknown, fits: (schema: unknown) => boolean): { list: unknown[]; at: number }[] =>
  everyNode(doc)
    .flatMap((node) => [node.anyOf, node.oneOf].filter(Array.isArray))
    .map((list: unknown[]) => ({ list, at: list.findIndex((one) => fits(follow(doc, one))) }))
    .filter(({ at }) => at >= 0);
const messageChoices = (doc: unknown) => {
  const messages = new Set<unknown>(messagesIn(doc));
  const found = choicesWith(doc, (schema) => messages.has(schema));
  if (!found.length) throw new Error(`not built: F02. In the JSON Schema no list of messages has ${MESSAGE}`);
  return found;
};
export const aMessageLess: Plant = (doc) => {
  for (const { list, at } of messageChoices(doc)) list.splice(at, 1);
  return doc;
};
export const aMessageMore =
  (type: string): Plant =>
  (doc) => {
    const [message] = messagesIn(doc);
    const fresh = { ...message, properties: { ...fieldsOf(message ?? {}), type: { type: 'string', const: type } } };
    for (const { list } of messageChoices(doc)) list.push(fresh);
    return doc;
  };

/** The words of `decision`, whether they're an enum or a choice of single words. */
const editWords = (
  word: string,
  inEnum: (words: unknown[]) => unknown,
  inChoice: (list: unknown[], at: number) => void,
): Plant =>
  inEachWith((decision, doc) => {
    const schema = follow(doc, decision);
    if (isObject(schema) && Array.isArray(schema.enum)) inEnum(schema.enum);
    else for (const { list, at } of choicesWith(schema, (one) => allows(one, word))) inChoice(list, at);
  });
const inEachWith =
  (edit: (decision: unknown, doc: unknown) => void): Plant =>
  (doc) => {
    for (const message of messagesIn(doc)) edit(fieldsOf(message).decision, doc);
    return doc;
  };
export const aWordLess = (word: string): Plant =>
  editWords(
    word,
    (words) => words.includes(word) && words.splice(words.indexOf(word), 1),
    (list, at) => list.splice(at, 1),
  );
export const aWordMore = (word: string, fresh: string): Plant =>
  editWords(
    word,
    (words) => words.includes(fresh) || words.push(fresh),
    (list) => list.push({ type: 'string', const: fresh }),
  );
