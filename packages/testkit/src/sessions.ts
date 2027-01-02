import type { AgentId, Caller, Sessions, WorkspaceId } from '../../protocol/src/index.ts';
import type { PortSuite } from './clock.ts';
import { fail, ok } from './core.ts';
import { assert, expectErr, expectOk } from './expect.ts';
import { sampleCaller, WS_B } from './samples.ts';

export interface SessionsOptions {
  /** Who is signed in, and where. Left out: the owner of `ws-fake`. */
  me?: Caller;
}

/** One person with one session, on `device-fake`. */
export const fakeSessions = ({ me = sampleCaller() }: SessionsOptions = {}): Sessions => {
  let made = 0;
  let isIn = true;
  const places = new Set<WorkspaceId>([me.workspaceId]);
  return {
    caller: async (_request, ws = me.workspaceId) => {
      if (!isIn) return fail('NOT_SIGNED_IN', 'the session was ended');
      return places.has(ws) ? ok({ ...me, workspaceId: ws }) : fail('NOT_FOUND', 'not there, or not theirs');
    },
    end: async (user, which) => {
      if (user === me.onBehalfOf && (which === 'all' || which === 'device-fake')) isIn = false;
    },
    welcome: async (user, _timeZone, _language, invitation) => {
      made += 1;
      const ws = invitation === undefined ? (`ws-welcome-${made}` as WorkspaceId) : me.workspaceId;
      if (user === me.onBehalfOf) {
        places.add(ws);
        isIn = true;
      }
      return ok({ ws, agent: `agent-welcome-${made}` as AgentId });
    },
  };
};

export const sessionsSuite: PortSuite<Sessions> = async (make) => {
  const sessions = await make();
  const request = (): Request => new Request('https://app.example.invalid/me');
  const caller = expectOk(await sessions.caller(request()), 'Sessions.caller');
  assert(caller.workspaceId.length > 0, 'Sessions.caller must return a caller');
  expectErr(await sessions.caller(request(), WS_B), 'NOT_FOUND', 'Sessions.caller in a workspace that is not theirs');
  const welcomed = expectOk(await sessions.welcome(caller.onBehalfOf, 'Asia/Kolkata', 'en'), 'Sessions.welcome');
  assert(welcomed.ws.length > 0, 'Sessions.welcome must return a workspace');
  await sessions.end(caller.onBehalfOf, 'all');
  expectErr(await sessions.caller(request()), 'NOT_SIGNED_IN', 'Sessions.caller after end');
};
