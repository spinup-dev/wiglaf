// The ten OPS-7 alarms as the spec lists them, one fixed reading of the house's numbers, and small builders that
// make exactly one condition bad. Thresholds the spec does not fix (sign-in failures, backup lateness) are explicit
// test windows, so the contract never depends on a default the builder chose.
import type { AlarmId, Alarms, AlarmThresholds, AlertSink, OpsSignals, TelemetryModule } from './built.ts';

/** Tuesday, January 5, 2027, 9:10 AM in Kolkata, as elsewhere in the packet tests. */
export const AT = Date.UTC(2027, 0, 5, 3, 40);

/** The ten alarms, in the order spec section 15 names them. */
export const TEN_IDS: readonly AlarmId[] = [
  'stray_machines',
  'unclear_acts',
  'signin_failures',
  'no_model',
  'audit_chain_broken',
  'house_budget_80',
  'disk_80_full',
  'backup_late',
  'work_waiting_60s',
  'mail_bounce',
];

export const TEST_THRESHOLDS: AlarmThresholds = {
  unclearActRate: 0.01,
  houseSpendRatio: 0.8,
  diskUsedRatio: 0.8,
  workWaitingMs: 60_000,
  signInFailures: 1,
  backupLateMs: 24 * 60 * 60_000,
};

/** Every number well inside its limit: no alarm may fire. */
export const cleanSignals = (at: number = AT): OpsSignals => ({
  at,
  straysRunning: 0,
  unclearActs: 0,
  totalActs: 100,
  failedSignIns: 0,
  modelsAvailable: 3,
  auditChainOk: true,
  houseSpentUsd: 10,
  houseDayLimitUsd: 30,
  diskUsedBytes: 100,
  diskTotalBytes: 1000,
  lastBackupAt: at,
  oldestWorkWaitingMs: 0,
  bouncedMails: 0,
});

/** Every condition bad at once, so one reading must ring all ten. */
export const badSignals = (at: number = AT): OpsSignals => ({
  at,
  straysRunning: 2,
  unclearActs: 5,
  totalActs: 100,
  failedSignIns: 9,
  modelsAvailable: 0,
  auditChainOk: false,
  houseSpentUsd: 25,
  houseDayLimitUsd: 30,
  diskUsedBytes: 900,
  diskTotalBytes: 1000,
  lastBackupAt: at - 48 * 60 * 60_000,
  oldestWorkWaitingMs: 120_000,
  bouncedMails: 2,
});

/** The one field group that makes `id` bad, on top of a clean reading. */
export const oneBad = (id: AlarmId, at: number = AT): OpsSignals => {
  const signals = cleanSignals(at);
  switch (id) {
    case 'stray_machines':
      return { ...signals, straysRunning: 1 };
    case 'unclear_acts':
      return { ...signals, unclearActs: 2, totalActs: 100 };
    case 'signin_failures':
      return { ...signals, failedSignIns: 1 };
    case 'no_model':
      return { ...signals, modelsAvailable: 0 };
    case 'audit_chain_broken':
      return { ...signals, auditChainOk: false };
    case 'house_budget_80':
      return { ...signals, houseSpentUsd: 24, houseDayLimitUsd: 30 };
    case 'disk_80_full':
      return { ...signals, diskUsedBytes: 800, diskTotalBytes: 1000 };
    case 'backup_late':
      return { ...signals, lastBackupAt: at - (TEST_THRESHOLDS.backupLateMs + 60_000) };
    case 'work_waiting_60s':
      return { ...signals, oldestWorkWaitingMs: 60_001 };
    case 'mail_bounce':
      return { ...signals, bouncedMails: 1 };
  }
};

export interface EdgeCase {
  id: AlarmId;
  label: string;
  patch: Partial<OpsSignals>;
}

/** Values exactly on, or just under, each stated line. "Over 1%" and "over a minute" are strict; "at 80%" is not. */
export const EDGE_CASES: readonly EdgeCase[] = [
  { id: 'unclear_acts', label: '1% exactly is not over 1%', patch: { unclearActs: 1, totalActs: 100 } },
  { id: 'house_budget_80', label: 'just under 80% stays quiet', patch: { houseSpentUsd: 23.99, houseDayLimitUsd: 30 } },
  { id: 'disk_80_full', label: '79.9% full stays quiet', patch: { diskUsedBytes: 799, diskTotalBytes: 1000 } },
  { id: 'work_waiting_60s', label: '60 seconds exactly is not over a minute', patch: { oldestWorkWaitingMs: 60_000 } },
  {
    id: 'backup_late',
    label: 'exactly one day old is not yet late',
    patch: { lastBackupAt: AT - TEST_THRESHOLDS.backupLateMs },
  },
];

export interface Recorder {
  sent: Parameters<AlertSink>[0][];
  sink: AlertSink;
}

/** Collects every alert the engine delivers, for count and payload assertions. */
export const recorder = (): Recorder => {
  const sent: Recorder['sent'] = [];
  return { sent, sink: (alert) => void sent.push(alert) };
};

export const makeAlarms = (
  telemetry: TelemetryModule,
  sink: AlertSink,
  thresholds: AlarmThresholds = TEST_THRESHOLDS,
): Alarms => telemetry.createAlarms({ deliver: sink, thresholds });

/** Alarm ids in a delivery list, sorted for set comparison. */
export const idsOf = (alarms: readonly { id: string }[]): string[] => alarms.map((alarm) => alarm.id).sort();
