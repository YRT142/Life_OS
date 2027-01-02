import { useEffect, useRef, useState } from 'react';
import { Camera, MoonStar, Plus, Sun, Sunrise, Sunset, Trash2, Utensils } from 'lucide-react';
import { InteractiveModal } from '../../components/motion/InteractiveModal';
import { useLifeOS } from '../../store/LifeOSContext';
import { useSync } from '../../store/SyncContext';
import { createId, formatTimeShort } from '../../lib/utils';
import type { MealLogEntry, MealSlot } from '../../types/lifeos';
import { soundEffects as sound } from '../audio/engine';
import { compressMeal, downloadMeal, removeMealPhoto, uploadMeal } from './storage';

const slots=[['Breakfast',Sunrise],['Lunch',Sun],['Dinner',Sunset],['Snack',MoonStar]] as const;

function MealPhoto({meal,owner}:{meal:MealLogEntry;owner:string}){
  const [url,setUrl]=useState('');
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    if(!meal.photoPath || !owner) return;
    let active=true,object='';
    downloadMeal(owner,meal.photoPath).then(blob=>{
      if(active){object=URL.createObjectURL(blob);setUrl(object);}
    }).catch(()=>{if(active) setFailed(true);});
    return ()=>{active=false;if(object) URL.revokeObjectURL(object);};
  },[owner,meal.photoPath]);
  const legacy=meal.photoDataUrl?.startsWith('data:image/') ? meal.photoDataUrl : '';
  if(failed && !legacy) return <small>Photo unavailable</small>;
  return url || legacy ? <img src={url||legacy} alt={meal.title} onError={()=>setFailed(true)}/> : null;
}

function MealEditor({initial,owner,close}:{initial:MealSlot;owner:string;close:()=>void}){
  const {dispatch,state,showToast}=useLifeOS();
  const [slot,setSlot]=useState(initial);
  const [title,setTitle]=useState('');
  const [energy,setEnergy]=useState<MealLogEntry['energyTag']>('Balanced');
  const [protein,setProtein]=useState('');
  const [carbs,setCarbs]=useState('');
  const [photo,setPhoto]=useState<Blob>();
  const [preview,setPreview]=useState('');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const active=useRef(false);
  useEffect(()=>{active.current=true;return ()=>{active.current=false;};},[]);
  useEffect(()=>{
    const src=photo?URL.createObjectURL(photo):'';
    setPreview(src);
    return ()=>{if(src) URL.revokeObjectURL(src);};
  },[photo]);
  async function save(){
    if(busy) return;
    const id=createId('meal');
    setBusy(true);setError('');
    try{
      const photoPath=photo ? await uploadMeal(owner,id,photo) : undefined;
      if(!active.current) return;
      dispatch({type:'ADD_MEAL',meal:{id,slot,title:title.trim()||slot,energyTag:energy,
        proteinG:protein===''?undefined:Number(protein),carbsG:carbs===''?undefined:Number(carbs),
        photoPath,time:formatTimeShort(new Date().toISOString()),date:state.today.dateKey}});
      sound.playSoftClick();
      showToast(slot+' logged','success');
      close();
    }catch{
      setError('Photo upload failed. Retry or remove the photo to save the meal.');
      setBusy(false);
    }
  }
  return <InteractiveModal title="Log a meal" open onOpenChange={open=>{if(!open) close();}}
    canDismiss={()=>!busy && (!(photo || title || protein || carbs) || window.confirm('Discard this meal?'))}>
    <form className="bio-form" onSubmit={e=>{e.preventDefault();void save();}}>
      <fieldset disabled={busy}>
        <div className="bio-fields">
          <label>Meal<select value={slot} onChange={e=>setSlot(e.target.value as MealSlot)}>
            {slots.map(([s])=><option key={s}>{s}</option>)}
          </select></label>
          <label>How it felt<select value={energy} onChange={e=>setEnergy(e.target.value as MealLogEntry['energyTag'])}>
            {['Balanced','High Energy','Light','Heavy'].map(tag=><option key={tag}>{tag}</option>)}
          </select></label>
        </div>
        <label>Food<input placeholder="What did you have?" value={title} onChange={e=>setTitle(e.target.value)}/></label>
        <div className="bio-fields">
          <label>Protein (g)<input type="number" min="0" max="10000" step="0.1" inputMode="decimal"
            value={protein} placeholder="Optional" onChange={e=>setProtein(e.target.value)}/></label>
          <label>Carbs (g)<input type="number" min="0" max="10000" step="0.1" inputMode="decimal"
            value={carbs} placeholder="Optional" onChange={e=>setCarbs(e.target.value)}/></label>
        </div>
        {preview ? <div className="bio-preview"><img src={preview} alt="Meal preview"/>
          <button type="button" onClick={()=>{setPhoto(undefined);setError('');}}>Remove photo</button></div> :
          <label className="bio-upload"><Camera/>Add meal photo
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={async e=>{
              const file=e.target.files?.[0];
              e.target.value='';
              if(!file) return;
              setBusy(true);setError('');
              try{setPhoto(await compressMeal(file));}
              catch{setError('Choose a readable JPEG, PNG or WebP under 12 MB.');}
              finally{setBusy(false);}
            }}/>
          </label>}
      </fieldset>
      {error && <p role="alert">{error}</p>}
      <button className="lum-button" disabled={busy || !(title.trim() || protein || carbs || photo)}>
        {busy?'Processing…':'Save meal'}</button>
    </form>
  </InteractiveModal>;
}

export function FoodJournal(){
  const {state,dispatch,showToast}=useLifeOS();
  const {user,licenseStatus}=useSync();
  const owner=licenseStatus==='active' ? user?.id : undefined;
  const [slot,setSlot]=useState<MealSlot>();
  const [deleting,setDeleting]=useState<string>();
  const meals=state.health?.meals ?? [];
  const today=meals.filter(m=>m.date===state.today.dateKey);
  async function remove(meal:MealLogEntry){
    if(!owner || deleting || !window.confirm('Delete '+meal.title+' and its photo?')) return;
    setDeleting(meal.id);
    try {
      if(meal.photoPath) await removeMealPhoto(owner,meal.photoPath);
      dispatch({type:'DELETE_MEAL',id:meal.id});
      sound.playMechanicalTick();
    }catch{showToast('Could not delete the photo. Meal kept.','error');}
    finally{setDeleting(undefined);}
  }
  function row(meal:MealLogEntry){
    return <div key={meal.id} className="bio-row">
      {owner && (meal.photoPath || meal.photoDataUrl) && <MealPhoto meal={meal} owner={owner}/>}
      <div><strong>{meal.title}</strong><small>{meal.date} · {meal.time} · {meal.energyTag}
        {meal.proteinG!=null && ' · '+meal.proteinG+' g protein'}
        {meal.carbsG!=null && ' · '+meal.carbsG+' g carbs'}</small></div>
      <button disabled={!!deleting} aria-label={'Delete '+meal.title} onClick={()=>void remove(meal)}><Trash2/></button>
    </div>;
  }
  const [history,setHistory]=useState(false);
  return <section className="bio-food">
    <header><h2><Utensils/>Food journal</h2>
      <button className="bio-action" onClick={()=>setSlot('Lunch')}><Plus/>Log meal</button></header>
    <div className="bio-meals">
      {slots.map(([name,Icon])=>{
        const items=today.filter(m=>m.slot===name);
        const cover=items.find(m=>m.photoPath || m.photoDataUrl);
        return <article key={name}>
          <button className="bio-cover" aria-label={'Log '+name} onClick={()=>{setSlot(name);sound.playSoftClick();}}>
            <Icon/>{owner && cover && <MealPhoto key={cover.id} meal={cover} owner={owner}/>}
            <b>{name}</b><Plus/>
          </button>
          {items.map(row)}
        </article>;
      })}
    </div>
    {meals.length>today.length && <details onToggle={e=>setHistory(e.currentTarget.open)}>
      <summary>Earlier meals · {meals.length-today.length}</summary>
      {history && meals.filter(m=>m.date!==state.today.dateKey).map(row)}
    </details>}
    {owner && slot && <MealEditor key={owner} initial={slot} owner={owner} close={()=>setSlot(undefined)}/>}
  </section>;
}
