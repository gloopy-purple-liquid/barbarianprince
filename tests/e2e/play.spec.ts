import { expect, test, type Page } from '@playwright/test';

const start = async (page: Page, seed = 1) => {
  await page.goto(`/?seed=${seed}`);
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByRole('button', { name: 'Go on' }).click();
};
const menu = (page: Page) => page.getByRole('button', { name: 'Menu' }).click();
/** Click through dice until the first morning. */
const toMorning = async (page: Page) => {
  // Wit & wiles, the purse (read off a table, so it waits), and the starting place.
  for (const name of [/^Roll/, /^Roll/, 'Go on', /^Roll/, 'Go on']) await page.getByRole('button', { name }).click();
  await expect(page.getByText('What will you do today?')).toBeVisible();
};
const logLines = async (page: Page) => {
  await page.getByRole('tab', { name: 'Journey' }).click();
  const n = await page.getByRole('tabpanel').getByRole('listitem').count();
  await page.getByRole('tab', { name: 'Booklet' }).click();
  return n;
};

test('a new game opens on e001 and puts the token on the start hex', async ({ page }) => {
  await start(page);
  await expect(page.getByRole('heading', { name: /The Adventure Begins|Your Character/ })).toBeVisible();
  await toMorning(page);
  await expect(page.getByTestId('token')).toHaveAttribute('data-hex', /^(0101|0701|0901|1301|1501|1801)$/);
  await expect(page.getByText(/Reaper Miniatures/).first()).toBeVisible();
});

test('travel shows the legal hexes with their numbers', async ({ page }) => {
  await start(page);
  await toMorning(page);
  await page.getByRole('button', { name: 'Travel' }).click();
  const choices = page.getByTestId('destination');
  const n = await choices.count();
  expect(n).toBeGreaterThan(1);
  await expect(page.locator('svg [data-legal]')).toHaveCount(n);
  await expect(choices.first()).toContainText(/(Lost \d+\+|Road).*Event \d+\+/);
  const id = await choices.first().getAttribute('data-hex');
  await page.locator(`svg [data-legal="${id}"]`).focus();
  await expect(page.getByTestId('hex-info')).toContainText(id!);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: /^Roll/ })).toBeVisible();
});

test('a roll shows dice, modifiers and total, and a double click counts once', async ({ page }) => {
  await start(page);
  const before = await logLines(page);
  await page.getByRole('button', { name: /^Roll/ }).dblclick();
  await expect(page.getByTestId('happened').getByTestId('die').first()).toBeVisible();
  // One roll line and one line saying what it means.
  expect(await logLines(page)).toBe(before + 2);
});

test('a reload brings back the same prompt', async ({ page }) => {
  await start(page);
  await toMorning(page);
  await page.getByRole('button', { name: 'Travel' }).click();
  const hexes = await page.getByTestId('destination').allTextContents();
  await page.goto('/');
  await expect(page.getByTestId('destination').first()).toBeVisible();
  expect(await page.getByTestId('destination').allTextContents()).toEqual(hexes);
});

test('the first day can be played with the keyboard alone', async ({ page }) => {
  await page.goto('/?seed=4');
  await page.getByRole('button', { name: 'New game' }).focus();
  await page.keyboard.press('Enter');
  for (let i = 0; i < 60 && !(await page.getByText('Week 1, day 2').isVisible()); i++) {
    // The main button has the focus; a by-hand panel is confirmed the same way.
    await expect(page.locator('[data-prompt] :focus')).toHaveCount(1);
    await page.keyboard.press('Enter');
  }
  await expect(page.getByText('Week 1, day 2')).toBeVisible();
});

test('references open and close without disturbing the game', async ({ page }) => {
  await start(page);
  await toMorning(page);
  await page.getByRole('tabpanel').getByRole('button', { name: 'r204' }).first().click();
  await expect(page.getByRole('heading', { name: /Travel/ })).toBeVisible();
  await page.getByRole('button', { name: /^Back to/ }).click();
  await expect(page.getByRole('heading', { name: /Daily Actions/ })).toBeVisible();
});

for (const [what, save] of [['damaged', '{oops'], ['old', JSON.stringify({ version: 'old', seed: 1, opts: {}, answers: [] })]] as const)
  test(`a ${what} save is kept and explained`, async ({ page }) => {
    await page.addInitScript(s => { if (!sessionStorage.once) { localStorage['bp.save'] = s; sessionStorage.once = '1'; } }, save);
    await page.goto('/');
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Download save' })).toBeVisible();
    await page.getByRole('button', { name: 'New game' }).click();
    await expect(page.getByRole('button', { name: 'Go on' })).toBeVisible();
  });

test('the last game sets the wit & wiles on offer', async ({ page }) => {
  await page.addInitScript(() => { localStorage['bp.lastResult'] = JSON.stringify({ won: false, wits: 4 }); });
  await page.goto('/');
  await expect(page.getByLabel(/wit & wiles of 5/)).toBeVisible();
  await page.evaluate(() => 0);
  await page.addInitScript(() => { localStorage['bp.lastResult'] = JSON.stringify({ won: true, wits: 4 }); });
  await page.goto('/');
  await expect(page.getByLabel(/wit & wiles of 3/)).toBeVisible();
});

const mapView = (page: Page) => page.locator('.map svg').evaluate(e => { const [x, y, w, h] = e.getAttribute('viewBox')!.split(' ').map(Number); return { x, y, w, h }; });

test('a trackpad swipe zooms the map gently', async ({ page }) => {
  await start(page);
  await toMorning(page);
  const before = (await mapView(page)).w;
  await page.locator('.map svg').hover();
  for (let i = 0; i < 20; i++) await page.mouse.wheel(0, 8);
  await expect.poll(async () => (await mapView(page)).w).toBeGreaterThan(before * 1.05);
  await page.waitForTimeout(200);
  expect((await mapView(page)).w).toBeLessThan(before * 1.6);
});

test('Find me brings back both the place and the zoom', async ({ page }) => {
  await start(page);
  await toMorning(page);
  await page.locator('.map svg').hover();
  for (let i = 0; i < 12; i++) await page.mouse.wheel(0, 100);
  await expect.poll(async () => (await mapView(page)).w).toBeGreaterThan(1800);
  await page.getByRole('button', { name: 'Find me' }).click();
  await expect.poll(async () => Math.round((await mapView(page)).w)).toBe(1100);
  await expect(page.getByTestId('token')).toBeInViewport();
});

test('notes on unclear rules are folded away, and misprints are left out', async ({ page }) => {
  await page.goto('/?seed=1');
  await expect(page.locator('.title')).toContainText('You win the moment you are north of the Tragoth River with 500 gold of your own.');
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByRole('button', { name: 'Go on' }).click();
  for (const name of [/^Roll/, /^Roll/, 'Go on', /^Roll/]) await page.getByRole('button', { name }).click();
  const notes = page.locator('article details');
  await expect(notes.locator('summary')).toHaveText('1 note on unclear rules');
  await expect(notes.locator('aside')).toBeHidden();
  await expect(page.locator('article')).not.toContainText('Jakor\'s Keep in hex 0801. The map draws');
  await notes.locator('summary').click();
  await expect(notes.locator('aside')).toBeVisible();
  await expect(notes).toContainText('Going south first is not required');
});

test('the restart panel closes once the new game begins', async ({ page }) => {
  await page.goto('/?seed=1');
  await page.getByRole('button', { name: 'New game' }).click();
  await menu(page);
  await page.getByRole('button', { name: 'Restart' }).click();
  await expect(page.getByText('This ends your current game.')).toBeVisible();
  await page.locator('.restart').getByRole('button', { name: 'New game' }).click();
  await expect(page.getByText('This ends your current game.')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Go on' })).toBeVisible();
});

test('a table roll marks the result and waits before turning the page', async ({ page }) => {
  await page.goto('/?seed=1');
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByRole('button', { name: 'Go on' }).click();
  await page.getByRole('button', { name: 'Roll one die' }).click();
  await expect(page.locator('article h2')).toContainText('r226');
  await expect(page.locator('tr.aim td').first()).toHaveText('2');
  await page.getByRole('button', { name: 'Roll one die' }).dblclick();
  await expect(page.locator('article h2')).toContainText('r226');
  await expect(page.locator('tr.rolled')).toHaveCount(1);
  await expect(page.locator('td.hit')).toBeInViewport();
  const gold = (await page.locator('td.hit').innerText()).replace(/\D/g, '');
  await expect(page.getByTestId('happened')).toContainText(`You begin with ${gold} gold.`);
  await page.getByRole('button', { name: 'Go on' }).click();
  await expect(page.locator('article h2')).toContainText('e001');
});

test.describe('with motion', () => {
  test.use({ contextOptions: { reducedMotion: 'no-preference' } });
  test('the die tumbles, lands on what was rolled, and the result glows', async ({ page }) => {
    await start(page);
    await page.getByRole('button', { name: 'Roll one die' }).click();
    await expect(page.locator('tr.aim')).toBeVisible();
    await expect(page.locator('.throw .dice.big .d6')).toHaveCount(1);
    await page.getByRole('button', { name: 'Roll one die' }).dblclick();
    await expect(page.locator('.dice.tumbling')).toBeVisible();
    await expect(page.locator('td.hit')).toHaveCount(0);
    await expect(page.locator('td.hit')).toBeVisible();
    await expect(page.locator('.dice.tumbling')).toHaveCount(0);
    const face = await page.locator('.thrown .d6').getAttribute('data-face');
    // Column 0 holds the wealth code, so the die's number is also the column.
    await expect(page.locator(`tr.rolled td:nth-child(${+face! + 1})`)).toHaveClass('hit');
    expect(await page.locator('td.hit').evaluate(e => getComputedStyle(e).animationName)).toBe('glow');
    await expect(page.getByRole('button', { name: 'Go on' })).toBeVisible();
  });
});

test('the opening follows the booklet: e001, then your character, then back to e001', async ({ page }) => {
  await page.goto('/?seed=1');
  await page.getByRole('button', { name: 'New game' }).click();
  const title = page.locator('article h2'), panel = page.locator('[data-prompt]');
  await expect(title).toContainText('e001');
  await expect(panel).toContainText('First, find your starting attributes (r202).');
  await page.getByRole('button', { name: 'Go on' }).click();
  await expect(title).toContainText('r202');
  await expect(panel).toContainText('combat skill 8 and endurance 9');
  await page.getByRole('button', { name: /^Roll/ }).click();
  await page.getByRole('button', { name: /^Roll/ }).click();
  await page.getByRole('button', { name: 'Go on' }).click();
  await expect(title).toContainText('e001');
  await expect(panel).toContainText(/You are Cal Arath: combat skill 8, endurance 9, wit & wiles [2-6], \d+ gold\./);
  await expect(panel).toContainText('Where does the caravan take you?');
});

test('the caravan roll waits, shows where you land, and only then tells the rest', async ({ page }) => {
  await page.goto('/?seed=1');
  await page.getByRole('button', { name: 'New game' }).click();
  const story = page.locator('article');
  await expect(story).toContainText('Evil events have overtaken');
  await expect(story).not.toContainText('your loyal body servant Ogab');
  await expect(page.getByTestId('token')).toHaveCount(0);
  for (const name of ['Go on', /^Roll/, /^Roll/, 'Go on']) await page.getByRole('button', { name }).click();
  await expect(story).toContainText('your loyal body servant Ogab');
  await expect(story).not.toContainText('Now, at dawn');
  await expect(page.getByTestId('token')).toHaveCount(0);
  await expect(page.getByLabel('Status')).not.toContainText('Hex');
  await page.getByRole('button', { name: /^Roll/ }).click();
  const hex = await page.getByTestId('token').getAttribute('data-hex');
  await expect(story.locator('tr.rolled')).toHaveCount(1);
  await expect(story.locator('tr.rolled')).toContainText(hex === '0901' ? '0801' : hex!);
  await expect(page.getByTestId('token')).toBeInViewport();
  await expect(story).toContainText('Now, at dawn');
  await page.getByRole('button', { name: 'Go on' }).click();
  await expect(page.locator('article h2')).toContainText('r203');
});

test('a game with nothing rolled yet always opens on the first paragraph of e001', async ({ page }) => {
  const opens = async () => {
    await expect(page.locator('article h2')).toContainText('e001');
    await expect(page.locator('article')).toContainText('Evil events have overtaken');
  };
  await page.goto('/');
  await page.getByRole('button', { name: 'New game' }).click();
  await opens();
  await page.reload();
  await opens();
  await page.getByRole('button', { name: 'Go on' }).click();
  await expect(page.locator('article h2')).toContainText('r202');
  await page.reload();
  await opens();
});

test('restarting from another tab turns back to the booklet', async ({ page }) => {
  await start(page);
  await page.getByRole('tab', { name: 'Party' }).click();
  await menu(page);
  await page.getByRole('button', { name: 'Restart' }).click();
  await page.locator('.restart').getByRole('button', { name: 'New game' }).click();
  await expect(page.locator('article h2')).toContainText('e001');
});

test('an action can be taken back until something has happened', async ({ page }) => {
  await start(page);
  await toMorning(page);
  const back = page.getByRole('button', { name: 'Choose a different action' }), ask = page.getByText('What will you do today?');
  await expect(back).toHaveCount(0);
  const lines = await logLines(page);
  await page.getByRole('button', { name: 'Travel' }).click();
  await back.click();
  await expect(ask).toBeVisible();
  await expect(page.locator('article h2')).toContainText('r203');
  // It survives a reload, and works for an action that is waiting for a roll.
  await page.getByRole('button', { name: 'Rest', exact: true }).click();
  await expect(page.getByRole('button', { name: /^Roll/ })).toBeVisible();
  await page.goto('/');
  await back.click();
  await expect(ask).toBeVisible();
  expect(await logLines(page)).toBe(lines);
  // Once the dice are down there is no way back, but r203 can still be read.
  await page.getByRole('button', { name: 'Rest', exact: true }).click();
  await page.getByRole('button', { name: /^Roll/ }).click();
  await expect(page.getByTestId('happened')).toContainText('Travel event');
  await expect(back).toHaveCount(0);
  await page.reload();
  await expect(page.locator('[data-prompt]')).toBeVisible();
  await expect(back).toHaveCount(0);
  await page.locator('.trail').getByRole('button', { name: 'r203' }).click();
  await expect(page.getByRole('heading', { name: /Daily Actions/ })).toBeVisible();
});

test('following references keeps the way back, one page at a time', async ({ page }) => {
  await start(page);
  await toMorning(page);
  const title = page.locator('article h2'), trail = page.locator('.trail'), follow = (id: string) => page.locator('article p, article td, article li').getByRole('button', { name: id, exact: true }).first().click();
  await follow('r204');
  await follow('r205');
  await expect(title).toContainText('r205');
  await expect(trail).toContainText('r203 › r204 › r205');
  await page.getByRole('button', { name: 'Back to r204' }).click();
  await expect(title).toContainText('r204');
  await page.getByRole('button', { name: 'Back to r203' }).click();
  await expect(title).toContainText('r203');
  await expect(page.getByRole('button', { name: /^Back to/ })).toHaveCount(0);
  // Straight to any page on the way.
  await follow('r204');
  await follow('r205');
  await trail.getByRole('button', { name: 'r204', exact: true }).click();
  await expect(trail).toContainText('r203 › r204');
  await expect(trail).not.toContainText('r205');
  await follow('r205');
  await trail.getByRole('button', { name: 'r203', exact: true }).click();
  await expect(title).toContainText('r203');
  await expect(page.getByText('What will you do today?')).toBeVisible();
});

test('dice wait with some side up, and once thrown show exactly what was rolled', async ({ page }) => {
  await start(page, 3);
  let rolls = 0;
  for (let i = 0; i < 40 && rolls < 8; i++) {
    const roll = page.getByRole('button', { name: /^Roll/ });
    if (!(await roll.isVisible())) { await page.locator('[data-prompt] :focus').press('Enter'); continue; }
    await expect(page.getByRole('img', { name: 'Not rolled yet' }).locator('.d6').first()).toHaveAttribute('data-face', /^[1-6]$/);
    await roll.click();
    rolls++;
    const faces = (await page.locator('.thrown .d6').evaluateAll(a => a.map(e => e.getAttribute('data-face')))).join(' + ');
    await expect(page.getByTestId('happened').locator('li', { has: page.getByTestId('die') }).first()).toContainText(faces);
    await expect(page.locator('.thrown')).toContainText(`You rolled ${faces.split(' + ').reduce((a, b) => a + +b, 0)}`);
  }
  expect(rolls).toBe(8);
});

test('a lost roll shows the Travel Table, marks its number, and leaves the way back to r205', async ({ page }) => {
  await start(page, 21);
  await toMorning(page);
  await page.getByRole('button', { name: 'Travel' }).click();
  // Not by road, where nobody gets lost.
  await page.getByTestId('destination').filter({ hasText: /Lost \d/ }).first().click();
  const title = page.locator('article h2'), trail = page.locator('.trail'), panel = page.locator('[data-prompt]');
  await expect(title).toContainText('r207');
  await expect(panel).toContainText('Lost');
  await expect(page.locator('tr.aim')).toHaveCount(1);
  await expect(page.locator('td.aim')).toHaveText(/^\d+\+$/);
  await expect(page.locator('td.aim')).toBeInViewport();
  await expect(trail).toContainText('r203 › r204 › r205 › r207');
  await trail.getByRole('button', { name: 'r205', exact: true }).click();
  await expect(title).toContainText('r205');
  await page.getByRole('button', { name: 'Back to r207' }).click();
  await page.goto('/');
  await expect(trail).toContainText('r203 › r204 › r205 › r207');
  await page.getByRole('button', { name: /^Roll/ }).click();
  await expect(page.locator('td.hit, td.missed')).toHaveCount(1);
  await expect(panel).toContainText(/You (lose|keep) your way: \d+ is (less than \d+|\d+ or more)\./);
  await expect(page.getByRole('button', { name: 'Go on' })).toBeVisible();
});

test('the map key opens over any part of the map and stays as you left it', async ({ page }) => {
  await start(page);
  await toMorning(page);
  const key = page.getByRole('region', { name: 'Map key' });
  await expect(key).toHaveCount(0);
  await page.getByRole('button', { name: 'Key', exact: true }).click();
  await expect(key.locator('figure')).toHaveCount(14);
  await expect(key).toContainText('Swamp');
  await page.goto('/');
  await expect(key).toBeInViewport();
  await page.getByRole('button', { name: 'Key', exact: true }).click();
  await expect(key).toHaveCount(0);
});

test('the sound can be turned off, and stays off', async ({ page }) => {
  await page.addInitScript(() => { const w = window as unknown as { made: number; AudioContext: unknown }, Real = w.AudioContext as new () => object; w.made = 0; w.AudioContext = class extends Real { constructor() { super(); w.made++; } }; });
  const made = () => page.evaluate(() => (window as unknown as { made: number }).made);
  await start(page);
  await menu(page);
  await page.getByLabel('Sound').uncheck();
  await menu(page);
  await page.getByRole('button', { name: /^Roll/ }).click();
  expect(await made()).toBe(0);
  await page.reload();
  await menu(page);
  await expect(page.getByLabel('Sound')).not.toBeChecked();
  await page.getByLabel('Sound').check();
  await page.keyboard.press('Escape');
  await expect(page.getByLabel('Sound')).toHaveCount(0);
  await page.locator('[data-prompt] .main').focus();
  while (!(await page.getByRole('button', { name: /^Roll/ }).isVisible())) await page.locator('[data-prompt] :focus').press('Enter');
  await page.waitForTimeout(350);
  await page.getByRole('button', { name: /^Roll/ }).click();
  expect(await made()).toBe(1);
});

test('gold hidden in a cache is marked on the map', async ({ page }) => {
  await start(page, 5); // a game that begins with gold
  await toMorning(page);
  const hex = await page.getByTestId('token').getAttribute('data-hex');
  await page.getByRole('button', { name: 'Use or hide what you carry' }).click();
  await page.getByRole('button', { name: 'Hide gold or possessions in a cache here' }).click();
  await page.getByRole('button', { name: /^Most/ }).click();
  await page.waitForTimeout(350); // quicker than that counts as a double click
  await page.getByRole('button', { name: 'OK' }).click();
  const mark = page.getByTestId('mark');
  await expect(mark).toHaveAttribute('data-pieces', 'chest');
  await expect(mark).toHaveAttribute('data-hex', hex!);
  await expect(mark.locator('image')).toHaveAttribute('href', 'minis/chest.webp');
  await expect(page.getByTestId('hex-info')).toContainText(/your cache: \d+ gold/);
  // The chest stands in its own hex, beside the Prince.
  const inside = await mark.evaluate(m => { const box = (e: Element) => e.getBoundingClientRect(), c = box(m.querySelector('image')!), x = c.left + c.width / 2, y = c.top + c.height / 2; return [...document.querySelectorAll('.map polygon')].filter(p => { const h = box(p); return x > h.left && x < h.right && y > h.top && y < h.bottom; }).some(p => p.textContent!.startsWith(m.getAttribute('data-hex')!)); });
  expect(inside).toBe(true);
});

test('the first page of the story lists where the caravan can take you', async ({ page }) => {
  await start(page);
  for (const name of [/^Roll/, /^Roll/, 'Go on']) await page.getByRole('button', { name }).click();
  await expect(page.locator('article tr')).toHaveText([/^1Ogon \(0101\)$/, /^2hex 0701$/, /^3Ruins of Jakor's Keep \(0801\)$/, /^4hex 1301$/, /^5Weshor \(1501\)$/, /^6hex 1801$/]);
});

test('help is there before the first game and during it', async ({ page }) => {
  await page.goto('/');
  await page.getByText('New to the game? How to play').click();
  await expect(page.getByRole('heading', { name: 'Your first days' })).toBeVisible();
  await start(page);
  await page.getByRole('tab', { name: 'Help' }).click();
  await expect(page.getByRole('tabpanel')).toContainText('Your first days');
});

test.describe('on the road', () => {
  test.use({ contextOptions: { reducedMotion: 'no-preference' } });
  test('the caravan drives to where you get off, and then the Prince stands there', async ({ page }) => {
    await start(page);
    for (const name of [/^Roll/, /^Roll/, 'Go on', /^Roll/]) { await page.getByRole('button', { name }).click(); await page.waitForTimeout(700); }
    await expect(page.getByTestId('wagon')).toBeVisible();
    // From the north (e001): it starts above the board and comes down.
    const y = async () => (await page.getByTestId('wagon').boundingBox())!.y, first = await y();
    await page.waitForTimeout(500);
    expect(await y()).toBeGreaterThan(first + 20);
    await expect(page.getByTestId('token')).toHaveCount(0);
    await expect(page.getByTestId('token')).toBeInViewport({ timeout: 6000 });
    await expect(page.getByTestId('wagon')).toHaveCount(0);
  });
});

for (const [what, width, height] of [['upright', 390, 780], ['on its side', 844, 390]] as const) test.describe(`on a phone ${what}`, () => {
  test.use({ viewport: { width, height }, isMobile: true, hasTouch: true });
  test('the map and the choices are in view without scrolling, and nothing sticks out', async ({ page }) => {
    await start(page);
    await toMorning(page);
    const fits = async () => expect(await page.evaluate(() => [document.documentElement.scrollWidth <= innerWidth, document.documentElement.scrollHeight <= innerHeight])).toEqual([true, true]);
    await fits();
    await expect(page.getByTestId('token')).toBeInViewport();
    const token = (await page.getByTestId('token').boundingBox())!, find = (await page.getByRole('button', { name: 'Find me' }).boundingBox())!;
    expect(token.y).toBeGreaterThanOrEqual(find.y + find.height - 1);
    for (const d of await page.getByLabel('Status').locator(':scope > div').all()) { const b = (await d.boundingBox())!; expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x + b.width).toBeLessThanOrEqual(width); expect(await d.evaluate(e => e.scrollWidth <= e.clientWidth)).toBe(true); }
    await expect(page.getByRole('button', { name: 'Travel' })).toBeInViewport({ ratio: 1 });
    await page.getByRole('button', { name: 'Travel' }).tap();
    await expect(page.getByTestId('destination').first()).toBeInViewport();
    await page.getByRole('button', { name: 'Key', exact: true }).tap();
    await expect(page.getByRole('region', { name: 'Map key' })).toBeInViewport();
    await fits();
  });
});

test('the menu closes when you click beside it, and Report a problem opens a form with the saved game', async ({ page }) => {
  await page.addInitScript(() => { window.open = url => { (window as unknown as { opened: string }).opened = String(url); return null; }; });
  await start(page);
  await menu(page);
  await page.locator('article').click({ position: { x: 5, y: 5 } });
  await expect(page.getByRole('region', { name: 'Menu' })).toHaveCount(0);
  await menu(page);
  await page.getByRole('button', { name: /^Report a problem/ }).click();
  const url = new URL(await page.evaluate(() => (window as unknown as { opened: string }).opened));
  expect(url.origin + url.pathname).toBe('https://github.com/gloopy-purple-liquid/barbarianprince/issues/new');
  const { seed, answers } = await page.evaluate(() => JSON.parse(localStorage['bp.save']));
  expect(url.searchParams.get('body')).toContain(JSON.stringify({ seed, opts: {}, answers }).slice(1, -1));
});

test('a number and its brackets stay on one line', async ({ page }) => {
  await start(page);
  await page.getByRole('button', { name: 'Back to' }).or(page.locator('article h2')).first().waitFor();
  expect(await page.locator('article .whole').evaluateAll(all => all.length > 0 && all.every(e => e.getClientRects().length === 1))).toBe(true);
});

test('the box stands on the title page, and New game is in view', async ({ page }) => {
  for (const [width, height] of [[1280, 800], [390, 780]]) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    const box = page.getByAltText(/The box of Barbarian Prince/);
    await expect(box).toBeVisible();
    expect(await box.evaluate(e => (e as HTMLImageElement).naturalWidth)).toBe(352);
    if (width > 1000) await expect(page.getByRole('button', { name: 'New game' })).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});

test('the title page can be visited during a game, which waits there', async ({ page }) => {
  await start(page);
  await toMorning(page);
  const hex = await page.getByTestId('token').getAttribute('data-hex');
  await menu(page);
  await page.getByRole('button', { name: 'Title page' }).click();
  await expect(page.getByAltText(/The box of Barbarian Prince/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'New game' })).toBeInViewport();
  await page.getByRole('button', { name: 'Continue your game' }).click();
  await expect(page.getByText('What will you do today?')).toBeVisible();
  await expect(page.getByTestId('token')).toHaveAttribute('data-hex', hex!);
  await expect(page.getByTestId('token')).toBeInViewport();
  await menu(page);
  await page.getByRole('button', { name: 'Title page' }).click();
  await page.getByRole('button', { name: 'New game' }).click();
  await expect(page.locator('article')).toContainText('Evil events have overtaken');
});

test('a game played on in another tab is followed, not overwritten', async ({ page, context }) => {
  await start(page);
  const other = await context.newPage(), answers = () => page.evaluate(() => JSON.parse(localStorage['bp.save']).answers.length as number);
  await other.goto('/');
  await toMorning(page);
  const played = await answers();
  await expect(other.getByText('What will you do today?')).toBeVisible();
  await other.waitForTimeout(350);
  await other.getByRole('button', { name: 'Travel' }).click();
  await expect.poll(answers).toBe(played + 1);
  await expect(page.getByTestId('destination').first()).toBeVisible();
});

test('a tab too old for the game played on elsewhere stops, instead of putting its own game back', async ({ page, context }) => {
  await start(page);
  const other = await context.newPage();
  await other.goto('/');
  const newer = await other.evaluate(() => { const s = JSON.parse(localStorage['bp.save']); s.version = 'newer'; s.standing = 'elsewhere'; return localStorage['bp.save'] = JSON.stringify(s); });
  await expect(page.getByRole('alert')).toContainText('Load this page again');
  await expect(page.locator('[data-prompt]')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage['bp.save'])).toBe(newer);
});

test('a game that ends in one tab counts for the next game in another', async ({ page, context }) => {
  await start(page);
  const other = await context.newPage();
  await other.goto('/');
  await other.evaluate(() => { localStorage['bp.lastResult'] = JSON.stringify({ won: false, wits: 4 }); });
  await menu(page);
  await page.getByRole('button', { name: 'Restart' }).click();
  await expect(page.getByLabel(/You lost last time/)).toBeVisible();
});

test('after a change to the rules a saved game goes on, unless it would have gone differently', async ({ page }) => {
  await start(page);
  await toMorning(page);
  const age = (change: string) => page.evaluate(c => { const s = JSON.parse(localStorage['bp.save']); s.version = 'c4479a72432e'; if (c) s.standing = c; localStorage['bp.save'] = JSON.stringify(s); }, change);
  await age('');
  await page.reload();
  await expect(page.getByText('What will you do today?')).toBeVisible();
  await age('elsewhere');
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('earlier version of the rules');
});

test('if the page breaks, it says so and the game is kept', async ({ page }) => {
  await start(page);
  await toMorning(page);
  const saved = await page.evaluate(() => { (Array.prototype as unknown as Record<string, unknown>).findLast = () => { throw new Error('broken on purpose'); }; return localStorage['bp.save']; });
  await page.getByRole('button', { name: 'Travel' }).click();
  await expect(page.getByRole('alert')).toContainText('Your game is saved');
  await page.getByRole('button', { name: 'Load again' }).click();
  await expect(page.getByTestId('destination').first()).toBeVisible();
  expect(saved).toBeTruthy();
});
