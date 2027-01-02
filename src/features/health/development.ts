import type { BodySex, HealthState, LifeOSState, MealLogEntry, MuscleGroup, WorkoutSession } from '../../types/lifeos';
import { diffDateKeys, shiftDateKey } from '../../utils/dailyRollover';

export const muscleNames: Record<MuscleGroup,string> = {
  chest:'Chest', back:'Back', shoulders:'Shoulders', biceps:'Biceps', triceps:'Triceps',
  forearms:'Forearms', core:'Core / abs', quads:'Quads', hamstrings:'Hamstrings',
  glutes:'Glutes', calves:'Calves', full:'Full body / cardio',
};
export const groups = Object.keys(muscleNames) as MuscleGroup[];
export const posterior = new Set<MuscleGroup>(['back','triceps','glutes','hamstrings','calves']);
export const blankHealth: HealthState = {workouts:[], weeklyTargetMin:180, meals:[]};

export function lockedSex(health?: HealthState) {
  const sex = health?.bodySex;
  return health?.bodySexLocked === true && (sex === 'male' || sex === 'female') ? sex : undefined;
}

export function withBody(state: LifeOSState, sex?: BodySex): LifeOSState {
  if (!sex || lockedSex(state.health) === sex) return state;
  return {...state,health:{...(state.health ?? blankHealth),bodySex:sex,bodySexLocked:true}};
}

export const validGrams = (value: number) => Number.isFinite(value) && value >= 0 && value <= 10000;

export function nutrition(meals: MealLogEntry[], date: string) {
  let protein = 0, carbs = 0;
  for (const m of meals) {
    if (m.date !== date) continue;
    if (m.proteinG !== undefined && validGrams(m.proteinG)) protein += m.proteinG;
    if (m.carbsG !== undefined && validGrams(m.carbsG)) carbs += m.carbsG;
  }
  return {protein:Math.round(protein*10)/10, carbs:Math.round(carbs*10)/10};
}

export function regions(workout: WorkoutSession): MuscleGroup[] {
  return Array.isArray(workout.muscleGroups) ? workout.muscleGroups.filter(key=>groups.includes(key)) : [];
}

export const stages = [
  {name:'Spark', days:0}, {name:'Pulse', days:3}, {name:'Radiance', days:7},
  {name:'Aurora', days:14}, {name:'Supernova', days:30},
];

export function development(workouts: WorkoutSession[], today: string) {
  const dates = new Set<string>();
  const trained = new Set<MuscleGroup>();
  const week = Array.from({length:7},(_,i)=>({date:shiftDateKey(today,i-6),minutes:0}));
  for (const w of workouts) {
    if (w.date > today || !(w.minutes>0)) continue;
    dates.add(w.date);
    const day = week.find(d=>d.date===w.date);
    if (day) day.minutes += w.minutes;
    if (w.date === today) regions(w).forEach(key=>trained.add(key));
  }
  const level = stages.filter(stage=>dates.size>=stage.days).length-1;
  return {level, days:dates.size, trained, week, minutes:week.reduce((sum,day)=>sum+day.minutes,0)};
}

// Session minutes are shared context for each tagged region, never summed across regions.
export function zoneStats(workouts: WorkoutSession[], group: MuscleGroup, today: string) {
  const dates = new Set<string>();
  const start=shiftDateKey(today,-6);
  let minutes=0, last='';
  for (const w of workouts) {
    const zones=regions(w);
    if (w.date>today || !(zones.includes(group) || zones.includes('full'))) continue;
    dates.add(w.date);
    if (w.date>last) last=w.date;
    if (w.date>=start) minutes+=w.minutes;
  }
  let streak=0;
  const rest=last ? diffDateKeys(last,today) : null;
  if (rest!==null && rest<=1) {
    let day=last;
    while (dates.has(day)) {streak++;day=shiftDateKey(day,-1);}
  }
  return {minutes, streak, rest};
}
