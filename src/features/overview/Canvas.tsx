import { useEffect, useRef } from 'react';

export type Brush = CanvasRenderingContext2D;
export type Pointer = { x: number; y: number; tap: number };
export type Paint = (c: Brush, width: number, height: number) =>
  (seconds: number, pointer: Pointer, reduced: boolean) => void;

export function random(seed: number) {
  return () => (seed = seed * 16807 % 2147483647) / 2147483647;
}

export function layer(c: Brush, draw: (pen: Brush) => void) {
  const sheet = document.createElement('canvas');
  sheet.width = c.canvas.width;
  sheet.height = c.canvas.height;
  const pen = sheet.getContext('2d')!;
  pen.setTransform(c.getTransform());
  draw(pen);
  return sheet;
}

export function oval(c: Brush, x: number, y: number, rx: number, ry: number,
  color: string | CanvasGradient, angle = 0) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x,y,rx,ry,angle,0,2*Math.PI);
  c.fill();
}

export function halo(c: Brush, x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);
  g.addColorStop(.36,color.slice(0,7)+'38');
  g.addColorStop(1,color.slice(0,7)+'00');
  oval(c,x,y,r,r,g);
}

// Static brushwork is rasterized once per size or data change.
export function Canvas({paint, label}: {paint: Paint; label: string}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const host = el.closest<HTMLElement>('.horizon, .tree-button') ?? el.parentElement!;
    const c = el.getContext('2d');
    if (!c) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const fine = matchMedia('(hover:hover) and (pointer:fine)');
    const pointer = {x:-1000,y:-1000,tap:-10};
    let frame = 0, visible = false;
    let render: ReturnType<Paint> | undefined;
    function tick(now: number) {
      cancelAnimationFrame(frame);
      if (!visible || document.hidden || !render) return;
      if (now/1000-pointer.tap>1 && pointer.tap>=0) {
        pointer.x=-1000;
        pointer.tap=-10;
      }
      render(now/1000,pointer,reduced.matches);
      if (!reduced.matches) frame = requestAnimationFrame(tick);
    }
    const start = () => tick(performance.now());
    const clearLayers = () => {
      el.parentElement?.querySelectorAll('canvas[data-plane]').forEach(plane => plane.remove());
    };
    const resize = new ResizeObserver(() => {
      const w = el.clientWidth, h = el.clientHeight;
      if (!w || !h) return;
      const d = Math.min(3,devicePixelRatio);
      el.width = Math.round(w*d);
      el.height = Math.round(h*d);
      c.setTransform(d,0,0,d,0,0);
      clearLayers();
      render = paint(c,w,h);
      start();
    });
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      start();
    });
    function move(e: PointerEvent) {
      if (reduced.matches || (e.pointerType==='touch' ? e.type!=='pointerup' : !fine.matches)) return;
      const r = el.getBoundingClientRect();
      pointer.x = e.clientX-r.left;
      pointer.y = e.clientY-r.top;
      if (e.pointerType === 'touch' && e.type === 'pointerup') {
        pointer.tap = performance.now()/1000;
        if (host.classList.contains('horizon') && !(e.target as Element).closest('button,select'))
          navigator.vibrate?.(9);
      }
    }
    function leave(e: PointerEvent) {
      if (e.pointerType !== 'touch') pointer.x = -1000;
    }
    resize.observe(el);
    observer.observe(el);
    host.addEventListener('pointermove',move);
    host.addEventListener('pointerup',move);
    host.addEventListener('pointerleave',leave);
    document.addEventListener('visibilitychange',start);
    reduced.addEventListener('change',start);
    return () => {
      cancelAnimationFrame(frame);
      clearLayers();
      resize.disconnect();
      observer.disconnect();
      host.removeEventListener('pointermove',move);
      host.removeEventListener('pointerup',move);
      host.removeEventListener('pointerleave',leave);
      reduced.removeEventListener('change',start);
      document.removeEventListener('visibilitychange',start);
    };
  },[paint]);
  return <canvas ref={ref} role="img" aria-label={label}/>;
}

// Reuse a pre-painted light instead of constructing gradients in the frame loop.
const sprites = new Map<string, HTMLCanvasElement>();
export function lightSprite(c: Brush, x:number, y:number, radius:number, color:string) {
  let sprite=sprites.get(color);
  if (!sprite) {
    sprite=document.createElement('canvas');
    sprite.width=sprite.height=32;
    const pen=sprite.getContext('2d')!;
    halo(pen,16,16,16,color);
    oval(pen,16,16,3,3,'#fffce0');
    sprites.set(color,sprite);
  }
  c.drawImage(sprite,x-radius,y-radius,2*radius,2*radius);
}

export function motes(c: Brush,w:number,h:number,t:number,p:Pointer,tree=false,burst=0) {
  const rand = random(765);
  c.save();
  c.globalCompositeOperation='lighter';
  for(let i=0;i<48;i++){
    let x=w*rand()+Math.sin(i+t*.5)*11, y=h*(tree ? rand() : .35+rand()*.65)+Math.cos(t+i)*6;
    const dx=p.x-x,dy=p.y-y;
    const pull=Math.max(0,1-Math.hypot(dx,dy)/145)*(tree ? -.75 : .42);
    const ripple=Math.max(0,1-(t-p.tap))*2;
    x+=dx*(pull-ripple*Math.abs(pull))+(x-w/2)*burst;
    y+=dy*(pull-ripple*Math.abs(pull))+(y-h/2)*burst;
    c.globalAlpha=.48+.4*Math.sin(i+t*1.7);
    lightSprite(c,x,y,3+rand()*4,'#ffba56bd');
  }
  c.restore();
}
