// The sample workspace, opened with the kit. Opening the same land again is a restart.
import type {
  BlockManifest,
  Caller,
  CommandAnswer,
  CommandBus,
  ProductDefinition,
} from '../../../packages/protocol/src/index.ts';
import { type BlockHost, loadServer } from './built.ts';
import { type Land, makeLand, person } from './fakes.ts';
import { BASE, sampleBlocks } from './sample.ts';

export interface World {
  land: Land;
  blocks: readonly BlockManifest[];
  bus: CommandBus;
  host: BlockHost;
}
interface With {
  land?: Land;
  /** Beside the four of the sample, or in place of the one with the same id. */
  more?: readonly BlockManifest[];
  product?: ProductDefinition;
}
export const openWorld = async ({ land = makeLand(), more = [], product }: With = {}): Promise<World> => {
  // First of all, so that every test says "not built" until F09 is.
  const { createCommandBus, createBlockHost } = await loadServer();
  const given = new Set(more.map(({ id }) => id));
  const blocks = [...sampleBlocks(land.outbox).filter(({ id }) => !given.has(id)), ...more];
  const needs = { ...land, blocks, ...(product ? { product } : {}) };
  return { land, blocks, bus: createCommandBus(needs), host: createBlockHost(needs) };
};

export const outputOf = (answer: CommandAnswer): unknown => {
  if (answer.kind !== 'done') throw new Error(`expect(answer.kind) to be 'done', and it's ${JSON.stringify(answer)}`);
  return answer.output;
};

/** One item in each store, made as a person makes it. Its name carries `mark`. */
export const fill = async ({ bus, land }: World, mark: string, caller: Caller = person()) => {
  const run = async (id: string, input: unknown) =>
    outputOf(await bus.run(caller, id, input, `fill-${mark}-${id}`)) as { id: string };
  const task = await run('tasks.create', { title: `${mark} task`, start: true });
  const customer = await run('records.add', { baseId: BASE, table: 'customers', values: { name: `${mark} customer` } });
  const { files } = await land.surroundings(caller);
  const doc = await files.save(null, new TextEncoder().encode(`${mark} document`), { kind: 'doc' });
  if (!doc.ok) throw new Error('the fake of files is broken');
  return {
    tasks: `item://tasks/task/${task.id}`,
    records: `item://records/customer/${customer.id}`,
    docs: doc.value.ref,
  } as const;
};
