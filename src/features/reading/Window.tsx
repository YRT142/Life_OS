/** A small nocturne above the shelf. All light and paper grain are static. */
export function WindowScene() {
  return <svg className="shelf-window" viewBox="0 0 460 260" aria-hidden="true">
    <defs>
      <linearGradient id="evening-light" x2="0" y2="1">
        <stop stopColor="#161934"/><stop offset=".56" stopColor="#51538d"/>
        <stop offset=".82" stopColor="#f39e92"/><stop offset="1" stopColor="#ffc477"/>
      </linearGradient>
      <radialGradient id="book-lamp">
        <stop stopColor="#ffedb2"/><stop offset=".24" stopColor="#ffa961" stopOpacity=".5"/>
        <stop offset="1" stopColor="#ff954a" stopOpacity="0"/>
      </radialGradient>
      <linearGradient id="book-brass">
        <stop stopColor="#955633"/><stop offset=".45" stopColor="#ffe29a"/><stop offset="1" stopColor="#a46843"/>
      </linearGradient>
      <clipPath id="shelf-arch"><path d="M121 248V142a126 126 0 0 1 252 0V248Z"/></clipPath>
      <path id="shelf-pine" d="M0 0l7 14h-4l8 15H6l10 15h-32l10-15h-5l8-15h-4Z"/>
    </defs>
    <path d="M110 254V142a137 137 0 0 1 274 0V254" stroke="#f1ca9b" strokeOpacity=".5" fill="none" strokeWidth="2"/>
    <g clipPath="url(#shelf-arch)">
      <path fill="url(#evening-light)" d="M110 0h280v260H110z"/>
      {Array.from({length:52},(_,i)=><circle key={i} cx={122+i*97%252} cy={18+i*53%141}
        r={i%7===0?1.4:.7} fill="#ffeac9" opacity={.4+i%6*.1}/>)}
      <circle cx="283" cy="83" r="44" fill="#fff0c9" opacity=".05"/>
      <circle cx="283" cy="83" r="34" fill="#fff0c9" opacity=".08"/>
      <path d="M290 59a25 25 0 1 0 16 38Q266 102 290 59" fill="#fff6cb"/>
      <path d="M136 143q72-18 120 0m6 13q44-22 138 0" fill="#ffc9bc" opacity=".3"/>
      <path d="M98 164l61-30 70 50 53-25 33 9 58-37 6 83H98Z" fill="#575078"/>
      <path d="M100 160q85-10 143 43l60-21 80-30v100H100" fill="#343259"/>
      <path d="M108 188q50-21 130 27l150-28v65H108" fill="#1f213e"/>
      <g fill="#181c33">{Array.from({length:15},(_,i)=><use key={i} href="#shelf-pine"
        transform={'translate('+(117+i*18)+' '+(184+i*31%32)+') scale('+(1+i%4*.2)+')'}/>)}</g>
      <path d="M247 0v250M105 139h280" stroke="#20182c" strokeWidth="7"/>
      <path d="M250 0v250M105 142h280" stroke="#f4bd78" opacity=".55"/>
    </g>
    <ellipse cx="352" cy="250" rx="111" ry="9" fill="#0e0d1b"/>
    <circle cx="337" cy="160" r="133" fill="url(#book-lamp)"/>
    <path d="M334 154h6v76l26 13v5h-58v-5l26-13Z" fill="url(#book-brass)"/>
    <path d="M310 98h54l19 62q-42 11-92 0Z" fill="#ffc480" stroke="#ffe1a0" strokeWidth="2"/>
    {Array.from({length:8},(_,i)=><path key={i} d={'M'+(313+i*7)+' 99l'+(i*4-14)+' 62'} stroke="#ffe6ac" strokeWidth="3"/>)}
    <ellipse cx="337" cy="160" rx="46" ry="6" fill="#fff3b7"/>
    <path d="M369 160v31" stroke="#ffedb4"/><circle cx="369" cy="192" r="3" fill="#ffda89"/>
    <g fill="#62ab95">
      <path d="M410 222Q367 185 392 159q26 33 18 63"/>
      <path d="M412 220q-5-72 27-75-1 28-27 75" fill="#acd5a0"/>
      <path d="M413 217q10-42 41-36-9 28-41 36" fill="#589083"/>
      <path d="M410 224q-51-23-38-38 28 4 38 38" fill="#afc594"/>
    </g>
    <path d="M387 210h51l-6 39h-39Z" fill="#ab6b58"/><rect x="385" y="209" width="55" height="9" rx="3" fill="#e9956c"/>
  </svg>;
}

export function BindingMark() {
  return <svg viewBox="0 0 90 60" className="binding-mark" aria-hidden="true">
    <g fill="none" stroke="currentColor">
      <circle cx="45" cy="30" r="22"/><circle cx="45" cy="30" r="17"/>
      <path d="M3 30H87M45 1V59M18 11l54 38m-54 0 54-38" opacity=".6"/>
      <path fill="currentColor" d="M45 8Q46 29 63 30Q46 31 45 52Q44 31 27 30Q44 29 45 8"/>
    </g>
  </svg>;
}
