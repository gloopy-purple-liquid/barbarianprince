import events from '../../data/sections/events.json' with { type: 'json' };
import rules from '../../data/sections/rules.json' with { type: 'json' };
import type { Section } from '../../tools/import-text.ts';

export type { Section };
export const sections = { ...rules, ...events } as unknown as Record<string, Section>;
