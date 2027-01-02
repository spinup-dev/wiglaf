// What F11 builds, as its tests call it. Everything else about packages/telemetry is the builder's own.
//
// packages/telemetry is "Traces, numbers and alarms, with no message text" (spec section 15, OPS-6, OPS-7, OPS-10).
// It has three doors behind one front door (packages/telemetry/index.ts):
//
// 1. Traces (OPS-6). createTracer() instruments one small sample service. Four sample services in OPS-6.test.ts
//    call each other over real HTTP. The tracer propagates W3C trace context (the `traceparent` header) on its own
//    http() calls and reads it in serverSpan(), so one request makes ONE trace across all four services, from the
//    press route to the model span and back. Spans are exported as OTLP/HTTP JSON to TracerOptions.endpoint
//    (the hosted OTLP_ENDPOINT). Span attributes hold ids, names, durations, status and model name only: never the
//    words of a person's message or of a model answer. Call flush()/shutdown() before a test reads the collector.
//
// 2. Alarms (OPS-7). createAlarms() takes one OpsSignals reading at a time and evaluates the ten conditions in the
//    same order as spec 15. It calls the AlertSink exactly when a condition crosses from clear to bad, and does not
//    call it again while the reading stays bad. When the condition clears, a later bad reading is a new episode.
//    createWebhookSink() is the ALERT_WEBHOOK adapter. OPS_LIMITS holds the numbers the spec fixes: unclear acts
//    over 1%, house money at 80% of the day, a disk 80% full, and work waiting over a minute.
//
// 3. Outside check and status page (OPS-10). createOutsideCheck() probes a server from outside, one probe(at) per
//    minute (OUTSIDE_CHECK_INTERVAL_MS). Two failed minute probes open an incident and ring the AlertSink, which is
//    inside the 3 minute bound OUTAGE_RING_WITHIN_MS. createStatusPage() renders the check's StatusReport as JSON
//    (Accept: application/json) or as a small HTML page, so it can be mounted on a different server/domain
//    (status.<domain>) that stays up when the watched server is stopped.
//
// Time is always an argument (`at`), never read from the clock inside the rules. The only Date reads happen in the
// HTTP adapters (the status page handler), as at every transport edge.
import { existsSync, readFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export type Millis = number;

// ---------------------------------------------------------------- traces (OPS-6)
export type AttributeValue = string | number | boolean;
export type Attributes = Readonly<Record<string, AttributeValue>>;

export interface SpanHandle {
  setAttribute(key: string, value: AttributeValue): void;
}

export interface HttpRequestOptions {
  method?: 'GET' | 'POST';
  host: string;
  port: number;
  path: string;
  headers?: Readonly<Record<string, string>>;
  body?: string;
}

export interface HttpResponse {
  status: number;
  body: string;
}

export type HttpHandler = (req: IncomingMessage, res: ServerResponse) => void | Promise<void>;

export interface Tracer {
  readonly serviceName: string;
  /** Node HTTP edge: extracts the incoming trace context, starts a SERVER span named after `route`. */
  serverSpan(route: string, handler: HttpHandler): HttpHandler;
  /** Outbound HTTP: injects trace context and records a CLIENT span around the call. */
  http(options: HttpRequestOptions): Promise<HttpResponse>;
  /** One INTERNAL span around a piece of work, such as the model call. */
  span<T>(name: string, run: (span: SpanHandle) => Promise<T> | T, attributes?: Attributes): Promise<T>;
  flush(): Promise<void>;
  shutdown(): Promise<void>;
}

export interface TracerOptions {
  serviceName: string;
  /** Full OTLP/HTTP JSON traces endpoint. The test runs a collector on 127.0.0.1 and gives its address. */
  endpoint: string;
  headers?: Readonly<Record<string, string>>;
}

// ---------------------------------------------------------------- alarms (OPS-7)
export type AlarmId =
  | 'stray_machines'
  | 'unclear_acts'
  | 'signin_failures'
  | 'no_model'
  | 'audit_chain_broken'
  | 'house_budget_80'
  | 'disk_80_full'
  | 'backup_late'
  | 'work_waiting_60s'
  | 'mail_bounce';

/** Anything that rings the ops webhook, alarms and the whole-server-down check alike. */
export interface OpsAlert {
  id: string;
  title: string;
  /** Numbers and stable reason codes, never the words of a customer message. */
  detail: string;
  at: Millis;
  /** Same for the whole episode, so a retry of the delivery cannot ring twice. */
  dedupeKey: string;
  severity: 'warning' | 'critical';
}

export interface Alarm extends OpsAlert {
  id: AlarmId;
  value?: number;
  threshold?: number;
}

export type AlertSink = (alert: OpsAlert) => Promise<void> | void;

/** The four numbers the spec itself states, plus the two windows the engine is configured with. */
export interface OpsLimits {
  unclearActRate: number;
  houseSpendRatio: number;
  diskUsedRatio: number;
  workWaitingMs: number;
}

export interface AlarmThresholds {
  unclearActRate: number;
  houseSpendRatio: number;
  diskUsedRatio: number;
  workWaitingMs: number;
  /** Failed sign-ins in the reporting window that mean sign-in itself is failing. */
  signInFailures: number;
  /** A nightly backup older than this is late. */
  backupLateMs: number;
}

/** One reading of the whole house's numbers at `at`. Every field is a number or a boolean the callers measured. */
export interface OpsSignals {
  at: Millis;
  /** Machines left running with no lease (Hands.sweep strays). */
  straysRunning: number;
  unclearActs: number;
  totalActs: number;
  failedSignIns: number;
  /** Model candidates left after keys, privacy and providers. 0 is "no model left". */
  modelsAvailable: number;
  /** Result of verifying the audit log's hash chain. */
  auditChainOk: boolean;
  houseSpentUsd: number;
  houseDayLimitUsd: number;
  diskUsedBytes: number;
  diskTotalBytes: number;
  /** Newest successful backup, or null if none has ever completed. */
  lastBackupAt: Millis | null;
  /** Age of the oldest item waiting for a worker. */
  oldestWorkWaitingMs: number;
  /** Bounces reported by the mail provider since the last reading. */
  bouncedMails: number;
}

export interface Alarms {
  /** Evaluates one reading. Returns and delivers only the alarms that newly cross into bad. */
  observe(signals: OpsSignals): Promise<readonly Alarm[]>;
  /** What is currently bad and has not cleared. */
  active(): readonly Alarm[];
}

export interface CreateAlarmsOptions {
  deliver: AlertSink;
  /** Tests pass fixed windows. The package's own defaults apply when omitted. */
  thresholds?: Partial<AlarmThresholds>;
}

export interface WebhookSinkOptions {
  url: string;
  headers?: Readonly<Record<string, string>>;
}

// ---------------------------------------------------------------- outside check and status page (OPS-10)
export type ProbeReason = 'OK' | 'HTTP_ERROR' | 'UNREACHABLE' | 'TIMEOUT' | 'BAD_RESPONSE';

export interface HealthProbe {
  ok: boolean;
  at: Millis;
  httpStatus?: number;
  reasonCode: ProbeReason;
  /** The underlying reason in one line, for the incident and the status page. */
  detail: string;
}

export interface ComponentStatus {
  name: string;
  status: 'up' | 'down';
  reasonCode?: ProbeReason;
  detail: string;
  checkedAt: Millis;
}

export interface IncidentView {
  id: string;
  service: string;
  status: 'down' | 'up';
  openedAt: Millis;
  updatedAt: Millis;
  reasonCode: ProbeReason;
  /** The human-readable why, shown on the status page. */
  reason: string;
  downChecks: number;
}

export interface StatusReport {
  page: string;
  generatedAt: Millis;
  status: 'operational' | 'degraded' | 'down';
  components: readonly ComponentStatus[];
  incidents: readonly IncidentView[];
}

export interface OutsideCheck {
  /** One outside minute probe. Consecutive failures open an incident and ring once. */
  probe(at: Millis): Promise<HealthProbe>;
  report(): StatusReport;
  incidents(): readonly IncidentView[];
}

export interface OutsideCheckOptions {
  /** Name of the watched component on the status page, e.g. "gateway". */
  name: string;
  /** Full health URL the outside check asks every minute. */
  url: string;
  ring: AlertSink;
  everyMs?: number;
  failuresToRing?: number;
}

export interface StatusSource {
  report(): StatusReport;
}

export interface StatusPage {
  handler: HttpHandler;
  report(): StatusReport;
}

export interface StatusPageOptions {
  /** Page name shown in the HTML title and the JSON `page` field. */
  page?: string;
}

// ---------------------------------------------------------------- the front door
export interface TelemetryModule {
  createTracer(options: TracerOptions): Tracer;
  createAlarms(options: CreateAlarmsOptions): Alarms;
  createWebhookSink(options: WebhookSinkOptions): AlertSink;
  ALARM_IDS: readonly AlarmId[];
  OPS_LIMITS: OpsLimits;
  createOutsideCheck(options: OutsideCheckOptions): OutsideCheck;
  createStatusPage(source: StatusSource, options?: StatusPageOptions): StatusPage;
  OUTSIDE_CHECK_INTERVAL_MS: number;
  OUTAGE_RING_WITHIN_MS: number;
  OUTAGE_FAILURES_TO_RING: number;
}

export const HERE = join(import.meta.dirname, '../../..');
export const TELEMETRY_FOLDER = 'packages/telemetry';

/** The front door: what package.json exports, the root index.ts, or the src/index.ts most packages use. */
const telemetryDoor = (): string => {
  const manifest = join(HERE, TELEMETRY_FOLDER, 'package.json');
  if (existsSync(manifest)) {
    const { exports } = JSON.parse(readFileSync(manifest, 'utf8')) as {
      exports?: string | Record<string, unknown>;
    };
    const door = typeof exports === 'object' && exports !== null ? exports['.'] : exports;
    if (typeof door === 'string' && existsSync(join(HERE, TELEMETRY_FOLDER, door))) return door;
  }
  for (const candidate of ['index.ts', 'src/index.ts']) {
    if (existsSync(join(HERE, TELEMETRY_FOLDER, candidate))) return candidate;
  }
  throw new Error(`not built: F11. There is no ${TELEMETRY_FOLDER}/index.ts or src/index.ts`);
};

const FUNCTION_EXPORTS = [
  'createTracer',
  'createAlarms',
  'createWebhookSink',
  'createOutsideCheck',
  'createStatusPage',
] as const satisfies readonly (keyof TelemetryModule)[];

const VALUE_EXPORTS = [
  'ALARM_IDS',
  'OPS_LIMITS',
  'OUTSIDE_CHECK_INTERVAL_MS',
  'OUTAGE_RING_WITHIN_MS',
  'OUTAGE_FAILURES_TO_RING',
] as const satisfies readonly (keyof TelemetryModule)[];

let cached: TelemetryModule | undefined;

/** Every F11 test calls this first, so a missing package fails as "not built: F11", not as a broken import. */
export const loadTelemetry = async (): Promise<TelemetryModule> => {
  if (cached) return cached;
  const door = telemetryDoor();
  const path = join(HERE, TELEMETRY_FOLDER, door);
  const mod = (await import(/* @vite-ignore */ pathToFileURL(path).href)) as Partial<TelemetryModule>;
  const missingFunction = FUNCTION_EXPORTS.find((name) => typeof mod[name] !== 'function');
  if (missingFunction) throw new Error(`not built: F11. ${TELEMETRY_FOLDER}/${door} gives no ${missingFunction}`);
  const missingValue = VALUE_EXPORTS.find((name) => mod[name] === undefined);
  if (missingValue) throw new Error(`not built: F11. ${TELEMETRY_FOLDER}/${door} gives no ${missingValue}`);
  cached = mod as TelemetryModule;
  return cached;
};
