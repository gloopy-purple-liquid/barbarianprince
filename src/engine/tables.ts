import data from '../../data/tables.json' with { type: 'json' };
import type { Terrain } from './types.ts';

export type Line = Terrain | 'river' | 'road' | 'airborne' | 'rafting';
export interface TravelLine { lost: number | null; event: number; refs: string[]; hunt: boolean; fodder: boolean }
export interface Ref { ref: string; amount?: number; label: string }
export interface Tables {
  travel: Record<Line, TravelLine>;
  refs: Record<string, string[]>;
  treasure: Record<string, string[]>;
  combat: Record<string, number>;
  /** event id, option, die roll */
  options: Record<string, Record<string, Record<number, Ref>>>;
}
export const tables = data as unknown as Tables;
