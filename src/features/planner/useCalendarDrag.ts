import { useEffect, useRef, type PointerEvent } from 'react';
import { formatHourLabel } from '../../lib/utils';
import { soundEffects as sound } from '../audio/engine';
import { dropHour, hourHeight, weekdays } from './schedule';

export interface Destination {day:number; hour:number; duration:number}
interface Source {
  duration:number;
  hour?:number;
  day?:number;
  resize?:boolean;
  commit:(slot:Destination)=>void;
}

export function useCalendarDrag(){
  const viewport=useRef<HTMLDivElement>(null);
  const marker=useRef<HTMLDivElement>(null);
  const cancel=useRef<()=>void>();
  useEffect(()=>()=>cancel.current?.(),[]);

  function start(e:PointerEvent<HTMLElement>,source:Source){
    if(e.button!==0 || !e.isPrimary || cancel.current) return;
    const handle=e.currentTarget, pointer=e.pointerId;
    const pane=viewport.current!, ghost=marker.current!;
    const x0=e.clientX,y0=e.clientY;
    const scroll=pane.scrollTop;
    let x=x0,y=y0,frame=0,dragging=false;
    handle.setPointerCapture(pointer);

    function locate(auto:boolean):Destination | undefined {
      const box=pane.getBoundingClientRect();
      const header=document.elementFromPoint(x,y)?.closest<HTMLElement>('[data-drop-day]');
      if(header && !source.resize){
        const day=Number(header.dataset.dropDay);
        show(day,source.hour ?? 9,source.duration,header.getBoundingClientRect(),true);
        return {day,hour:source.hour ?? 9,duration:source.duration};
      }
      if(x<box.left || x>=box.right || y<box.top || y>=box.bottom) return;
      if(auto){
        const edge=36;
        if(y<box.top+edge) pane.scrollTop-=Math.ceil((box.top+edge-y)/3);
        if(y>box.bottom-edge) pane.scrollTop+=Math.ceil((y-box.bottom+edge)/3);
        if(x<box.left+edge) pane.scrollLeft-=8;
        if(x>box.right-edge) pane.scrollLeft+=8;
      }
      for(const column of pane.querySelectorAll<HTMLElement>('[data-column]')){
        const rect=column.getBoundingClientRect(),day=Number(column.dataset.column);
        if(source.resize ? day!==source.day : x<rect.left || x>=rect.right) continue;
        const hour=source.resize ? source.hour! : dropHour(y-rect.top,source.duration);
        if(hour===null) return;
        const delta=Math.round(2*(y-y0+pane.scrollTop-scroll)/hourHeight)/2;
        const duration=source.resize?Math.max(.5,Math.min(8,24-hour,source.duration+delta)):source.duration;
        show(day,hour,duration,rect,false);
        return {day,hour,duration};
      }
    }
    function show(day:number,hour:number,duration:number,rect:DOMRect,header:boolean){
      const label=weekdays[day]+' '+formatHourLabel(hour)+(source.resize?' · '+duration*60+' min':'');
      if(ghost.textContent!==label) ghost.textContent=label;
      const box=ghost.parentElement!.getBoundingClientRect();
      ghost.style.transform='translate3d('+(rect.left-box.left)+'px,'+
        (rect.top-box.top+(header?0:hour*hourHeight))+'px,0)';
      ghost.style.width=rect.width+'px';
      ghost.style.height=(header?rect.height:duration*hourHeight)+'px';
    }
    function tick(){
      ghost.hidden=!locate(true);
      frame=requestAnimationFrame(tick);
    }
    function move(ev:globalThis.PointerEvent){
      if(ev.pointerId!==pointer) return;
      x=ev.clientX; y=ev.clientY;
      if(!dragging && Math.hypot(x-x0,y-y0)>5){
        dragging=true;
        handle.dataset.dragging='true';
        sound.playMechanicalTick();
        tick();
      }
    }
    function stop(){
      cancelAnimationFrame(frame);
      ghost.hidden=true;
      delete handle.dataset.dragging;
      handle.removeEventListener('pointermove',move);
      handle.removeEventListener('pointerup',finish);
      handle.removeEventListener('lostpointercapture',stop);
      handle.removeEventListener('pointercancel',stop);
      window.removeEventListener('keydown',escape);
      window.removeEventListener('blur',stop);
      if(handle.hasPointerCapture(pointer)) handle.releasePointerCapture(pointer);
      cancel.current=undefined;
    }
    function escape(ev:KeyboardEvent){ if(ev.key==='Escape') stop(); }
    function finish(ev:globalThis.PointerEvent){
      if(ev.pointerId!==pointer) return;
      x=ev.clientX;y=ev.clientY;
      const slot=dragging && locate(false);
      stop();
      if(dragging){
        const suppress=(click:MouseEvent)=>{ click.preventDefault();click.stopPropagation(); };
        window.addEventListener('click',suppress,{once:true,capture:true});
        window.setTimeout(()=>window.removeEventListener('click',suppress,true),0);
      }
      if(slot) source.commit(slot);
    }
    cancel.current=stop;
    handle.addEventListener('pointermove',move);
    handle.addEventListener('pointerup',finish);
    handle.addEventListener('lostpointercapture',stop);
    handle.addEventListener('pointercancel',stop);
    window.addEventListener('keydown',escape);
    window.addEventListener('blur',stop);
  }
  return {viewport,marker,start};
}
