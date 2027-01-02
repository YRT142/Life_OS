import { useRef, useState, type CSSProperties } from 'react';
import { ChevronLeft, Save, Trash2 } from 'lucide-react';
import { InteractiveModal } from '../../components/motion/InteractiveModal';
import { useLifeOS } from '../../store/LifeOSContext';
import type { BookItem } from '../../types/lifeos';
import { soundEffects as sound } from '../audio/engine';
import { BindingMark } from './Window';

const sections = {
  notes:['Thoughts','What stayed with you?'],
  quote:['Highlights','A passage worth returning to…'],
  chapterNotes:['Chapters','Chapter 1 —'],
};
type Field = keyof typeof sections;
function notebook(book:BookItem) {
  return {notes:book.notes ?? '',quote:book.quote ?? '',chapterNotes:book.chapterNotes ?? ''};
}

function Notebook({book,dirty}:{book:BookItem;dirty:{current:boolean}}) {
  const {dispatch} = useLifeOS();
  const [base,setBase] = useState(()=>notebook(book));
  const [draft,setDraft] = useState(base);
  const [field,setField] = useState<Field>('notes');
  const [saved,setSaved] = useState(false);
  const fields = Object.keys(sections) as Field[];
  const changed = fields.filter(key=>draft[key]!==base[key]);
  dirty.current = changed.length>0;
  const latest = notebook(book);
  const conflicts = changed.some(key=>latest[key]!==base[key] && latest[key]!==draft[key]);
  function save() {
    if (!changed.length || conflicts) return;
    const patch = Object.fromEntries(changed.map(key=>[key,draft[key]]));
    dispatch({type:'UPDATE_BOOK',id:book.id,patch});
    const next = {...latest,...patch};
    setBase(next);
    setDraft(next);
    setSaved(true);
    sound.playSoftClick();
  }

  return <div className="note-leaf" onKeyDown={event=>{
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase()==='s') {
      event.preventDefault();save();
    }
  }}>
    <div className="folio-between"><span className="leaf-caption">My journal</span>
      <small aria-live="polite">{changed.length?'Unsaved':saved?'Saved':'Ctrl + S'}</small></div>
    <div className="note-tabs">{fields.map(key=><button key={key} aria-pressed={key===field}
      onClick={()=>setField(key)}>{sections[key][0]}</button>)}</div>
    {fields.map(key=><textarea key={key} hidden={field!==key} aria-label={sections[key][0]}
      placeholder={sections[key][1]} spellCheck value={draft[key]} onChange={e=>{
        setSaved(false);
        setDraft({...draft,[key]:e.target.value});
      }}/>)}
    {conflicts && <p role="alert">These notes changed elsewhere. Copy your draft before reopening the book.</p>}
    <div className="folio-between"><small>{draft[field].length.toLocaleString()} characters</small>
      <button disabled={!changed.length || conflicts} onClick={save}><Save/>Save notes</button></div>
  </div>;
}

export function ReadingRoom({book,close}:{book:BookItem;close:()=>void}) {
  const {dispatch} = useLifeOS();
  const dirty = useRef(false);
  const [turn,setTurn] = useState({stamp:0,back:false,award:0});
  const {currentPage:page,totalPages:total} = book;
  const finished = page>=total;
  const pct = Math.floor(100*page/total);
  function read(requested:number) {
    if (!Number.isSafeInteger(requested)) return;
    const next = Math.min(total,Math.max(0,requested));
    if (next===page) return;
    const award = next-page + (Number(next===total)-Number(finished))*50;
    dispatch({type:'UPDATE_BOOK',id:book.id,patch:{currentPage:next}});
    setTurn({stamp:performance.now(),back:next<page,award});
    sound.playPaper();
  }
  return <InteractiveModal open title="Reading journal" onOpenChange={open=>{if(!open) close();}}
    canDismiss={()=>!dirty.current || confirm('Discard your unsaved notes?')}>
    <div className="folio reading-room" style={{'--binding':book.color} as CSSProperties}>
      <div className="book-spread">
        <div className="progress-leaf">
          <span className="leaf-caption">{finished?'Finished':'Now reading'}</span>
          <BindingMark/>
          <h2>{book.title}</h2>
          <p>{book.author}</p>
          <div className="page-count"><b>{page}</b> / {total} pages · {pct}%</div>
          <div className="folio-meter"><i style={{transform:'scaleX('+page/total+')'}}/></div>
          <div className="page-steps">
            <button aria-label="Previous page" disabled={page<=0} onClick={()=>read(page-1)}><ChevronLeft/></button>
            <button disabled={finished} onClick={()=>read(page+1)}>+1 page</button>
            <button disabled={finished} onClick={()=>read(page+10)}>+10 pages</button>
          </div>
          <form onSubmit={e=>{e.preventDefault();read(Number(new FormData(e.currentTarget).get('page')));}}>
            <label>Page<input key={page} type="number" name="page" inputMode="numeric" defaultValue={page}
              min={0} max={total} required/></label>
            <button>Update</button>
          </form>
        </div>
        <Notebook book={book} dirty={dirty}/>
        <div className="front-board" aria-hidden><div><BindingMark/>{book.title}</div></div>
        {turn.stamp>0 && <div key={turn.stamp} className={'turn-leaf'+(turn.back?' reverse':'')} aria-hidden/>}
      </div>
      <footer className="folio-between">
        <span aria-live="polite" key={turn.stamp}>{turn.stamp>0 ?
          (finished?'Finished · ':'')+(turn.award>0?'+':'')+turn.award+' Growth Tree XP' :
          '1 XP per page · 50 XP for finishing'}</span>
        <button className="plain" aria-label="Delete book" onClick={()=>{
          if (confirm('Delete this book, its reading XP and all notes, including any drafts?')) {
            dispatch({type:'DELETE_BOOK',id:book.id}); close();
          }
        }}><Trash2/></button>
      </footer>
    </div>
  </InteractiveModal>;
}
