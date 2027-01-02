import { useState, type CSSProperties } from 'react';
import { Activity, Droplet, Dumbbell, Minus, Moon, Plus, SlidersHorizontal, Trash2 } from 'lucide-react';
import { useLifeOS } from '../../store/LifeOSContext';
import { getWeekdayIndex, parseLocalDateKey } from '../../utils/dailyRollover';
import { CursorSpotlightCard } from '../motion/CursorSpotlightCard';
import { InteractiveModal } from '../motion/InteractiveModal';
import { BodyStudio } from '../../features/health/BodyStudio';
import { EnergyMeter } from '../../features/health/EnergyMeter';
import { FoodJournal } from '../../features/health/FoodJournal';
import { blankHealth, development, muscleNames, nutrition, regions } from '../../features/health/development';
import { formatSleep } from '../../features/health/measurements';
import { soundEffects as sound } from '../../features/audio/engine';
import '../../features/health/studio.css';

function GoalForm({close}:{close:()=>void}){
  const {state,dispatch}=useLifeOS();
  const [protein,setProtein]=useState(String(state.health?.proteinGoalG ?? ''));
  const [carbs,setCarbs]=useState(String(state.health?.carbsGoalG ?? ''));
  const dirty=protein!==String(state.health?.proteinGoalG ?? '') || carbs!==String(state.health?.carbsGoalG ?? '');
  return <InteractiveModal title="Daily nutrition goals" open onOpenChange={open=>{if(!open) close();}}
    canDismiss={()=>!dirty || window.confirm('Discard your goals?')}>
    <form className="bio-form" onSubmit={e=>{
      e.preventDefault();
      dispatch({type:'SET_MACRO_GOALS',protein:Number(protein),carbs:Number(carbs)});
      sound.playSoftClick();close();
    }}>
      <div className="bio-fields">
        <label>Protein goal (g)<input type="number" required min="1" max="10000" value={protein}
          onChange={e=>setProtein(e.target.value)}/></label>
        <label>Carb goal (g)<input type="number" required min="1" max="10000" value={carbs}
          onChange={e=>setCarbs(e.target.value)}/></label>
      </div>
      <button className="lum-button">Save goals</button>
    </form>
  </InteractiveModal>;
}

function Macro({name,value,goal,edit}:{name:string;value:number;goal?:number;edit:()=>void}){
  const pct=goal?Math.min(100,100*value/goal):0;
  return <button className="bio-macro" onClick={edit} aria-label={name+' '+value+' grams. Edit goals'}>
    <svg viewBox="0 0 60 60" aria-hidden="true">
      <circle cx="30" cy="30" r="25" stroke="currentColor" opacity=".15"/>
      <circle cx="30" cy="30" r="25" stroke="currentColor" pathLength="100" transform="rotate(-90 30 30)"
        strokeDasharray={pct+' 100'}/>
      <text x="30" y="34" fill="currentColor" textAnchor="middle">{goal?Math.floor(pct)+'%':'—'}</text>
    </svg>
    <span>{name}<strong>{value} g</strong><small>{goal?'of '+goal+' g':'Set goal'}</small></span>
  </button>;
}

function Vitals(){
  const {state,dispatch}=useLifeOS();
  const [goals,setGoals]=useState(false);
  const [archive,setArchive]=useState('');
  const {today,profile,dailyLogs}=state;
  const health=state.health ?? blankHealth;
  const {protein,carbs}=nutrition(health.meals,today.dateKey);
  const waterGoal=profile.targets.water||8;
  const dates=Object.keys(dailyLogs).filter(date=>date<today.dateKey).sort().reverse();
  const date=dates.includes(archive)?archive:today.dateKey;
  const hours=date===today.dateKey ? today.dailySleepHrs ?? (today.sleep.days[getWeekdayIndex(date)]||null)
    : dailyLogs[date].sleepHrs;
  function pour(delta:number){
    dispatch({type:'UPDATE_WATER',delta});
    if(delta>0) sound.playWaterPour();else sound.playSoftClick();
  }
  function sleep(delta:number){
    dispatch({type:'LOG_SLEEP',date,hours:Math.round(((hours??0)+delta)*4)/4});
    sound.playMechanicalTick();
  }
  return <CursorSpotlightCard>
    <header><h2><Activity/>Daily balance</h2>
      <button className="bio-action" onClick={()=>setGoals(true)}><SlidersHorizontal/>Goals</button>
    </header>
    <div className="bio-macros">
      <Macro name="Protein" value={protein} goal={health.proteinGoalG} edit={()=>setGoals(true)}/>
      <Macro name="Carbs" value={carbs} goal={health.carbsGoalG} edit={()=>setGoals(true)}/>
    </div>
    <div className="bio-vitals">
      <div>
        <h3><Droplet/>Water</h3>
        <strong>{today.water} / {waterGoal}</strong>
        <small>{profile.targets.waterMlPerGlass || 250} ml per glass</small>
        <div className="bio-ticks" aria-hidden="true">{Array.from({length:Math.min(24,waterGoal)},(_,i)=>
          <i key={i} data-on={i<today.water}/>)}</div>
        <div className="bio-step">
          <button disabled={!today.water} aria-label="Remove a glass" onClick={()=>pour(-1)}><Minus/></button>
          <button disabled={today.water>=waterGoal+6} aria-label="Pour a glass" onClick={()=>pour(1)}><Plus/></button>
        </div>
      </div>
      <div>
        <h3><Moon/>Sleep</h3>
        <strong>{formatSleep(hours)}</strong>
        <select aria-label="Sleep log date" value={date} onChange={e=>setArchive(e.target.value)}>
          <option value={today.dateKey}>Today · {profile.targets.sleep||8}h goal</option>
          {dates.map(d=><option key={d}>{d}</option>)}
        </select>
        <div className="bio-step">
          <button disabled={!hours} aria-label="Subtract 15 minutes" onClick={()=>sleep(-.25)}><Minus/></button>
          <button disabled={(hours??0)>=12} aria-label="Add 15 minutes" onClick={()=>sleep(.25)}><Plus/></button>
        </div>
      </div>
    </div>
    <EnergyMeter/>
    {goals && <GoalForm close={()=>setGoals(false)}/>}
  </CursorSpotlightCard>;
}

function Movement(){
  const {state,dispatch,showToast}=useLifeOS();
  const health=state.health ?? blankHealth;
  const {week,minutes}=development(health.workouts,state.today.dateKey);
  const max=Math.max(1,...week.map(d=>d.minutes));
  return <CursorSpotlightCard>
    <header><h2><Dumbbell/>Movement</h2><small>Last 7 days</small></header>
    <div className="bio-week">
      <div><strong>{minutes} min</strong><small>of {health.weeklyTargetMin} min</small>
        <small>{state.today.move} min today</small></div>
      <div className="bio-bars">{week.map(day=>
        <span key={day.date} title={day.date+' · '+day.minutes+' min'} aria-label={day.date+' '+day.minutes+' minutes'}>
          <i style={{'--fill':day.minutes/max} as CSSProperties}/>
          {parseLocalDateKey(day.date).toLocaleDateString('en-US',{weekday:'narrow'})}
        </span>)}</div>
    </div>
    <div className="bio-log">
      {!health.workouts.length && <p>Your workout history will appear here.</p>}
      {health.workouts.map(w=><div key={w.id} className="bio-row">
        <div><strong>{w.type} · {w.minutes} min</strong>
          <small>{w.date===state.today.dateKey?'Today':w.date} · {regions(w).map(key=>muscleNames[key]).join(', ')||'General'}</small>
          {w.note && <p>{w.note}</p>}</div>
        <button aria-label={'Delete '+w.type+' workout'} onClick={()=>{
          dispatch({type:'DELETE_WORKOUT',id:w.id});
          sound.playSoftClick();showToast('Workout removed','info');
        }}><Trash2/></button>
      </div>)}
    </div>
  </CursorSpotlightCard>;
}

export function HealthView(){
  const {state}=useLifeOS();
  return <div className="health-os">
    <header className="bio-heading"><h1>Health OS</h1>
      <time dateTime={state.today.dateKey}>{parseLocalDateKey(state.today.dateKey).toLocaleDateString('en-US',
        {weekday:'long',month:'long',day:'numeric'})}</time>
    </header>
    <div className="bio-desk"><BodyStudio/><div className="bio-stack"><Vitals/><Movement/></div></div>
    <FoodJournal/>
  </div>;
}
