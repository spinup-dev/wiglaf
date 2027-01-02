// OPS-6: Each request can be followed from the press to the model and back.
// The contract is one trace across four small sample services, with no message text in it. Q01 looks at the real one.
import { afterEach, describe, expect, it } from 'vitest';
import { loadTelemetry } from './built.ts';
import { closeAllServers } from './http-kit.ts';
import { type OtlpSpan, rawPayloadText } from './otlp-kit.ts';
import {
  runTraceScenario,
  SAMPLE_MODEL,
  SECRET_MARKERS,
  SECRET_MESSAGE,
  SECRET_REPLY,
  SERVICE_NAMES,
  shutdownAllTracers,
  traceFaults,
} from './trace-kit.ts';

afterEach(async () => {
  await shutdownAllTracers();
  await closeAllServers();
});

/** Leaf attribute keys that carry message text, not ids or numbers. */
const CONTENT_KEY = /^(message|messages|prompt|prompts|input|output|body|text|content)$/i;
const contentKeyFaults = (spans: readonly OtlpSpan[]): string[] => {
  const faults: string[] = [];
  for (const span of spans) {
    for (const key of Object.keys(span.attributes)) {
      const leaf = key.split('.').at(-1) ?? key;
      if (CONTENT_KEY.test(leaf)) faults.push(`${span.name} carries a content attribute ${key}`);
    }
  }
  return faults;
};

describe('OPS-6', () => {
  it('follows one request from the press through four services to the model and back', async () => {
    const telemetry = await loadTelemetry();
    const scenario = await runTraceScenario(telemetry);

    expect(scenario.press.status).toBe(200);
    expect(scenario.answer.reply).toBe(SECRET_REPLY);
    expect([...scenario.via].sort()).toEqual([...SERVICE_NAMES].sort());

    expect(traceFaults(scenario.spans)).toEqual([]);
    const services = new Set(scenario.spans.map((span) => span.service));
    expect([...services].sort()).toEqual([...SERVICE_NAMES].sort());

    const root = scenario.spans.find((span) => !span.parentSpanId);
    expect(root?.name).toMatch(/press/);
    const modelSpan = scenario.spans.find((span) => span.name === 'model.generate' && span.service === 'model');
    expect(modelSpan, 'the model call is a span of its own').toBeTruthy();
    expect(modelSpan?.attributes['model.id']).toBe(SAMPLE_MODEL);
  });

  it('exports the trace as OTLP/HTTP JSON to the configured endpoint with the endpoint headers', async () => {
    const telemetry = await loadTelemetry();
    const scenario = await runTraceScenario(telemetry);

    expect(scenario.collector.requests.length).toBeGreaterThan(0);
    const exported = scenario.collector.requests.filter((request) => request.body.includes('resourceSpans'));
    expect(exported.length, 'at least one OTLP/HTTP JSON export').toBeGreaterThan(0);
    const traceId = scenario.spans[0]?.traceId ?? '';
    expect(traceId).toMatch(/^[0-9a-f]{32}$/);
    expect(scenario.spans.every((span) => /^[0-9a-f]{16}$/.test(span.spanId))).toBe(true);

    const headerServices = new Set(
      scenario.collector.requests
        .map((request) => request.headers['x-sample-service'])
        .filter((value): value is string => typeof value === 'string'),
    );
    expect(headerServices.size, 'TracerOptions.headers reach the exporter requests').toBeGreaterThan(0);
  });

  it('holds no message text anywhere in the exported trace', async () => {
    const telemetry = await loadTelemetry();
    const scenario = await runTraceScenario(telemetry);

    const raw = rawPayloadText(scenario.collector.requests);
    for (const marker of SECRET_MARKERS) expect(raw).not.toContain(marker);
    expect(raw).not.toContain(SECRET_MESSAGE);
    expect(raw).not.toContain(SECRET_REPLY);
    expect(JSON.stringify(scenario.spans)).not.toContain(SECRET_MESSAGE);
    expect(JSON.stringify(scenario.spans)).not.toContain(SECRET_REPLY);
    expect(contentKeyFaults(scenario.spans)).toEqual([]);
  });
});
