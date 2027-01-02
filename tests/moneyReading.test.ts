import { describe, expect, it } from 'vitest';
import { getCleanState } from '../src/lib/defaults';
import { normalizeToV2 } from '../src/lib/migration';
import { reducer } from '../src/store/LifeOSContext';
import { calculateLifeXp } from '../src/utils/xpSystem';
import { reconcileStates } from '../src/features/state/merge';
import { adjustSavings, changeBudget, emptyLedger, ledgerFor, monthReport, parseAmount } from '../src/features/money/ledger';
import type { BookItem, BudgetTransaction, LifeOSState } from '../src/types/lifeos';

const reload = (state:LifeOSState) => normalizeToV2(JSON.parse(JSON.stringify(state)))!;
function expense(id:string, amount:number, date='2028-02-29'):BudgetTransaction {
  return {id,type:'expense',amount,category:'Food',title:'Fruit',date};
}

describe('monthly ledger',()=>{
  it('uses local calendar days including leap day and separates actual income from the cap',()=>{
    const ledger = {...emptyLedger(),monthlyIncome:400,transactions:[
      expense('a',.10), expense('b',.20), {...expense('c',2,'2028-02-01'),category:'Other' as const},
      {...expense('d',2),type:'income' as const}, expense('e',4,'2028-01-31'), expense('f',12,'2028-03-01'),
    ]};
    const result = changeBudget(ledger,{type:'SET_MONTHLY_CAP',month:'2028-02',amount:2.25});
    const report = monthReport(result,'2028-02');
    expect(report.days).toHaveLength(29);
    expect(report.days[28]).toEqual({date:'2028-02-29',spent:30});
    expect(report).toMatchObject({income:200,spent:230,net:-30,cap:225,remaining:-5});
    expect(report.slices).toMatchObject([{category:'Other',amount:200},{category:'Food',amount:30}]);
    expect(report.rows.map(t=>t.id)).toEqual(['a','b','d','c']);
    expect(monthReport(result,'2028-03')).toMatchObject({spent:1200,cap:40000,income:0});
    expect(monthReport(emptyLedger(),'2027-02')).toMatchObject({spent:0,cap:0,remaining:0,slices:[]});
  });

  it('keeps existing dollar records intact and round-trips both currencies and unknown v2 data',()=>{
    const old = {...getCleanState(),budget:{...emptyLedger('USD'),transactions:[expense('prior',5)],future:false}};
    let state = reducer(old,{type:'SET_BUDGET_CURRENCY',currency:'INR'});
    expect(ledgerFor(state.budget!)).toEqual(emptyLedger());
    state = reducer(state,{type:'SET_MONTHLY_CAP',month:'2028-02',amount:700});
    state = reducer(state,{type:'ADD_TRANSACTION',tx:expense('new',55.36)});
    state = reload(reload(state));
    expect(state.budget).toMatchObject(old.budget);
    expect(monthReport(ledgerFor(state.budget!),'2028-02')).toMatchObject({spent:5536,cap:70000});
    expect(monthReport(ledgerFor(state.budget!,'USD'),'2028-02')).toMatchObject({spent:500,cap:0});
    expect(calculateLifeXp(state).totalXp).toBe(0);
  });

  it('rejects invalid amounts, impossible dates and duplicate transactions',()=>{
    expect(parseAmount('.05')).toBe(5);
    for (const raw of ['1.999','1e4','Infinity','-2','', '9007199254740992']) expect(parseAmount(raw)).toBeNull();
    const action = {type:'ADD_TRANSACTION',tx:expense('t',.45)} as const;
    const ledger = changeBudget(emptyLedger(),action);
    for (const tx of [expense('bad',1,'2027-02-29'),expense('t',.45),expense('a',NaN),expense('b',.009),expense('c',0)])
      expect(changeBudget(ledger,{...action,tx})).toBe(ledger);
  });

  it('deposits and withdraws exactly without inventing expenses or clamping overdrafts',()=>{
    const jar = {id:'j',saved:0,target:1,name:'Trip',color:'gold',icon:'plane'} as const;
    let s = reducer(getCleanState(),{type:'ADD_JAR',jar});
    for (const delta of [.1,.2,-.15]) s = reducer(s,{type:'UPDATE_JAR_BALANCE',id:'j',delta});
    expect(reload(s).budget).toMatchObject({transactions:[],jars:[{...jar,saved:.15}]});
    expect(adjustSavings(.15,-.15)).toBe(0);
    for (const delta of [-.16,0,Infinity,.005]) expect(reducer(s,{type:'UPDATE_JAR_BALANCE',id:'j',delta})).toBe(s);
  });
});

const book:BookItem = {id:'b',title:'Pages',author:'',notes:'',quote:'',color:'teal',currentPage:0,totalPages:11,status:'reading'};
const shelf = ()=>reducer(getCleanState(),{type:'ADD_BOOK',book});
const update = (state:LifeOSState,patch:Partial<BookItem>)=>reducer(state,{type:'UPDATE_BOOK',id:'b',patch});

describe('reading journal',()=>{
  it('credits only actual progress and one finish, undoing both on correction',()=>{
    const first = update(shelf(),{currentPage:1});
    expect(calculateLifeXp(first).readingXp).toBe(1);
    const end = reload(update(first,{currentPage:24}));
    expect(end.bookshelf![0]).toMatchObject({currentPage:11,status:'finished',finishedAt:expect.any(String)});
    expect(calculateLifeXp(update(end,{currentPage:11})).totalXp).toBe(61);
    const corrected = reload(update(end,{currentPage:10}));
    expect(corrected.bookshelf![0].finishedAt).toBeUndefined();
    expect(corrected.bookshelf![0].status).toBe('reading');
    expect(calculateLifeXp(corrected).totalXp).toBe(10);
    expect(calculateLifeXp(update(corrected,{currentPage:11})).totalXp).toBe(61);
    expect(update(first,{currentPage:-10}).bookshelf![0].currentPage).toBe(0);
    expect(update(first,{currentPage:1.1})).toBe(first);
  });

  it('round-trips multiline writing verbatim and merges independent offline progress',()=>{
    const base = shelf();
    const draft = {notes:'\n  Thought  \n第二行',quote:'“Water”',chapterNotes:'1. Rain\n2. Snow'};
    const local = reload(update(base,draft));
    const remote = update(base,{currentPage:8});
    const {state,conflicts} = reconcileStates(local,remote,base);
    expect(conflicts).toEqual([]);
    expect(reload(state).bookshelf).toEqual([{...book,...draft,currentPage:8}]);
    expect(reload(update(state,{quote:''})).bookshelf![0].quote).toBe('');
    expect(calculateLifeXp(state).totalXp).toBe(8);
  });
});
