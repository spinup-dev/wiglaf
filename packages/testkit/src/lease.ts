import type { Lease, Result } from '../../protocol/src/index.ts';
import { fail, okVoid } from './core.ts';

/** What a driver remembers of who may drive: the highest number it has seen. A newer one comes after a handover, and shuts the older out. */
export const checkLease = (known: { epoch: number }, lease: Lease): Result<void> => {
  if (lease.epoch < known.epoch) return fail('STALE_LEASE', `lease ${lease.epoch} is older than ${known.epoch}`);
  known.epoch = lease.epoch;
  return okVoid();
};
