import { expect, it } from 'vitest';
import { getCleanState } from '../src/lib/defaults';
import { normalizeToV2 } from '../src/lib/migration';
import { reducer } from '../src/store/LifeOSContext';
import { getWeekdayIndex, runDailyRollover, shiftDateKey } from '../src/utils/dailyRollover';
import { calculateLifeXp } from '../src/utils/xpSystem';
import { dailyTasks, dropHour, hourHeight, weekDate } from '../src/features/planner/schedule';
import type { TaskItem } from '../src/types/lifeos';

const task:TaskItem={id:'t',text:'Plan',category:'deep',priority:'high',status:'todo',
  done:false,quadrant:'q1_do',drip:'produce',tags:['review'],creationXp:1,xpValue:17,
  subtasks:[{id:'step',text:'Read',done:true}],createdAt:'2026-12-30T10:00:00Z'};
const initial=()=>reducer(getCleanState('Fixture'),{type:'ADD_TASK',task});
const drop=(date:string,startHour:number)=>({type:'SCHEDULE_TASK_WEEK' as const,
  taskId:task.id,day:getWeekdayIndex(date),startHour,date});

it('maps pointer coordinates into half hours, including midnight and the final valid start',()=>{
  expect(dropHour(-1,1)).toBeNull();
  expect(dropHour(0,1)).toBe(0);
  expect(dropHour(hourHeight/2,1)).toBe(.5);
  expect(dropHour(24*hourHeight-1,1.5)).toBe(22.5);
  expect(dropHour(24*hourHeight,.5)).toBeNull();
  expect(weekDate('2027-01-01',0)).toBe('2026-12-28');
});

it('moves one appointment across dates and round trips the same task, block and metadata',()=>{
  const state=initial(),date=state.today.dateKey;
  const today=reducer(state,drop(date,.5));
  expect(today.today.plan[0]).toMatchObject({hour:.5,time:'12:30am',taskId:task.id});
  const moved=reducer(today,drop(shiftDateKey(date,1),14.5));
  expect(moved.week.blocks).toHaveLength(1);
  expect(moved.week.blocks[0]).toMatchObject({id:today.week.blocks[0].id,startHour:14.5});
  expect(moved.today.plan).toEqual([]);
  expect(dailyTasks(moved)).toEqual([]);
  const loaded=normalizeToV2(JSON.parse(JSON.stringify(moved)))!;
  expect(loaded.tasks[0]).toMatchObject(task);
  expect(loaded.week.blocks[0].scheduledDate).toBe(shiftDateKey(date,1));
  const back=reducer(loaded,drop(date,0));
  expect(dailyTasks(back)).toHaveLength(1);
  expect(back.today.plan[0].hour).toBe(0);
  expect(reducer(back,drop(date,23.5))).toBe(back);
  expect(reducer(back,drop(date,NaN))).toBe(back);
});

it('projects edits, DRIP status and completion into today, week and XP exactly once',()=>{
  const state=initial();
  const booked=reducer(state,drop(state.today.dateKey,8));
  const updated=reducer(booked,{type:'UPDATE_TASK',id:'t',patch:{text:'New',category:'admin',priority:'urgent'}});
  const done=reducer(updated,{type:'MOVE_TASK_STATUS',id:'t',status:'done'});
  expect(dailyTasks(done)[0]).toMatchObject({done:true,priority:'urgent'});
  for(const row of [done.week.blocks[0],done.today.plan[0]])
    expect(row).toMatchObject({title:'New',category:'admin',done:true,taskId:'t'});
  expect(calculateLifeXp(done).totalXp).toBe(18);
  const edited=reducer(done,{type:'UPDATE_BLOCK',id:done.week.blocks[0].id,
    patch:{title:'Revised',startHour:10.5,duration:1.5,done:false}});
  expect(edited.tasks[0]).toMatchObject({text:'Revised',done:false});
  expect(edited.today.plan[0]).toMatchObject({id:booked.today.plan[0].id,hour:10.5,duration:'90m',done:false});
  expect(calculateLifeXp(edited).totalXp).toBe(1);
});

it('deletes linked entries and undoes just that deletion, even after another edit',()=>{
  const state=initial(),date=state.today.dateKey;
  const booked=reducer(reducer(state,drop(date,8)),{type:'TOGGLE_TASK',id:'t'});
  const removed={task:booked.tasks[0],date,index:0,blocks:booked.week.blocks,plan:booked.today.plan};
  const deleted=reducer(booked,{type:'DELETE_TASK',id:'t'});
  expect([deleted.week.blocks,deleted.tasks,deleted.today.plan]).toEqual([[],[],[]]);
  expect(calculateLifeXp(deleted).totalXp).toBe(0);
  const changed=reducer(deleted,{type:'ADD_TASK',task:{...task,id:'other'}});
  const undo={type:'RESTORE_REMOVED' as const,removed};
  const restored=reducer(changed,undo);
  expect(restored.tasks.map(t=>t.id)).toEqual(['t','other']);
  expect(restored.week.blocks).toEqual(booked.week.blocks);
  expect(restored.today.plan).toEqual(booked.today.plan);
  expect(calculateLifeXp(restored).totalXp).toBe(19);
  expect(reducer(restored,undo)).toBe(restored);
});

it('honors a future schedule ahead of an old deadline, with no repeat the following week',()=>{
  const state=initial(),date=state.today.dateKey;
  const due=reducer(state,{type:'UPDATE_TASK',id:'t',patch:{dueDate:date}});
  const scheduled=reducer(due,drop(shiftDateKey(date,2),.5));
  const next=runDailyRollover(scheduled,shiftDateKey(date,1)).state;
  expect(dailyTasks(next)).toEqual([]);
  const target=runDailyRollover(next,shiftDateKey(date,2)).state;
  expect(target.today.plan[0]).toMatchObject({hour:.5,taskId:'t'});
  expect(dailyTasks(target)).toHaveLength(1);
  const finished=reducer(target,{type:'TOGGLE_TASK',id:'t'});
  expect(runDailyRollover(finished,shiftDateKey(date,9)).state.today.plan).toEqual([]);
});
