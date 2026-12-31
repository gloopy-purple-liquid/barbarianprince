import { expect, test } from 'vitest';
import worker from '../../worker/index.ts';
import { playGame } from '../../src/engine/day.ts';
import { Game, type Save } from '../../src/engine/game.ts';
import { crashed, ended } from '../../src/ui/record.ts';

type Point = { indexes: string[]; blobs: string[]; doubles: number[] };
async function post(body: unknown, headers: Record<string, string> = {}, bound = true) {
  const points: Point[] = [], text = typeof body === 'string' ? body : JSON.stringify(body);
  const request = new Request('https://bp.test/api/record', { method: 'POST', body: text, headers: { origin: 'https://bp.test', 'cf-connecting-ip': '203.0.113.9', 'user-agent': 'Secret/1', ...headers } });
  const r = await worker.fetch(request, bound ? { RECORDS: { writeDataPoint: p => { points.push(p); } } } : {});
  return { status: r.status, points };
}
const save = (answers: unknown[] = ['travel', null, '0302']) => ({ version: 'abc', seed: 7, opts: {}, answers }) as Save;

test('a record is stored in fixed columns, and nothing about the visitor with it', async () => {
  const { status, points } = await post({ kind: 'end', version: 'abc', seed: 7, won: false, day: 9, gold: 12, reason: 'The Barbarian Prince is dead.', where: 'e052', by: 'Goblin 2', extra: 'no' });
  expect(status).toBe(204);
  expect(points).toEqual([{ indexes: ['end'], blobs: ['end', 'abc', 'The Barbarian Prince is dead.', 'e052', 'Goblin 2', '', ''], doubles: [7, 9, 0, 12] }]);
  expect(JSON.stringify(points)).not.toMatch(/203\.0|Secret/);
});

test('anything else is turned away', async () => {
  for (const bad of ['{', 'null', '[]', '"end"', { kind: 'other' }, {}, 'x'.repeat(40_000)]) {
    const { status, points } = await post(bad);
    expect(status, JSON.stringify(bad).slice(0, 40)).toBe(400);
    expect(points).toEqual([]);
  }
  expect((await post({ kind: 'start' }, { origin: 'https://elsewhere.test' })).status).toBe(403);
  expect((await post({ kind: 'start', seed: 'x', version: 5 })).points[0]).toMatchObject({ blobs: ['start', '', '', '', '', '', ''], doubles: [0, 0, 0, 0] });
  expect((await post({ kind: 'start' }, {}, false)).status).toBe(204);
  expect((await worker.fetch(new Request('https://bp.test/api/record'), {})).status).toBe(405);
  expect((await worker.fetch(new Request('https://bp.test/api/other', { method: 'POST' }), {})).status).toBe(404);
});

test('a record always fits what Cloudflare takes: 16 KB of text', async () => {
  const long = '€'.repeat(9000), { points } = await post({ kind: 'crash', reason: long, stack: long, where: long });
  expect(new TextEncoder().encode(points[0].blobs.join('')).length).toBeLessThan(16_000);
});

test('a crash carries the choices to play it again, unless there are too many', () => {
  const full = crashed(new Error('Oops'), save());
  expect(full).toMatchObject({ kind: 'crash', version: 'abc', seed: 7, reason: 'Oops' });
  expect(JSON.parse(full.choices!)).toEqual({ opts: {}, answers: ['travel', null, '0302'] });
  expect(crashed(new Error('Oops'), save(Array(5000).fill('travel'))).choices).toBeUndefined();
  expect(crashed('text', null)).toMatchObject({ kind: 'crash', reason: 'text' });
});

test('nothing a player typed is sent', () => {
  const typed = save([{ add: [{ name: 'My Real Name', kind: 'man', skill: 1, endurance: 1 }] }]);
  expect(JSON.stringify(crashed(new Error('My Real Name is not here'), typed))).not.toContain('Real Name');
  expect(crashed(new Error('Oops'), typed)).toMatchObject({ seed: 7, version: 'abc' });
});

test('at most so many records a minute from one address, which is not stored', async () => {
  const keys: string[] = [], points: Point[] = [];
  const env = { RECORDS: { writeDataPoint: (p: Point) => { points.push(p); } }, LIMIT: { limit: async ({ key }: { key: string }) => { keys.push(key); return { success: keys.length < 2 }; } } };
  const send = (origin = 'https://bp.test') => worker.fetch(new Request('https://bp.test/api/record', { method: 'POST', body: '{"kind":"start"}', headers: { origin, 'cf-connecting-ip': '203.0.113.9' } }), env);
  expect([(await send()).status, (await send()).status]).toEqual([204, 429]);
  expect((await send('https://elsewhere.test')).status).toBe(403);
  expect(keys).toEqual(['203.0.113.9', '203.0.113.9']);
  expect(points).toHaveLength(1);
  expect(JSON.stringify(points)).not.toContain('203.0');
});

test('the killer is the last whose blow drew blood, without a number', () => {
  const blow = (name: string, wounds: number, at = 'prince') => ({ section: 'r220', text: '', roll: { strike: { by: 'x', name, at, wounds } } }), says = (text: string) => ({ section: 'r221', text });
  const by = (...log: object[]) => ended({ state: { day: 3, party: [], result: { won: false, reason: 'The Barbarian Prince is dead.' }, log }, save: () => save() } as unknown as Game).by;
  expect(by(blow('Guardsman 5', 2), blow('Guardsman 6', 0), says('The Barbarian Prince is dead.'))).toBe('Guardsman');
  expect(by(blow('Wolf 1', 1), ...Array(9).fill(blow('Wolf 2', 0)), blow('Bear', 3, 'pal'))).toBe('Wolf');
  expect(by(blow('Guardsman 5', 2), says('You suffer 1 wound.'))).toBe('');
  expect(by(blow('Guardsman 6', 0))).toBe('');
});

test('the end of a game says how it went', () => {
  const g = Game.start(3, {}, playGame);
  for (let n = 0; n < 3000 && g.prompt.kind !== 'over'; n++) {
    const p = g.prompt;
    g.answer(g.promptNo, p.kind === 'choose' ? (p.options.find(o => o.id === 'fight' && !o.disabled) ?? p.options.find(o => !o.disabled)!).id
      : p.kind === 'hex' ? p.hexes[n % p.hexes.length].id : p.kind === 'amount' ? p.min : p.kind === 'match' ? p.suggested : p.kind === 'manual' ? {} : null);
  }
  const e = ended(g);
  expect(e).toMatchObject({ kind: 'end', seed: 3, won: false, day: g.state.day, reason: g.state.result!.reason });
  expect(e.where).toMatch(/^e\d{3}$/);
});
