import data from '../data/quests.json';
import { MAPS } from './world';

/** A side quest as written in quests.json. The strings are what its giver (or the one who receives it) says. */
export interface Quest {
  title: string;
  giver: string;
  ask: string; // offering it
  accepted: string;
  waiting: string; // not finished yet
  done: string; // finishing it
  thanks: string; // ever after
  goal?: number;
  reward: { coins: number; items: Record<string, number> };
}

export const QUESTS = data as Record<string, Quest>;
export const FLOATS = MAPS.marram.floats!;
