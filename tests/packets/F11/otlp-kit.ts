// Reads the OTLP/HTTP JSON that packages/telemetry exports, into one flat list of spans.
// The walk is tolerant of which optional fields the exporter fills, but keeps the OTLP shape:
// resourceSpans[].resource.attributes(service.name) -> scopeSpans[].spans[].
import type { CollectedRequest } from './http-kit.ts';

export interface OtlpSpan {
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  name: string;
  kind: number;
  service: string;
  attributes: Record<string, unknown>;
  startNanos?: string;
  endNanos?: string;
  statusCode?: number;
}

const asRecord = (value: unknown): Record<string, unknown> | undefined =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : undefined;

const asArray = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

const asString = (value: unknown): string | undefined => (typeof value === 'string' ? value : undefined);

/** One OTLP AnyValue: { stringValue } | { intValue } | { boolValue } | { doubleValue } | ... */
const anyValue = (value: unknown): unknown => {
  const record = asRecord(value);
  if (!record) return undefined;
  if ('stringValue' in record) return record.stringValue;
  if ('intValue' in record) return record.intValue;
  if ('boolValue' in record) return record.boolValue;
  if ('doubleValue' in record) return record.doubleValue;
  if ('bytesValue' in record) return record.bytesValue;
  if ('arrayValue' in record) return asArray(asRecord(record.arrayValue)?.values).map(anyValue);
  if ('kvlistValue' in record) return attributesOf(asRecord(record.kvlistValue)?.attributes);
  return undefined;
};

/** OTLP KeyValue[] ({ key, value }) to a plain object. */
const attributesOf = (list: unknown): Record<string, unknown> => {
  const out: Record<string, unknown> = {};
  for (const item of asArray(list)) {
    const kv = asRecord(item);
    const key = asString(kv?.key);
    if (key) out[key] = anyValue(kv?.value);
  }
  return out;
};

const serviceNameOf = (resource: unknown): string => {
  const attrs = attributesOf(asRecord(resource)?.attributes);
  const name = attrs['service.name'];
  return typeof name === 'string' ? name : 'unknown';
};

const spanOf = (raw: unknown, service: string): OtlpSpan | undefined => {
  const s = asRecord(raw);
  const traceId = asString(s?.traceId);
  const spanId = asString(s?.spanId);
  const name = asString(s?.name);
  if (!traceId || !spanId || !name) return undefined;
  const parentSpanId = asString(s?.parentSpanId);
  const startNanos = asString(s?.startTimeUnixNano);
  const endNanos = asString(s?.endTimeUnixNano);
  const status = asRecord(s?.status);
  const statusCode = typeof status?.code === 'number' ? status.code : undefined;
  return {
    traceId,
    spanId,
    name,
    kind: typeof s?.kind === 'number' ? s.kind : 0,
    service,
    attributes: attributesOf(s?.attributes),
    ...(parentSpanId ? { parentSpanId } : {}),
    ...(startNanos ? { startNanos } : {}),
    ...(endNanos ? { endNanos } : {}),
    ...(statusCode !== undefined ? { statusCode } : {}),
  };
};

/** Every span inside one resourceSpans entry, stamped with its resource's service.name. */
const spansOfResource = (resourceSpan: unknown): OtlpSpan[] => {
  const rs = asRecord(resourceSpan);
  const service = serviceNameOf(rs?.resource);
  const spans: OtlpSpan[] = [];
  for (const scopeSpan of asArray(rs?.scopeSpans)) {
    for (const rawSpan of asArray(asRecord(scopeSpan)?.spans)) {
      const span = spanOf(rawSpan, service);
      if (span) spans.push(span);
    }
  }
  return spans;
};

const parseBody = (text: string): unknown => {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
};

/** Parse every collected request body. Bodies that are not OTLP JSON are skipped, not thrown over. */
export const parseOtlp = (requests: readonly CollectedRequest[]): OtlpSpan[] =>
  requests.flatMap((req) => {
    const root = asRecord(parseBody(req.body));
    return asArray(root?.resourceSpans).flatMap(spansOfResource);
  });

/** The raw text of every exported payload, for the no-message-text scan. */
export const rawPayloadText = (requests: readonly CollectedRequest[]): string => requests.map((r) => r.body).join('\n');
