import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { ArrowDownLeft, ArrowUpRight, ChevronLeft, ChevronRight, Plus, SlidersHorizontal, Trash2 } from 'lucide-react';
import { useLifeOS } from '../../store/LifeOSContext';
import { parseLocalDateKey, getLocalDateKey } from '../../utils/dailyRollover';
import { CursorSpotlightCard as Card } from '../motion/CursorSpotlightCard';
import { soundEffects as sound } from '../../features/audio/engine';
import { emptyLedger, ledgerFor, minor, monthReport } from '../../features/money/ledger';
import { MoneyForm, type Entry } from '../../features/money/MoneyForm';
import { Jar } from '../../features/money/Jar';
import '../../styles/folio.css';
import '../../features/money/money.css';

function Meter({value}:{value:number}) {
  return <div className="folio-meter" aria-hidden><i style={{transform:'scaleX('+Math.max(0,Math.min(1,value))+')'}}/></div>;
}

function Breakdown({report,money}:{report:ReturnType<typeof monthReport>;money:(n:number)=>string}) {
  let offset = 0;
  return <Card>
    <h2>Where it went</h2>
    <div className="split-ring">
      <div className="spend-ring">
        <svg viewBox="0 0 100 100" aria-hidden>
          <circle cx="50" cy="50" r="43" stroke="var(--line)"/>
          {report.spent>0 && report.slices.map(s=>{
            const pct = s.amount/report.spent*100;
            const start = offset;
            offset += pct;
            return <circle key={s.category} cx="50" cy="50" r="43" pathLength="100" stroke={s.color}
              strokeDasharray={pct+' 100'} strokeDashoffset={-start}/>;
          })}
        </svg>
        <div><small>Spent</small><strong>{money(report.spent)}</strong></div>
      </div>
      <ul>{report.slices.map(s=><li key={s.category}><i style={{background:s.color}}/>{s.category}
        <strong>{money(s.amount)}</strong></li>)}
        {!report.spent && <li>Your categories appear with your first expense.</li>}
      </ul>
    </div>
  </Card>;
}

export function BudgetView() {
  const {state,dispatch} = useLifeOS();
  const today = state.today.dateKey;
  const ledger = ledgerFor(state.budget ?? emptyLedger());
  const {currency,jars} = ledger;
  const [month,setMonth] = useState(today.slice(0,7));
  const [day,setDay] = useState('');
  const [entry,setEntry] = useState<Entry>();
  const [pulse,setPulse] = useState({id:'',stamp:0});
  const [all,setAll] = useState(false);
  const chart = useRef<HTMLDivElement>(null);
  const report = useMemo(()=>monthReport(ledger,month),[ledger,month]);
  const {rows,spent,income,net,cap,remaining,days} = report;
  const peak = Math.max(1,...days.map(d=>d.spent));
  const selected = day || (today.startsWith(month) ? today : month+'-01');
  const start = parseLocalDateKey(month+'-01');
  const monthLabel = start.toLocaleDateString('en-US',{month:'long',year:'numeric'});
  const format = new Intl.NumberFormat(currency==='INR'?'en-IN':'en-US',{style:'currency',currency});
  const money = (cents:number)=>format.format(cents/100);
  const activeDay = days.find(d=>d.date===day);
  const feed = day ? rows.filter(t=>t.date===day) : rows;
  const moving = entry && 'jar' in entry ? jars.find(j=>j.id===entry.jar.id) : undefined;

  useEffect(()=>{
    const bar = chart.current?.querySelector<HTMLElement>('[data-selected]');
    if (bar && chart.current) chart.current.scrollLeft = bar.offsetLeft - chart.current.clientWidth/2 + bar.offsetWidth/2;
  },[month,today]);

  function shift(delta:number) {
    start.setMonth(start.getMonth()+delta);
    setMonth(getLocalDateKey(start).slice(0,7));
    setDay(''); setAll(false);
  }
  function log(kind:'expense'|'income') { setEntry({kind,date:selected}); }
  function done(date?:string) {
    if (date) {
      setMonth(date.slice(0,7));
      setDay(day ? date : '');
    }
    if (entry?.kind==='deposit') {
      sound.playCoins();
      setPulse({id:entry.jar.id,stamp:performance.now()});
    } else {
      sound.playSoftClick();
      if (entry?.kind==='expense' && date) setPulse({id:date,stamp:performance.now()});
    }
    setEntry(undefined);
  }
  return <section className="folio finance">
    <header className="folio-head">
      <div className="folio-row">
        <h1>{monthLabel}</h1>
        <button aria-label="Previous month" disabled={month==='1000-01'} onClick={()=>shift(-1)}><ChevronLeft/></button>
        <button aria-label="Next month" disabled={month==='9999-12'} onClick={()=>shift(1)}><ChevronRight/></button>
      </div>
      <div className="folio-row money-actions">
        <select aria-label="Currency ledger" value={currency} onChange={e=>{
          dispatch({type:'SET_BUDGET_CURRENCY',currency:e.target.value as typeof currency}); setPulse({id:'',stamp:0});
        }}><option value="INR">₹ INR</option><option value="USD">$ USD</option></select>
        <button onClick={()=>log('income')}><Plus/>Add income</button>
        <button className="solid" onClick={()=>log('expense')}><Plus/>Add expense</button>
      </div>
    </header>
    <div className="money-grid">
      <Card>
        <div className="budget-hero">
          <svg className="money-orbit" viewBox="0 0 300 230" aria-hidden>
            {Array.from({length:14},(_,i)=><ellipse key={i} cx="223" cy="68" rx={49+i*9} ry={42+i*6} transform={'rotate('+(-32+i*3)+' 223 68)'}/>)}
          </svg>
          <div className="folio-between"><span>{cap && remaining<0?'Over budget':'Left to spend'}</span>
            <button onClick={()=>setEntry({kind:'cap',month,cap})}><SlidersHorizontal/>{cap?'Edit budget':'Set budget'}</button></div>
          <strong>{cap?money(Math.abs(remaining)):'No cap yet'}</strong>
          <Meter value={cap ? remaining/cap : 0}/>
          {pulse.id.startsWith(month+'-') && <i className="expense-wave" key={pulse.stamp}
            onAnimationEnd={()=>setPulse({id:'',stamp:0})}/>}
          <div className="folio-between"><small>{money(spent)} spent</small><small>{cap?money(cap)+' cap':'Set a monthly cap'}</small></div>
          <footer><div>Income<b>{money(income)}</b></div><div>Net balance<b>{money(net)}</b></div></footer>
        </div>
      </Card>
      <Breakdown report={report} money={money}/>
    </div>
    <Card>
      <header className="folio-between"><div><h2>Savings jars</h2>
        <small>{jars.length ? money(jars.reduce((sum,j)=>sum+minor(j.saved),0))+' saved · Separate from spending' : 'Save toward a goal at your own pace.'}</small></div>
        <button onClick={()=>setEntry({kind:'goal'})}><Plus/>New jar</button></header>
      <div className="jar-list">
        {jars.map(j=>{
          const saved = minor(j.saved), target = minor(j.target);
          const ratio = target>0 ? saved/target : 0;
          const deposit = pulse.id===j.id ? pulse.stamp : 0;
          return <article key={j.id} style={{'--jar':j.color} as CSSProperties}>
            <Jar ratio={ratio} deposit={deposit}/>
            {deposit>0 && <i className="gold-flare" key={deposit}/>}
            <div>
              <div className="folio-between"><h3>{j.name}</h3>
                <button className="plain" aria-label={'Delete '+j.name} onClick={()=>{
                  if (confirm('Delete '+j.name+' and its '+money(saved)+' savings record?'))
                    dispatch({type:'DELETE_JAR',id:j.id});
                }}><Trash2/></button></div>
              <div><strong>{money(saved)}</strong> <small>of {money(target)}</small></div>
              <Meter value={ratio}/>
              <div className="folio-between"><small>{ratio>=1?'Goal reached':money(target-saved)+' to go'}</small>
                <small>{Math.floor(ratio*100)}%</small></div>
              <div className="folio-row">
                <button disabled={!saved} onClick={()=>setEntry({kind:'withdraw',jar:j})}>Withdraw</button>
                <button className="solid" onClick={()=>setEntry({kind:'deposit',jar:j})}><Plus/>Deposit</button>
              </div>
            </div>
          </article>;
        })}
        {!jars.length && <button className="jar-empty" onClick={()=>setEntry({kind:'goal'})}>
          <Jar ratio={0}/><span>Create your first jar</span><Plus/></button>}
      </div>
    </Card>
    <div className="money-grid">
      <Card>
        <div className="folio-between"><h2>Daily spending</h2><small>{monthLabel}</small></div>
        <div className="day-bars" ref={chart}>
          {days.map(d=><button key={d.date} aria-label={d.date+' spent '+money(d.spent)}
            title={d.date+' · '+money(d.spent)} aria-pressed={d.date===day}
            data-selected={d.date===selected || undefined}
            onClick={()=>{setDay(d.date===day?'':d.date); setAll(false);sound.playMechanicalTick();}}>
            <i style={{transform:'scaleY('+Math.max(.03,d.spent/peak)+')'}}/>
            {pulse.id===d.date && <span className="expense-wave" key={pulse.stamp} aria-hidden/>}
            {Number(d.date.slice(8))}
          </button>)}
        </div>
        <div className="folio-between">
          <small>{activeDay?activeDay.date+' · '+money(activeDay.spent):'Select a day to see its entries'}</small>
          <button onClick={()=>log('expense')}><Plus/>Expense</button>
        </div>
      </Card>
      <Card>
        <div className="folio-between"><h2>{day?'Day’s transactions':'Recent transactions'}</h2>
          {day && <button onClick={()=>setDay('')}>All days</button>}</div>
        {!feed.length && <p className="feed-empty">No entries this {day?'day':'month'}.</p>}
        {feed.slice(0,all?undefined:4).map(tx=><div className="money-tx" key={tx.id}>
          {tx.type==='income'?<ArrowDownLeft/>:<ArrowUpRight/>}
          <div>{tx.title}<small>{tx.date} · {tx.type==='income'?'Income':tx.category}</small></div>
          <strong>{tx.type==='income'?'+':'−'}{money(minor(tx.amount))}</strong>
          <button className="plain" aria-label={'Delete '+tx.title} onClick={()=>{
            if(confirm('Delete '+tx.title+'?')) dispatch({type:'DELETE_TRANSACTION',id:tx.id});
          }}><Trash2/></button>
        </div>)}
        {feed.length>4 && <button onClick={()=>setAll(!all)}>{all?'Show less':'Show all '+feed.length}</button>}
      </Card>
    </div>
    {entry && <MoneyForm entry={'jar' in entry && moving?{...entry,jar:moving}:entry}
      currency={currency} close={()=>setEntry(undefined)} done={done}/>}
  </section>;
}
