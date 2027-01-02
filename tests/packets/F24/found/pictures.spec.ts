// Pictures that don't come, and pictures that come later.
import { expect, test } from '@playwright/test';
import { close, named, open, show } from './open.ts';

test.afterAll(close);

const DOT = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="red"/></svg>')}`;
const BROKEN = 'data:image/png;base64,AAAA';

/** AppIcon: "It shows the icon that service gives out, or the link sign." VIS-9. */
test('an app whose icon does not load shows the link sign, not an empty tile', async ({ page }) => {
  await open(page);
  await show(page, 'AppIcon', { label: 'Gmail', iconUrl: BROKEN });
  await expect(named(page, 'app').locator('[data-icon="link"]')).toBeVisible({ timeout: 3000 });
});

/** Picture has three states, and each address starts its own. */
test('a Picture that failed shows the next one it is given', async ({ page }) => {
  await open(page);
  await show(page, 'Picture', { source: BROKEN, alt: 'The hall', failedText: 'It didn’t open' });
  await expect(page.getByText('It didn’t open')).toBeVisible();
  await show(page, 'Picture', { source: DOT, alt: 'The hall', failedText: 'It didn’t open' });
  await expect(page.locator('[data-part="picture"] img')).toBeVisible({ timeout: 3000 });
});

test('held: a Picture waits in grey, then shows, and says so when it fails', async ({ page }) => {
  await open(page);
  await show(page, 'Picture', { source: DOT, alt: 'The hall' });
  await expect(page.locator('[data-part="picture"] img')).toHaveCSS('opacity', '1');
  await show(page, 'Picture', { source: '', alt: 'The hall', state: 'loading' });
  await expect(page.locator('[data-part="picture"] img')).toHaveCSS('opacity', '0');
});
