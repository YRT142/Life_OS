import { useMemo, useRef } from 'react';
import { Canvas, halo, layer, motes, oval, random, type Paint } from './Canvas';

export function GrowthTreeCanvas({xp}:{xp:number}){
  const previous=useRef(xp);
  const paint=useMemo<Paint>(()=>(c,w,h)=>{
    const rand=random(257);
    const growth=Math.min(1,Math.sqrt(xp/1800));
    const depth=xp===0?0:Math.min(7,1+Math.floor(Math.log2(1+xp/20)));
    const tree=layer(c,b=>{
      b.translate(w/2,h*.91);
      const scale=Math.min(w/320,h/174);
      b.scale(scale,scale*(depth >= 5 ? .73 : depth >= 3 ? .84 : 1));
      halo(b,0,-64,91+growth*50,'#ffb77266');
      for(let i=0;i<370;i++){
        const x=(rand()-.5)*118;
        oval(b,x,rand()*8-9+Math.abs(x)*.11,rand()*6,rand()*2,
          ['#513643','#a67b63','#f9c477','#615268','#95b695'][i%5]);
      }
      const tips:Array<[number,number]>=[];
      function branch(x:number,y:number,angle:number,len:number,r:number,n:number){
        const endX=x+Math.sin(angle)*len*1.48,endY=y-Math.cos(angle)*len;
        const curve=(rand()-.5)*len*(n===depth?1.85:.86);
        for(let i=0;i<7;i++){
          const offset=(i/6-.5)*r;
          b.beginPath();
          b.moveTo(x+offset,y);
          b.bezierCurveTo(x+curve+offset,y-len*.42,endX-curve+offset*.7,endY+len*.22,endX+offset*.55,endY);
          b.lineCap='round';
          b.strokeStyle=['#ffd688','#a4674e','#58354a','#492945','#90524e','#d89260','#ffdb96'][i];
          b.lineWidth=Math.max(.42,r*.27);
          b.stroke();
        }
        if(n>0){
          const spread=.38+rand()*.57;
          for(const side of [-1,1]) branch(endX,endY,angle*.74+side*spread+.055,len*(.65+rand()*.11),r*.62,n-1);
          if(n===depth && n>=2) branch(endX,endY,.06,len*.8,r*.7,n-1);
        } else tips.push([endX,endY]);
      }
      for(let i=-3;i<=3;i++){
        b.beginPath();
        b.moveTo(0,-14);
        b.quadraticCurveTo(i*4,0,i*14,0);
        b.strokeStyle=i%2?'#df9655':'#815052';
        b.lineWidth=2+growth*2;
        b.stroke();
      }
      branch(0,-5,0,53+growth*1,4+growth*13,depth);
      for(const [x,y] of tips){
        const pink=xp>=150;
        halo(b,x,y,21,pink?'#ff729a44':'#62eda044');
        for(let i=0;i<12+growth*14;i++){
          const a=rand()*6.28,r=rand()*(depth?19:16);
          const colors=pink?['#923c69','#d96483','#fe94ac','#ffc5ad','#ffe4bb']:
            ['#26665d','#398b75','#65c591','#a7efab','#ffec90'];
          oval(b,x+Math.sin(a)*r,y+Math.cos(a)*r*.68,rand()*3+1.2,1+rand()*1.85,colors[Math.floor(rand()*5)],a);
        }
        if(pink && rand()>.56) halo(b,x,y,8,'#ffe395');
      }
    });
    const start=performance.now()/1000,earned=xp>previous.current;
    previous.current=xp;
    return (t,p,still)=>{
      c.clearRect(0,0,w,h);
      const wave=still || !earned ? 0 : Math.sin(Math.min(1,t-start)*Math.PI);
      const shift=still || p.x<0 ? 0 : (p.x/w-.5)*.085;
      c.save();
      c.translate(w/2,h*.91);
      c.transform(1+wave*.05,0,-shift,1+wave*.075,0,0);
      c.drawImage(tree,-w/2,-h*.91,w,h);
      c.restore();
      motes(c,w,h,still?0:t,p,true,wave);
    };
  },[xp]);
  return <Canvas paint={paint} label={'Growth tree · '+xp+' XP'}/>;
}
