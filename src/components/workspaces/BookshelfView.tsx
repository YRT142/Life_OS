import { useRef, useState, type CSSProperties } from 'react';
import { BookOpen, Plus } from 'lucide-react';
import { createId } from '../../lib/utils';
import { useLifeOS } from '../../store/LifeOSContext';
import { InteractiveModal } from '../motion/InteractiveModal';
import { CursorSpotlightCard as Card } from '../motion/CursorSpotlightCard';
import { soundEffects as sound } from '../../features/audio/engine';
import { BindingMark, WindowScene } from '../../features/reading/Window';
import { ReadingRoom } from '../../features/reading/ReadingRoom';
import '../../styles/folio.css';
import '../../features/reading/library.css';

const bindings = ['#ac83d4','#67b6ae','#e18a79','#deb86b','#7b99dc','#cc7bac'];
function AddBook({close,index}:{close:()=>void;index:number}) {
  const {dispatch} = useLifeOS();
  const dirty = useRef(false);
  return <InteractiveModal open title="Add a book" onOpenChange={open=>{if(!open) close();}}
    canDismiss={()=>!dirty.current || confirm('Discard this book draft?')}>
    <form className="folio entry-form" onChange={()=>{dirty.current=true;}} onSubmit={e=>{
      e.preventDefault();
      const data = new FormData(e.currentTarget);
      dispatch({type:'ADD_BOOK',book:{id:createId('book'),title:String(data.get('title')).trim(),
        author:String(data.get('author')).trim(),totalPages:Number(data.get('total')),color:String(data.get('color')),
        status:'reading',currentPage:0,quote:String(data.get('quote')),notes:''}});
      sound.playSoftClick();close();
    }}>
      <label>Book title<input name="title" maxLength={180} required pattern=".*\S.*"/></label>
      <label>Author<input name="author" maxLength={120}/></label>
      <label>Total pages<input name="total" type="number" inputMode="numeric" min="1" max="1000000" required/></label>
      <label>Favorite passage (optional)<input name="quote"/></label>
      <fieldset><legend>Binding</legend><div className="folio-colors">
        {bindings.map((color,i)=><label key={color}><input name="color" type="radio" value={color}
          aria-label={['Iris','Sea glass','Clay','Honey','Cornflower','Rose'][i]} style={{background:color}}
          defaultChecked={index%bindings.length===i}/></label>)}
      </div></fieldset>
      <button className="solid">Add to shelf</button>
    </form>
  </InteractiveModal>;
}

export function BookshelfView() {
  const {state} = useLifeOS();
  const [adding,setAdding] = useState(false);
  const [chosen,setChosen] = useState('');
  const books = state.bookshelf ?? [];
  const selected = books.find(b=>b.id===chosen);
  const pages = books.reduce((sum,b)=>sum+b.currentPage,0);
  const finished = books.filter(b=>b.currentPage>=b.totalPages).length;
  function open(id:string) {setChosen(id);sound.playPaper();}
  return <section className="folio library">
    <header className="folio-head">
      <div><h1>My bookshelf</h1><small>{books.length-finished} reading · {finished} finished · {pages.toLocaleString()} pages read</small></div>
      <button className="solid" onClick={()=>setAdding(true)}><Plus/>Add a book</button>
    </header>
    <div className="shelf-scene">
      <Card>
        <WindowScene/>
        <div className="shelf-titles">
          {books.map((b,i)=><button className="spine" key={b.id} title={b.title} aria-label={'Open '+b.title}
            onClick={()=>open(b.id)} style={{'--binding':b.color,height:146+(i*37+b.title.length*9)%52} as CSSProperties}>
            <span>{b.title}</span><i>✦</i>
          </button>)}
          <button className="shelf-add" aria-label="Add book to shelf" onClick={()=>setAdding(true)}><Plus/></button>
        </div>
        <div className="shelf-edge"/>
      </Card>
    </div>
    {!books.length ? <div className="library-welcome">
      <BookOpen/><h2>Your shelf is ready.</h2><p>Add a book to track pages and keep a journal between its covers.</p>
    </div> : <div className="volume-list">
      {books.map(b=>{
        const pct = Math.floor(100*b.currentPage/b.totalPages);
        return <Card key={b.id}><button className="volume" aria-label={'Read '+b.title}
          onClick={()=>open(b.id)} style={{'--binding':b.color} as CSSProperties}>
          <div className="binding" aria-hidden><BindingMark/><span>{b.title}</span></div>
          <div>
            <small>{pct>=100?'Finished':b.status==='queued'?'Up next':'Reading'}</small>
            <h3>{b.title}</h3><p>{b.author}</p>
            <div className="folio-meter"><i style={{transform:'scaleX('+b.currentPage/b.totalPages+')'}}/></div>
            <div className="folio-between"><small>{b.currentPage} of {b.totalPages} pages</small><small>{pct}%</small></div>
            <span><BookOpen/>Open journal</span>
          </div>
        </button></Card>;
      })}
    </div>}
    {adding && <AddBook close={()=>setAdding(false)} index={books.length}/>}
    {selected && <ReadingRoom key={selected.id} book={selected} close={()=>setChosen('')}/>}
  </section>;
}
