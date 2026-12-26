import type { Color } from 'chess.js';
import type { Line } from './book';
import type { DrillStats } from './drills';
import type { Feedback } from './engine';
import type { PracticeStats } from './practice';

export type SavedGame = {
  free: boolean;
  moves: string[];
  line: Line;
  side: Color;
  feedback: Record<number, Feedback>;
  date: string;
  result: string;
};
export type Stats = {
  practice: PracticeStats;
  drills: DrillStats;
  completed: Record<string, number>;
  attempts: number;
  correct: number;
  days: string[];
  games: SavedGame[];
};
