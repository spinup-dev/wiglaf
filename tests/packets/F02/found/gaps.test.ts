import { expect, it } from 'vitest';
import { compile, doorOf, PROTOCOL, protocol, SIDES, schemaOf } from '../built.ts';

type Node = Record<string, unknown>;
type CommandVariant = {
  properties?: {
    type?: { const?: string };
    attachments?: Node;
  };
};
type Shapes = { server: { ClientCommand: { anyOf: CommandVariant[] } } };

const today = async () => structuredClone((await protocol('jsonSchema'))()) as Shapes;

const sendTurnOf = (doc: Shapes): Node => {
  const command = doc.server.ClientCommand.anyOf.find((item) => item.properties?.type?.const === 'send_turn');
  const attachments = command?.properties?.attachments;
  if (!attachments) throw new Error('Missing send_turn.attachments in the release schema');
  return attachments;
};

// COD-15, shape-compare.ts:117. Requiring the first attachment to be a number rejects older turns.
it('reports a new prefixItems restriction on attachments', async () => {
  const last = await today();
  const next = await today();
  sendTurnOf(next).prefixItems = [{ type: 'number' }];
  expect((await protocol('brokenShapes'))(last, next).join('\n')).toContain('attachments');
});

// contracts/protocol/commands-make.ts, NodeOp: put.node needs id: string beside any other keys.
it('refuses a slide node without a string id even though the contract does not allow it', async () => {
  const importLine = `import type { InputOf } from '${doorOf(PROTOCOL)}';`;
  const file = (ops: string): string =>
    `${importLine}\nexport const x: InputOf<'slides.change'> = { ref: 'item://slides/slide/s', ops: [${ops}] };`;
  const said = compile({
    good: file("{ op: 'put', node: { id: 'n1', x: 1 }, slideId: 's' }"),
    noId: file("{ op: 'put', node: { x: 1 }, slideId: 's' }"),
    numberId: file("{ op: 'put', node: { id: 7 }, slideId: 's' }"),
  });
  expect(said.good).toEqual([]);
  expect(said.noId).toHaveLength(1);
  expect(said.numberId).toHaveLength(1);
  const schemas = await protocol('schemas');
  for (const side of SIDES) {
    const input = schemas[side].commands['slides.change'].input;
    expect(
      input.safeParse({ ref: 'item://slides/slide/s', ops: [{ op: 'put', node: { x: 1 }, slideId: 's' }] }).success,
    ).toBe(false);
    expect(
      input.safeParse({ ref: 'item://slides/slide/s', ops: [{ op: 'put', node: { id: 7 }, slideId: 's' }] }).success,
    ).toBe(false);
  }
});

// WIR-3, wire.ts ToExtension: args is Record<string, unknown>, and JSON allows a key named __proto__.
it('round-trips a record whose own key is __proto__ in tab_call args', async () => {
  const message = JSON.parse(
    '{"type":"tab_call","epoch":1,"op":"click","args":{"__proto__":{"x":1},"on":{"x":2}}}',
  ) as { args: Record<string, unknown> };
  for (const side of SIDES) {
    const parsed = (await schemaOf(side, 'ToExtension')).safeParse(JSON.parse(JSON.stringify(message)));
    expect(parsed.success).toBe(true);
    const args = parsed.success ? (parsed.data as { args: Record<string, unknown> }).args : {};
    expect(Object.hasOwn(args, '__proto__')).toBe(true);
    expect(Object.hasOwn(args, 'on')).toBe(true);
    expect(args.on).toEqual({ x: 2 });
  }
});
