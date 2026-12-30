import { expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
const load = (f: string) => JSON.parse(readFileSync(new URL(`../../data/sections/${f}.json`, import.meta.url), 'utf8'));
const events = load('events'), rules = load('rules');

test('all sections imported', () => {
  expect(Object.keys(events)).toHaveLength(182);
  for (const id of ['r201', 'r220', 'r226', 'r300', 'r343']) expect(rules[id]).toBeDefined();
  expect(events.e003.title).toBe('Swordsman');
  const t = events.e003.body.find((b: object) => 'table' in b)!.table;
  expect(t.head).toEqual(['die roll', 'talk', '*evade', 'fight']);
  expect(t.rows[3]).toEqual(['4', 'hireling r339', 'bribe (5) r322', 'attacked r306']);
});

test('no section swallowed its neighbour', () => {
  for (const s of [...Object.values(events), ...Object.values(rules)] as any[]) {
    expect(s.body.length, s.id).toBeGreaterThan(0);
    expect(JSON.stringify(s.body), s.id).not.toMatch(/"p":"[er]\d{3} [A-Z]/);
  }
});

test('no known typos survive', () =>
  expect(JSON.stringify([rules, events])).not.toMatch(/\bel5\d|i309|4-&|hider318|final Rex/));

test('the 1981 photo wins for the travel sheet', () => {
  const rows = rules.r231.body.find((b: object) => 'table' in b).table.rows;
  expect(rows).toHaveLength(50);
  expect(rows.find((r: string[]) => r[0] === 'r237')).toEqual(['r237', 'e052', 'e055', 'e057', 'e051', 'e034', 'e072']);
  expect(rules.r207.body[0].table.rows[0].slice(0, 4)).toEqual(['Farmland', '10+', '8+', 'e009']);
  expect(rules.r226.body[0].table.head).toEqual(['wealth code', '1', '2', '3', '4', '5', '6']);
});
