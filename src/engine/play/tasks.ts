// Jobs the play worker runs. Each takes and returns plain (structured-cloneable) data.
import type { Card } from '../cards';
import type { Auction, Contract } from '../auction';
import { type CardValue, type PlayPosition, ddAnalyse, ddSolve } from './dds';
import { type PlayState } from './game';
import { ddDefend, defend } from './defender';
import { setActiveConventions } from '../bidder';
import { generateHandItem, generateLeadItem, type LeadItem, type PlayItem, puzzleItem } from '../../content/play';

export const TASKS = {
  solve: (pos: PlayPosition): number => ddSolve(pos),
  analyse: (pos: PlayPosition): CardValue[] => ddAnalyse(pos),
  defend: (st: PlayState, contract: Contract, auction: Auction | null): Card => defend(st, { contract, auction }),
  ddDefend: (st: PlayState): Card => ddDefend(st),
  buildItem: (id: string): LeadItem | PlayItem | null => buildPlayItem(id),
  /** Keep the worker's robots on the user's conventions (see syncConventions). */
  setConventions: (list: string[]): null => {
    setActiveConventions(list);
    return null;
  },
};

export type Tasks = typeof TASKS;

export function buildPlayItem(id: string): LeadItem | PlayItem | null {
  const [base, seedStr] = id.split(':');
  if (base === 'lead') return generateLeadItem(Number(seedStr));
  if (base === 'hand') return generateHandItem(Number(seedStr));
  if (base === 'pz') return puzzleItem(seedStr);
  return null;
}
