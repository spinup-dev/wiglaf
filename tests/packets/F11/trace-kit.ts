// Four small sample HTTP services (gateway, actors, tools, model) that forward one request down the line and the
// answer back. They stand in for the real press -> gateway -> actors -> tools/model path until Q01 reads the real one.
// Each uses packages/telemetry's Tracer; nothing here knows how the tracer exports.
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { HttpHandler, TelemetryModule, Tracer } from './built.ts';
import {
  type CallResult,
  type Collector,
  call,
  listen,
  readBody,
  sendJson,
  startCollector,
  waitFor,
} from './http-kit.ts';
import { type OtlpSpan, parseOtlp } from './otlp-kit.ts';

export const SERVICE_NAMES = ['gateway', 'actors', 'tools', 'model'] as const;
export type ServiceName = (typeof SERVICE_NAMES)[number];

export const SAMPLE_MODEL = 'sample-model-1';
/** The words of the person's message and of the model answer. They must never appear in an exported trace. */
export const SECRET_MESSAGE = 'Quiet otters carry a brass key ZXQW-7741 at midnight.';
export const SECRET_REPLY = 'The brass key fits the blue cabinet REPLY-9920.';
export const SECRET_MARKERS = ['ZXQW-7741', 'REPLY-9920', 'brass key'];

interface WireBody {
  message?: unknown;
  reply?: unknown;
  via?: unknown;
}

const wireOf = (text: string): WireBody => {
  try {
    return JSON.parse(text) as WireBody;
  } catch {
    return {};
  }
};

const viaOf = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];

const tracers = new Set<Tracer>();

/** Flush every sample tracer. Idempotent; the test's afterEach calls it even after a failed assertion. */
export const shutdownAllTracers = async (): Promise<void> => {
  const all = [...tracers];
  tracers.clear();
  await Promise.all(all.map((tracer) => tracer.shutdown().catch(() => undefined)));
};

interface ServiceOptions {
  telemetry: TelemetryModule;
  name: ServiceName;
  endpoint: string;
  downstreamPort?: number;
}

const listenerFor =
  (handler: HttpHandler) =>
  (req: IncomingMessage, res: ServerResponse): void => {
    void Promise.resolve(handler(req, res)).catch((error: unknown) => {
      if (res.headersSent) {
        res.destroy();
        return;
      }
      sendJson(res, 500, { error: error instanceof Error ? error.message : 'sample service failed' });
    });
  };

/** One sample service. Started last-to-first so each knows the port of the service it calls. */
const startService = async (options: ServiceOptions) => {
  const { telemetry, name, endpoint } = options;
  const tracer = telemetry.createTracer({ serviceName: name, endpoint, headers: { 'x-sample-service': name } });
  tracers.add(tracer);
  const route = name === 'gateway' ? 'POST /press' : 'POST /hop';

  const handler: HttpHandler = tracer.serverSpan(route, async (req, res) => {
    const incoming = wireOf(await readBody(req));
    const message = typeof incoming.message === 'string' ? incoming.message : '';

    if (name === 'model') {
      const reply = await tracer.span('model.generate', async () => SECRET_REPLY, {
        'model.id': SAMPLE_MODEL,
        'gen_ai.operation.name': 'chat',
      });
      sendJson(res, 200, { reply, via: ['model'] });
      return;
    }

    const port = options.downstreamPort;
    if (port === undefined) throw new Error(`${name} has no downstream service`);
    const upstream = await tracer.http({
      method: 'POST',
      host: '127.0.0.1',
      port,
      path: '/hop',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ message }),
    });
    const answer = wireOf(upstream.body);
    sendJson(res, upstream.status, {
      reply: typeof answer.reply === 'string' ? answer.reply : '',
      via: [...viaOf(answer.via), name],
    });
  });

  const handle = await listen(listenerFor(handler));
  return { name, port: handle.port, url: handle.url };
};

export interface SampleChain {
  gatewayPort: number;
  services: { name: ServiceName; port: number }[];
}

/** model -> tools -> actors -> gateway, started in that order. */
export const startChain = async (telemetry: TelemetryModule, endpoint: string): Promise<SampleChain> => {
  const model = await startService({ telemetry, name: 'model', endpoint });
  const tools = await startService({ telemetry, name: 'tools', endpoint, downstreamPort: model.port });
  const actors = await startService({ telemetry, name: 'actors', endpoint, downstreamPort: tools.port });
  const gateway = await startService({ telemetry, name: 'gateway', endpoint, downstreamPort: actors.port });
  return { gatewayPort: gateway.port, services: [gateway, actors, tools, model] };
};

export interface TraceScenario {
  collector: Collector;
  press: CallResult;
  answer: WireBody;
  via: string[];
  spans: OtlpSpan[];
}

/** Starts collector and chain, sends the press, flushes and parses the exported trace. */
export const runTraceScenario = async (telemetry: TelemetryModule): Promise<TraceScenario> => {
  const collector = await startCollector();
  const chain = await startChain(telemetry, collector.url);
  const press = await call({
    method: 'POST',
    host: '127.0.0.1',
    port: chain.gatewayPort,
    path: '/press',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ message: SECRET_MESSAGE }),
  });
  await shutdownAllTracers();
  const spans = await waitFor(() => parseOtlp(collector.requests), SERVICE_NAMES.length, 5000);
  const answer = wireOf(press.body);
  return { collector, press, answer, via: viaOf(answer.via), spans };
};

/** A broken parent chain for one span, or undefined when it reaches a root. */
const parentChainFault = (span: OtlpSpan, byId: ReadonlyMap<string, OtlpSpan>): string | undefined => {
  let parentId = span.parentSpanId;
  let hops = 0;
  while (parentId) {
    const parent = byId.get(parentId);
    if (!parent) return `span ${span.name} points at a missing parent ${parentId}`;
    parentId = parent.parentSpanId;
    hops += 1;
    if (hops > 64) return 'the span parent chain loops';
  }
  return undefined;
};

/** Why the trace is not one connected tree across the four services; empty means it is. */
export const traceFaults = (spans: readonly OtlpSpan[]): string[] => {
  const faults: string[] = [];
  if (spans.length < SERVICE_NAMES.length) faults.push(`expected spans from four services, got ${spans.length}`);
  const traceIds = new Set(spans.map((span) => span.traceId));
  if (traceIds.size !== 1) faults.push(`the request made ${traceIds.size} traces instead of one`);
  const byId = new Map(spans.map((span) => [span.spanId, span]));
  const roots = spans.filter((span) => !span.parentSpanId);
  if (roots.length !== 1) faults.push(`expected one root span, found ${roots.length}`);
  for (const span of spans) {
    const fault = parentChainFault(span, byId);
    if (fault) faults.push(fault);
  }
  return faults;
};
