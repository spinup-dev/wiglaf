// The OPS-10 scene: one sample server with a health route, an outside check probing it, and a status page mounted on
// a DIFFERENT server (the stand-in for status.<domain>, which runs elsewhere). The test stops the sample server.
import type { IncomingMessage, ServerResponse } from 'node:http';
import { type Recorder, recorder } from './alarm-kit.ts';
import type { OutsideCheck, StatusPage, TelemetryModule } from './built.ts';
import { type ListenHandle, listen, sendJson } from './http-kit.ts';

/** A short, fixed timeline: the server dies between two minute checks. */
export const DEATH_AT = 30_000;
export const FIRST_CHECK_AT = 60_000;
export const SECOND_CHECK_AT = 120_000;

const healthHandler = (req: IncomingMessage, res: ServerResponse): void => {
  if ((req.url ?? '').split('?')[0] === '/health') {
    sendJson(res, 200, { ok: true });
    return;
  }
  sendJson(res, 404, { error: 'not found' });
};

export interface OutsideScene {
  health: ListenHandle;
  status: ListenHandle;
  check: OutsideCheck;
  page: StatusPage;
  ring: Recorder;
}

/** Starts the healthy sample server, the outside check and the separate status-page server. */
export const startOutsideScene = async (telemetry: TelemetryModule): Promise<OutsideScene> => {
  const health = await listen(healthHandler);
  const ring = recorder();
  const check = telemetry.createOutsideCheck({
    name: 'sample-server',
    url: `http://127.0.0.1:${health.port}/health`,
    ring: ring.sink,
  });
  const page = telemetry.createStatusPage(check, { page: 'Wiglaf Status' });
  const status = await listen(page.handler);
  return { health, status, check, page, ring };
};
