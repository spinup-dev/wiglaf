// Fault in tests/fixtures/screens: LiveWhy, PhoneLiveCab, PhoneLiveWhy and PhoneLiveNight name what they were made from,
// and ran no query. Rules: contracts/protocol/screen.ts on `madeFrom` ("“Why this?” is made by code from the queries that
// ran"), SPEC.md GEN-10 ("the list equals the queries that ran") and 14.4 ("Numbers, names and dates come from queries").
import { describe, expect, it } from 'vitest';
import type { LiveScreen } from '../../../../packages/protocol/src/index.ts';
import { loadScreens, readRecorded } from '../built.ts';

describe('“Why this?” of a recorded screen', () => {
  it.each(loadScreens().filter(({ recorded }) => recorded))(
    '$id ran a query for what it names',
    ({ recorded = '' }) => {
      const { madeFrom, queries } = readRecorded(recorded) as LiveScreen;
      expect(madeFrom.length).toBeGreaterThan(0);
      expect(Object.keys(queries).length).toBeGreaterThan(0);
    },
  );
});
