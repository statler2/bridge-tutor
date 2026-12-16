import { describe, expect, it } from 'vitest';
import { LEVELS, levelName } from './rating';

describe('level names', () => {
  it('match the bands shown in the rating explainer', () => {
    expect(levelName(500)).toBe('Developing');
    expect(levelName(900)).toBe('Improver');
    expect(levelName(1121)).toBe('Intermediate');
    expect(levelName(1349)).toBe('Strong intermediate');
    expect(levelName(1500)).toBe('Expert');
    expect(LEVELS.map((l) => l.min)).toEqual([...LEVELS.map((l) => l.min)].sort((a, b) => a - b));
  });
});
