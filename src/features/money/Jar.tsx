import { useId } from 'react';

export function Jar({ ratio, deposit = 0 }: { ratio: number; deposit?: number }) {
  const id = useId().replace(/:/g, '');
  const paint = (name:string) => 'url(#' + id + name + ')';
  const count = Math.ceil(Math.min(1,ratio)*24);
  const positions = Array.from({length:count}, (_,i) => ({
    x: [47,30,65][i%3], y: 99 - Math.floor(i/3)*6 - (i%3 === 0 ? 5 : 0),
  }));
  const last = positions[count-1];
  return <svg className="glass-jar" viewBox="0 0 96 124" aria-hidden="true">
    <defs>
      <linearGradient id={id+'glass'}>
        <stop stopColor="#eaffff" stopOpacity=".65"/><stop offset=".12" stopColor="#c0f8ff" stopOpacity=".23"/>
        <stop offset=".3" stopColor="#affdff" stopOpacity=".04"/><stop offset=".7" stopColor="#ecffff" stopOpacity=".08"/>
        <stop offset=".92" stopColor="#f0ffff" stopOpacity=".38"/><stop offset="1" stopColor="#78dbfa" stopOpacity=".18"/>
      </linearGradient>
      <linearGradient id={id+'gold'}>
        <stop stopColor="#c37327"/><stop offset=".2" stopColor="#ffcf54"/><stop offset=".44" stopColor="#fff5a5"/>
        <stop offset=".72" stopColor="#f9ad32"/><stop offset="1" stopColor="#95451e"/>
      </linearGradient>
      <g id={id+'coin'} stroke="#b96821" strokeWidth=".7">
        <rect x="-10" y="-1" width="20" height="6" rx="3" fill={paint('gold')}/>
        <ellipse rx="10" ry="3.4" fill="#ffda69"/><ellipse rx="7" ry="2" fill="#ffba42" stroke="#fff098"/>
      </g>
    </defs>
    <ellipse cx="48" cy="112" rx="37" ry="6" fill="#100c24" opacity=".5"/>
    <path d="M24 25v9Q11 40 11 55v43q0 13 13 14q24 4 48 0q13-1 13-14V55Q85 40 72 34v-9Z"
      fill={paint('glass')} stroke="#cff5ff" strokeWidth="1.6"/>
    <ellipse cx="48" cy="103" rx="33" ry="6" fill="#d0fcff" opacity=".28"/>
    {positions.map(({x,y},i)=><use key={i} href={'#'+id+'coin'} x={x} y={y}/>)}
    <path d="M16 72V55Q16 44 28 38M80 78v16q0 11-8 12" fill="none" stroke="#fff" opacity=".72" strokeWidth="3" strokeLinecap="round"/>
    <rect x="18" y="17" width="60" height="11" rx="5" fill={paint('glass')} stroke="#d7f7ff"/>
    <ellipse cx="48" cy="17" rx="29" ry="5" fill="#211a31" stroke="#ffefc2" strokeWidth="2"/>
    <path d="M22 31Q48 37 74 31L64 46" fill="none" stroke={paint('gold')} strokeWidth="2"/>
    <path d="M64 38l3 7 8 1-6 5 1 8-6-4-7 4 2-8-6-5 8-1Z" fill={paint('gold')} stroke="#fff6b7"/>
    {last && deposit>0 && <g key={deposit} transform={'translate('+last.x+' '+last.y+')'}>
      <g className="falling-coin"><circle r="11" fill={paint('gold')} stroke="#fff4ac" strokeWidth="1.5"/>
        <circle r="8.5" fill="#fcb53c" stroke="#c8762b"/><path d="M0 -7L4 0 0 7-4 0Z" fill="#fff6a6"/></g>
    </g>}
    <path fill="#fff9d3" d="M15 15l2 6 5 2-5 1-2 6-1-6-6-1 6-2ZM84 51l1 5 5 1-5 2-1 5-2-5-5-2 5-1Z"/>
  </svg>;
}
