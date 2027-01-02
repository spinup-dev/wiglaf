import type { Connector, Tool, ToolBox } from '../../protocol/src/index.ts';
import type { PortSuite } from './clock.ts';
import { fail, ok, okVoid } from './core.ts';
import { assert, expectErr, expectOk } from './expect.ts';
import { CONNECTION, sampleCaller, sampleEffect, sampleToolSchema } from './samples.ts';

export const fakeTool = (): Tool => ({
  name: 'fake.tool',
  version: '1',
  risk: 'read',
  schema: sampleToolSchema(),
  effect: async () => ok({ ...sampleEffect(), title: 'Fake tool action' }),
  call: async (args) => ok({ value: { args }, sources: [] }),
});

export const toolSuite: PortSuite<Tool> = async (make) => {
  const tool = await make();
  assert(tool.name.length > 0 && tool.version.length > 0, 'Tool must have a name and version');
  const effect = expectOk(await tool.effect({}), 'Tool.effect');
  assert(typeof effect.title === 'string', 'Tool.effect must have a title');
  const called = expectOk(
    await tool.call({}, { idempotencyKey: 'suite-1', signal: new AbortController().signal }),
    'Tool.call',
  );
  assert(Array.isArray(called.sources), 'Tool.call must return sources');
};

export const fakeToolBox = (): ToolBox => {
  const tool = fakeTool();
  return {
    fixed: () => [tool.schema],
    find: async (words, _caller, limit) => {
      const needle = words.toLowerCase();
      const matches =
        needle.length === 0 ||
        tool.name.toLowerCase().includes(needle) ||
        tool.schema.description.toLowerCase().includes(needle);
      return matches ? [{ name: tool.name, line: tool.schema.description }].slice(0, limit) : [];
    },
    get: async (name) => (name === tool.name ? ok(tool) : fail('NOT_FOUND', 'tool not found')),
  };
};

export const toolboxSuite: PortSuite<ToolBox> = async (make) => {
  const box = await make();
  const caller = sampleCaller();
  const fixed = box.fixed();
  const found = await box.find('fake', caller, 10);
  assert(Array.isArray(found), 'ToolBox.find must return matches');
  const name = fixed[0]?.name ?? found[0]?.name ?? 'fake.tool';
  const tool = expectOk(await box.get(name, caller), 'ToolBox.get');
  assert(tool.name.length > 0, 'ToolBox.get must return a tool');
  expectErr(await box.get('no.such_tool', caller), 'NOT_FOUND', 'ToolBox.get of a tool that is not there');
};

export const fakeConnector = (): Connector => {
  let seq = 0;
  return {
    id: 'fake-connector',
    scopes: ['read'],
    tools: () => [fakeTool()],
    limits: async () => ok([]),
    changes: async () => {
      seq += 1;
      return ok({ cursor: `cursor-${seq}`, items: [] });
    },
    health: async () => okVoid(),
  };
};

export const connectorSuite: PortSuite<Connector> = async (make) => {
  const connector = await make();
  assert(connector.id.length > 0, 'Connector.id must be set');
  assert(Array.isArray(connector.tools()), 'Connector.tools must return tools');
  expectOk(await connector.limits(CONNECTION), 'Connector.limits');
  const changes = expectOk(await connector.changes(CONNECTION, null), 'Connector.changes');
  assert(typeof changes.cursor === 'string' && Array.isArray(changes.items), 'Connector.changes shape');
  expectOk(await connector.health(CONNECTION), 'Connector.health');
};
