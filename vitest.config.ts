import { defineConfig } from 'vitest/config';

// Unit tests stand beside the code they test. The tests of a packet's rules are in tests/packets/<id>/.
export default defineConfig({
  test: {
    include: ['{packages,services,apps,products}/**/*.test.{ts,tsx}', 'tests/packets/**/*.test.ts'],
    exclude: [
      '**/node_modules/**',
      '**/dist/**',
      // Stryker needs a green start, and what a checker found in another packet may still be red.
      ...(process.env.STRYKER_MUTATOR_WORKER ? ['tests/packets/*/found/**'] : []),
    ],
    passWithNoTests: true,
    testTimeout: 20_000,
    // One packet's tests may not lean on what another left behind.
    isolate: true,
    restoreMocks: true,
    unstubEnvs: true,
  },
});
