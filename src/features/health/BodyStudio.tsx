import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Activity, Check, Dumbbell, LockKeyhole, Plus, Rotate3D, Sparkles } from 'lucide-react';
import { InteractiveModal } from '../../components/motion/InteractiveModal';
import { useLifeOS } from '../../store/LifeOSContext';
import { useSync } from '../../store/SyncContext';
import type { BodySex, MuscleGroup, WorkoutType } from '../../types/lifeos';
import { createId } from '../../lib/utils';
import { soundEffects as sound } from '../audio/engine';
import { blankHealth, development, groups, lockedSex, muscleNames, posterior, stages, zoneStats } from './development';
import { Figure } from './Figure';

function ChooseFigure(){
  const {user,licenseStatus,syncStatus,pendingMerge}=useSync();
  const {confirmBody}=useLifeOS();
  const [choice,choose]=useState<BodySex>();
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState('');
  const ready=user && licenseStatus==='active' && !pendingMerge && syncStatus==='synced';
  async function confirm(){
    if(!ready || !choice || saving) return;
    setSaving(true);
    setError('');
    if(await confirmBody.current?.(user.id,choice)) sound.playSuccessChord();
    else {
      setError('Could not confirm your choice. Check your connection and try again.');
      setSaving(false);
    }
  }
  return <div className="bio-choose">
    <div><small>Body development</small><h2>Choose your figure</h2>
      <p>Pick the muscle map you want to train with. You’ll confirm it once.</p></div>
    <div className="bio-options">{(['male','female'] as const).map(sex=>
      <button key={sex} aria-label={'Choose '+sex} onClick={()=>{setError('');choose(sex);sound.playSoftClick();}}>
        <Figure sex={sex}/><b>{sex}</b>
      </button>)}</div>
    <p><LockKeyhole/> Once confirmed, this choice stays with your account.</p>
    <InteractiveModal title="Confirm your figure" open={!!choice} canDismiss={()=>!saving}
      onOpenChange={open=>{if(!open) choose(undefined);}}>
      <div className="bio-form">
        <p>Your <strong>{choice}</strong> figure will be permanent. You won’t be able to change it, even by resetting your workspace.</p>
        {!ready && <p role="status">Connect and finish syncing to confirm your choice.</p>}
        {error && <p role="alert">{error}</p>}
        <button className="lum-button" onClick={confirm} disabled={!ready || saving}>
          <LockKeyhole/>{saving?'Confirming…':'Confirm & lock '+choice}</button>
      </div>
    </InteractiveModal>
  </div>;
}

function WorkoutForm({initial,finish,close}:{initial?:MuscleGroup;finish:(key:MuscleGroup)=>void;close:()=>void}){
  const {state,dispatch,showToast}=useLifeOS();
  const [selected,setSelected]=useState<MuscleGroup[]>(initial?[initial]:[]);
  const [type,setType]=useState<WorkoutType>('Gym');
  const [minutes,setMinutes]=useState('30');
  const [note,setNote]=useState('');
  const submitted=useRef(false);
  function toggle(key:MuscleGroup) {
    sound.playMechanicalTick();
    setSelected(old=>old.includes(key)?old.filter(g=>g!==key):key==='full'?['full']:[...old.filter(g=>g!=='full'),key]);
  }
  return <InteractiveModal title="Log workout" open onOpenChange={open=>{if(!open) close();}}
    canDismiss={()=>!(note || minutes!=='30' || selected.length || type!=='Gym') || window.confirm('Discard this workout?')}>
    <form className="bio-form" onSubmit={e=>{
      e.preventDefault();
      if(!selected.length || submitted.current) return;
      submitted.current=true;
      const date=state.today.dateKey;
      dispatch({type:'ADD_WORKOUT',session:{id:createId('wk'),type,minutes:Number(minutes),
        date,note:note.trim()||undefined,muscleGroups:selected}});
      sound.playMusclePulse();
      showToast(minutes+' min logged · +20 XP','success');
      finish(selected[0]);
    }}>
      <div className="bio-fields">
        <label>Activity<select value={type} onChange={e=>setType(e.target.value as WorkoutType)}>
          {['Gym','Walk','Run','Stretch'].map(name=><option key={name}>{name}</option>)}
        </select></label>
        <label>Minutes<input type="number" required min="1" max="1440" value={minutes}
          onChange={e=>setMinutes(e.target.value)}/></label>
      </div>
      <fieldset><legend>Trained today</legend>
        <div className="bio-tags">{groups.map(key=><button type="button" key={key}
          aria-pressed={selected.includes(key)} onClick={()=>toggle(key)}>{muscleNames[key]}</button>)}</div>
      </fieldset>
      <label>Notes<input placeholder="Sets, reps or a highlight" value={note} onChange={e=>setNote(e.target.value)}/></label>
      <button className="lum-button" disabled={!selected.length}>Save workout</button>
    </form>
  </InteractiveModal>;
}

function useStageMotion(){
  const ref=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const el=ref.current!;
    const fine=matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)');
    let frame=0,visible=false;
    function reset(){
      cancelAnimationFrame(frame);
      frame=0;
      el.style.removeProperty('--rx');
      el.style.removeProperty('--ry');
    }
    function update(){
      el.toggleAttribute('data-live',visible && !document.hidden);
      if(!visible || document.hidden || !fine.matches) reset();
    }
    const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;update();});
    observer.observe(el);
    function move(e:PointerEvent){
      if(frame || !fine.matches || e.pointerType==='touch' || !visible) return;
      frame=requestAnimationFrame(()=>{
        frame=0;
        const r=el.getBoundingClientRect();
        el.style.setProperty('--rx',((.5-(e.clientY-r.top)/r.height)*7)+'deg');
        el.style.setProperty('--ry',(((e.clientX-r.left)/r.width-.5)*13)+'deg');
      });
    }
    el.addEventListener('pointermove',move);
    el.addEventListener('pointerleave',reset);
    fine.addEventListener('change',update);
    document.addEventListener('visibilitychange',update);
    return ()=>{
      observer.disconnect();reset();
      el.removeEventListener('pointermove',move);
      el.removeEventListener('pointerleave',reset);
      fine.removeEventListener('change',update);
      document.removeEventListener('visibilitychange',update);
    };
  },[]);
  return ref;
}

export function BodyStudio(){
  const {state}=useLifeOS();
  const health=state.health ?? blankHealth;
  const sex=lockedSex(health);
  return <section className="bio-studio">{sex?<Studio sex={sex}/>:<ChooseFigure/>}</section>;
}

function Studio({sex}:{sex:BodySex}){
  const {state}=useLifeOS();
  const {workouts}=state.health!;
  const date=state.today.dateKey;
  const {trained,level,days}=useMemo(()=>development(workouts,date),[workouts,date]);
  const [rear,setRear]=useState(false);
  const [selected,select]=useState<MuscleGroup>();
  const [hover,inspect]=useState<MuscleGroup>();
  const [open,setOpen]=useState(false);
  const [burst,setBurst]=useState<{milestone:boolean}|null>(null);
  const key=hover ?? selected;
  const stats=useMemo(()=>key && zoneStats(workouts,key,date),[workouts,key,date]);
  const stage=useStageMotion();
  useEffect(()=>{
    if(!burst) return;
    const timer=window.setTimeout(()=>setBurst(null),2100);
    return ()=>window.clearTimeout(timer);
  },[burst]);
  function choose(group:MuscleGroup,keepSide=false) {
    select(group);
    inspect(undefined);
    if(!keepSide && group!=='full') setRear(posterior.has(group));
    sound.playSoftClick();
  }
  return <>
    <header><h2><Activity/>Body development</h2>
      <div className="bio-switch">{['Front','Back'].map((label,i)=><button key={label} aria-pressed={rear===!!i}
        onClick={()=>{setRear(!!i);select(undefined);inspect(undefined);sound.playSoftClick();}}>{label}</button>)}</div>
    </header>
    <div className="bio-floor" ref={stage} style={{'--power':.3+.17*level} as CSSProperties}>
      <div className="bio-viewport" onPointerLeave={()=>inspect(undefined)}>
        <div className="bio-rings" aria-hidden="true"><i/><i/><i/></div>
        <div className="bio-model" key={String(rear)+level}>
          <Figure sex={sex} highlight={key} rear={rear} trained={trained} inspect={inspect} select={group=>choose(group,true)} level={level}/>
        </div>
        <div className="bio-platform" aria-hidden="true"/>
        {burst && <span className="bio-burst"/>}
        {burst?.milestone && <span className="bio-milestone">{stages[level].name} unlocked</span>}
        <small className="bio-orientation"><Rotate3D/>{rear?'Posterior':'Anterior'}</small>
      </div>
      <div className="bio-trainer">
        <div className="bio-level" key={level}>
          <small><Sparkles/> Stage {level+1} · {stages[level].name}</small>
          <p>{days} training {days===1?'day':'days'}{stages[level+1]?' · '+(stages[level+1].days-days)+' to next stage':''}</p>
          <div>{stages.map((s,i)=><i key={s.name} data-on={level>=i}/>)}</div>
        </div>
        <h3>Trained today <span>{trained.size}</span></h3>
        <div className="bio-regions">{groups.map(g=>
          <button key={g} aria-pressed={selected===g} aria-describedby="muscle-insight" data-lit={trained.has(g) || trained.has('full')}
            onFocus={()=>inspect(g)} onBlur={()=>inspect(undefined)}
            onPointerEnter={e=>{if(e.pointerType==='mouse') inspect(g);}} onPointerLeave={()=>inspect(undefined)}
            onClick={()=>choose(g)}><i/>{muscleNames[g]}{trained.has(g)&&<Check/>}</button>)}</div>
        <div id="muscle-insight" className="bio-inspect" role={hover?"tooltip":"status"} data-active={!!key}>
          {stats && key ? <><strong>{muscleNames[key]}</strong>
            <p>{stats.minutes} min in 7 days · {stats.streak}-day streak</p>
            <p>{stats.rest===null?'No sessions yet':stats.rest===0?'Trained today':stats.rest===1?'Trained yesterday':stats.rest+' days since training'}</p>
          </>:<><strong>Explore your map</strong><p>Pick a region to see volume, rest days and streak.</p></>}
        </div>
        <button className="lum-button" onClick={()=>{setOpen(true);sound.playSoftClick();}}><Plus/>Log workout</button>
      </div>
    </div>
    <footer><span><LockKeyhole/> {sex} figure</span><span><Dumbbell/> {workouts.length} {workouts.length===1?'session':'sessions'} · {workouts.length*20} XP</span></footer>
    {open && <WorkoutForm initial={selected} close={()=>setOpen(false)} finish={group=>{
      const milestone=!workouts.some(w=>w.date===date) && stages[level+1]?.days===days+1;
      choose(group);
      setOpen(false);
      setBurst({milestone});
      if(milestone) sound.playSuccessChord();
    }}/>}
  </>;
}
