import type { BudgetCategory, BudgetLedger, BudgetState, BudgetTransaction, SavingsJar } from '../../types/lifeos';
import { getLocalDateKey, parseLocalDateKey } from '../../utils/dailyRollover';

export const categories: Record<BudgetCategory, string> = {
  Food: '#ffbd79', Travel: '#80dbc9', Health: '#fb939e',
  Tech: '#84befe', Learning: '#c6a0ff', Other: '#c3c9da',
};

type Currency = BudgetLedger['currency'];
export type MoneyAction =
  | { type: 'SET_BUDGET_CURRENCY'; currency: Currency }
  | ({ currency?: Currency } & (
    | { type: 'SET_MONTHLY_INCOME'; amount: number }
    | { type: 'SET_MONTHLY_CAP'; month: string; amount: number }
    | { type: 'ADD_TRANSACTION'; tx: BudgetTransaction }
    | { type: 'DELETE_TRANSACTION'; id: string }
    | { type: 'ADD_JAR'; jar: SavingsJar }
    | { type: 'UPDATE_JAR_BALANCE'; id: string; delta: number }
    | { type: 'DELETE_JAR'; id: string }
  ));

export function emptyLedger(currency: Currency = 'INR'): BudgetLedger {
  return { currency, monthlyIncome: 0, transactions: [], jars: [] };
}

// Keep the original v2 ledger in place, even when viewing a different currency.
export function ledgerFor(state: BudgetState, currency = state.selectedCurrency ?? state.currency) {
  return currency === state.currency ? state : state.alternate ?? emptyLedger(currency);
}

// Persist major units for v2 readers. All arithmetic below uses integer paise/cents.
export function minor(value: number) {
  return Math.round(value * 100);
}
export function parseAmount(value: string) {
  if (!/^(?:\d+|\d*\.\d{1,2})$/.test(value)) return null;
  const [whole, fraction = ''] = value.split('.');
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(cents) && cents <= 999_999_999_999 ? cents : null;
}
function positive(value: number) {
  return value > 0 && parseAmount(String(value)) !== null;
}

export function monthReport(ledger: BudgetLedger, month: string) {
  const start = parseLocalDateKey(month + '-01');
  const count = new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate();
  const days = Array.from({length: count}, (_, i) => ({ date: month + '-' + String(i+1).padStart(2,'0'), spent: 0 }));
  const rows = ledger.transactions.filter(t => t.date?.startsWith(month + '-'))
    .sort((a,b) => b.date.localeCompare(a.date));
  const totals = new Map<BudgetCategory, number>();
  let income = 0, spent = 0;
  for (const tx of rows) {
    const amount = minor(tx.amount);
    if (tx.type === 'income') { income += amount; continue; }
    spent += amount;
    const day = days[Number(tx.date.slice(8))-1];
    if (day) day.spent += amount;
    totals.set(tx.category, (totals.get(tx.category) ?? 0) + amount);
  }
  const cap = minor(ledger.monthlyCaps?.[month] ?? ledger.monthlyIncome);
  const slices = Array.from(totals, ([category, amount]) => ({
    category, amount, color: categories[category] ?? categories.Other,
  })).sort((a,b) => b.amount-a.amount);
  return { days, rows, cap, spent, income, net: income-spent, remaining: cap-spent, slices };
}

export function adjustSavings(saved: number, delta: number) {
  const result = minor(saved) + minor(delta);
  if (!positive(Math.abs(delta)) || result < 0 || !Number.isSafeInteger(result) ||
      result > 999_999_999_999) return null;
  return result / 100;
}

function updateLedger(cur: BudgetLedger, action: Exclude<MoneyAction, {type:'SET_BUDGET_CURRENCY'}>): BudgetLedger {
  switch (action.type) {
    case 'SET_MONTHLY_INCOME':
      return positive(action.amount) || action.amount === 0 ? {...cur, monthlyIncome:action.amount} : cur;
    case 'SET_MONTHLY_CAP':
      if (!/^\d{4}-(0[1-9]|1[012])$/.test(action.month) || !positive(action.amount)) return cur;
      return {...cur, monthlyCaps:{...cur.monthlyCaps, [action.month]:action.amount}};
    case 'ADD_TRANSACTION': {
      const {tx} = action;
      if (!positive(tx.amount) || !tx.title.trim() || cur.transactions.some(t => t.id===tx.id) ||
          getLocalDateKey(parseLocalDateKey(tx.date)) !== tx.date) return cur;
      return {...cur, transactions:[tx, ...cur.transactions]};
    }
    case 'DELETE_TRANSACTION':
      return {...cur, transactions:cur.transactions.filter(t => t.id !== action.id)};
    case 'ADD_JAR':
      if (!positive(action.jar.target) || !action.jar.name.trim() || action.jar.saved !== 0 ||
          cur.jars.some(j => j.id === action.jar.id)) return cur;
      return {...cur, jars:[...cur.jars, action.jar]};
    case 'UPDATE_JAR_BALANCE': {
      const jar = cur.jars.find(j => j.id === action.id);
      if (!jar) return cur;
      const saved = adjustSavings(jar.saved, action.delta);
      return saved === null ? cur : {...cur, jars:cur.jars.map(j => j === jar ? {...j,saved} : j)};
    }
    case 'DELETE_JAR':
      return {...cur, jars:cur.jars.filter(j => j.id !== action.id)};
  }
}

export function changeBudget(state: BudgetState, action: MoneyAction): BudgetState {
  if (action.type === 'SET_BUDGET_CURRENCY') return {...state, selectedCurrency:action.currency};
  const ledger = ledgerFor(state, action.currency);
  const next = updateLedger(ledger, action);
  if (next === ledger) return state;
  return ledger === state ? next : {...state, alternate:next};
}
