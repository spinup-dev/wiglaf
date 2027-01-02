// SGN-2: No account without a yes to the terms. K03 refuses to make one without it. Here the pages show what the yes is to, and
// send it with the version that was shown. Pressing a way in is the yes, as the words of the mockups say: "By going on you agree".
import { expect, PAGES, PAPERS, pressWay, SEND, test, WAYS, whereTo } from './page.ts';

const YES = PAPERS.map(({ document, version }) => ({ document, version }));

for (const page of PAGES) {
  test(`SGN-2, ${page.path}: both papers stand there with a link, and nothing is sent before a press`, async ({
    visitor,
  }) => {
    await visitor.openReady(page.path);
    for (const [words, { url }] of [
      [/terms/i, PAPERS[0]],
      [/privacy/i, PAPERS[1]],
    ] as const) {
      const link = visitor.page.getByRole('link', { name: words });
      await expect(link).toBeVisible();
      expect(whereTo(await link.getAttribute('href')).href).toBe(url);
    }
    expect(visitor.server.sent()).toEqual([]);
  });

  for (const way of WAYS)
    test(`SGN-2, ${page.path}: coming in by ${way} says yes to both, in the version that was shown`, async ({
      visitor,
    }) => {
      await visitor.openReady(page.path);
      const { note } = await pressWay(visitor, page, way);
      const agreed = [...((note?.agreed as { document: string }[] | undefined) ?? [])];
      expect(agreed.sort((a, b) => b.document.localeCompare(a.document))).toEqual(YES);
      // What a new person's workspace starts with (SPEC.md 5.1). Chrome still calls this zone by its older name.
      expect(note?.timeZone).toMatch(/^Asia\/(Kolkata|Calcutta)$/);
    });
}

test('SGN-2: what was typed is no yes, and neither is opening the page with an address in it', async ({ visitor }) => {
  await visitor.openReady('/sign-up?email=tara@harbour.example');
  await visitor.field.fill('tara@harbour.example');
  await visitor.field.blur();
  await expect(visitor.at(SEND)).toBeVisible();
  expect(visitor.server.sent()).toEqual([]);
});
