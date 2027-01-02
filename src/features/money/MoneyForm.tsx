import { useRef, useState } from 'react';
import { InteractiveModal } from '../../components/motion/InteractiveModal';
import { useLifeOS } from '../../store/LifeOSContext';
import { createId } from '../../lib/utils';
import type { BudgetCategory, BudgetLedger, SavingsJar } from '../../types/lifeos';
import { adjustSavings, categories, parseAmount } from './ledger';

export type Entry = {kind:'income'|'expense'; date:string} | {kind:'cap'; month:string; cap:number}
  | {kind:'goal'} | {kind:'deposit'|'withdraw'; jar:SavingsJar};
const titles = {income:'Add income',expense:'Add expense',goal:'New savings jar',cap:'Set budget',
  deposit:'Deposit',withdraw:'Withdraw'};
const colors = ['#efaf57','#62dfc3','#b399fe','#ff89a3','#74bffd'];

export function MoneyForm({entry,currency,close,done}:{
  entry:Entry; currency:BudgetLedger['currency']; close:()=>void; done:(date?:string)=>void;
}) {
  const {dispatch} = useLifeOS();
  const dirty = useRef(false);
  const [error,setError] = useState('');
  const {kind} = entry;
  const label = titles[kind];
  const transaction = 'date' in entry;
  return <InteractiveModal title={label} open onOpenChange={open=>{if(!open) close();}}
    canDismiss={()=>!dirty.current || window.confirm('Discard this entry?')}>
    <form className="folio entry-form" onChange={()=>{dirty.current=true;setError('');}} onSubmit={e=>{
      e.preventDefault();
      const data = new FormData(e.currentTarget);
      const cents = parseAmount(String(data.get('amount')).trim());
      if (!cents) return setError('Enter a positive amount up to 9,999,999,999.99 with at most two decimal places.');
      const amount = cents/100;
      const title = String(data.get('title') ?? '').trim();
      if ((transaction || kind==='goal') && !title) return setError('Please enter a name.');
      if (transaction) {
        const date = String(data.get('date'));
        dispatch({type:'ADD_TRANSACTION',currency,tx:{id:createId('tx'),title,amount,date,type:entry.kind,
          category:(data.get('category') ?? 'Other') as BudgetCategory}});
        done(date);
        return;
      }
      if (kind==='cap') dispatch({type:'SET_MONTHLY_CAP',currency,month:entry.month,amount});
      if (kind==='goal') dispatch({type:'ADD_JAR',currency,jar:{
        id:createId('jar'),name:title,target:amount,saved:0,icon:'target',color:String(data.get('color'))}});
      if ('jar' in entry) {
        const delta = kind==='deposit' ? amount : -amount;
        if (adjustSavings(entry.jar.saved,delta)===null)
          return setError(delta<0 ? 'This exceeds the jar balance.' : 'This exceeds the jar limit.');
        dispatch({type:'UPDATE_JAR_BALANCE',currency,id:entry.jar.id,delta});
      }
      done();
    }}>
      {'jar' in entry && <p>{entry.jar.name} · {currency} {entry.jar.saved.toFixed(2)} available</p>}
      {kind==='cap' && <p>{entry.month} · Expenses count toward this cap. Savings stay separate.</p>}
      {(transaction || kind==='goal') && <label>{kind==='goal'?'Goal name':'Description'}
        <input name="title" required maxLength={120} placeholder={kind==='goal'?'A weekend away':kind==='income'?'Salary':'Groceries'}/></label>}
      <label>{kind==='cap'?'Monthly cap':kind==='goal'?'Target':'Amount'} ({currency})
        <input name="amount" inputMode="decimal" required placeholder="0.00"
          defaultValue={kind==='cap' && entry.cap ? entry.cap/100 : ''}/></label>
      {transaction && <label>Date<input name="date" type="date" required defaultValue={entry.date} min="1000-01-01" max="9999-12-31"/></label>}
      {kind==='expense' && <label>Category<select name="category">
        {Object.keys(categories).map(c=><option key={c}>{c}</option>)}</select></label>}
      {kind==='goal' && <fieldset><legend>Jar glow</legend><div className="folio-colors">
        {colors.map((c,i)=><label key={c}><input type="radio" name="color" defaultChecked={!i}
          value={c} aria-label={['Gold','Mint','Lilac','Rose','Blue'][i]} style={{background:c}}/></label>)}
      </div></fieldset>}
      {error && <p role="alert">{error}</p>}
      <button className="solid">{kind==='goal'?'Create jar':kind==='cap'?'Save budget':label}</button>
    </form>
  </InteractiveModal>;
}
