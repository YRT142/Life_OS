import { useState, type KeyboardEvent, type ReactNode } from 'react';
import { Check, Circle, Trash2 } from 'lucide-react';
import { useLifeOS } from '../../store/LifeOSContext';
import { createId, formatHourLabel } from '../../lib/utils';
import { getWeekdayIndex } from '../../utils/dailyRollover';
import { CATEGORY_LABELS, type CalendarBlock, type TaskCategory, type TaskItem } from '../../types/lifeos';
import { InteractiveModal } from '../../components/motion/InteractiveModal';
import { soundEffects as sound } from '../audio/engine';
import { taskDuration, weekDate, type Removed } from './schedule';
import './planner.css';

export const statuses = {backlog:'Backlog',todo:'To do',in_progress:'In progress',done:'Done'};
export const matrix = {q1_do:'Do first',q2_schedule:'Schedule',q3_delegate:'Delegate',q4_eliminate:'Eliminate'};
export const drip = {produce:'Produce',invest:'Invest',replace:'Replace',delegate:'Delegate'};
export const priorities = {urgent:'Urgent',high:'High',medium:'Medium',low:'Low'};
const presets = [
  ['Deep work','deep',2],['Gym','health',1],['Study','deep',1.5],
  ['Meeting','admin',1],['Rest','personal',1],['Trip','personal',3],
] as const;

export function newTask(text='', category:TaskCategory='deep'):TaskItem {
  return {id:createId('t'),text,category,priority:'medium',status:'todo',done:false,
    quadrant:'q2_schedule',drip:'invest',tags:[],subtasks:[],createdAt:new Date().toISOString()};
}

export function deleteKey(event:KeyboardEvent, remove:()=>void) {
  if(event.key!=='Delete' || event.repeat || event.defaultPrevented ||
    (event.target as Element).closest('input,textarea,select,[contenteditable]')) return;
  event.preventDefault();
  event.stopPropagation();
  remove();
}

export function usePlanner(){
  const {state,dispatch,showToast}=useLifeOS();
  const [draft,setDraft]=useState<Draft>();
  function remove(task?:TaskItem,block?:CalendarBlock){
    if(!task && !block) return;
    const removed:Removed={task,index:task ? state.tasks.indexOf(task) : -1,date:state.today.dateKey,
      plan:task ? state.today.plan.filter(p=>p.taskId===task.id) : [],
      blocks:task ? state.week.blocks.filter(b=>b.taskId===task.id) : [block!]};
    dispatch(task ? {type:'DELETE_TASK',id:task.id} : {type:'DELETE_BLOCK',id:block!.id});
    sound.playMechanicalTick();
    showToast('Deleted “'+(task?.text ?? block!.title).slice(0,36)+'”','info',{
      actionLabel:'Undo',onAction:()=>{dispatch({type:'RESTORE_REMOVED',removed});sound.playSoftClick();},
    });
  }
  function edit(task?:TaskItem, slot?:Slot, block?:CalendarBlock){
    sound.playSoftClick();
    const linked=block ?? (task && state.week.blocks.find(b=>b.taskId===task.id));
    setDraft({task,block:linked,slot:slot ?? (linked && {
      date:linked.scheduledDate ?? weekDate(state.today.dateKey,linked.day),hour:linked.startHour,duration:linked.duration,
    })});
  }
  return {edit,remove,editor:draft && <Editor draft={draft} close={()=>setDraft(undefined)} remove={remove}/>};
}

export function Complete({task}:{task:TaskItem}){
  const {dispatch}=useLifeOS();
  return <button className="task-check" aria-label={(task.done?'Reopen ':'Complete ')+task.text}
    aria-pressed={task.done} onClick={()=>{
      dispatch({type:'TOGGLE_TASK',id:task.id});
      if(task.done) sound.playSoftClick(); else sound.playTaskComplete();
    }}>{task.done?<Check/>:<Circle/>}</button>;
}

export function Delete({title,remove}:{title:string;remove:()=>void}){
  return <button type="button" className="task-delete" title="Delete" aria-label={'Delete '+title}
    aria-keyshortcuts="Delete" onClick={remove}><Trash2/></button>;
}

export function TaskRow({task,planner,children,handle}:{task:TaskItem;
  planner:ReturnType<typeof usePlanner>;children?:ReactNode;handle?:ReactNode}){
  const {state}=useLifeOS();
  const block=state.week.blocks.find(b=>b.taskId===task.id);
  const date=task.scheduledDate ?? task.dueDate;
  const remove=()=>planner.remove(task);
  const meta=[priorities[task.priority],CATEGORY_LABELS[task.category],task.project,
    date && (date===state.today.dateKey?'Today':date),block && formatHourLabel(block.startHour),
    task.rolloverCount ? 'Carried '+task.rolloverCount+'×' : '',task.subtasks.length ?
      task.subtasks.filter(s=>s.done).length+'/'+task.subtasks.length+' steps':''].filter(Boolean);
  return <div className="task-row" data-priority={task.priority} data-done={task.done}
    onKeyDown={e=>deleteKey(e,remove)}>
    {handle}<Complete task={task}/>
    <button className="task-title" aria-label={'Edit '+task.text} onClick={()=>planner.edit(task)}>
      <strong>{task.text}</strong><small>{meta.join(' · ')}</small>
    </button>
    {children}<Delete title={task.text} remove={remove}/>
  </div>;
}

interface Slot {date:string;hour:number;duration?:number}
interface Draft {task?:TaskItem;slot?:Slot;block?:CalendarBlock}

function Editor({draft,close,remove}:{draft:Draft;close:()=>void;remove:(task?:TaskItem,block?:CalendarBlock)=>void}){
  const {state,dispatch,showToast}=useLifeOS();
  const {task,slot,block}=draft;
  const [standalone,setStandalone]=useState(!!block && !task);
  const [item,setItem]=useState(()=>task ?? newTask(block?.title,block?.category));
  const [dirty,setDirty]=useState(false);
  const [date,setDate]=useState(slot?.date ?? '');
  const [hour,setHour]=useState(slot?.hour ?? 9);
  const [duration,setDuration]=useState(slot?.duration ?? taskDuration(item));
  const [step,setStep]=useState('');
  function patch(change:Partial<TaskItem>){setItem(t=>({...t,...change}));setDirty(true);}
  function choice(key:keyof TaskItem,label:string,options:Record<string,string>){
    return <label>{label}<select aria-label={label} value={String(item[key] ?? '')} onChange={e=>patch({[key]:e.target.value || undefined})}>
      {Object.entries(options).map(([value,name])=><option key={value} value={value}>{name}</option>)}
    </select></label>;
  }
  function addStep(){
    if(!step.trim()) return;
    patch({subtasks:[...item.subtasks,{id:createId('st'),done:false,text:step.trim()}]});
    setStep('');
  }
  function save(){
    const text=item.text.trim();
    if(!text || (date && hour+duration>24)) return;
    if((task && !state.tasks.some(t=>t.id===task.id)) || (block && !state.week.blocks.some(b=>b.id===block.id))){
      showToast('This item was removed. Reopen your planner.','warn');return;
    }
    if(standalone){
      const values={title:text,category:item.category,day:getWeekdayIndex(date),startHour:hour,duration};
      if(block) dispatch({type:'UPDATE_BLOCK',id:block.id,patch:values});
      else dispatch({type:'ADD_BLOCK',block:{...values,id:createId('wb'),done:false}});
    } else {
      const updated={...item,text,done:item.status==='done',
        subtasks:step.trim()?[...item.subtasks,{id:createId('st'),done:false,text:step.trim()}]:item.subtasks};
      if(task) {
        const changes=Object.fromEntries(Object.entries(updated).filter(([key,value])=>
          value!==task[key as keyof TaskItem]));
        dispatch({type:'UPDATE_TASK',id:item.id,patch:changes});
      }
      else dispatch({type:'ADD_TASK',task:{...updated,creationXp:1}});
      if(date){
        if(!block || date!==slot?.date || hour!==block.startHour || duration!==block.duration)
          dispatch({type:'SCHEDULE_TASK_WEEK',taskId:item.id,blockId:block?.id,
            day:getWeekdayIndex(date),date,startHour:hour,duration});
      }
      else if(block) dispatch({type:'UNSCHEDULE_TASK',id:item.id});
    }
    sound.playSoftClick();
    showToast(date ? 'Scheduled · '+date+' · '+formatHourLabel(hour) : task?'Task updated':'Task added','success');
    close();
  }
  const invalid=!!date && hour+duration>24;
  return <InteractiveModal open onOpenChange={open=>{if(!open) close();}}
    canDismiss={()=>!dirty || window.confirm('Discard your changes?')}
    title={standalone?(block?'Edit weekly block':'New weekly block'):task?'Edit task':'New task'}>
    <form className="task-editor" onChange={()=>setDirty(true)} onSubmit={e=>{e.preventDefault();save();}}>
      {!task && !block && slot && <div className="editor-grid">
        <label>Create<select value={standalone?'weekly':'task'} onChange={e=>setStandalone(e.target.value==='weekly')}>
          <option value="task">Task</option><option value="weekly">Weekly block</option>
        </select></label>
        <label>Preset<select value="" onChange={e=>{
          const [text,category,hours]=presets[Number(e.target.value)];
          patch({text,category});setDuration(hours);
        }}>
          <option value="" disabled>Custom</option>
          {presets.map(([title],i)=><option key={title} value={i}>{title}</option>)}
        </select></label>
      </div>}
      <label>Title<input required placeholder="What needs doing?" value={item.text}
        onChange={e=>patch({text:e.target.value})}/></label>
      <div className="editor-grid">
        {choice('category','Category',CATEGORY_LABELS)}
        {!standalone && choice('priority','Priority',priorities)}
        {!standalone && choice('status','Status',statuses)}
        {!standalone && choice('drip','DRIP',drip)}
      </div>
      <div className="editor-grid">
        <label>{standalone?'Weekday of':'Schedule'}<input type="date" value={date} required={standalone}
          onChange={e=>setDate(e.target.value)}/></label>
        <label>Start<input type="time" disabled={!date} required value={String(Math.floor(hour)).padStart(2,'0')+':'+
          String(Math.round(hour*60)%60).padStart(2,'0')} onChange={e=>{
            if(e.target.value) setHour(e.target.valueAsNumber/3600000);
          }}/></label>
        {date && <label>Minutes<input type="number" min={30} max={480} required value={Math.round(duration*60)||''}
          onChange={e=>setDuration(Number(e.target.value)/60)}/></label>}
        {!standalone && <label>Deadline<input type="date" value={item.dueDate ?? ''}
          onChange={e=>patch({dueDate:e.target.value || undefined})}/></label>}
      </div>
      {invalid && <p role="alert">Choose a time that ends by midnight.</p>}
      {!standalone && <>
        <details><summary>Subtasks & notes</summary>
          {item.subtasks.map(s=><div key={s.id} className="planner-tools">
            <label><input type="checkbox" checked={s.done} onChange={()=>patch({subtasks:item.subtasks.map(x=>
              x===s?{...x,done:!s.done}:x)})}/>{s.text}</label>
            <Delete title={s.text} remove={()=>patch({subtasks:item.subtasks.filter(x=>x!==s)})}/>
          </div>)}
          <div className="planner-tools"><input placeholder="Add subtask" value={step}
            onChange={e=>setStep(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();addStep();}}}/>
            <button type="button" onClick={addStep}>Add</button></div>
          <label>Notes<textarea value={item.notes ?? ''} onChange={e=>patch({notes:e.target.value})}/></label>
        </details>
        <details><summary>Project, repeat & more</summary>
          <div className="editor-grid">
            <label>Project<input value={item.project ?? ''} onChange={e=>patch({project:e.target.value})}/></label>
            {choice('quadrant','Eisenhower',matrix)}
            {choice('recurrence','Repeat',{'':'Once',daily:'Daily',weekdays:'Weekdays',weekends:'Weekends'})}
            <label>Estimate (min)<input type="number" min={5} max={480} value={item.estimateMin ?? ''}
              onChange={e=>patch({estimateMin:Number(e.target.value)||undefined})}/></label>
            {choice('energy','Energy',{'':'None',charging:'Charging',draining:'Draining'})}
            {choice('leverage','Leverage',{'':'None',high_impact:'High impact',admin:'Admin'})}
            {choice('goalId','Goal',{'':'None',...Object.fromEntries((state.year2027.goals??[]).map(g=>[g.id,g.title]))})}
            {choice('skillId','Skill',{'':'None',...Object.fromEntries(state.skills.map(s=>[s.id,s.name]))})}
            <label>Tags<input defaultValue={item.tags.join(', ')} onChange={e=>patch({
              tags:e.target.value.split(',').map(t=>t.trim()).filter(Boolean)})}/></label>
          </div>
        </details>
      </>}
      <footer>{(task||block) && <button type="button" className="task-delete" onClick={()=>{remove(task,block);close();}}>Delete</button>}
        <button className="lum-button" disabled={invalid || !item.text.trim()}>Save {standalone?'block':'task'}</button>
      </footer>
    </form>
  </InteractiveModal>;
}
