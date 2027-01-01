# The reviewer's list

Read the spec rule first, then the test, then the code. You're looking for a reason to send it back.

1. Does a test prove each rule the packet lists? Break the code by hand in one place. Does a test fail?
2. Could someone replace this package by reading only its `index.ts`?
3. Is anything here said somewhere else already? Run `pnpm find`.
4. Is each pattern answering a real problem? Would plain code be clearer?
5. What happens with nothing, one, and a thousand? Offline? Twice at once? Halfway through?
6. Can a customer reach another customer's data through this? Can outside text cause an act?
7. Is there a way for a secret or private text to get into a log, an event, a prompt or a file name?
8. Do the names say what the person would say?
9. Does the screen match the mockup in both themes, at 320 px wide and at 200% text?
10. Did any check get weaker? Any new `ignore`, skipped test, raised limit or touched test file? Then it's a no.

Write `tests/packets/<id>/found/LOOK.md`: at least 8 things you tried, one line each, with the command that does it. Each fault becomes a test beside it, which says the file and line, what goes wrong for a person, and the rule it breaks. Don't fix it yourself.
