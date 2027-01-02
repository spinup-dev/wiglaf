/** Every command there is. A person's press, a helper, a live screen, a workflow, the API and another block all use one of these ids, and nothing else.
 *
 *  POST /api/v1/workspaces/:ws/commands/:id with { actorKey?, input } gives 200 { output }, 202 { approvalId }, or an error from errors.ts.
 *  `run_command` on the socket is the same. Reads use it too. Without an actorKey it runs in the person's own agent.
 *  A plugin's tools have ids of their own, in the form '<plugin>.<tool>', and aren't in this list.
 *
 *  Only adding is allowed. The block that owns a command writes its Zod schemas and its run() in `manifest.ts`, typed with Cmd<'tasks.list'> from block.ts.
 *  A connector (K24 to K26) and the tool box (K15) do the same for theirs.
 *  Packet F09 checks that all of them together and this list are the same. */
import type { CommandSpec } from './command-spec.ts';
import { MAKE } from './commands-make.ts';
import { SHARED } from './commands-settings.ts';
import { TOOLS } from './commands-tools.ts';
import { WORK } from './commands-work.ts';

type __ContractImports = "import type { CommandSpec } from './command-spec.ts'; import { WORK } from './commands-work.ts'; import { MAKE } from './commands-make.ts'; import { SHARED } from './commands-settings.ts'; import { TOOLS } from './commands-tools.ts';";

export const COMMANDS = { ...WORK, ...MAKE, ...SHARED, ...TOOLS } as const;
export type CommandId = keyof typeof COMMANDS;
type Shape<C extends CommandId> = (typeof COMMANDS)[C] extends CommandSpec<infer I, infer O> ? { in: I; out: O } : never;
export type InputOf<C extends CommandId> = Shape<C>['in'];
export type OutputOf<C extends CommandId> = Shape<C>['out'];
/** The ones that only look. A live screen's queries and useRead take nothing else. */
export type ReadId = { [C in CommandId]: (typeof COMMANDS)[C]['risk'] extends 'read' ? C : never }[CommandId];
export type WriteId = Exclude<CommandId, ReadId>;

/** Who answers each one, by the word before the dot, so that none has two answerers and none has none.
 *  The ten of FIXED_TOOLS are all K15's, whatever their first word, because they're there before the blocks are. */
export const COMMAND_OWNER = {
  commands: 'F09',
  today: 'B02', brief: 'B38', chat: 'B01', approvals: 'B03', tasks: 'B04', helpers: 'B08', schedule: 'B05', search: 'B11', screens: 'B32', rooms: 'B25', computers: 'B37',
  library: 'B14', files: 'K13', docs: 'B15', sheets: 'B16', slides: 'B17', apps: 'B18', whiteboards: 'B19', dashboards: 'B20', designs: 'B23', motion: 'B33', code: 'B21', records: 'B27', workflows: 'B31',
  settings: 'B07', workspace: 'B07', models: 'B07', memory: 'B36', privacy: 'B36', devices: 'B36', connections: 'B06', chat_apps: 'B06', usage: 'B09', activity: 'B10', people: 'B26',
  blocks: 'B24', market: 'B29', skills: 'X01', company: 'B34', api_keys: 'B34', billing: 'B35', welcome: 'B12', help: 'L02',
  tools: 'K15', web: 'K15', person: 'K15', mail: 'K24', calendar: 'K24', drive: 'K24', contacts: 'K24', slack: 'K25', github: 'K26', browser: 'S05', live: 'N01',
} as const satisfies Record<CommandId extends `${infer W}.${string}` ? W : never, string>;
