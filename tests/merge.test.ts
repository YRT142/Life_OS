import { expect, it } from 'vitest';
import { getCleanState } from '../src/lib/defaults';
import { reconcileStates } from '../src/features/state/merge';

it('merges local-only modules without erasing cloud contributions', () => {
  const local = getCleanState();
  const cloud = structuredClone(local);
  local.bookshelf = [{id:'book',title:'Local',author:'A',currentPage:2,totalPages:9,color:'blue',status:'reading',quote:'',notes:'keep'}];
  cloud.bookshelf = [];
  local.health!.meals.push({id:'meal',date:local.lastActiveDate,slot:'Lunch',title:'Soup',energyTag:'Light',time:'12:30'});
  cloud.health!.workouts.push({id:'walk',type:'Walk',date:local.lastActiveDate,minutes:10});
  local.budget!.jars.push({id:'jar',name:'Bike',saved:5,target:9,icon:'target',color:'red'});
  local.journalMoments!.moments.push({id:'m',caption:'Sun',tint:'red',favorite:true,date:local.lastActiveDate});
  const merged = reconcileStates(local,cloud).state;
  expect(merged.bookshelf).toEqual(local.bookshelf);
  expect(merged.budget!.jars).toEqual(local.budget!.jars);
  expect(merged.health!.meals).toEqual(local.health!.meals);
  expect(merged.health!.workouts).toEqual(cloud.health!.workouts);
  expect(merged.journalMoments).toEqual(local.journalMoments);
});

it('merges different fields and preserves both sides of conflicts for review', () => {
  const base = getCleanState();
  base.bookshelf = [{id:'b',title:'New',author:'A',currentPage:0,totalPages:9,color:'blue',status:'reading',quote:'',notes:'old'}];
  const local = structuredClone(base);
  const cloud = structuredClone(base);
  local.bookshelf![0].notes = 'mine';
  cloud.bookshelf![0].notes = 'theirs';
  cloud.bookshelf![0].currentPage = 5;
  const result = reconcileStates(local,cloud,base);
  expect(result.conflicts).toContain('bookshelf.b.notes');
  expect(result.state.bookshelf![0]).toMatchObject({notes:'mine',currentPage:5});
  expect(reconcileStates(local,cloud,base,'cloud').state.bookshelf![0].notes).toBe('theirs');
});

it('distinguishes deletion from concurrent edits', () => {
  const base = getCleanState();
  base.health!.workouts.push({id:'w',date:base.today.dateKey,type:'Gym',minutes:10});
  const local = structuredClone(base);
  const cloud = structuredClone(base);
  local.health!.workouts = [];
  expect(reconcileStates(local,cloud,base).state.health!.workouts).toEqual([]);
  cloud.health!.workouts[0].minutes = 20;
  expect(reconcileStates(local,cloud,base).conflicts).toContain('health.workouts.w');
});
