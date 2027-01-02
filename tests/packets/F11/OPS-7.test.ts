// OPS-7: Someone is told when it matters: the ten alarms of spec 15. Each is made to fire, and fires only once
// for one episode. The engine sees plain numbers (OpsSignals), so this packet proves the alarms with fakes around it;
// the real wiring to hands, auth, audit, billing, disk, backups, the queue and mail happens in the wiring packets.
import { afterEach, describe, expect, it } from 'vitest';
import {
  AT,
  badSignals,
  cleanSignals,
  EDGE_CASES,
  idsOf,
  makeAlarms,
  oneBad,
  recorder,
  TEN_IDS,
  TEST_THRESHOLDS,
} from './alarm-kit.ts';
import { loadTelemetry, type OpsAlert } from './built.ts';
import { closeAllServers, startCollector, waitFor } from './http-kit.ts';

afterEach(async () => {
  await closeAllServers();
});

describe('OPS-7', () => {
  it('fixes the numbers the spec states: 1%, 80% twice, and one minute', async () => {
    const telemetry = await loadTelemetry();
    expect(telemetry.OPS_LIMITS).toMatchObject({
      unclearActRate: 0.01,
      houseSpendRatio: 0.8,
      diskUsedRatio: 0.8,
      workWaitingMs: 60_000,
    });
  });

  it('names exactly the ten alarms, in the order spec section 15 lists them', async () => {
    const telemetry = await loadTelemetry();
    expect([...telemetry.ALARM_IDS]).toEqual([...TEN_IDS]);
  });

  it('fires all ten once for one all-bad reading, and stays quiet while they stay bad', async () => {
    const telemetry = await loadTelemetry();
    const sink = recorder();
    const alarms = makeAlarms(telemetry, sink.sink);

    const fired = await alarms.observe(badSignals(AT));
    expect(idsOf(fired)).toEqual([...TEN_IDS].sort());
    expect(sink.sent).toHaveLength(TEN_IDS.length);

    const repeated = await alarms.observe(badSignals(AT + 60_000));
    expect(repeated).toEqual([]);
    expect(sink.sent).toHaveLength(TEN_IDS.length);

    expect(new Set(sink.sent.map((alert) => alert.dedupeKey)).size).toBe(TEN_IDS.length);
    for (const alert of sink.sent) {
      expect(alert.title.length).toBeGreaterThan(0);
      expect(alert.detail.length).toBeGreaterThan(0);
      expect(Number.isFinite(alert.at)).toBe(true);
    }

    await alarms.observe(cleanSignals(AT + 120_000));
    expect(alarms.active()).toEqual([]);
  });

  it.each([...TEN_IDS])('fires %s when only that condition is bad', async (id) => {
    const telemetry = await loadTelemetry();
    const sink = recorder();
    const alarms = makeAlarms(telemetry, sink.sink);

    const fired = await alarms.observe(oneBad(id));
    expect(fired.map((alert) => alert.id)).toEqual([id]);
    expect(sink.sent.map((alert) => alert.id)).toEqual([id]);
  });

  it.each([...EDGE_CASES])('rings nothing for the edge value: $label', async (edge) => {
    const telemetry = await loadTelemetry();
    const sink = recorder();
    const alarms = makeAlarms(telemetry, sink.sink);

    const fired = await alarms.observe({ ...cleanSignals(AT), ...edge.patch });
    expect(
      fired.map((alert) => alert.id),
      edge.label,
    ).not.toContain(edge.id);
    expect(fired).toEqual([]);
  });

  it('uses the spec limits as its defaults at the stated lines', async () => {
    const telemetry = await loadTelemetry();
    const alarms = telemetry.createAlarms({ deliver: recorder().sink });

    const atLine = await alarms.observe({ ...cleanSignals(AT), houseSpentUsd: 24, houseDayLimitUsd: 30 });
    expect(atLine.map((a) => a.id)).toContain('house_budget_80');

    const onePercent = await alarms.observe({ ...cleanSignals(AT + 1), unclearActs: 1, totalActs: 100 });
    expect(onePercent).toEqual([]);

    const overOnePercent = await alarms.observe({ ...cleanSignals(AT + 2), unclearActs: 2, totalActs: 100 });
    expect(overOnePercent.map((a) => a.id)).toEqual(['unclear_acts']);

    const minuteExactly = await alarms.observe({ ...cleanSignals(AT + 3), oldestWorkWaitingMs: 60_000 });
    expect(minuteExactly).toEqual([]);

    const overMinute = await alarms.observe({ ...cleanSignals(AT + 4), oldestWorkWaitingMs: 60_001 });
    expect(overMinute.map((a) => a.id)).toEqual(['work_waiting_60s']);

    const diskLine = await alarms.observe({ ...cleanSignals(AT + 5), diskUsedBytes: 800, diskTotalBytes: 1000 });
    expect(diskLine.map((a) => a.id)).toEqual(['disk_80_full']);
  });

  it('rings again for a new episode after the condition clears', async () => {
    const telemetry = await loadTelemetry();
    const sink = recorder();
    const alarms = makeAlarms(telemetry, sink.sink);
    const stray = () => sink.sent.filter((alert) => alert.id === 'stray_machines');

    await alarms.observe({ ...cleanSignals(AT), straysRunning: 1 });
    await alarms.observe({ ...cleanSignals(AT + 1), straysRunning: 3 });
    expect(stray()).toHaveLength(1);

    await alarms.observe(cleanSignals(AT + 2));
    await alarms.observe({ ...cleanSignals(AT + 3), straysRunning: 1 });
    expect(stray()).toHaveLength(2);
  });

  it('posts each alarm to the ALERT_WEBHOOK exactly once, as JSON', async () => {
    const telemetry = await loadTelemetry();
    const webhook = await startCollector();
    const sink = telemetry.createWebhookSink({ url: webhook.url });
    const alarms = telemetry.createAlarms({ deliver: sink, thresholds: TEST_THRESHOLDS });

    await alarms.observe(badSignals(AT));
    await alarms.observe(badSignals(AT + 1));

    await waitFor(() => webhook.requests, TEN_IDS.length);
    expect(webhook.requests).toHaveLength(TEN_IDS.length);
    for (const request of webhook.requests) {
      expect(request.headers['content-type']).toMatch(/application\/json/);
      const alert = JSON.parse(request.body) as OpsAlert;
      expect(TEN_IDS).toContain(alert.id);
      expect(alert.dedupeKey.length).toBeGreaterThan(0);
    }
    const ids = webhook.requests.map((request) => (JSON.parse(request.body) as OpsAlert).id).sort();
    expect(ids).toEqual([...TEN_IDS].sort());
  });
});
