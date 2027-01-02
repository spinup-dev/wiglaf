// What the API needs from the others. compose/ puts the real ones in.
import type { ActorToken, AgentId, Caller, Clock, Doors, IdSource, Result } from '@app/protocol';
import type { Limits } from '../middleware/index.ts';
import type { KeptKeys } from '../middleware/once.ts';

export interface ApiNeeds {
  sessions: Pick<Doors['sessions'], 'caller'>;
  access: Pick<Doors['access'], 'require'>;
  /** Only to know what there is, and its risk. Commands run through `actors.run`, in the actor. */
  bus: Pick<Doors['bus'], 'list'>;
  actors: Pick<Doors['actors'], 'run' | 'send'>;
  /** The files of this caller's workspace, and with an agent the ones of that agent. */
  files(caller: Caller, agent?: AgentId): Pick<Doors['files'], 'get' | 'read' | 'save' | 'upload'>;
  vault: Pick<Doors['vault'], 'begin' | 'finish'>;
  redactor: Pick<Doors['redactor'], 'clean'>;
  keys: KeptKeys;
  /** The person's own agent in this workspace. A guest has none: NOT_FOUND. */
  ownAgent(caller: Caller): Promise<Result<AgentId>>;
  /** Signs with ACTOR_TOKEN_PRIVATE_KEY. */
  signToken(claims: ActorToken): Promise<string>;
  /** Where `detail` goes, cleaned. Never what a person sent in. */
  log(line: Readonly<Record<string, unknown>>): void;
  clock: Clock;
  ids: IdSource;
  /** Our own address, such as https://app.example. A person is never sent anywhere else. */
  origin: string;
  /** The one counter, when others count with it too. Left out: the API makes its own. */
  limits?: Limits;
}
