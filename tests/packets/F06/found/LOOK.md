# F06, a second look

In work. What needs a browser is in `seen.spec.ts`, and hasn't been seen yet: this machine has none, and CI runs it.

- Another ground under much of a page, painted into the pictures of the mockups: `pnpm exec vitest run tests/packets/F06/found/grounds.test.ts`. Up to 64% of the picture is another color, and the check says nothing.
- An icon that nobody drew, and one of twice the size: `pnpm exec vitest run tests/packets/F06/found/things.test.ts -t icon`. Neither is found.
- Words that stand in a field: `pnpm exec vitest run tests/packets/F06/found/things.test.ts -t field`. Nobody measures them.
- A color that runs from one to another: `pnpm exec vitest run tests/packets/F06/found/things.test.ts -t coral`. Then none is compared.
- Parts of a group with a name that ends in no number: `pnpm exec vitest run tests/packets/F06/found/moving.test.ts -t group`. Nobody looks at them.
- Colors that never change or are nearly see-through: `pnpm exec vitest run tests/packets/F06/found/moving.test.ts -t color`. Both pass.
- A part that also moves where the drawing stands still: `pnpm exec vitest run tests/packets/F06/found/moving.test.ts -t slides`. It passes.
- A row of the table that begins with Page: `pnpm exec vitest run tests/packets/F06/found/tables.test.ts`. It's taken for the head.
- Everything that needs a browser: `PACKET=F06 tests/node_modules/.bin/playwright test -c tests/visual/playwright.config.ts seen`. Not seen yet.
