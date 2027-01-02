// OPS-10: If the whole server is gone, someone hears within 3 minutes, and people can read why.
// The test stops a real sample server: the outside minute check rings, and the status page, mounted on a different
// server (the stand-in for status.<domain>, elsewhere), still answers and names the reason.
import { afterEach, describe, expect, it } from 'vitest';
import { loadTelemetry, type StatusReport } from './built.ts';
import { closeAllServers, get } from './http-kit.ts';
import { DEATH_AT, FIRST_CHECK_AT, SECOND_CHECK_AT, startOutsideScene } from './uptime-kit.ts';

afterEach(async () => {
  await closeAllServers();
});

const NETWORK_WHY = /econnrefused|refused|unreachable|fetch failed|not reachable/i;

describe('OPS-10', () => {
  it('checks from outside every minute and keeps the ring inside three minutes', async () => {
    const telemetry = await loadTelemetry();
    expect(telemetry.OUTSIDE_CHECK_INTERVAL_MS).toBe(60_000);
    expect(telemetry.OUTAGE_RING_WITHIN_MS).toBe(180_000);
    expect(telemetry.OUTAGE_FAILURES_TO_RING).toBeGreaterThanOrEqual(1);
    expect(telemetry.OUTAGE_FAILURES_TO_RING * telemetry.OUTSIDE_CHECK_INTERVAL_MS).toBeLessThanOrEqual(
      telemetry.OUTAGE_RING_WITHIN_MS,
    );
  });

  it('rings after the sample server is stopped and the separate status page says why', async () => {
    const telemetry = await loadTelemetry();
    const scene = await startOutsideScene(telemetry);

    const healthy = await scene.check.probe(0);
    expect(healthy.ok).toBe(true);
    expect(scene.check.report().status).toBe('operational');

    await scene.health.close();
    expect(scene.health.server.listening).toBe(false);
    // The status page stands somewhere else, so losing the watched server does not take it down.
    expect(scene.status.server.listening).toBe(true);
    expect(scene.status.port).not.toBe(scene.health.port);

    const firstFailure = await scene.check.probe(FIRST_CHECK_AT);
    expect(firstFailure.ok).toBe(false);
    expect(firstFailure.reasonCode).toBe('UNREACHABLE');
    expect(scene.ring.sent, 'one missed minute check does not page').toHaveLength(0);

    const secondFailure = await scene.check.probe(SECOND_CHECK_AT);
    expect(secondFailure.ok).toBe(false);
    expect(scene.ring.sent).toHaveLength(1);
    const alert = scene.ring.sent[0];
    if (!alert) throw new Error('the outside check did not ring');
    expect(alert.at).toBe(SECOND_CHECK_AT);
    expect(SECOND_CHECK_AT - DEATH_AT).toBeLessThanOrEqual(telemetry.OUTAGE_RING_WITHIN_MS);
    expect(alert.detail).toMatch(NETWORK_WHY);

    const report = scene.check.report();
    expect(report.status).toBe('down');
    expect(report.incidents).toHaveLength(1);
    const incident = report.incidents[0];
    if (!incident) throw new Error('no incident was opened');
    expect(incident.status).toBe('down');
    expect(incident.downChecks).toBe(2);
    expect(incident.reasonCode).toBe('UNREACHABLE');
    expect(incident.reason).toMatch(NETWORK_WHY);

    const jsonPage = await get(`http://127.0.0.1:${scene.status.port}/`, { Accept: 'application/json' });
    expect(jsonPage.status).toBe(200);
    const status = JSON.parse(jsonPage.body) as StatusReport;
    expect(status.status).toBe('down');
    expect(status.incidents[0]?.reason).toMatch(NETWORK_WHY);
    expect(JSON.stringify(status)).toContain(String(scene.health.port));

    const htmlPage = await get(`http://127.0.0.1:${scene.status.port}/`);
    expect(htmlPage.status).toBe(200);
    expect(htmlPage.headers['content-type']).toMatch(/text\/html/);
    expect(htmlPage.body).toMatch(/UNREACHABLE|ECONNREFUSED|unreachable/i);
    expect(htmlPage.body).toContain(String(scene.health.port));
  });
});
