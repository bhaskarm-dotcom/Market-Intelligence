'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import WeeklySummary from './WeeklySummary';
import { Activity, ChartLine, RefreshCw, Users, Layers, LogOut } from 'lucide-react';

type Snapshot = { id:number; symbol:string; last_price:number|null; change_percent:number|null; fetched_at:string };
type Insight = { id:number; summary:string; created_at:string; caveats:string[] };

function fmt(v:number|null|undefined, digits=2) { return v == null ? '—' : v.toLocaleString('en-IN',{maximumFractionDigits:digits}); }
export default function Dashboard() {
  const [sessionReady,setSessionReady] = useState(false);
  const [session,setSession] = useState<any>(null);
  const [email,setEmail] = useState('');
  const [password,setPassword] = useState('');
  const [authError,setAuthError] = useState('');
  const [snapshots,setSnapshots] = useState<Snapshot[]>([]);
  const [insight,setInsight] = useState<Insight|null>(null);
  const [status,setStatus] = useState('Connecting');
  const [updated,setUpdated] = useState<string|null>(null);
  async function load() {
    setStatus('Refreshing');
    const { data: s, error: se } = await supabase.from('market_snapshots').select('id,symbol,last_price,change_percent,fetched_at').order('fetched_at',{ascending:false}).limit(60);
    if (se) { setStatus('Sign in / RLS setup required'); return; }
    setSnapshots(s || []);
    const { data: i } = await supabase.from('market_insights').select('id,summary,created_at,caveats').order('created_at',{ascending:false}).limit(1).maybeSingle();
    setInsight(i as Insight|null);
    setUpdated(new Date().toISOString());
    setStatus('Connected');
  }
  useEffect(()=>{ supabase.auth.getSession().then(({data})=>{setSession(data.session);setSessionReady(true);}); const {data:listener}=supabase.auth.onAuthStateChange((_event,next)=>{setSession(next);}); return ()=>listener.subscription.unsubscribe(); },[]);
  useEffect(()=>{ if(!session) return; load(); const t=setInterval(load,60000); return ()=>clearInterval(t); },[session]);
  const latest = new Map<string,Snapshot>();
  snapshots.forEach(x=>{ if(!latest.has(x.symbol)) latest.set(x.symbol,x); });
  const cards = [...latest.values()];
  if (!sessionReady) return <main className="mx-auto max-w-md p-8"><div className="panel p-6">Loading secure workspace…</div></main>;
  if (!session) return <main className="mx-auto max-w-md p-8 pt-20"><div className="panel p-7"><p className="text-sm muted">TEAM WORKSPACE / INDIA</p><h1 className="mt-2 text-2xl font-bold">Market Intelligence</h1><p className="mt-2 text-sm muted">Sign in to access your team's market dashboard.</p><form className="mt-6 space-y-3" onSubmit={async e=>{e.preventDefault();setAuthError('');const result=await supabase.auth.signInWithPassword({email,password});if(result.error)setAuthError(result.error.message);}}><input className="w-full rounded-lg border border-slate-700 bg-slate-900 p-3" type="email" required placeholder="Work email" value={email} onChange={e=>setEmail(e.target.value)}/><input className="w-full rounded-lg border border-slate-700 bg-slate-900 p-3" type="password" minLength={8} required placeholder="Password" value={password} onChange={e=>setPassword(e.target.value)}/><button className="w-full rounded-lg bg-blue-600 p-3 font-medium">Sign in</button></form>{authError&&<p className="mt-3 text-sm text-amber-300">{authError}</p>}<p className="mt-4 text-xs muted">Access is by invitation. Ask your team admin for an account.</p></div></main>;
  return <main className="mx-auto max-w-7xl p-5 md:p-8">
    <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
      <div><p className="text-sm muted">TEAM WORKSPACE / INDIA</p><h1 className="text-3xl font-bold tracking-tight">Market Intelligence</h1><p className="muted mt-1 text-sm">Nifty 50 · Bank Nifty · Sensex · FII/DII · Options</p></div>
      <div className="flex items-center gap-3"><span className="rounded-full border border-slate-700 px-3 py-2 text-xs muted">{status}</span><button onClick={load} className="rounded-lg bg-blue-600 px-3 py-2 text-sm"><RefreshCw className="mr-2 inline h-4 w-4"/>Refresh</button><a href="/options" className="rounded-lg border border-slate-700 px-3 py-2 text-sm">Option chain</a><button onClick={()=>supabase.auth.signOut()} className="rounded-lg border border-slate-700 px-3 py-2 text-sm"><LogOut className="mr-2 inline h-4 w-4"/>Sign out</button></div>
    </header>
    <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {[['NIFTY 50','NIFTY'],['BANK NIFTY','BANKNIFTY'],['SENSEX','SENSEX'],['INDIA VIX','INDIAVIX']].map(([name,sym])=>{const x=cards.find(v=>v.symbol.toUpperCase()===sym);return <div className="panel p-5" key={name}><p className="text-sm muted">{name}</p><p className="mt-3 text-3xl font-semibold">{x?fmt(x.last_price):'—'}</p><p className={`mt-2 text-sm ${(x?.change_percent??0)>=0?'text-emerald-400':'text-rose-400'}`}>{x?.change_percent==null?'Awaiting mapped quote':`${fmt(x.change_percent)}%`}</p></div>})}
    </section>
    <section className="grid gap-4 lg:grid-cols-3">
      <div className="panel p-5 lg:col-span-2"><div className="mb-4 flex items-center gap-2"><ChartLine className="h-5 w-5 text-blue-400"/><h2 className="font-semibold">Latest market snapshots</h2></div>
        <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="muted border-b border-slate-700"><tr><th className="py-3">Instrument</th><th>Last price</th><th>Change %</th><th>Fetched</th></tr></thead><tbody>{cards.map(x=><tr key={x.id} className="border-b border-slate-800"><td className="py-3">{x.symbol}</td><td>{fmt(x.last_price)}</td><td className={(x.change_percent??0)>=0?'text-emerald-400':'text-rose-400'}>{x.change_percent==null?'—':`${fmt(x.change_percent)}%`}</td><td className="muted">{new Date(x.fetched_at).toLocaleTimeString('en-IN')}</td></tr>)}</tbody></table>{cards.length===0&&<p className="py-8 text-center muted">No snapshots yet. Configure and run the market collector workflow.</p>}</div>
      </div>
      <div className="panel p-5"><div className="mb-4 flex items-center gap-2"><Activity className="h-5 w-5 text-violet-400"/><h2 className="font-semibold">Latest AI insight</h2></div>{insight?<><p className="leading-7">{insight.summary}</p><p className="mt-4 text-xs muted">{new Date(insight.created_at).toLocaleString('en-IN')}</p></>:<p className="muted text-sm">AI insights will appear after the OpenAI workflow is configured.</p>}</div>
    </section>
    <WeeklySummary />
    <section className="mt-4 grid gap-4 md:grid-cols-3">
      {[['FII / DII','participant_reports','Published report data'],['Options analytics','option_chain_snapshots','PCR · OI · strikes · expiry'],['Alerts & delivery','market_alerts','Market alerts and WhatsApp logs']].map(([title,table,desc])=><div className="panel p-5" key={title}><div className="mb-2 flex items-center gap-2"><Layers className="h-5 w-5 text-sky-400"/><h3 className="font-semibold">{title}</h3></div><p className="text-sm muted">{desc}</p><p className="mt-4 text-xs muted">Supabase source: {table}</p></div>)}
    </section>
    <footer className="mt-8 flex flex-wrap justify-between gap-2 text-xs muted"><span><Users className="mr-1 inline h-3 w-3"/>Team access is controlled by Supabase Auth + team membership RLS.</span><span>Last dashboard refresh: {updated?new Date(updated).toLocaleTimeString('en-IN'):'—'}</span></footer>
  </main>;
}
