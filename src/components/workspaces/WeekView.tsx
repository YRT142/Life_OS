import { useEffect, useLayoutEffect, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { ChevronLeft, ChevronRight, GripVertical, Inbox, Plus, Sparkles } from 'lucide-react';
import { useLifeOS } from '../../store/LifeOSContext';
import { formatHourLabel } from '../../lib/utils';
import { getWeekdayIndex, parseLocalDateKey, shiftDateKey } from '../../utils/dailyRollover';
import { detectBlockConflicts } from '../../lib/conflicts';
import type { CalendarBlock, TaskItem } from '../../types/lifeos';
import { soundEffects as sound } from '../../features/audio/engine';
import { CursorSpotlightCard } from '../motion/CursorSpotlightCard';
import { Complete, Delete, deleteKey, TaskRow, usePlanner } from '../../features/planner/TaskControls';
import { hourHeight, taskDuration, weekdays, weekDate } from '../../features/planner/schedule';
import { useCalendarDrag, type Destination } from '../../features/planner/useCalendarDrag';

const slots=Array.from({length:48},(_,i)=>i/2);
const dateLabel=(key:string)=>parseLocalDateKey(key).toLocaleDateString('en-US',{month:'short',day:'numeric'});

// Connected overlaps share a set of columns. Reuse a lane as soon as it is free.
function arrange(blocks:CalendarBlock[]){
  const groups:{end:number;lanes:number[];items:{block:CalendarBlock;lane:number}[]}[]=[];
  for(const block of blocks.sort((a,b)=>a.startHour-b.startHour)){
    let group=groups[groups.length-1];
    if(!group || group.end<=block.startHour){
      group={end:0,lanes:[],items:[]};
      groups.push(group);
    }
    let lane=group.lanes.findIndex(end=>end<=block.startHour);
    if(lane<0) lane=group.lanes.length;
    group.lanes[lane]=block.startHour+block.duration;
    group.end=Math.max(group.end,group.lanes[lane]);
    group.items.push({block,lane});
  }
  return groups.flatMap(g=>g.items.map(i=>({...i,count:g.lanes.length})));
}

export function WeekView(){
  const {state,dispatch,showToast,openArchitectTab}=useLifeOS();
  const planner=usePlanner(),drag=useCalendarDrag();
  const today=state.today.dateKey;
  const [selected,select]=useState(today);
  const [single,setSingle]=useState(()=>window.innerWidth<768);
  const [now,setNow]=useState(()=>new Date());
  const {sidebarOpen,showWeekend,blocks}=state.week;
  const [includeWeekend,setIncludeWeekend]=useState(()=>showWeekend || getWeekdayIndex(today)>=5);
  const day=getWeekdayIndex(selected);
  const days=weekdays.slice(0,includeWeekend ? 7 : 5).map((_,i)=>i);
  const columns=single?[day]:days;
  const date=(d:number)=>weekDate(selected,d);
  const tasks=new Map(state.tasks.map(t=>[t.id,t]));
  const visible=blocks.filter(b=>days.includes(b.day) && (!b.scheduledDate || b.scheduledDate===date(b.day)));
  const pending=state.tasks.filter(t=>!t.done && !blocks.some(b=>b.taskId===t.id));
  const {conflictingIds,conflictCount}=detectBlockConflicts(visible);
  const layouts=columns.map(i=>arrange(visible.filter(b=>b.day===i)));
  const widths=layouts.map(items=>Math.max(1,...items.map(item=>item.count)));
  const minWidth='calc(54px + var(--column-size) * '+widths.reduce((a,b)=>a+b,0)+')';
  const tracks='54px '+widths.map(n=>'minmax(calc(var(--column-size) * '+n+'),1fr)').join(' ');
  useLayoutEffect(()=>{drag.viewport.current!.scrollTop=7*hourHeight;},[drag.viewport]);
  useLayoutEffect(()=>{
    const pane=drag.viewport.current!;
    const column=pane.querySelector<HTMLElement>('[data-column="'+day+'"]');
    if(column && !single && pane.scrollWidth>pane.clientWidth)
      pane.scrollLeft=column.offsetLeft-54;
  },[day,single,drag.viewport]);
  function navigate(e:KeyboardEvent,day:number,hour:number){
    const dx=Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft');
    const dy=Number(e.key==='ArrowDown')-Number(e.key==='ArrowUp');
    if(!dx && !dy) return;
    e.preventDefault();
    const col=drag.viewport.current?.querySelector('[data-column="'+(day+dx)+'"]');
    col?.querySelectorAll<HTMLButtonElement>('.week-slot')[hour*2+dy]?.focus();
  }
  useEffect(()=>{
    const timer=window.setInterval(()=>setNow(new Date()),60000);
    return ()=>clearInterval(timer);
  },[]);
  function place({day,hour,duration}:Destination,task?:TaskItem,block?:CalendarBlock){
    if(task) dispatch({type:'SCHEDULE_TASK_WEEK',taskId:task.id,day,date:date(day),startHour:hour,duration,blockId:block?.id});
    else if(block) dispatch({type:'UPDATE_BLOCK',id:block.id,patch:{day,startHour:hour,duration}});
    select(date(day));
    sound.playSoftClick();
    showToast('Scheduled · '+weekdays[day]+' '+formatHourLabel(hour),'success');
  }
  function entry({block:b,lane,count}:ReturnType<typeof arrange>[number]){
    const task=b.taskId ? tasks.get(b.taskId) : undefined;
    const title=task?.text ?? b.title;
    const edit=()=>planner.edit(task,{date:date(b.day),hour:b.startHour,duration:b.duration},b);
    const remove=()=>planner.remove(task,b);
    const start=(e:PointerEvent<HTMLElement>,resize=false)=>drag.start(e,{
      day:b.day,hour:b.startHour,duration:b.duration,resize,commit:slot=>place(slot,task,b),
    });
    return <div key={b.id} className="week-entry" data-category={task?.category ?? b.category}
      data-done={task?.done ?? b.done} data-priority={task?.priority} data-conflict={conflictingIds.has(b.id)}
      style={{top:b.startHour*hourHeight,height:b.duration*hourHeight-3,left:100*lane/count+'%',width:100/count+'%'}}
      onKeyDown={e=>deleteKey(e,remove)}>
      <div>
        {task && <Complete task={task}/>}
        <button className="week-move" aria-label={'Move or edit '+title}
          title={title+' · '+formatHourLabel(b.startHour)} onClick={edit} onPointerDown={e=>start(e)}>
          <strong>{title}</strong>{b.duration>=1 && <small>{formatHourLabel(b.startHour)}</small>}
        </button>
        <Delete title={title} remove={remove}/>
        {b.duration>=1 && <button className="week-resize" aria-label={'Resize '+title}
          onClick={edit} onPointerDown={e=>start(e,true)}/>}
      </div>
    </div>;
  }
  const headings=<div className="week-days" style={{minWidth:single?undefined:minWidth,
    gridTemplateColumns:single?'repeat('+days.length+',1fr)':tracks}}>
    {!single && <span/>}
    {days.map(i=><button key={i} data-drop-day={i} aria-pressed={i===day} aria-current={date(i)===today?'date':undefined}
      onClick={()=>{select(date(i));sound.playSoftClick();}}>
      {weekdays[i]} <b>{Number(date(i).slice(-2))}</b></button>)}
  </div>;
  return <section className="planner week-planner">
    <CursorSpotlightCard>
      <header className="planner-head">
        <div><small>{dateLabel(date(0))} – {dateLabel(date(days.length-1))} · {date(days.length-1).slice(0,4)}</small>
          <h1>Calendar & Week</h1></div>
        <button className="lum-button" onClick={()=>planner.edit(undefined,{date:selected,hour:9})}><Plus/>New task</button>
      </header>
      <div className="planner-tools">
        <nav aria-label="Calendar navigation">
          <button aria-label="Previous week" onClick={()=>select(shiftDateKey(selected,-7))}><ChevronLeft/></button>
          <button onClick={()=>{if(getWeekdayIndex(today)>=5) setIncludeWeekend(true);select(today);}}>Today</button>
          <button aria-label="Next week" onClick={()=>select(shiftDateKey(selected,7))}><ChevronRight/></button>
        </nav>
        <nav aria-label="Calendar layout">
          <button aria-pressed={single} onClick={()=>setSingle(true)}>Day</button>
          <button aria-pressed={!single} onClick={()=>setSingle(false)}>Week</button>
        </nav>
        <button aria-pressed={includeWeekend} onClick={()=>{
          if(day>=5) select(date(4));
          if(includeWeekend===showWeekend) dispatch({type:'TOGGLE_WEEKEND'});
          setIncludeWeekend(!includeWeekend);
        }}>Weekend</button>
        <button aria-pressed={sidebarOpen} onClick={()=>dispatch({type:'TOGGLE_WEEK_SIDEBAR'})}>
          <Inbox/>Unscheduled {pending.length}</button>
        <button onClick={openArchitectTab}><Sparkles/>Architect</button>
        {!!conflictCount && <span role="status">{conflictCount} overlaps</span>}
      </div>
    </CursorSpotlightCard>
    <div className="week-layout">
      {sidebarOpen && <aside className="planner-lane">
        <h2>Unscheduled <small>{pending.length}</small></h2>
        <small>{pending.length?'Drag the grip to a time or day.':'Tasks without a time appear here.'}</small>
        <div className="week-tray">{pending.map(task=><TaskRow key={task.id} task={task} planner={planner}
          handle={<button className="planner-grip" aria-label={'Schedule '+task.text}
            onClick={()=>planner.edit(task,{date:selected,hour:9})}
            onPointerDown={e=>drag.start(e,{duration:taskDuration(task),commit:slot=>place(slot,task)})}>
            <GripVertical/></button>}/>)}</div>
      </aside>}
      <div className="week-pane">
        {single && headings}
        <div className="week-scroll" ref={drag.viewport}>
          {!single && headings}
          <div className="week-grid" style={{minWidth,height:24*hourHeight,gridTemplateColumns:tracks}}>
            <div className="week-hours">{slots.filter(h=>Number.isInteger(h)).map(h=>
              <span key={h} style={{height:hourHeight}}>{formatHourLabel(h)}</span>)}</div>
            {columns.map((i,index)=><div key={i} className="week-column" data-column={i} data-today={date(i)===today}>
              {slots.map(hour=><button key={hour} className="week-slot" style={{height:hourHeight/2}}
                tabIndex={hour===9 && day===i ? 0 : -1} onKeyDown={e=>navigate(e,i,hour)}
                aria-label={'Add '+weekdays[i]+' '+formatHourLabel(hour)}
                onClick={()=>planner.edit(undefined,{date:date(i),hour,duration:Math.min(1,24-hour)})}/>)}
              {layouts[index].map(entry)}
              {date(i)===today && <i className="now-line" style={{top:(now.getHours()+now.getMinutes()/60)*hourHeight}}/>}
            </div>)}
          </div>
        </div>
        <div hidden ref={drag.marker} className="drop-marker"/>
      </div>
    </div>
    {planner.editor}
  </section>;
}
