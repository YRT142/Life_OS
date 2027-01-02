import { useState, type ReactNode } from 'react';
import { DndContext, PointerSensor, useDraggable, useDroppable, useSensor, useSensors } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { ArrowRight, CalendarClock, Columns3, Grid2x2, GripVertical, Layers, List, Play, Plus, Sparkles } from 'lucide-react';
import { useLifeOS } from '../../store/LifeOSContext';
import { CATEGORY_LABELS, type TaskCategory, type TaskItem, type TaskViewMode } from '../../types/lifeos';
import { CursorSpotlightCard } from '../motion/CursorSpotlightCard';
import { drip, matrix, newTask, priorities, statuses, TaskRow, usePlanner } from '../../features/planner/TaskControls';
import { shiftDateKey } from '../../utils/dailyRollover';
import { soundEffects as sound } from '../../features/audio/engine';

const tabs=[['list','List',List],['drip','DRIP',Layers],['kanban','Board',Columns3],
  ['matrix','Eisenhower',Grid2x2],['timeline','Timeline',CalendarClock],['focus','Focus',Sparkles]] as const;
const guidance:Record<string,string>={
  produce:'High impact · energizing',invest:'Build skills and systems',
  replace:'Automate repeatable work',delegate:'Hand off low-impact work',
  q1_do:'Urgent and important',q2_schedule:'Important, with time to plan',
  q3_delegate:'Urgent, lower impact',q4_eliminate:'Neither urgent nor important',
};

function Lane({id,children}:{id:string;children:ReactNode}){
  const {setNodeRef,isOver}=useDroppable({id});
  return <section ref={setNodeRef} className="planner-lane" data-over={isOver}>{children}</section>;
}

function Movable({task,planner}:{task:TaskItem;planner:ReturnType<typeof usePlanner>}){
  const {attributes,listeners,setNodeRef,transform,isDragging}=useDraggable({id:task.id});
  return <div ref={setNodeRef} style={{position:'relative',transform:CSS.Translate.toString(transform),
    zIndex:isDragging?3:undefined}}>
    <TaskRow planner={planner} task={task} handle={<button {...attributes} {...listeners}
      className="planner-grip" aria-label={'Move '+task.text} onClick={()=>planner.edit(task)}><GripVertical/></button>}/>
  </div>;
}

export function TasksView(){
  const {state,dispatch,launchFocusForTask,showToast}=useLifeOS();
  const planner=usePlanner();
  const [mode,setMode]=useState<TaskViewMode>('list');
  const [query,setQuery]=useState('');
  const [category,setCategory]=useState<TaskCategory|'all'>('all');
  const [text,setText]=useState('');
  const sensors=useSensors(useSensor(PointerSensor,{activationConstraint:{distance:5}}));
  const tasks=state.tasks.filter(t=>(category==='all'||t.category===category) &&
    [t.text,t.project,...t.tags].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  const active=tasks.filter(t=>!t.done);
  const projects=new Set(active.flatMap(t=>t.project?[t.project]:[]));
  const lanes=mode==='kanban'?statuses:mode==='matrix'?matrix:mode==='drip'?drip:null;
  const date=state.today.dateKey;
  const groups:Record<string,TaskItem[]>={};
  if(mode==='timeline'){
    for(const t of active){
      const d=t.scheduledDate ?? t.dueDate;
      const group=!d?'No date':d<date?'Overdue':d===date?'Today':d<=shiftDateKey(date,7)?'Next 7 days':'Later';
      (groups[group]??=[]).push(t);
    }
  }else if(mode==='focus'){
    const order=Object.keys(priorities);
    groups['Focus queue']=active.sort((a,b)=>order.indexOf(a.priority)-order.indexOf(b.priority));
  }else{
    groups['Open tasks']=active;
    groups.Completed=tasks.filter(t=>t.done);
  }
  function render(task:TaskItem){
    return <TaskRow key={task.id} planner={planner} task={task}>
      {!task.done && <>
        <button title="Move to tomorrow" aria-label={'Tomorrow '+task.text} onClick={()=>{
          dispatch({type:'PUSH_TASK_TOMORROW',id:task.id});
          sound.playSoftClick();showToast('Moved to tomorrow','info');
        }}><ArrowRight/></button>
        <button title="Start focus" aria-label={'Focus on '+task.text}
          onClick={()=>launchFocusForTask(task.text,task.id)}><Play/></button>
      </>}
    </TaskRow>;
  }
  return <section className="planner">
    <CursorSpotlightCard>
      <header className="planner-head">
        <div><small>{active.length} open · {tasks.length-active.length} complete · {projects.size} active projects</small>
          <h1>Tasks & DRIP</h1></div>
        <button className="lum-button" onClick={()=>planner.edit()}><Plus/>New task</button>
      </header>
      <form className="quick-line" onSubmit={e=>{
        e.preventDefault();
        if(!text.trim()) return;
        dispatch({type:'ADD_TASK',task:{...newTask(text.trim(),category==='all'?'deep':category),creationXp:1}});
        setText('');setQuery('');sound.playSoftClick();showToast('Task added','success');
      }}>
        <input value={text} placeholder="Add a task and press Enter" aria-label="Quick task" onChange={e=>setText(e.target.value)}/>
        <button disabled={!text.trim()} aria-label="Add task"><Plus/></button>
      </form>
    </CursorSpotlightCard>
    <div className="planner-tools">
      <nav aria-label="Task views">{tabs.map(([key,label,Icon])=><button key={key}
        aria-pressed={mode===key} onClick={()=>{setMode(key);sound.playSoftClick();}}><Icon/>{label}</button>)}</nav>
      <input type="search" placeholder="Find tasks" aria-label="Find tasks" value={query} onChange={e=>setQuery(e.target.value)}/>
      <select aria-label="Filter category" value={category} onChange={e=>setCategory(e.target.value as typeof category)}>
        <option value="all">All categories</option>
        {Object.entries(CATEGORY_LABELS).map(([k,v])=><option key={k} value={k}>{v}</option>)}
      </select>
    </div>
    {lanes?<DndContext sensors={sensors} onDragEnd={({active,over})=>{
      if(!over) return;
      const id=String(active.id),key=String(over.id);
      if(mode==='kanban') dispatch({type:'MOVE_TASK_STATUS',id,status:key as TaskItem['status']});
      if(mode==='matrix') dispatch({type:'MOVE_TASK_QUADRANT',id,quadrant:key as TaskItem['quadrant']});
      if(mode==='drip') dispatch({type:'MOVE_TASK_DRIP',id,drip:key as keyof typeof drip});
      if(key==='done') sound.playTaskComplete();else sound.playMechanicalTick();
    }}>
      <div className="planner-board">{Object.entries(lanes).map(([key,label])=>{
        const items=tasks.filter(t=>(mode==='kanban'?t.status:mode==='matrix'?t.quadrant:t.drip??'invest')===key);
        return <Lane key={key} id={key}>
          <h2>{label} <small>{items.length}</small></h2><small>{guidance[key]}</small>
          {items.map(task=><Movable task={task} planner={planner} key={task.id}/>)}
        </Lane>;
      })}</div>
    </DndContext>:<>
      {!Object.values(groups).some(g=>g.length) && <div className="planner-empty">
        <Sparkles/><h2>{query || category!=='all'?'No matching tasks':'A clear slate'}</h2>
        <p>{query || category!=='all'?'Try another search or category.':'Start with one thing you’d like to finish.'}</p>
      </div>}
      {(mode==='timeline'?['Overdue','Today','Next 7 days','Later','No date']:Object.keys(groups)).map(name=>
        groups[name]?.length ? <CursorSpotlightCard key={name}>
          <h2>{name} <small>{groups[name].length}</small></h2>
          {groups[name].map(render)}
        </CursorSpotlightCard>:null)}
    </>}
    {planner.editor}
  </section>;
}
