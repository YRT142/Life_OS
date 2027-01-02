import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Activity, BookOpen, Check, Circle, CloudSun, Droplet, Expand, Flame, Flower2, ListChecks,
  Moon, NotebookPen, Plus, Sparkles, Sprout, Sun, Sunrise, Sunset, Wallet, Waves } from 'lucide-react';
import { useLifeOS } from '../../store/LifeOSContext';
import { getWeekdayIndex, isScheduleDueOnDate, shiftDateKey } from '../../utils/dailyRollover';
import { calculateLifeXp } from '../../utils/xpSystem';
import { soundEffects as sound } from '../audio/engine';
import { CursorSpotlightCard } from '../../components/motion/CursorSpotlightCard';
import { InteractiveModal } from '../../components/motion/InteractiveModal';
import { GrowthTreeCanvas } from './GrowthTreeCanvas';
import { EnergyMeter } from '../health/EnergyMeter';
import { Meadow, petals } from './Meadow';
import { TaskRow, usePlanner } from '../planner/TaskControls';
import { dailyTasks } from '../planner/schedule';
import './overview.css';

const modes = [['auto','Auto',CloudSun],['sunrise','Dawn',Sunrise],['daylight','Day',Sun],
  ['golden','Sunset',Sunset],['night','Night',Moon]] as const;
const starters = ['Read a page','Take a walk','Mindful minute','Stretch','Write a line'];
const tint = (i:number) => ({'--tint':petals[i%10]} as CSSProperties);

function Rhythm(){
  const {state:{today,dailyLogs}}=useLifeOS();
  const [weeks,setWeeks]=useState<12|24>(12);
  const dates=Array.from({length:weeks*7},(_,i)=>shiftDateKey(today.dateKey,i+1-weeks*7));
  const counts=new Map<string,number>();
  for(const habit of today.habits) for(const day of habit.completedDates)
    counts.set(day,(counts.get(day)??0)+1);
  const days=dates.map(date=>{
    const count=counts.get(date)??0;
    const pct=date!==today.dateKey && !count ? dailyLogs[date]?.habitCompletionPct??0 :
      Math.round(100*count/Math.max(1,today.habits.length));
    return {date,count,pct};
  });
  const active=days.filter(d=>d.pct).length;
  const total=days.reduce((a,d)=>a+d.count,0);
  return <section className="rhythm">
    <h2><Waves/>Your Rhythm <span className="spacer"/>
      {([12,24] as const).map(n=><button key={n} aria-pressed={weeks===n} onClick={()=>setWeeks(n)}>{n}w</button>)}
    </h2>
    <div className="heat">{days.map(d=><i key={d.date} title={d.date+' · '+d.pct+'%'}
      aria-label={d.date+' · '+d.count+' habits'} style={{opacity:d.pct ? .32+.0068*d.pct:.09}}/>)}</div>
    <div className="row"><span>{active} active {active===1?'day':'days'}</span>
      <span>{total} {total===1?'habit':'habits'} done</span></div>
  </section>;
}

export function Overview(){
  const {state,dispatch,setGrowthTreeOpen,setQuickTaskModalOpen}=useLifeOS();
  const {today,profile}=state;
  const {dateKey,water,habits}=today;
  const vessel=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const glass=vessel.current!;
    let visible=false;
    function update(){ glass.toggleAttribute('data-active',visible && !document.hidden); }
    const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;update();});
    observer.observe(glass);
    document.addEventListener('visibilitychange',update);
    return ()=>{
      observer.disconnect();
      document.removeEventListener('visibilitychange',update);
    };
  },[]);
  const [adding,setAdding]=useState(false);
  const [name,setName]=useState('');
  const xp=calculateLifeXp(state);
  const tasks=dailyTasks(state);
  const planner=usePlanner();
  const done=tasks.filter(t=>t.done).length;
  const flowers=habits.map(h=>h.completedDates.includes(dateKey)?'1':'0').join('');
  const due=habits.filter(h=>isScheduleDueOnDate(h.frequency??'daily',dateKey));
  const blooms=flowers.replace(/0/g,'').length;
  const waterGoal=profile.targets.water||8, sleepGoal=profile.targets.sleep||8;
  const hours=today.dailySleepHrs??(today.sleep.days[getWeekdayIndex(dateKey)]||0);
  const rest=Math.min(hours/sleepGoal,1);
  const wins=done+blooms+Number(water>=waterGoal)+Number(rest===1);
  const progress=Math.min(100,Math.round(100*(done+blooms+Math.min(1,water/waterGoal)+rest)/
    (tasks.length+due.length+2)));
  const previous=useRef({level:xp.level,xp:xp.totalXp,progress});
  const [spark,setSpark]=useState(0);
  useEffect(()=>{
    const prior=previous.current;
    if(xp.totalXp!==prior.xp) setSpark(Math.max(0,xp.totalXp-prior.xp));
    if(xp.level>prior.level || (progress===100 && prior.progress<100)) sound.playSuccessChord();
    previous.current={level:xp.level,xp:xp.totalXp,progress};
  },[xp.totalXp,xp.level,progress]);
  const first=profile.name.split('@')[0].split(/[._+\s-]/)[0].replace(/\d+$/,'');
  const person=first ? first[0].toUpperCase()+first.slice(1) : 'friend';
  const hour=new Date().getHours();
  const add=(value:string)=>{
    if(value.trim()) dispatch({type:'ADD_HABIT',name:value.trim()});
  };
  function pour(delta:number){
    dispatch({type:'UPDATE_WATER',delta});
    if(delta>0) {
      sound.playWaterPour();
      if(water+1===waterGoal) sound.playSuccessChord();
    } else sound.playSoftClick();
  }
  function sleep(value:number){
    dispatch({type:'LOG_SLEEP',date:dateKey,hours:value});
    if(value>=sleepGoal && hours<sleepGoal) sound.playSuccessChord();
    else sound.playMechanicalTick();
  }
  const modules=[
    ['health','Health OS',Activity,(state.health?.workouts.length??0)+' workouts'],
    ['budget','Budget & Jars',Wallet,((state.budget?.jars.length??0)+(state.budget?.alternate?.jars.length??0))+' jars'],
    ['bookshelf','Bookshelf',BookOpen,(state.bookshelf?.length??0)+' books'],
    ['journal','Journal & Moments',NotebookPen,(state.journalMoments?.moments.length??0)+' moments'],
  ] as const;

  return <div className="overview">
    <section className="horizon">
      <Meadow flowers={flowers}/>
      <div className="sky-switch">{modes.map(([id,label,Icon])=>
        <button key={id} title={label} aria-label={label} aria-pressed={(today.skyMode??'auto')===id}
          onClick={()=>{sound.playSoftClick();dispatch({type:'SET_ATMOSPHERE',skyMode:id,theme:profile.theme??'obsidian'});}}>
          <Icon size={17}/>
        </button>)}</div>
      <div className="hello">
        <div><Sparkles size={14}/>{new Date().toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'})}</div>
        <h1>Good {hour<12?'morning':hour<18?'afternoon':'evening'}, {person}.</h1>
        <div>Day progress <meter min="0" max="100" value={progress}/>{progress}%</div>
        <select aria-label="Daily rituals" value="command" onChange={e=>dispatch({type:'SET_RHYTHM_STAGE',
          stage:e.target.value==='startup'?'startup':'shutdown'})}>
          <option value="command" disabled>Daily rituals</option>
          <option value="startup">Morning startup</option><option value="shutdown">Evening shutdown</option>
        </select>
      </div>
      <div className="row badges"><span>✦ {wins} small {wins===1?'win':'wins'} today</span>
        <button onClick={()=>setGrowthTreeOpen(true)}>Level {xp.level} · {xp.totalXp.toLocaleString()} XP</button></div>
      {spark>0 && <b className="xp-spark" key={xp.totalXp} onAnimationEnd={()=>setSpark(0)}>+{spark} XP</b>}
    </section>
    <div className="vitals">
      <section className="rituals">
        <h2><Flower2/>Habits <small>{blooms}/{due.length} in bloom</small><span className="spacer"/>
          <button onClick={()=>setAdding(true)}>+ Add ritual</button></h2>
        <div className="tiles">
          {habits.map((habit,i)=>{
            const on=flowers[i]==='1';
            return <button style={tint(i)} key={habit.id} aria-pressed={on} disabled={!due.includes(habit)}
              onClick={()=>{
                dispatch({type:'CHECK_HABIT',id:habit.id,date:dateKey,done:!on});
                if(on) sound.playSoftClick(); else sound.playHabitStreak();
              }}>
              <span>{on?<Check/>:<Circle/>}<Flame/>{habit.currentStreak??0}</span>
              <strong>{habit.name}</strong><i/>
            </button>;
          })}
          {starters.filter(title=>!habits.some(h=>h.name===title))
            .slice(0,Math.max(0,5-habits.length)).map((title,i)=><button key={title} style={tint(i+habits.length)}
            onClick={()=>add(title)}><Plus size={16}/><strong>{title}</strong><i/></button>)}
        </div>
        {!habits.length && <p>Pick a first ritual to plant in your meadow.</p>}
      </section>
      <section className="water">
        <h2><Droplet/>Water</h2>
        <div ref={vessel} className="glass" aria-hidden><div style={{transform:'translateY('+100*(1-Math.min(1,water/waterGoal))+'%)'}}>
          <i/><i/><i/><b/><b/><b/></div></div>
        <div><strong>{water}</strong> / {waterGoal} glasses</div>
        <footer><button disabled={!water} aria-label="Remove a glass" onClick={()=>pour(-1)}>−</button>
          <button disabled={water>=waterGoal+6} onClick={()=>pour(1)}>+ Pour a glass</button></footer>
      </section>
      <section className="sleep">
        <h2><Moon/>Sleep</h2>
        <div className="dial">
          <svg viewBox="0 0 152 82" aria-hidden>
            <path d="M6 76a70 70 0 0 1 140 0" stroke="#9986cb38"/>
            <path d="M6 76a70 70 0 0 1 140 0" stroke="#cab4ff" pathLength="100" strokeDasharray="100" strokeDashoffset={100-rest*100}/>
          </svg>
          <i style={{transform:'rotate('+180*rest+'deg)'}}/>
          <strong>{Math.floor(hours)}h {Math.round(hours%1*60)}m</strong>
        </div>
        <div>Goal {sleepGoal}h · {rest===1?'Reached':(sleepGoal-hours)+'h left'}</div>
        <footer><button aria-label="Subtract 15 minutes" disabled={!hours} onClick={()=>sleep(hours-.25)}>−</button>
          <input type="range" aria-label="Hours slept" min="0" max="12" step=".25" value={hours}
            onChange={e=>sleep(e.target.valueAsNumber)}/>
          <button aria-label="Add 15 minutes" disabled={hours>=12} onClick={()=>sleep(hours+.25)}>+</button></footer>
        <EnergyMeter/>
      </section>
    </div>
    <div className="insights">
      <section className="tree">
        <h2><Sprout/>Your Growth Tree <span className="spacer"/><small>Level {xp.level}</small></h2>
        <button className="tree-button" aria-label="Open Growth Tree and XP Breakdown" onClick={()=>setGrowthTreeOpen(true)}>
          <GrowthTreeCanvas xp={xp.totalXp}/><Expand size={14}/>
        </button>
        <div className="row"><strong>{xp.totalXp} XP</strong>{xp.xpForNextLevel-xp.xpInLevel} XP to level {xp.level+1}</div>
        <meter value={xp.progressPct} max="100"/>
      </section>
      <Rhythm/>
      <section className="modules"><h2><Sparkles/>Life Modules</h2>
        <div>{modules.map(([view,label,Icon,count],i)=><CursorSpotlightCard key={view}>
          <button style={tint(i+1)} onClick={()=>dispatch({type:'SET_VIEW',view})}>
            <Icon/><span>{label}<small>{count}</small></span></button>
        </CursorSpotlightCard>)}</div>
      </section>
    </div>
    <section className="focus-strip">
      <h2><ListChecks/>Today’s Focus <small>{done}/{tasks.length} complete</small><span className="spacer"/>
        <button onClick={()=>setQuickTaskModalOpen(true)}>+ Add task</button></h2>
      {!tasks.length && <p>Choose one thing to move forward today.</p>}
      {tasks.map(task=><TaskRow key={task.id} task={task} planner={planner}/>)}
    </section>
    {planner.editor}
    <InteractiveModal title="Plant a ritual" open={adding} onOpenChange={setAdding}>
      <form className="flex gap-2" onSubmit={e=>{e.preventDefault();add(name);setName('');setAdding(false);}}>
        <input className="min-w-0 flex-1" aria-label="Ritual name" placeholder="Ritual name" value={name} onChange={e=>setName(e.target.value)}/>
        <button className="lum-button" disabled={!name.trim()}>Plant</button></form>
    </InteractiveModal>
  </div>;
}
