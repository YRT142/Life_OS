import { describe, expect, it } from 'vitest';
import { getCleanState } from '../src/lib/defaults';
import { normalizeToV2 } from '../src/lib/migration';
import { reducer } from '../src/store/LifeOSContext';
import { calculateLifeXp } from '../src/utils/xpSystem';
import { buildDailySnapshot, getWeekdayIndex, runDailyRollover, shiftDateKey } from '../src/utils/dailyRollover';
import type { LifeOSBlueprintV1 } from '../src/types/blueprint';

const fresh = () => getCleanState('Fixture');

describe('scheduling keeps task identity', () => {
  it.each(['today', 'week'])('links a %s block without consuming its task', target => {
    const s = fresh();
    const task = { id:'a', text:'Study', notes:'chapter 3', status:'todo', done:false, priority:'high',
      category:'deep', quadrant:'q2_schedule', tags:['demo'], recurrence:'weekdays', dueDate:'2030-04-19',
      projectId:'p', goalId:'g', skillId:'s', subtasks:[{id:'x', text:'Read', done:true}], createdAt:'2026-12-04' } as const;
    s.tasks.push(structuredClone({...task, tags:[...task.tags], subtasks:[...task.subtasks]}));
    const action = target === 'today' ? {type:'SCHEDULE_TASK_TODAY',id:'a'} as const :
      {type:'SCHEDULE_TASK_WEEK',taskId:'a',day:2,startHour:9} as const;
    const first = reducer(s,action);
    expect(first.tasks[0]).toMatchObject(task);
    const reloaded = normalizeToV2(reducer(first, action))!;
    const blocks = target === 'today' ? reloaded.today.plan : reloaded.week.blocks;
    expect(blocks).toHaveLength(1);
    expect(blocks[0]).toMatchObject({taskId:'a'});
    if (target === 'today') {
      const completed = reducer(reloaded,{type:'TOGGLE_PLAN_ITEM', id:blocks[0].id});
      expect(completed.tasks[0].done).toBe(true);
      expect(buildDailySnapshot(completed,completed.today.dateKey).tasksCompleted).toBe(1);
      expect(reducer(completed,{type:'TOGGLE_TASK',id:'a'}).today.plan[0].done).toBe(false);
    }
  });
});

it('fresh accounts have no fabricated XP, books, jars or finance entries', () => {
  const state = fresh();
  expect(calculateLifeXp(state).totalXp).toBe(0);
  expect(state.budget).toEqual({currency:'INR',monthlyIncome:0,transactions:[],jars:[]});
  expect(normalizeToV2({...state, bookshelf:[]})!.bookshelf).toEqual([]);
});

it.each([250,350])('eight %i ml glasses grant 40 XP before and after midnight', size => {
  const state = fresh();
  state.profile.targets.waterMlPerGlass = size;
  const full = reducer(state, {type:'UPDATE_WATER',delta:8});
  const next = runDailyRollover(full,shiftDateKey(full.lastActiveDate,1)).state;
  expect([full,next,normalizeToV2(next)!].map(s=>calculateLifeXp(s).wellnessXp)).toEqual([40,40,40]);
  expect(reducer(full,{type:'UNDO_WATER'}).today.waterStreak).toBe(0);
});

it('daily and blueprint midnight times survive apply and normalization', () => {
  const state = fresh();
  const timeBlocks = [{title:'Late',startTime:'00:30',durationMin:30,category:'admin' as const}];
  const daily = reducer(state,{type:'APPLY_COPILOT_PLAN',tasks:[],timeBlocks});
  expect(daily.today.plan[0].hour).toBe(.5);
  const days = Object.fromEntries(['mon','tue','wed','thu','fri','sat','sun'].map(k=>[k,timeBlocks]));
  const blueprint = {weeklyTemplate:{days}} as LifeOSBlueprintV1;
  const plan = reducer(state,{type:'APPLY_BLUEPRINT',blueprint,rebuildMode:'merge',
    sections:{todayPlan:true,weekly:true,year2027:false,tasks:false,habitsAndTargets:false,mindMap:false}});
  const saved = normalizeToV2(plan)!;
  expect(saved.week.blocks[0].startHour).toBe(.5);
  expect(saved.today.plan[0].hour).toBe(.5);
});

it('editing another sleep slot never creates a sleep record today', () => {
  const state = fresh();
  const idx = (getWeekdayIndex(state.today.dateKey)+6)%7;
  const edited = reducer(reducer(state,{type:'SELECT_SLEEP_DAY',index:idx}),{type:'ADJUST_SLEEP',delta:6});
  expect(edited.today.sleep.days[idx]).toBe(6);
  expect(edited.today.dailySleepHrs).toBeNull();
  expect(buildDailySnapshot(edited,edited.today.dateKey).sleepHrs).toBeNull();
});

it('deleting a workout removes only its movement, exactly once', () => {
  const state = fresh();
  state.today.move = 7;
  const session = {id:'a',type:'Walk' as const,minutes:30,date:state.today.dateKey};
  const added = reducer(state,{type:'ADD_WORKOUT',session});
  const del = {type:'DELETE_WORKOUT',id:'a'} as const;
  const removed = reducer(added,del);
  expect(removed.today.move).toBe(7);
  expect(removed.dailyLogs[state.today.dateKey].moveMin).toBe(7);
  expect(reducer(removed,del).today.move).toBe(7);
  expect(reducer(runDailyRollover(added,shiftDateKey(session.date,1)).state, del).today.move).toBe(0);
});
