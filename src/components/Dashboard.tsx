import { useMemo, useRef, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, ChevronDown, ChevronUp, Pencil, Trash2, X, BarChart3 } from 'lucide-react';
import {
  ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Legend,
  BarChart, Bar, XAxis, YAxis, CartesianGrid
} from 'recharts';
import type { Expense, Timeframe } from '../types';

type GroupMode = 'Date' | 'Month' | 'Year';
const money = (n:number) => n.toLocaleString('en-IN',{style:'currency',currency:'INR',minimumFractionDigits:2,maximumFractionDigits:2});
const pad = (n:number) => String(n).padStart(2,'0');
const dateKey = (d:Date) => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const parseDate = (s:string) => new Date(`${s}T12:00:00`);
const monthKey = (d:Date) => `${d.getFullYear()}-${pad(d.getMonth()+1)}`;
const monthLabel = (s:string) => { const [y,m]=s.split('-').map(Number); return new Date(y,m-1,1).toLocaleDateString('en-IN',{month:'long',year:'numeric'}); };
const dateLabel = (s:string) => parseDate(s).toLocaleDateString('en-IN',{weekday:'long',day:'2-digit',month:'long',year:'numeric'});
const CHART_COLORS = ['#34d399','#60a5fa','#a78bfa','#fbbf24','#fb7185','#22d3ee','#c084fc','#a3e635','#f97316','#94a3b8'];
const shortMoney = (n:number) => `₹${Number(n||0).toLocaleString('en-IN',{maximumFractionDigits:0})}`;

export default function Dashboard({ expenses, timeframe, setTimeframe, onAdd, onEdit, onDelete }: {
  expenses:Expense[]; timeframe:Timeframe; setTimeframe:(v:Timeframe)=>void; onAdd:()=>void; onEdit:(expense:Expense)=>void; onDelete:(expense:Expense)=>void;
}) {
  const today = new Date();
  const [selectedDate,setSelectedDate] = useState(dateKey(today));
  const [selectedMonth,setSelectedMonth] = useState(monthKey(today));
  const [selectedYear,setSelectedYear] = useState(today.getFullYear());
  const [allGroupMode,setAllGroupMode] = useState<GroupMode>('Date');
  const [expanded,setExpanded] = useState<string|null>(null);
  const [actionId,setActionId] = useState<string|null>(null);
  const [deleteTarget,setDeleteTarget] = useState<Expense|null>(null);
  const [collapsedGroups,setCollapsedGroups] = useState<Set<string>>(new Set());
  const [showAllGroups,setShowAllGroups] = useState<Set<string>>(new Set());
  const [transactionsMinimized,setTransactionsMinimized] = useState(false);
  const longPressTimer = useRef<ReturnType<typeof setTimeout>|null>(null);
  const longPressed = useRef(false);

  const sorted = useMemo(()=>[...expenses].sort((a,b)=>b.Date.localeCompare(a.Date) || b.id.localeCompare(a.id)),[expenses]);
  const scoped = useMemo(()=>{
    if(timeframe==='Daily') return sorted.filter(e=>e.Date===selectedDate);
    if(timeframe==='Monthly') return sorted.filter(e=>e.Date.startsWith(selectedMonth));
    if(timeframe==='Yearly') return sorted.filter(e=>parseDate(e.Date).getFullYear()===selectedYear);
    return sorted;
  },[sorted,timeframe,selectedDate,selectedMonth,selectedYear]);
  const total = scoped.reduce((sum,e)=>sum+Number(e.Expense||0),0);
  const categoryData = useMemo(()=>{
    const map=new Map<string,number>();
    scoped.forEach(e=>{const k=e.Category?.trim()||'Uncategorised';map.set(k,(map.get(k)||0)+Number(e.Expense||0));});
    return [...map.entries()].map(([name,amount])=>({name,amount})).sort((a,b)=>b.amount-a.amount);
  },[scoped]);
  const personData = useMemo(()=>{
    const map=new Map<string,number>();
    scoped.forEach(e=>{const k=e['For/With']?.trim()||'Unspecified';map.set(k,(map.get(k)||0)+Number(e.Expense||0));});
    return [...map.entries()].map(([name,amount])=>({name,amount})).sort((a,b)=>b.amount-a.amount);
  },[scoped]);

  const groups = useMemo(()=>{
    const mode:GroupMode = timeframe==='Daily' ? 'Date' : timeframe==='Monthly' ? 'Date' : timeframe==='Yearly' ? 'Month' : allGroupMode;
    const map = new Map<string,Expense[]>();
    scoped.forEach(e=>{
      const d=parseDate(e.Date);
      const key=mode==='Year' ? String(d.getFullYear()) : mode==='Month' ? monthKey(d) : e.Date;
      if(!map.has(key))map.set(key,[]);
      map.get(key)!.push(e);
    });
    return [...map.entries()].sort((a,b)=>b[0].localeCompare(a[0]));
  },[scoped,timeframe,allGroupMode]);

  function shiftPeriod(direction:number){
    if(timeframe==='Daily'){const d=parseDate(selectedDate);d.setDate(d.getDate()+direction);setSelectedDate(dateKey(d));}
    else if(timeframe==='Monthly'){const [y,m]=selectedMonth.split('-').map(Number);const d=new Date(y,m-1+direction,1);setSelectedMonth(monthKey(d));}
    else if(timeframe==='Yearly')setSelectedYear(y=>y+direction);
  }
  function startPress(id:string){
    longPressed.current=false;
    if(longPressTimer.current)clearTimeout(longPressTimer.current);
    longPressTimer.current=setTimeout(()=>{longPressed.current=true;setActionId(id);setExpanded(id);},520);
  }
  function endPress(){if(longPressTimer.current){clearTimeout(longPressTimer.current);longPressTimer.current=null;}}
  function activateRow(id:string){if(longPressed.current){longPressed.current=false;return;}setExpanded(v=>v===id?null:id);setActionId(null);}
  function editExpense(e:Expense){setActionId(null);setExpanded(null);onEdit(e);}

  const emptyLabel = timeframe==='Daily' ? 'No expenses on this date' : timeframe==='Monthly' ? 'No expenses in this month' : timeframe==='Yearly' ? 'No expenses in this year' : 'No expenses yet';
  return <div className="spend-screen">
    <div className="spend-heading"><div><p className="spend-eyebrow">YOUR MONEY, IN ONE PLACE</p><h1>Day to Day Expenses</h1></div><div className="spend-heading-total"><span>Total Expenses</span><strong>{money(total)}</strong></div></div>

    <nav className="period-tabs" aria-label="Expense period">
      {(['Daily','Monthly','Yearly','Everything'] as Timeframe[]).map(tab=><button key={tab} className={timeframe===tab?'active':''} onClick={()=>{setTimeframe(tab);setExpanded(null);setActionId(null);}}>{tab==='Everything'?'All':tab}</button>)}
    </nav>

    <section className="period-toolbar">
      {timeframe==='Daily'&&<>
        <button className="period-arrow" onClick={()=>shiftPeriod(-1)} aria-label="Previous day"><ChevronLeft/></button>
        <label className="period-main"><span className="period-day-number">{pad(parseDate(selectedDate).getDate())}</span><span className="period-description"><strong>{parseDate(selectedDate).toLocaleDateString('en-IN',{month:'long',year:'numeric'})}</strong><small>{parseDate(selectedDate).toLocaleDateString('en-IN',{weekday:'long'})}</small></span><input aria-label="Choose date" type="date" value={selectedDate} onChange={e=>setSelectedDate(e.target.value)}/></label>
        <button className="period-arrow" onClick={()=>shiftPeriod(1)} aria-label="Next day"><ChevronRight/></button>
      </>}
      {timeframe==='Monthly'&&<>
        <button className="period-arrow" onClick={()=>shiftPeriod(-1)} aria-label="Previous month"><ChevronLeft/></button>
        <label className="period-select-label"><CalendarDays size={18}/><strong>{monthLabel(selectedMonth)}</strong><input aria-label="Choose month" type="month" value={selectedMonth} onChange={e=>setSelectedMonth(e.target.value)}/></label>
        <button className="period-arrow" onClick={()=>shiftPeriod(1)} aria-label="Next month"><ChevronRight/></button>
      </>}
      {timeframe==='Yearly'&&<>
        <button className="period-arrow" onClick={()=>shiftPeriod(-1)} aria-label="Previous year"><ChevronLeft/></button>
        <label className="period-select-label"><CalendarDays size={18}/><strong>{selectedYear}</strong><select aria-label="Choose year" value={selectedYear} onChange={e=>setSelectedYear(Number(e.target.value))}>{Array.from(new Set([today.getFullYear(),...expenses.map(e=>parseDate(e.Date).getFullYear()),selectedYear])).sort((a,b)=>b-a).map(y=><option key={y} value={y}>{y}</option>)}</select></label>
        <button className="period-arrow" onClick={()=>shiftPeriod(1)} aria-label="Next year"><ChevronRight/></button>
      </>}
      {timeframe==='Everything'&&<>
        <div className="all-period-title"><strong>All transactions</strong><small>{expenses.length} entries across your vault</small></div>
        <div className="group-switch" aria-label="Group all transactions by">{(['Date','Month','Year'] as GroupMode[]).map(mode=><button key={mode} onClick={()=>setAllGroupMode(mode)} className={allGroupMode===mode?'selected':''}>{mode}</button>)}</div>
      </>}
    </section>

    <section className="spend-summary"><div><span>{timeframe==='Daily'?'Daily':timeframe==='Monthly'?'Monthly':timeframe==='Yearly'?'Yearly':'All-time'} expenses</span><strong>{money(total)}</strong></div><div className="summary-count"><span>Transactions</span><strong>{scoped.length}</strong></div></section>

    {scoped.length>10&&<div className="transactions-section-heading"><div><h2>Transactions</h2><span>{scoped.length} entries</span></div><button onClick={()=>setTransactionsMinimized(v=>!v)}>{transactionsMinimized?'Show transactions':'Minimize list'}{transactionsMinimized?<ChevronDown size={16}/>:<ChevronUp size={16}/>}</button></div>}
    {transactionsMinimized&&scoped.length>10?<div className="transactions-minimized-note">Transaction list minimized. Your spending charts are still available below.</div>:groups.length===0 ? <div className="empty-spend"><div className="empty-icon">₹</div><strong>{emptyLabel}</strong><span>Tap + to add a new transaction.</span><button onClick={onAdd}>Add expense</button></div> : <div className="transaction-groups">
      {groups.map(([key,items])=>{
        const groupTotal=items.reduce((sum,e)=>sum+Number(e.Expense||0),0);
        const heading=key.length===10?dateLabel(key):key.length===7?monthLabel(key):key;
        return <section className="transaction-day" key={key}>
          <header className="transaction-day-header">
            <button className="transaction-group-toggle" onClick={()=>setCollapsedGroups(prev=>{const next=new Set(prev);next.has(key)?next.delete(key):next.add(key);return next;})} aria-expanded={!collapsedGroups.has(key)}>
              <span className="transaction-group-title"><strong>{heading}</strong><small>{items.length} transaction{items.length===1?'':'s'}{items.length>10?' · first 10 shown':''}</small></span>
              {collapsedGroups.has(key)?<ChevronDown size={18}/>:<ChevronUp size={18}/>}
            </button>
            <strong>{money(groupTotal)}</strong>
          </header>
          {!collapsedGroups.has(key)&&<div className="transaction-list">{(items.length>10&&!showAllGroups.has(key)?items.slice(0,10):items).map(e=>{
            const isExpanded=expanded===e.id;
            const menuOpen=actionId===e.id;
            return <article key={e.id} className={`transaction-item ${isExpanded?'expanded':''}`}>
              <button className="transaction-row" onPointerDown={()=>startPress(e.id)} onPointerUp={endPress} onPointerLeave={endPress} onPointerCancel={endPress} onContextMenu={ev=>{ev.preventDefault();setActionId(e.id);setExpanded(e.id);}} onClick={()=>activateRow(e.id)} aria-expanded={isExpanded}>
                <span className="transaction-category-mark">{(e.Category||'O').slice(0,1).toUpperCase()}</span>
                <span className="transaction-copy"><strong>{e.Category||'Other'}</strong><small>{e['For/With']||'—'}</small></span>
                <span className="transaction-amount">{money(e.Expense)}</span>
                <ChevronDown className={`transaction-chevron ${isExpanded?'rotated':''}`} size={17}/>
              </button>
              {isExpanded&&<div className="transaction-details"><div><span>Description</span><p>{e.Description?.trim()||'No description added'}</p></div><div><span>For / With</span><p>{e['For/With']||'—'}</p></div><div><span>Date</span><p>{dateLabel(e.Date)}</p></div></div>}
              {menuOpen&&<div className="transaction-actions"><span>Transaction options</span><button onClick={()=>editExpense(e)}><Pencil size={16}/> Edit</button><button className="delete-action" onClick={()=>{setDeleteTarget(e);setActionId(null);}}><Trash2 size={16}/> Delete</button><button className="close-actions" onClick={()=>setActionId(null)} aria-label="Close actions"><X size={16}/></button></div>}
            </article>;
          })}</div>}
          {!collapsedGroups.has(key)&&items.length>10&&<div className="transaction-more-row"><button onClick={()=>setShowAllGroups(prev=>{const next=new Set(prev);next.has(key)?next.delete(key):next.add(key);return next;})}>{showAllGroups.has(key)?'Show fewer transactions':`Show all ${items.length} transactions`}</button></div>}
        </section>;
      })}
    </div>}

    <p className="longpress-hint">Tap a transaction to view its details · Long-press for edit or delete</p>

    <section className="spend-analytics" aria-label="Spending analytics">
      <div className="analytics-heading"><div><BarChart3 size={19}/><div><h2>Spending insights</h2><p>{timeframe==='Daily'?'For this day':timeframe==='Monthly'?'For this month':timeframe==='Yearly'?'For this year':'Across all transactions'}</p></div></div><strong>{money(total)}</strong></div>
      {scoped.length===0?<p className="analytics-empty">Charts will appear here when you add transactions for this period.</p>:<div className="analytics-grid">
        <section className="analytics-card"><div className="analytics-card-heading"><h3>Spend by category</h3><span>{categoryData.length} categories</span></div>
          <div className="analytics-chart pie-chart-wrap"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={categoryData} dataKey="amount" nameKey="name" cx="50%" cy="48%" innerRadius="48%" outerRadius="78%" paddingAngle={2}>{categoryData.map((entry,index)=><Cell key={entry.name} fill={CHART_COLORS[index%CHART_COLORS.length]}/>)}</Pie><Tooltip formatter={(value)=>money(Number(value))}/><Legend verticalAlign="bottom" height={42} wrapperStyle={{fontSize:11}}/></PieChart></ResponsiveContainer></div>
          <div className="analytics-breakdown">{categoryData.slice(0,8).map((item,index)=><div key={item.name}><span><i style={{background:CHART_COLORS[index%CHART_COLORS.length]}}/>{item.name}</span><strong>{money(item.amount)}</strong></div>)}</div>
        </section>
        <section className="analytics-card"><div className="analytics-card-heading"><h3>Spend by For / With</h3><span>{personData.length} groups</span></div>
          <div className="analytics-chart people-chart-wrap"><ResponsiveContainer width="100%" height="100%"><BarChart data={personData.slice(0,10)} layout="vertical" margin={{top:5,right:12,left:8,bottom:5}}><CartesianGrid strokeDasharray="3 3" stroke="#33413d" horizontal={false}/><XAxis type="number" tickFormatter={shortMoney} tick={{fill:'#91a49b',fontSize:10}} axisLine={false} tickLine={false}/><YAxis type="category" dataKey="name" width={88} tick={{fill:'#cbd5d1',fontSize:10}} axisLine={false} tickLine={false}/><Tooltip formatter={(value)=>money(Number(value))}/><Bar dataKey="amount" name="Expense" fill="#34d399" radius={[0,5,5,0]}/></BarChart></ResponsiveContainer></div>
          <div className="analytics-breakdown">{personData.slice(0,8).map((item,index)=><div key={item.name}><span><i style={{background:CHART_COLORS[index%CHART_COLORS.length]}}/>{item.name}</span><strong>{money(item.amount)}</strong></div>)}</div>
        </section>
      </div>}
    </section>

    {deleteTarget&&<div className="confirm-overlay" role="presentation" onClick={()=>setDeleteTarget(null)}><section className="confirm-card" role="dialog" aria-modal="true" aria-labelledby="delete-title" onClick={e=>e.stopPropagation()}><div className="confirm-icon"><Trash2/></div><h2 id="delete-title">Delete this transaction?</h2><p>{deleteTarget.Category} · {money(deleteTarget.Expense)}</p><p className="confirm-description">This will permanently remove the transaction from your expense data on this device.</p><div className="confirm-buttons"><button onClick={()=>setDeleteTarget(null)}>Cancel</button><button className="confirm-delete" onClick={()=>{onDelete(deleteTarget);setExpanded(null);setDeleteTarget(null);}}>Delete transaction</button></div></section></div>}
  </div>;
}
