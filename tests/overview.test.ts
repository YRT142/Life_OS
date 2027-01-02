import { expect, it } from 'vitest';
import { getCleanState } from '../src/lib/defaults';
import { normalizeToV2 } from '../src/lib/migration';
import { reducer } from '../src/store/LifeOSContext';
import { calculateLifeXp } from '../src/utils/xpSystem';
import type { TaskItem } from '../src/types/lifeos';

it('keeps creation XP on the original task through completion, undo and reload', () => {
  const state = getCleanState('Fixture');
  const task: TaskItem = {
    id: 'walk', text: 'Walk', done: false, status: 'todo', priority: 'medium',
    category: 'health', quadrant: 'q2_schedule', tags: [], subtasks: [],
    createdAt: new Date().toISOString(), xpValue: 15,
  };
  const legacy = reducer(state, { type: 'ADD_TASK', task });
  expect(calculateLifeXp(legacy).tasksXp).toBe(0);
  const added = reducer(state, { type: 'ADD_TASK', task: { ...task, creationXp: 1 } });
  expect(calculateLifeXp(added).tasksXp).toBe(1);
  const toggle = { type: 'TOGGLE_TASK', id: task.id } as const;
  const done = reducer(added, toggle);
  expect(calculateLifeXp(done).tasksXp).toBe(16);
  const restored = normalizeToV2(JSON.parse(JSON.stringify(done)))!;
  expect(calculateLifeXp(reducer(restored, toggle)).tasksXp).toBe(1);
});

it('separates hydration from other wellness XP without double counting', () => {
  const state = getCleanState('Fixture');
  state.profile.focusMinutes = 20;
  const xp = calculateLifeXp(reducer(state, { type: 'UPDATE_WATER', delta: 1 }));
  expect(xp.hydrationXp).toBe(5);
  expect(xp.wellnessXp).toBe(25);
  expect(xp.totalXp).toBe(25);
});
