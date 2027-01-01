# Testing

| Level | For | Time | Tool |
| --- | --- | --- | --- |
| Unit | Rules in `domain/` | Under 10 ms each | Vitest, fast-check, `cargo test` |
| Contract | An adapter keeps its port's promise. The same suite runs on the real one and the fake | Under 1 s | Vitest, Testcontainers |
| Crash | Kill it at each step, start again, look at the outside world | Seconds | Vitest, with the program as a child process |
| Screen | The app against the mockup, both themes | Seconds | Playwright on the web, an Android emulator for the phone |
| Whole | A person's day, start to end, with fakes | A minute | Playwright |
| Real | The few that need real accounts | When keys exist | `tests/live` |

**Where it lies.** A packet's tests are in `tests/packets/<id>/`, one file for one rule, named after its id. The table in section 16 of `SPEC.md` has the ending for each kind. Your own unit tests are in your package's `test/`. The shared suites (`packages/testkit/suites`, cases in `contracts/suites.md`) are called with your driver, adapter or block, never copied.

- Write the test first. It must fail for the right reason before the code exists: `not built: K05`, or a failed expectation. Not a missing file.
- Test what it does, not how. If a rename breaks a test, the test was wrong.
- Every fault found later becomes a test before it's fixed.
- Time, ids and random numbers are fixed (`packages/testkit`). No sleeps. Wait for an event.
- A test that passes sometimes is broken. If it's in your own package, fix it the same day. If it's under `tests/`, `ask` with two runs that differ: nobody deletes it to get on.
- A fake is a real small implementation with its own contract test. Don't mock our own code.
- Property tests for anything with many inputs: parsers, hashes, routing, money, permissions.
- Tests of how well the AI does (`evals`) have a pass mark and run 3 times. They aren't unit tests, and unit tests never call a model.
