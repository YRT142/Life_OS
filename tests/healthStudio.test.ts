import { expect, it, vi } from 'vitest';
import { getCleanState } from '../src/lib/defaults';
import { normalizeToV2 } from '../src/lib/migration';
import { reducer, reduceWorkspace } from '../src/store/LifeOSContext';
import { reconcileStates } from '../src/features/state/merge';
import { development, groups, lockedSex, nutrition, zoneStats } from '../src/features/health/development';
import { ownsPhoto } from '../src/features/health/storage';
import { bundles, paths } from '../src/features/health/anatomy';
import { calculateLifeXp } from '../src/utils/xpSystem';
import { getWeekdayIndex, runDailyRollover, shiftDateKey } from '../src/utils/dailyRollover';
import type { BodySex, MealLogEntry, WorkoutSession } from '../src/types/lifeos';

const fresh=()=>getCleanState('Fixture');
const choose=(bodySex:BodySex)=>({type:'LOCK_BODY_SEX',bodySex,confirmed:true} as const);

it.each(['male','female'] as const)('keeps the confirmed %s selection across every state replacement',sex=>{
  const before=fresh();
  expect(lockedSex(before.health)).toBeUndefined();
  const after=reducer(before,choose(sex));
  const other=choose(sex==='male'?'female':'male');
  expect(after.health).toMatchObject({bodySex:sex,bodySexLocked:true});
  expect(reducer(after,other)).toBe(after);
  const incoming=reducer(before,other);
  for(const next of [
    reducer(after,{type:'SET_STATE',payload:incoming,preserveTimestamp:true}),
    reducer(after,{type:'SET_STATE',payload:before}),
    reducer(after,{type:'RESET_CLEAN'}),
    reducer(after,{type:'LOAD_SAMPLE_TEMPLATE'}),
    runDailyRollover(after,shiftDateKey(after.today.dateKey,1)).state,
    normalizeToV2(JSON.parse(JSON.stringify(after)))!,
    reconcileStates(incoming,before,after,'cloud').state,
    reconcileStates(before,after,before).state,
  ]) expect(lockedSex(next.health)).toBe(sex);
});

it('does not transfer a lock across accounts or accept an invalid confirmation',()=>{
  const state=fresh();
  expect(reducer(state,{...choose('male'),confirmed:false as true})).toBe(state);
  expect(reducer(state,choose('unknown' as BodySex))).toBe(state);
  const current={owner:'one',state:reducer(state,choose('female'))};
  const hydrate={type:'SET_STATE',payload:fresh(),preserveTimestamp:true} as const;
  expect(lockedSex(reduceWorkspace(current,{...hydrate,hydratedOwner:'one'}).state.health)).toBe('female');
  expect(lockedSex(reduceWorkspace(current,{...hydrate,hydratedOwner:'two'}).state.health)).toBeUndefined();
});

it('totals dated macros, preserves old photos, and rejects duplicates, inline bytes and invalid goals',()=>{
  const initial=fresh(), date=initial.today.dateKey;
  const meal:MealLogEntry={id:'oats',title:'Oats',slot:'Breakfast',time:'08:00',date,
    energyTag:'Light',proteinG:12.3,carbsG:25.5,photoPath:'owner/meals/oats.jpg'};
  initial.health!.meals=[{...meal,id:'old',date:shiftDateKey(date,-1),photoPath:undefined,photoDataUrl:'data:image/jpeg;base64,QQ=='}];
  const goal=reducer(initial,{type:'SET_MACRO_GOALS',protein:97,carbs:232});
  const added=reducer(goal,{type:'ADD_MEAL',meal});
  expect(reducer(added,{type:'ADD_MEAL',meal})).toBe(added);
  expect(reducer(added,{type:'SET_MACRO_GOALS',protein:-1,carbs:22})).toBe(added);
  expect(reducer(added,{type:'ADD_MEAL',meal:{...meal,id:'x',proteinG:NaN}})).toBe(added);
  expect(reducer(added,{type:'ADD_MEAL',meal:{...meal,id:'x',photoDataUrl:'data:image/jpeg;base64,QQ=='}})).toBe(added);
  const saved=normalizeToV2(JSON.parse(JSON.stringify(reducer(added,{type:'ADD_MEAL',
    meal:{...meal,id:'second',proteinG:9.8,carbsG:0}}))))!;
  expect(saved.health).toMatchObject({proteinGoalG:97,carbsGoalG:232});
  expect(saved.health!.meals[2].photoDataUrl).toBe(initial.health!.meals[0].photoDataUrl);
  expect(nutrition(saved.health!.meals,date)).toEqual({protein:22.1,carbs:25.5});
  expect(nutrition(reducer(saved,{type:'DELETE_MEAL',id:'oats'}).health!.meals,date)).toEqual({protein:9.8,carbs:0});
  expect(ownsPhoto('owner',meal.photoPath!)).toBe(true);
  expect(ownsPhoto('other',meal.photoPath!)).toBe(false);
  expect(ownsPhoto('owner','owner/meals/../other.jpg')).toBe(false);
});

it('credits one session once across regions, removes movement once, and keeps shared tags glowing',()=>{
  const state=fresh(),date=state.today.dateKey;
  state.today.move=9;
  const session:WorkoutSession={id:'a',date,type:'Gym',minutes:35,muscleGroups:['back','biceps','back']};
  const added=reducer(state,{type:'ADD_WORKOUT',session});
  expect(reducer(added,{type:'ADD_WORKOUT',session})).toBe(added);
  expect(added.today.move).toBe(44);
  expect(calculateLifeXp(added).totalXp-calculateLifeXp(state).totalXp).toBe(20);
  const second=reducer(added,{type:'ADD_WORKOUT',session:{...session,id:'b',muscleGroups:['back']}});
  expect(development(second.health!.workouts,date).days).toBe(1);
  expect(zoneStats(second.health!.workouts,'back',date)).toEqual({minutes:70,rest:0,streak:1});
  const undo={type:'DELETE_WORKOUT',id:'a'} as const;
  const removed=reducer(second,undo);
  expect(removed.today.move).toBe(44);
  expect(reducer(removed,undo)).toBe(removed);
  expect(development(removed.health!.workouts,date).trained).toEqual(new Set(['back']));
  expect(calculateLifeXp(removed).totalXp).toBe(calculateLifeXp(added).totalXp);
  const next=runDailyRollover(added,shiftDateKey(date,1)).state;
  vi.useFakeTimers();
  try {
    vi.setSystemTime(new Date(next.today.dateKey+'T12:00:00'));
    const prior=reducer(next,undo);
    expect(prior.today.move).toBe(0);
    expect(prior.dailyLogs[date].moveMin).toBe(9);
    expect(reducer(prior,undo)).toBe(prior);
  } finally { vi.useRealTimers(); }
});

it('merges independent equal-duration sessions without losing manual movement or replaying XP',()=>{
  const base=fresh(), date=base.today.dateKey;
  base.today.move=5;
  const add=(id:string)=>reducer(base,{type:'ADD_WORKOUT',
    session:{id,date,type:'Gym',minutes:20,muscleGroups:['chest']}});
  const merged=reconcileStates(add('phone'),add('desktop'),base).state;
  expect(merged.today.move).toBe(45);
  expect(merged.dailyLogs[date].moveMin).toBe(45);
  expect(calculateLifeXp(merged).totalXp-calculateLifeXp(base).totalXp).toBe(40);
  const deleted=reducer(merged,{type:'DELETE_WORKOUT',id:'desktop'});
  expect(deleted.today.move).toBe(25);
  expect(reconcileStates(deleted,deleted,merged).state.today.move).toBe(25);
});

it('develops from distinct days and provides both silhouettes with all muscle targets',()=>{
  const date=fresh().today.dateKey;
  const log:WorkoutSession[]=Array.from({length:7},(_,i)=>({id:String(i),type:'Gym',date:shiftDateKey(date,-i),
    minutes:20,muscleGroups:['chest']}));
  expect(development(log,date)).toMatchObject({days:7,level:2,minutes:140});
  expect(zoneStats(log,'chest',date).streak).toBe(7);
  for(const female of [true,false]){
    const shapes=[...bundles(female,true),...bundles(female,false)];
    for(const key of groups.filter(g=>g!=='full')) expect(shapes.some(s=>s.zone===key)).toBe(true);
    for(const shape of shapes) expect(paths(shape).fibers).not.toContain('NaN');
  }
});

it('uses the Overview hydration and sleep values through historical edits and rollover',()=>{
  const s=fresh(),date=s.today.dateKey;
  const poured=reducer(s,{type:'UPDATE_WATER',delta:1});
  const rested=reducer(poured,{type:'LOG_SLEEP',date,hours:7.75});
  const logged=reducer(rested,{type:'SET_ENERGY_PCT',energyPct:0});
  expect(logged.today).toMatchObject({water:1,dailySleepHrs:7.75,energyPct:0});
  expect(logged.today.sleep.days[getWeekdayIndex(date)]).toBe(7.75);
  const next=runDailyRollover(logged,shiftDateKey(date,7)).state;
  const current=reducer(logged,{type:'LOG_SLEEP',date,hours:6});
  const previous=shiftDateKey(date,-7);
  current.dailyLogs[previous]={...next.dailyLogs[date],date:previous};
  const corrected=reducer(current,{type:'LOG_SLEEP',date:previous,hours:8});
  expect(corrected.today.dailySleepHrs).toBe(6);
  expect(corrected.dailyLogs[previous].sleepHrs).toBe(8);
  expect(next.today.water).toBe(0);
  expect(calculateLifeXp(next).hydrationXp).toBe(5);
});
