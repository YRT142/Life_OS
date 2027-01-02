import { memo, useId, useMemo } from 'react';
import type { BodySex, MuscleGroup } from '../../types/lifeos';
import { bundles, paths } from './anatomy';

interface Props {
  sex:BodySex;
  rear?:boolean;
  highlight?:MuscleGroup;
  level?:number;
  trained?:Set<MuscleGroup>;
  inspect?:(zone?:MuscleGroup)=>void;
  select?:(zone:MuscleGroup)=>void;
}

const hand='M123 366 Q128 385 121 394 L116 406 Q117 413 128 402 L132 398 L132 429 Q135 435 138 428 L140 409 L141 437 Q145 442 147 435 L147 409 L151 432 Q155 436 156 428 L154 405 L160 421 Q165 422 162 411 L157 389 Q153 381 144 363Z';
const foot='M35 722 Q32 735 34 747 C32 754 25 780 32 784 Q40 790 45 786 Q60 785 69 783 Q79 781 75 774 L58 751 Q54 737 54 720';
const face='M0 9 C30 8 40 28 35 55 Q43 50 37 67 Q35 73 31 72 L27 83 Q10 104 0 100';
const leg='Q85 424 73 491 T61 554 Q58 573 63 588 C78 643 54 668 54 734 L35 735 Q36 692 24 652 Q12 617 23 588 Q27 576 22 553 C18 518 1 477 3 413 L0 403';

function contour(female:boolean){
  return female ?
    'M0 59 L20 64 Q16 112 33 113 L74 125 Q100 130 95 180 Q104 211 112 259 C138 276 127 315 145 370 L124 376 C111 333 85 310 88 269 Q65 215 68 195 Q51 252 49 282 C49 323 86 343 82 403 '+leg+'Z'
    :'M0 59 L23 63 Q18 103 34 109 L85 124 Q116 123 111 185 Q124 212 118 259 C138 284 129 315 145 370 L123 376 C108 329 85 313 89 270 Q71 231 76 201 Q54 273 59 298 Q76 359 77 402 '+leg+'Z';
}

export const Figure = memo(function Figure({sex,rear=false,level=0,trained,highlight,inspect,select}:Props) {
  const id=useId().replace(/:/g,'');
  const paint=(name:string)=>'url(#'+id+name+')';
  const female=sex==='female';
  const data=useMemo(()=>bundles(female,rear).map(b=>({...paths(b),zone:b.zone})),[female,rear]);
  const full=trained?.has('full');
  const visible=(zone?:MuscleGroup)=>!!zone && (full || trained?.has(zone));
  return <svg className="bio-figure" viewBox="-170 0 340 800" role="img"
    aria-label={sex+' · '+(rear?'back':'front')+' muscle map'} data-stage={level}>
    <defs>
      <linearGradient id={id+'shell'}>
        <stop stopColor="#99ffff"/><stop offset=".03" stopColor="#347ab1"/>
        <stop offset=".27" stopColor="#18264e"/><stop offset=".69" stopColor="#203766"/>
        <stop offset=".94" stopColor="#397eae"/><stop offset="1" stopColor="#b8fdff"/>
      </linearGradient>
      <radialGradient id={id+'muscle'} cx=".39" cy=".36" r=".69">
        <stop stopColor={['#8cd9f6','#8bf3ff','#b8e9ff','#c4f7ff','#fffbd4'][level]}/>
        <stop offset=".24" stopColor="#469bdd"/><stop offset=".63" stopColor="#394387"/>
        <stop offset=".92" stopColor="#15294f"/><stop offset="1" stopColor="#5187af"/>
      </radialGradient>
      <radialGradient id={id+'heat'} cx=".45" cy=".46" r=".62">
        <stop stopColor="#fff9c0"/><stop offset=".26" stopColor="#ff9e63"/>
        <stop offset=".59" stopColor="#ff385e"/><stop offset=".9" stopColor="#c035af"/>
        <stop offset="1" stopColor="#632c81"/>
      </radialGradient>
      <filter id={id+'glow'} x="-100%" y="-100%" width="300%" height="300%" colorInterpolationFilters="sRGB">
        <feGaussianBlur stdDeviation="6"/>
      </filter>
    </defs>
    {[-1,1].map(side=><g key={side} transform={'scale('+side+' 1)'}>
      <g stroke="#8af7ff" strokeWidth="1.6" fill={paint('shell')} strokeLinejoin="round">
        <path d={contour(female)}/><path d={foot}/><path d={hand}/>
        <path d={face} transform={female?'scale(.93 1)':undefined}/>
      </g>
      <g fill="none" stroke="#b2edff" opacity=".6" strokeWidth=".9">
        <path d="M32 773 Q48 777 70 771 M45 774 L45 784 M54 774 L56 784 M62 774 L64 782 M35 739 Q42 765 40 782 M52 740 Q57 760 72 777 M43 738 L54 776 M123 378 L143 385 L154 403 M137 374 L147 403 M130 373 L137 397"/>
        <path d="M0 12 Q35 15 29 55 Q27 85 5 98 M0 18 Q22 24 22 43 M0 23 Q14 29 15 42"/>
        {rear ? <path d="M0 88 Q13 80 17 65 L12 109 M0 143 L0 341 M0 344 Q39 313 65 318"/> :
          <path d="M1 54 Q14 41 31 49 L24 65 L11 78 M5 54 Q17 49 25 55 Q11 62 6 55 M3 56 L6 70 L0 72 M0 81 Q8 79 13 81 L3 84 M12 88 L22 77 L28 64 M2 142 L1 376"/>}
      </g>
      <g fill={paint('muscle')} stroke="#87d9fc" strokeWidth="1">
        {data.map(({outline,fibers,zone},i)=>{
          const hot=visible(zone);
          return <g key={i} className="bio-bundle" data-zone={zone} data-hot={hot} data-focus={!!zone && (highlight==='full' || zone===highlight)}
            onPointerEnter={zone && inspect ? e=>{if(e.pointerType==='mouse') inspect(zone);} : undefined}
            onPointerLeave={zone && inspect ? ()=>inspect() : undefined}
            onClick={zone && select ? ()=>select(zone) : undefined}>
            <path d={outline} fill={hot?paint('heat'):zone?paint('muscle'):paint('shell')}
              stroke={hot?'#ffac90':undefined}/>
            <path d={fibers} pointerEvents="none" fill="none" stroke={hot?'#fff4cb':'#b8feff'}
              opacity={(zone ? .47 : .24)+level*.065} strokeWidth=".85"/>
          </g>;
        })}
      </g>
      <g className="bio-ignition" pointerEvents="none" filter={paint('glow')}>
        {data.map(({zone,outline},i)=>visible(zone) &&
          <path key={i} d={outline} fill="#ff456d" stroke="#ffb675" strokeWidth="5"/>)}
      </g>
      <path d={contour(female)} pointerEvents="none" fill="none" stroke="#d3ffff" opacity={.4+level*.13} strokeWidth="1.6"/>
    </g>)}
  </svg>;
});
