import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useSurface } from '../surface/ThemeScope';
import { Canvas, halo, layer, lightSprite, motes, oval, random, type Brush, type Paint } from './Canvas';

const skies = {
  sunrise:['#615698','#eb98a7','#ffe9ac','#87638d','#49375c','#231e40'],
  daylight:['#336bb5','#91cef2','#fff2ce','#738caa','#365e7e','#112e45'],
  golden:['#543877','#ff8969','#ffda87','#ac5972','#573860','#251b40'],
  night:['#070e32','#254887','#99a7dc','#384d88','#182957','#080e28'],
} as const;
export const petals=['#bea2ff','#79ffcd','#ffbf57','#f898dc','#6deaff','#ffa68f','#99baff','#ff87b4','#ff955e','#e1ff90'];

function landscape(mode:keyof typeof skies,flowers:string):Paint {
  return (c,w,h) => {
    const [top,mid,light,far,near,dark]=skies[mode];
    const night=mode==='night';
    const rand=random(115);
    const sky=layer(c,b=>{
      const g=b.createLinearGradient(0,0,0,h*.7);
      [top,mid,light,mid].forEach((col,i)=>g.addColorStop([0,.58,.88,1][i],col));
      b.fillStyle=g;
      b.fillRect(0,0,w,h);
      if(night) for(let i=0;i<600;i++) oval(b,w*rand(),rand()*h*.6,rand()*.9,.6,'#ffffff99');
    });
    const clouds=layer(c,b=>{
      for(let i=0;i<44;i++){
        const x=rand()*w,y=rand()*h*.57,r=rand()*75+10;
        for(let j=0;j<65;j++){
          const dx=(rand()-.5)*r*3;
          oval(b,x+dx,y-dx*.12+rand()*r*.14,rand()*r*.55,rand()*r*.046,
            night?'#94abef09':j<48?'#fff4db14':'#ffdbb51a',-.1);
        }
      }
    });
    const hills=layer(c,b=>{
      for(let k=0;k<4;k++){
        const g=b.createLinearGradient(0,.33*h,0,.72*h);
        g.addColorStop(0,k<2?far:near);
        g.addColorStop(1,k<2?light:far);
        let noise=0;
        for(let x=0;x<w;x++){
          noise=noise*.968+(rand()-.5)*3;
          const y=h*(.59+.037*k-Math.abs(x/w-.57)*(.43-k*.027)
            +.04*Math.sin(x/66+k*4)+.025*Math.sin(x/24+k*6))+noise;
          b.fillStyle=g;
          b.fillRect(x,y,1.3,h);
          if(k===3 && rand()>.52) pine(b,x,y,rand()*16,near);
          if(k<2) b.fillStyle=light+'42';
          b.fillRect(x,y,1,rand()*7);
        }
      }
      const lake=b.createLinearGradient(0,h*.66,0,h*.91);
      lake.addColorStop(0,mid);
      lake.addColorStop(1,near);
      b.fillStyle=lake;
      b.fillRect(0,h*.66,w,h*.34);
      for(let i=0;i<1900;i++){
        const y=rand()*h*.25;
        oval(b,rand()*w,h*.66+y,rand()*18,rand()*.9,light+'44');
      }
    });
    const field=layer(c,b=>{
      for(let k=0;k<3;k++) for(let x=0;x<w;x++){
        const edge=Math.abs(x/w-.55)*2;
        const y=h*(.81+.06*k-.26*edge*edge+.035*Math.sin(x/85+k));
        b.fillStyle=k===0?near:dark;
        b.fillRect(x,y,1.5,h);
        if(!k && edge>.43 && rand()<.22) pine(b,x,y+4,(edge-.4)*(30+rand()*h*.62),rand()>.45?near:dark);
      }
      for(let i=0;i<w*5;i++){
        const x=rand()*w,y=h*(.83+rand()*.23-.15*Math.pow(Math.abs(x/w-.5)*2,3));
        const r=rand()*Math.max(.5,(y/h-.75)*12);
        oval(b,x,y,r*.6,rand()*10,rand()>.5?'#85a58766':near,rand()-.5);
        if(rand()<.35) oval(b,x,y-5,r*1.35,r,petals[i%10]+(night?'66':'bb'),rand()-.5);
      }
    });
    // Leave space in the stacking order for the persistent orbit and lake light.
    const planes=[sky,clouds,hills,field];
    const depth=[3,6,10,16];
    c.canvas.style.zIndex='7';
    planes.forEach((plane,i)=>{
      const extra=i===1 ? 20 : depth[i]/2+1;
      plane.dataset.plane=String(i);
      plane.style.zIndex=String([0,1,4,6][i]);
      plane.setAttribute('aria-hidden','true');
      plane.style.width='calc(100% + '+2*extra+'px)';
      plane.style.left=-extra+'px';
      c.canvas.before(plane);
    });
    const blooms=flowers.split('').flatMap((done,i)=>done==='1'?[i]:[]);
    const start=performance.now()/1000;
    let previous=NaN;
    return (t,p,still)=>{
      if(still) t=0;
      const dx=p.x<0 || still ? 0 : p.x/w-.5;
      if(previous!==dx){
        planes.forEach((plane,i)=>{
          plane.style.transform='translate3d('+dx*depth[i]+'px,0,0)';
        });
        previous=dx;
      }
      clouds.style.transform='translate3d('+(Math.sin(t*.14)*15+dx*6)+'px,0,0)';
      c.clearRect(0,0,w,h);
      if(night){
        const stars=random(42);
        for(let i=0;i<72;i++){
          const x=stars()*w,y=stars()*h*.39;
          const pull=Math.max(0,1-Math.hypot(p.x-x,p.y-y)/110)*.3;
          c.globalAlpha=.55+.44*Math.sin(t+i);
          lightSprite(c,x+(p.x-x)*pull,y+(p.y-y)*pull,4,'#b6daff');
        }
        c.globalAlpha=1;
      }
      blooms.forEach((id,index)=>{
        const x=w*((w < 550 ? .08 : .29)+(index+.5)/blooms.length*(w < 550 ? .84 : .62))+dx*18;
        const sway=Math.sin(t*1.4+id)*2+Math.max(0,1-Math.abs(x-p.x)/85)*(p.x-x)*.22;
        c.save();
        c.translate(x,h*(.93-.04*(index%2)));
        const scale=Math.min(1.04,w*.79/blooms.length/35);
        c.scale(scale,scale*(still?1:Math.min(1,.35+(t-start)*2)));
        flower(c,id,sway);
        c.restore();
      });
      motes(c,w,h,t,p);
    };
  };
}

function pine(c:Brush,x:number,y:number,h:number,color:string){
  c.fillStyle=color;
  for(let j=0;j<10;j++){
    const base=y-h+j*h*.09;
    c.beginPath();
    c.moveTo(x,base);
    c.lineTo(x-h*(.025+j*.013),base+h*.24);
    c.lineTo(x+h*(.025+j*.013),base+h*.225);
    c.fill();
  }
}

function flower(c:Brush,id:number,sway:number){
  const col=petals[id%10],y=-52-id*17%37;
  c.strokeStyle='#649e86';
  c.lineWidth=2;
  c.beginPath();
  c.moveTo(0,0);
  c.quadraticCurveTo(-3,y/2,sway,y);
  c.stroke();
  oval(c,-7,-19,9,3,'#609b82',.6);
  oval(c,6,-32,10,3,'#82bf94',-.7);
  c.translate(sway,y);
  c.globalCompositeOperation='lighter';
  halo(c,0,0,35,col+'dc');
  c.globalCompositeOperation='source-over';
  for(let i=0;i<6+id%5;i++){
    c.rotate(Math.PI*2/(6+id%5));
    const petal=c.createLinearGradient(0,-15,0,0);
    petal.addColorStop(0,'#fff6ec');
    petal.addColorStop(.3,col);
    petal.addColorStop(.75,col+'cd');
    petal.addColorStop(1,'#fff5d9');
    oval(c,0,-7,3.5+id%3,7+id%2,petal,.16);
    oval(c,0,-6,.7,5,'#fff7da88');
  }
  c.globalCompositeOperation='lighter';
  halo(c,0,0,14,'#fff4ab');
  oval(c,0,0,3,3,'#fff8bf');
  for(let j=0;j<8;j++){
    c.rotate(.785);
    oval(c,0,4,.65,.65,'#fff4bd');
  }
}

type Mode = keyof typeof skies;
const sunPhase = {sunrise:-.72,daylight:0,golden:.72,night:1.22};

function Orbit({mode,still}:{mode:Mode;still:boolean}){
  const host=useRef<HTMLDivElement>(null);
  const phase=useRef([sunPhase[mode],mode==='night'?0:1.22]);
  useLayoutEffect(()=>{
    const root=host.current!;
    const bodies=Array.from(root.querySelectorAll<HTMLElement>('.celestial'));
    const lakes=Array.from(root.querySelectorAll<HTMLElement>('.lake-light'));
    const from=[...phase.current];
    // While fully below the ridge, enter the next orbit from the east.
    if(from[0]>=1.2 && mode!=='night') from[0]=-1.22;
    if(from[1]>=1.2 && mode==='night') from[1]=-1.22;
    const to=[sunPhase[mode],mode==='night'?0:1.22];
    const start=performance.now();
    let frame=0;
    function paint(t:number){
      const narrow=root.clientWidth<550;
      const w=root.clientWidth, h=root.clientHeight;
      bodies.forEach((body,i)=>{
        const a=from[i]+(to[i]-from[i])*t;
        phase.current[i]=a;
        const x=w*((narrow ? .815 : .62)+a*(narrow ? .096 : .16));
        const y=h*((narrow ? .315 : .26)+a*a*.32);
        const strength=Math.max(0,Math.min(1,(.59-y/h)*4));
        body.style.transform='translate3d('+x+'px,'+y+'px,0)';
        body.style.opacity=String(Math.min(1,strength*2));
        lakes[i].style.transform='translate3d('+x+'px,0,0) scaleX('+(1.4-strength*.55)+')';
        lakes[i].style.opacity=String(strength);
      });
    }
    function tick(now:number){
      const t=Math.min(1,Math.max(0,(now-start)/1550));
      paint(t*t*(3-2*t));
      if(t<1) frame=requestAnimationFrame(tick);
    }
    function settle(){ cancelAnimationFrame(frame); paint(1); }
    const resize=new ResizeObserver(()=>tickSize());
    let width=root.clientWidth,height=root.clientHeight;
    function tickSize(){
      if(width!==root.clientWidth || height!==root.clientHeight) settle();
      width=root.clientWidth; height=root.clientHeight;
    }
    resize.observe(root);
    const observer=new IntersectionObserver(([entry])=>{if(!entry.isIntersecting) settle();});
    observer.observe(root);
    document.addEventListener('visibilitychange',settle);
    if(still || document.hidden || from.every((v,i)=>v===to[i])) settle();
    else tick(start);
    return ()=>{
      cancelAnimationFrame(frame);
      resize.disconnect();
      observer.disconnect();
      document.removeEventListener('visibilitychange',settle);
    };
  },[mode,still]);
  return <div ref={host} aria-hidden="true" className="orbit">
    {['sun','moon'].map(name=><div key={name} className={name}>
      <i className="celestial"/><i className="lake-light"/>
    </div>)}
  </div>;
}

export function Meadow({flowers}:{flowers:string}){
  const count=flowers.replace(/0/g,'').length;
  const mode=useSurface()['data-sky'];
  const [reduced,setReduced]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);
  useLayoutEffect(()=>{
    const media=matchMedia('(prefers-reduced-motion: reduce)');
    function update(){setReduced(media.matches);}
    media.addEventListener('change',update);
    return ()=>media.removeEventListener('change',update);
  },[]);
  const previous=useRef(mode);
  const terrain=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    if(previous.current===mode) return;
    previous.current=mode;
    const node=terrain.current!;
    node.dataset.arriving='true';
    const timer=window.setTimeout(()=>delete node.dataset.arriving,1500);
    return ()=>clearTimeout(timer);
  },[mode]);
  const paint=useMemo(()=>landscape(mode,flowers),[mode,flowers]);
  return <div className="landscape">
    <Orbit mode={mode} still={!!reduced}/>
    <AnimatePresence initial={false}>
      <motion.div className="terrain" ref={terrain} key={mode} initial={false}
        exit={{opacity:0}} transition={{duration:0,delay:reduced?0:1.48}}>
        <Canvas paint={paint} label={mode+' meadow · '+count+(count===1?' bloom':' blooms')}/>
      </motion.div>
    </AnimatePresence>
  </div>;
}
