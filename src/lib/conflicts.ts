import type { CalendarBlock } from '../types/lifeos';

/**
 * Returns a Set of block IDs that overlap with at least one other block on the same day.
 */
export function detectBlockConflicts(blocks: CalendarBlock[]): {
  conflictingIds: Set<string>;
  conflictCount: number;
} {
  const conflictingIds = new Set<string>();
  let pairs = 0;

  for (let i = 0; i < blocks.length; i++) {
    const a = blocks[i];
    const aStart = a.startHour;
    const aEnd = a.startHour + a.duration;

    for (let j = i + 1; j < blocks.length; j++) {
      const b = blocks[j];
      if (a.day !== b.day) continue;

      const bStart = b.startHour;
      const bEnd = b.startHour + b.duration;

      if (aStart < bEnd && bStart < aEnd) {
        conflictingIds.add(a.id);
        conflictingIds.add(b.id);
        pairs++;
      }
    }
  }

  return { conflictingIds, conflictCount: pairs };
}
