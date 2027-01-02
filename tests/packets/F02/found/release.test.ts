import { expect, it } from 'vitest';
import { protocol, schemaOf } from '../built.ts';
import { change } from '../plants.ts';

type Variant = {
  properties: Record<string, { const?: string; type?: string }>;
  additionalProperties?: boolean;
};

type Shapes = {
  server: { ScreenPart: { anyOf: Variant[] }; ClientCommand: { anyOf: Variant[] } };
  client: { ServerEvent: { anyOf: Variant[] } };
};

const today = async () => structuredClone((await protocol('jsonSchema'))()) as Shapes;

const variant = (list: Variant[], key: string, name: string): Variant => {
  const found = list.find((item) => item.properties?.[key]?.const === name);
  if (!found) throw new Error(`Missing ${name} in the release schema`);
  return found;
};

// COD-15, shape-compare.ts:93. A chart title is data. Old screens cannot display a numeric title.
it('reports a changed title field even though title is also a schema annotation', async () => {
  const next = await today();
  variant(next.server.ScreenPart.anyOf, 'part', 'chart').properties.title = { type: 'number' };
  expect((await protocol('brokenShapes'))(await today(), next).join('\n')).toContain('title');
});

// COD-15, shape-compare.ts:92. A stricter limit would reject approvals sent by older clients.
it('reports a new length restriction on argsHash', async () => {
  const next = change('argsHash', { type: 'string', minLength: 65 })(await today());
  expect((await protocol('brokenShapes'))(await today(), next).join('\n')).toContain('argsHash');
});

// COD-15, shape-compare.ts:84. Replacing the whole union strands both text and option answers.
it('reports replacing the answer union with a string', async () => {
  const next = await today();
  variant(next.server.ClientCommand.anyOf, 'type', 'answer_question').properties.answer = { type: 'string' };
  expect((await protocol('brokenShapes'))(await today(), next).join('\n')).toContain('answer');
});

// WIR-3, json-schema.ts:15. A client validating incoming events from the release would miss a reload.
it('allows a future field on reload_needed in the client event schema just as the parser does', async () => {
  const event = { type: 'reload_needed', future: true };
  const reader = await schemaOf('client', 'ServerEvent');
  expect(reader.safeParse(event).success).toBe(true);
  const reload = variant((await today()).client.ServerEvent.anyOf, 'type', event.type);
  expect(reload.additionalProperties).not.toBe(false);
});
