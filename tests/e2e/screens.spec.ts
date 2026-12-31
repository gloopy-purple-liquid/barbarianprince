import { expect, test, type Page } from '@playwright/test';
import { playGame } from '../../src/engine/day.ts';
import { Game, type Save } from '../../src/engine/game.ts';
import type { Answer, GameState, Prompt } from '../../src/engine/types.ts';

/** Play seeds until a prompt matches, and return the save at that point. */
function find(want: (p: Prompt, s: Readonly<GameState>) => boolean, prefer: string[] = []): { save: Save; state: Readonly<GameState>; prompt: Prompt } {
  for (let seed = 1; seed < 3000; seed++) {
    const g = Game.start(seed, {}, playGame);
    for (let n = 0; n < 150 && g.prompt.kind !== 'over'; n++) {
      if (want(g.prompt, g.state)) return { save: g.save(), state: g.state, prompt: g.prompt };
      const p = g.prompt;
      const a: Answer = p.kind === 'choose' ? (prefer.find(id => p.options.some(o => o.id === id && !o.disabled)) ?? p.options.find(o => !o.disabled)!.id)
        : p.kind === 'hex' ? p.hexes[n % p.hexes.length].id : p.kind === 'amount' ? p.min : p.kind === 'match' ? p.suggested : p.kind === 'manual' ? {} : null;
      g.answer(g.promptNo, a);
    }
    if (g.prompt.kind === 'over' && want(g.prompt, g.state)) return { save: g.save(), state: g.state, prompt: g.prompt };
  }
  throw new Error('no such situation');
}
/** Open the app at a saved point, stamped with the version the app itself uses. */
async function open(page: Page, save: Save) {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('bp.autoRoll', 'off'));
  await page.reload();
  await page.getByRole('button', { name: 'New game' }).click();
  await page.evaluate(s => { const own = JSON.parse(localStorage['bp.save']); localStorage['bp.save'] = JSON.stringify({ ...s, version: own.version }); }, save as unknown as Record<string, unknown>);
  await page.reload();
}

const twoFoes = () => find((p, s) => p.kind === 'match' && p.theirs.length === 2 && p.canEscape && p.ours.length === 1 && s.party[0].wounds < 5, ['travel', 'fight', 'prince']);

test('a fight is fought with figures: click one to choose the target, then Fight', async ({ page }) => {
  const { save, prompt, state } = twoFoes();
  await open(page, save);
  const fight = page.getByRole('dialog', { name: 'The fight' }), foes = (prompt as Extract<Prompt, { kind: 'match' }>).theirs;
  await expect(fight.getByTestId('their-side').locator('img')).toHaveCount(state.fight!.foes.length);
  await expect(fight.getByTestId('our-side')).toContainText('Cal Arath');
  expect(await fight.locator('img').evaluateAll(all => all.every(i => (i as HTMLImageElement).complete && (i as HTMLImageElement).naturalWidth > 0))).toBe(true);
  const other = fight.locator(`[data-id="${foes[1].id}"]`);
  await other.hover(); // only a glow around the figure, no box behind it
  await expect(other).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(other.locator('img')).toHaveCSS('filter', /glow-hover/);
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
  for (const f of [foes[1], foes[0], foes[1]]) {
    await fight.getByRole('button', { name: `Strike at ${f.name}`, exact: false }).click();
    await expect(fight.locator('[aria-pressed=true]')).toHaveCount(1);
    await expect(fight).toContainText(`You will strike at ${f.name}`);
  }
  await fight.getByRole('button', { name: 'Fight', exact: true }).click();
  await expect(fight).toContainText(`strikes at ${foes[1].name}`);
  await fight.getByRole('button', { name: /^Roll two dice/ }).click();
  await expect(fight.getByTestId('happened')).toContainText(/\d \+ \d.*= -?\d+/);
  await expect(fight.getByTestId('happened')).toContainText(/a miss|wounds?\./);
  await expect(fight.locator('.blow')).toContainText(/Miss|−\d/);
  const mid = await page.locator('.controls').innerText();
  await page.reload();
  expect(await page.locator('.controls').innerText()).toBe(mid);
});

test('the fallen lie where they stood, whole', async ({ page }) => {
  const { save } = find((p, s) => p.kind === 'match' && s.fight!.foes[0].wounds >= s.fight!.foes[0].endurance && s.fight!.foes.length > 1, ['travel', 'fight', 'prince']);
  await open(page, save);
  const spot = page.locator('.theirs.fallen').first(), side = (await page.getByTestId('their-side').boundingBox())!;
  await expect(spot).toBeVisible();
  await page.waitForTimeout(600);
  // The figure fills about the middle 88% of its picture.
  const b = (await spot.locator('img').boundingBox())!, edge = b.width * .06;
  expect(b.x + edge).toBeGreaterThanOrEqual(side.x);
  expect(b.x + b.width - edge).toBeLessThanOrEqual(side.x + side.width);
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
});

test('the fight can be put aside to read the booklet, and taken up again', async ({ page }) => {
  await open(page, twoFoes().save);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Back to the fight' })).toBeFocused();
  await expect(page.getByRole('table', { name: 'Your enemies' })).toHaveCount(0); // there is one place to fight
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'The fight' })).toBeVisible();
  await page.getByRole('button', { name: 'Show the booklet' }).click();
  await expect(page.getByRole('button', { name: 'Back to the fight' })).toBeVisible();
});

test('Flee rolls for it, and the last roll stays on the table until you go on', async ({ page }) => {
  await open(page, twoFoes().save);
  const fight = page.getByRole('dialog', { name: 'The fight' });
  for (let i = 0; i < 60; i++) {
    const over = fight.getByRole('heading', { name: 'The fight is over' }), next = fight.locator('.controls button:enabled');
    if (await over.count()) break;
    const flee = fight.getByRole('button', { name: /^Flee/ });
    await (await flee.isEnabled({ timeout: 100 }).catch(() => false) ? flee : next.first()).click();
    await page.waitForTimeout(350);
    await expect(fight.locator('.controls button').first()).toBeVisible({ timeout: 6000 });
  }
  await expect(fight.getByRole('heading', { name: 'The fight is over' })).toBeVisible();
  await fight.getByRole('button', { name: 'Go on' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('[data-prompt]')).toBeVisible();
});

test('the dots of whoever is hit go out with the blow, before the others have struck', async ({ page }) => {
  // The last thing logged is a hit on the Prince, and another enemy is about to strike: the rules have not marked the wounds yet.
  const hit = /^\d+: Cal Arath takes (\d+) wounds?\.$/;
  const { save, state } = find((p, s) => p.kind === 'roll' && /strikes at Cal Arath/.test(p.purpose) && hit.test(s.log.at(-1)!.text) && s.log.filter(l => l.roll && / strikes at Cal Arath/.test(l.text)).length === 1, ['travel', 'fight', 'prince']);
  const prince = state.party[0], n = +state.log.at(-1)!.text.match(hit)![1];
  await open(page, save);
  await expect(page.getByTestId('our-side').locator('[data-id="prince"] .pips .lost')).toHaveCount(Math.min(prince.endurance, prince.wounds + n));
});

test('the title page links to the home of the original game', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.intro').getByRole('link', { name: /Dwarfstar/ })).toHaveAttribute('href', 'https://dwarfstar.brainiac.com/ds_barbarianprince.html');
});

test('a target chosen in one game is forgotten in the next', async ({ page }) => {
  const one = twoFoes(), foes = (p: Prompt) => (p as Extract<Prompt, { kind: 'match' }>).theirs;
  let other: Save | null = null; // another fight at the same step, against others
  for (let seed = 1; seed < 20000 && !other; seed++) {
    const g = Game.start(seed, {}, playGame);
    for (let n = 0, r = seed; n < one.save.answers.length && g.prompt.kind !== 'over'; n++) {
      const p = g.prompt, free = p.kind === 'choose' ? p.options.filter(o => !o.disabled) : [];
      r = (r * 1103515245 + 12345) % 2147483648;
      g.answer(g.promptNo, p.kind === 'choose' ? free[(r >> 8) % free.length].id : p.kind === 'hex' ? p.hexes[(r >> 8) % p.hexes.length].id : p.kind === 'amount' ? p.min : p.kind === 'match' ? p.suggested : p.kind === 'manual' ? {} : null);
    }
    if (g.prompt.kind === 'match' && g.save().answers.length === one.save.answers.length && !foes(g.prompt).some(f => foes(one.prompt).some(o => o.id === f.id))) other = g.save();
  }
  expect(other).not.toBeNull();
  await open(page, one.save);
  await page.locator(`[data-id="${foes(one.prompt)[1].id}"]`).click();
  await page.evaluate(s => { const own = JSON.parse(localStorage['bp.save']); localStorage['bp.save'] = JSON.stringify({ ...s, version: own.version }); dispatchEvent(new StorageEvent('storage', { key: 'bp.save', newValue: localStorage['bp.save'] })); }, other as unknown as Record<string, unknown>);
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Fight', exact: true })).toBeEnabled();
});

for (const size of [{ width: 1440, height: 900 }, { width: 390, height: 800 }]) test(`every figure in a crowd can be reached at ${size.width} wide`, async ({ page }) => {
  await page.setViewportSize(size);
  const { save, state } = find((p, s) => p.kind === 'match' && s.fight!.foes.length >= 6, ['travel', 'fight', 'prince']);
  await open(page, save);
  const field = (await page.locator('.field').boundingBox())!, all = page.getByTestId('their-side').locator('[data-id]');
  await expect(all).toHaveCount(state.fight!.foes.length);
  for (const f of await all.all()) { await f.scrollIntoViewIfNeeded(); const b = (await f.boundingBox())!; expect(b.x).toBeGreaterThanOrEqual(field.x); expect(b.x + b.width).toBeLessThanOrEqual(field.x + field.width + 1); }
  await expect(page.getByRole('button', { name: 'Fight', exact: true })).toBeInViewport();
});

test('the evening shows its costs and risks before you choose', async ({ page }) => {
  const { save } = find((p, s) => p.sectionId === 'r215' && p.kind === 'choose' && s.party.length > 1, ['travel', 'talk', 'yes', 'eat', 'buy', 'rooms']);
  await open(page, save);
  const tonight = page.getByLabel('Tonight');
  await expect(tonight).toContainText('gold and');
  await expect(tonight).toContainText('Meals');
  await expect(tonight).toContainText(/deserts on \d+ or more with two dice \(\d+%\)/);
});

test('the by-hand panel changes the game, refuses nonsense, and says so in the journey', async ({ page }) => {
  const { save, state, prompt } = find(p => p.kind === 'manual', ['hand']);
  await open(page, save);
  await expect(page.getByRole('heading', { level: 2 }).first()).toContainText(prompt.sectionId);
  // Typed key by key: a minus sign alone is not a number yet, but it must stay.
  await page.getByLabel('Gold (+ or −)').click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type('-999');
  await expect(page.getByLabel('Gold (+ or −)')).toHaveValue('-999');
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('gold cannot go below zero');
  await page.getByLabel('Gold (+ or −)').fill('25');
  await page.getByText('Someone joins you').click();
  await page.getByLabel('Name').first().fill('Runa');
  await page.getByText('A fight', { exact: true }).click();
  await page.getByRole('button', { name: 'Record the above and fight' }).click();
  await expect(page.getByTestId('our-side')).toContainText('Runa');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByLabel('Status')).toContainText(`Gold${state.party[0].gold + 25}`);
  await page.getByRole('tab', { name: 'Journey' }).click();
  await expect(page.getByRole('tabpanel')).toContainText('By hand: +25 gold.');
});

test('the end tells why, how long, and offers another game', async ({ page }) => {
  const { save, state } = find((p, s) => p.kind === 'over' && !s.result!.won, ['travel', 'fight', 'attack']);
  await open(page, save);
  const doom = page.getByRole('dialog', { name: 'You have lost' });
  await expect(doom.getByRole('img', { name: 'A skull' })).toBeVisible();
  await expect(doom).toContainText(state.result!.reason);
  await expect(doom.getByRole('button', { name: 'New game' })).toBeVisible();
  await doom.getByRole('button', { name: 'Look at the table' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: state.result!.won ? 'You have won' : 'You have lost' })).toBeVisible();
  await expect(page.locator('.end')).toContainText(state.result!.reason);
  await expect(page.locator('.end')).toContainText(`after ${state.day} day`);
  await page.locator('.end').getByRole('button', { name: 'New game' }).click();
  await expect(page.getByRole('button', { name: 'Go on' })).toBeVisible();
});

/** A won game: 500 gold is put in the purse by hand, and then the Prince is north of the river. */
function winner(): { save: Save; state: Readonly<GameState> } {
  const { save } = find((p, s) => p.kind === 'manual' && s.party[0].gold >= 0, ['hand']), g = Game.load(save, playGame);
  g.answer(g.promptNo, { gold: 500 });
  for (let n = 0; n < 300 && g.prompt.kind !== 'over'; n++) {
    const p = g.prompt;
    g.answer(g.promptNo, p.kind === 'choose' ? (['travel', 'evade'].find(id => p.options.some(o => o.id === id && !o.disabled)) ?? p.options.find(o => !o.disabled)!.id)
      : p.kind === 'hex' ? [...p.hexes].sort((a, b) => a.id.slice(2).localeCompare(b.id.slice(2)))[0].id : p.kind === 'amount' ? p.min : p.kind === 'match' ? p.suggested : p.kind === 'manual' ? {} : null);
  }
  if (!g.state.result?.won) throw new Error('not won');
  return { save: g.save(), state: g.state };
}

test('whoever wins sees the crown, and can go back to the table', async ({ page }) => {
  const { save, state } = winner();
  await open(page, save);
  const glory = page.getByRole('dialog', { name: 'You have won' });
  await expect(glory.getByRole('img', { name: /crown/ })).toBeVisible();
  await expect(glory).toContainText(state.result!.reason);
  await expect(glory).toContainText(`It took you ${state.day} day`);
  await expect(glory.getByRole('button', { name: 'New game' })).toBeInViewport();
  await glory.getByRole('button', { name: 'Look at the table' }).click();
  await expect(page.locator('.end')).toContainText('You have won');
});

test('the party page shows a figure for everyone', async ({ page }) => {
  const { save, state } = find((p, s) => p.sectionId === 'r203' && p.kind === 'choose' && s.party.length > 2, ['travel', 'talk', 'eat', 'yes']);
  await open(page, save);
  await page.getByRole('tab', { name: 'Party' }).click();
  const all = page.getByRole('tabpanel').locator('.company li');
  await expect(all).toHaveCount(state.party.length);
  for (const [i, c] of state.party.entries()) await expect(all.nth(i)).toContainText(c.name);
  await expect.poll(() => all.locator('img').evaluateAll(a => a.every(i => (i as HTMLImageElement).naturalWidth > 0))).toBe(true);
});

test('the last blow is seen before the skull, and a new game sends it away', async ({ page }) => {
  const seen = { save: null as Save | null };
  for (let seed = 1; seed < 3000 && !seen.save; seed++) { // the point just before the roll that kills him in a fight
    const g = Game.start(seed, {}, playGame);
    for (let n = 0; n < 150 && g.prompt.kind !== 'over'; n++) {
      const p = g.prompt, before = g.save(), fighting = !!g.state.fight && p.kind === 'roll';
      g.answer(g.promptNo, p.kind === 'choose' ? (['travel', 'fight'].find(id => p.options.some(o => o.id === id && !o.disabled)) ?? p.options.find(o => !o.disabled)!.id)
        : p.kind === 'hex' ? p.hexes[n % p.hexes.length].id : p.kind === 'amount' ? p.min : p.kind === 'match' ? p.suggested : p.kind === 'manual' ? {} : null);
      if (fighting && g.state.result) seen.save = before;
    }
  }
  await open(page, seen.save!);
  await page.getByRole('button', { name: /^Roll/ }).click();
  await expect(page.getByRole('heading', { name: 'The fight is over' })).toBeVisible({ timeout: 6000 });
  await expect(page.getByRole('img', { name: 'A skull' })).toHaveCount(0);
  await page.waitForTimeout(350);
  await page.getByRole('button', { name: 'Go on' }).click();
  await expect(page.getByRole('img', { name: 'A skull' })).toBeVisible();
  await page.getByRole('button', { name: 'New game' }).click();
  await expect(page.getByRole('img', { name: 'A skull' })).toHaveCount(0);
});

test('the raft lies on the map at the river, and in the key', async ({ page }) => {
  // Raftsmen are met by chance, so this plays at random until some are hired.
  let save: Save | null = null;
  for (let seed = 1; seed < 9000 && !save; seed++) {
    const g = Game.start(seed, {}, playGame);
    for (let n = 0, r = seed; n < 60 && g.prompt.kind !== 'over' && !save; n++) {
      const p = g.prompt, free = p.kind === 'choose' ? p.options.filter(o => !o.disabled) : [];
      r = (r * 1103515245 + 12345) % 2147483648;
      if (g.state.raft && p.kind === 'choose') save = g.save();
      else g.answer(g.promptNo, p.kind === 'choose' ? free[(r >> 8) % free.length].id : p.kind === 'hex' ? p.hexes[(r >> 8) % p.hexes.length].id : p.kind === 'amount' ? p.min : p.kind === 'match' ? p.suggested : p.kind === 'manual' ? {} : null);
    }
  }
  await open(page, save!);
  const raft = page.getByTestId('raft');
  await expect(raft.locator('image')).toHaveAttribute('href', 'minis/raft.webp');
  await page.getByRole('button', { name: 'Key', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Map key' })).toContainText('Your raft');
  if (process.env.SHOT) await page.locator('.map').screenshot({ path: process.env.SHOT });
});

test('a double click on OK answers only one number prompt', async ({ page }) => {
  const { save } = find(p => p.kind === 'amount' && p.text.startsWith('Porters'), ['hire', 'travel']);
  await open(page, save);
  await page.getByRole('button', { name: 'OK' }).dblclick();
  await expect(page.locator('.ask')).toContainText('A local guide is for hire too');
});

test('on the map the first click picks a hex and the second sets out', async ({ page }) => {
  const { save, prompt } = find(p => p.kind === 'hex', ['travel']);
  await open(page, save);
  const first = (prompt as Extract<Prompt, { kind: 'hex' }>).hexes[0].id, hex = page.locator(`svg [data-legal="${first}"]`);
  await hex.click({ force: true });
  await expect(page.getByTestId('destination').first()).toBeVisible();
  await expect(page.getByTestId('hex-info')).toContainText(first);
  await hex.click({ force: true });
  await expect(page.getByTestId('destination')).toHaveCount(0);
});

test('in an encounter your choice marks the column, and the die then marks the cell', async ({ page }) => {
  const { save } = find(p => p.kind === 'roll' && p.sectionId === 'e003' && p.purpose === 'Evade', ['evade', 'travel']);
  await open(page, save);
  await expect(page.locator('article h2')).toContainText('e003');
  await expect(page.locator('th.aim')).toHaveText('*evade');
  await expect(page.locator('th.aim')).toBeInViewport();
  await page.getByRole('button', { name: /^Roll/ }).click();
  const face = await page.locator('.thrown .d6').getAttribute('data-face');
  await expect(page.locator('tr.rolled td').first()).toHaveText(face!);
  await expect(page.locator('tr.rolled td.hit')).toHaveCount(1);
  await expect(page.locator('tr.rolled td').nth(2)).toHaveClass('hit');
  await expect(page.getByRole('button', { name: /^Go on/ })).toHaveCount(0);
  await expect(page.locator('td.hit')).toHaveCount(0); // the page has turned by itself
  await expect(page.locator('article h2')).not.toContainText('e003');
});

test('results in the text are a list, and the roll marks its line', async ({ page }) => {
  const { save } = find(p => p.kind === 'roll' && p.sectionId === 'r330', ['travel', 'fight']);
  await open(page, save);
  await expect(page.locator('article td').first()).toHaveText('2 (or less)');
  await page.getByRole('button', { name: /^Roll/ }).click();
  await expect(page.locator('tr.rolled')).toHaveCount(1);
});

test('a visit you hear about opens its event while you decide, and going there plays it', async ({ page }) => {
  const { save } = find(p => p.kind === 'choose' && p.text.startsWith('You learn where the local magician'), ['news', 'travel']);
  await open(page, save);
  await expect(page.locator('article h2')).toContainText('e016');
  await expect(page.locator('.trail')).toContainText('r209');
  await page.getByRole('button', { name: 'Pay a friendly visit' }).click();
  await expect(page.locator('article h2')).toContainText('e016');
  await expect(page.getByTestId('happened')).toContainText('insists that you stay the night');
  await expect(page.getByRole('button', { name: 'Only tell your tale' })).toBeVisible();
});

test('a roll stays marked while you choose what to do about it', async ({ page }) => {
  const { save } = find(p => p.kind === 'choose' && p.text.startsWith('The thieves’ guild invites'), ['news', 'travel']);
  // One answer back: the roll itself.
  await open(page, { ...save, answers: save.answers.slice(0, -1) });
  await page.getByRole('button', { name: /^Roll/ }).click();
  await page.getByRole('button', { name: 'Go on' }).click();
  await expect(page.getByRole('button', { name: 'Join them' })).toBeVisible();
  await expect(page.locator('tr.rolled td').first()).toContainText('11');
});

test('a result that leads on turns the page by itself, but not while you read something else', async ({ page }) => {
  const { save } = find((p, s) => p.sectionId === 'r340' && p.kind === 'choose' && s.log.at(-1)?.section === 'r342', ['talk', 'news', 'travel']);
  await open(page, { ...save, answers: save.answers.slice(0, -1) });
  await page.getByRole('button', { name: /^Roll/ }).click();
  await expect(page.locator('.ask')).toHaveText('On to r340 Looter');
  const from = (await page.locator('article h2 .no').innerText()).trim();
  await page.locator('article td .ref').first().click();
  await page.waitForTimeout(2200);
  await expect(page.locator('.ask')).toHaveText('On to r340 Looter');
  await page.getByRole('button', { name: `Back to ${from}` }).click();
  await expect(page.locator('tr.rolled, td.hit').first()).toBeVisible();
  await expect(page.locator('article h2')).toContainText('r340');
  await expect(page.locator('.ask')).toContainText('in need of money');
});

test('meeting someone, pointing at a choice marks its column and says what it can lead to', async ({ page }) => {
  const { save } = find(p => p.kind === 'choose' && p.sectionId === 'e002' && p.options.some(o => o.odds), ['travel']);
  await open(page, save);
  const fight = page.getByRole('button', { name: 'Fight', exact: true }), says = page.locator('.outlook p.on');
  await expect(says).toHaveText('Point at a choice to see what it can lead to.');
  await expect(page.locator('th.aim')).toHaveCount(0);
  await page.getByRole('button', { name: 'Negotiate', exact: true }).hover();
  await expect(says).toHaveText(/^Negotiate, on one die: 3 in 6 you try to talk your way past, or else fight, 2 in 6 you pay 15 or 25 gold/);
  await fight.hover();
  await expect(page.locator('th.aim')).toHaveText('fight');
  await expect(page.locator('th.aim')).toBeInViewport();
  await expect(says).toHaveText(/^Fight, on one die: 1 in 6 you surprise them/);
  await page.mouse.move(5, 5);
  await expect(page.locator('th.aim')).toHaveCount(0);
  await page.getByRole('button', { name: 'Evade', exact: true }).focus();
  await expect(page.locator('th.aim')).toHaveText('*evade');
  await fight.click();
  await expect(page.getByRole('button', { name: /^Roll one die/ })).toBeVisible();
});

test('the mounts below the map lead to what a mount does, and from there to the rules', async ({ page }) => {
  const { save } = find((p, s) => p.kind === 'choose' && p.sectionId === 'r203' && s.spareMounts.length + s.party.filter(c => c.mount).length > 0, ['travel', 'fight', 'yes', 'eat']);
  await open(page, save);
  await page.getByLabel('Status').getByRole('button', { name: 'Mounts' }).click();
  await expect(page.getByRole('tabpanel')).toContainText('when everyone rides, you may travel two hexes a day');
  await page.getByRole('tabpanel').getByRole('button', { name: 'r206' }).click();
  await expect(page.locator('article h2')).toContainText('Transport');
});

for (const auto of ['off', 'on']) test(`the first time you get lost, the rules about it come up (routine checks ${auto})`, async ({ page }) => {
  const { save } = find((p, s) => s.log.some(l => /^You (are lost|find no way over the river)/.test(l.text)), ['travel']);
  // Back to the choice of a hex, before the dice that got you lost.
  const at = (n: number) => Game.load({ ...save, answers: save.answers.slice(0, n) }, playGame);
  let n = save.answers.length;
  while (at(n).prompt.kind !== 'hex') n--;
  const hex = (save.answers[n] as string);
  await open(page, { ...save, answers: save.answers.slice(0, n) });
  if (auto === 'on') { await page.getByRole('button', { name: 'Menu' }).click(); await page.getByLabel('Roll routine checks').check(); await page.keyboard.press('Escape'); }
  await page.waitForTimeout(350);
  await page.locator(`[data-testid=destination][data-hex="${hex}"]`).click();
  const title = page.locator('article h2'), panel = page.locator('[data-prompt]');
  await page.waitForTimeout(350);
  for (let i = 0; i < 6 && !(await title.innerText()).includes('r205'); i++) {
    await panel.getByRole('button', { name: /^(Roll|Go on)/ }).click();
    await page.waitForTimeout(350);
  }
  await expect(title).toContainText('r205 Lost');
  await expect(panel).toContainText('You are lost. You go no further today');
  await page.waitForTimeout(350);
  await page.getByRole('button', { name: 'Go on' }).click();
  await expect(title).not.toContainText('r205');
});

for (const [what, ids, prefer] of [['met on the road', ['e087', 'e078', 'e079'], ['travel']], ['found in a ruin', ['e135'], ['ruins', 'rest']]] as const) test(`an event that asks nothing still gets its page: ${what}`, async ({ page }) => {
  const is = (l: { section: string; roll?: unknown }) => (ids as readonly string[]).includes(l.section) && !l.roll;
  const { save, state } = find((p, s) => s.log.slice(-6).some(is) && p.sectionId === 'r215', [...prefer]);
  const event = state.log.findLast(is)!;
  let k = save.answers.length;
  while (Game.load({ ...save, answers: save.answers.slice(0, k) }, playGame).state.log.some(l => l.section === event.section)) k--;
  await open(page, { ...save, answers: save.answers.slice(0, k) });
  const title = page.locator('article h2');
  for (let i = 0; i < 4 && !(await title.innerText()).includes(event.section); i++) {
    await page.locator('[data-prompt]').getByRole('button', { name: /^(Roll|Go on)/ }).click();
    await page.waitForTimeout(350);
  }
  await expect(title).toContainText(event.section);
  await expect(page.locator('.ask')).toContainText(event.text);
  await page.getByRole('button', { name: 'Go on' }).click();
  await expect(title).not.toContainText(event.section);
});
