import { expect, test, type Page } from '@playwright/test';

/** The page as visitors get it, over https. The test server is plain http, where nothing is sent. */
async function visit(page: Page, status = 204) {
  const sent: { kind: string; [k: string]: unknown }[] = [];
  await page.route('https://bp.test/**', async r => {
    const url = r.request().url();
    if (url.endsWith('/api/record')) { sent.push(r.request().postDataJSON()); return r.fulfill({ status }); }
    return r.fulfill({ response: await r.fetch({ url: url.replace('https://bp.test', 'http://localhost:4183') }) });
  });
  await page.goto('https://bp.test/?seed=5');
  return sent;
}

test('a new game is counted once, and a reload is not', async ({ page }) => {
  const sent = await visit(page);
  await page.getByRole('button', { name: 'New game' }).click();
  await expect.poll(() => sent.length).toBe(1);
  expect(sent[0]).toMatchObject({ kind: 'start', seed: 5 });
  await page.reload();
  await expect(page.locator('.status')).toBeVisible();
  expect(sent).toHaveLength(1);
});

test('an error on the page is reported once, and the game goes on when the collector is down', async ({ page }) => {
  const sent = await visit(page, 500);
  await page.getByRole('button', { name: 'New game' }).click();
  await page.evaluate(() => { for (let i = 0; i < 3; i++) dispatchEvent(new ErrorEvent('error', { error: new Error('Broken on purpose'), filename: location.origin + '/assets/x.js' })); });
  await expect.poll(() => sent.filter(s => s.kind === 'crash').length).toBe(1);
  expect(sent.find(s => s.kind === 'crash')).toMatchObject({ reason: 'Broken on purpose', seed: 5 });
  await expect(page.locator('.status')).toBeVisible();
});

test('a visitor who asks not to be tracked is not counted', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'globalPrivacyControl', { value: true }));
  const sent = await visit(page);
  await page.getByRole('button', { name: 'New game' }).click();
  await expect(page.locator('.status')).toBeVisible();
  await page.waitForTimeout(400);
  expect(sent).toEqual([]);
});

test('the title page says what is recorded', async ({ page }) => {
  await page.goto('/');
  await page.getByText('What this page records').click();
  await expect(page.locator('.records')).toContainText('no words you type');
});
