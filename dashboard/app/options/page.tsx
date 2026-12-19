'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import OptionsVsMacro from './OptionsVsMacro';
import { ArrowLeft, RefreshCw } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer } from 'recharts';

type Row = {
  strike_price: number; expiry_date: string; fetched_at: string; underlying_spot: number | null; pcr: number | null; max_pain: number | null;
  call_ltp: number | null; call_oi: number | null; call_prev_oi: number | null; call_iv: number | null;
  put_ltp: number | null; put_oi: number | null; put_prev_oi: number | null; put_iv: number | null;
};
const SYMBOLS = ['NIFTY', 'BANKNIFTY', 'SENSEX'];
const fmt = (v: number | null | undefined, d = 2) => v == null ? '—' : v.toLocaleString('en-IN', { maximumFractionDigits: d });
const chg = (a: number | null, b: number | null) => a == null || b == null ? null : a - b;
const tone = (v: number | null) => v == null || v === 0 ? '' : v > 0 ? 'text-emerald-400' : 'text-rose-400';

export default function Options() {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<any>(null);
  const [symbol, setSymbol] = useState('NIFTY');
  const [rows, setRows] = useState<Row[]>([]);
  const [all, setAll] = useState(false);
  const [msg, setMsg] = useState('Loading…');

  async function load(sym = symbol) {
    setMsg('Loading…');
    const cols = 'strike_price,expiry_date,fetched_at,underlying_spot,pcr,max_pain,call_ltp,call_oi,call_prev_oi,call_iv,put_ltp,put_oi,put_prev_oi,put_iv';
    const { data: latest, error } = await supabase.from('option_chain_snapshots').select('fetched_at').eq('underlying_symbol', sym).order('fetched_at', { ascending: false }).limit(1).maybeSingle();
    if (error) { setRows([]); setMsg('Sign in / RLS setup required'); return; }
    if (!latest) { setRows([]); setMsg(`No ${sym} option-chain data yet.`); return; }
    const { data } = await supabase.from('option_chain_snapshots').select(cols).eq('underlying_symbol', sym).eq('fetched_at', latest.fetched_at).order('strike_price');
    setRows((data as Row[]) || []);
    setMsg('');
  }
  useEffect(() => { supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); }); const { data: l } = supabase.auth.onAuthStateChange((_e, s) => setSession(s)); return () => l.subscription.unsubscribe(); }, []);
  useEffect(() => { if (!session) return; load(symbol); const t = setInterval(() => load(symbol), 60000); return () => clearInterval(t); }, [session, symbol]);

  if (!ready) return <main className="mx-auto max-w-md p-8"><div className="panel p-6">Loading…</div></main>;
  if (!session) return <main className="mx-auto max-w-md p-8 pt-20"><div className="panel p-6">Please <Link className="text-blue-400 underline" href="/">sign in</Link> first.</div></main>;

  const first = rows[0];
  const spot = first?.underlying_spot ?? null;
  const atm = spot == null ? null : rows.reduce((p, q) => Math.abs(q.strike_price - spot) < Math.abs(p.strike_price - spot) ? q : p, rows[0]);
  const i = atm ? rows.indexOf(atm) : 0;
  const view = all ? rows : rows.slice(Math.max(0, i - 12), i + 13);
  const maxOi = Math.max(1, ...view.map(r => Math.max(r.call_oi || 0, r.put_oi || 0)));
  const top = (oi: 'call_oi' | 'put_oi', prev: 'call_prev_oi' | 'put_prev_oi') =>
    [...rows].filter(r => r[oi] != null).sort((a, b) => (b[oi] || 0) - (a[oi] || 0)).slice(0, 3).map(r => ({ strike: r.strike_price, oi: r[oi], change: chg(r[oi], r[prev]) }));
  const ageMin = first ? Math.round((Date.now() - new Date(first.fetched_at).getTime()) / 60000) : null;

  return <main className="mx-auto max-w-7xl p-5 md:p-8">
    <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <div><Link href="/" className="muted text-sm"><ArrowLeft className="mr-1 inline h-4 w-4" />Dashboard</Link><h1 className="mt-1 text-3xl font-bold tracking-tight">Option chain</h1></div>
      <div className="flex items-center gap-2">
        {SYMBOLS.map(s => <button key={s} onClick={() => setSymbol(s)} className={`rounded-lg px-3 py-2 text-sm ${s === symbol ? 'bg-blue-600' : 'border border-slate-700'}`}>{s}</button>)}
        <button onClick={() => load()} className="rounded-lg border border-slate-700 px-3 py-2 text-sm"><RefreshCw className="inline h-4 w-4" /></button>
      </div>
    </header>
    {msg && <div className="panel p-6 muted">{msg}</div>}
    {first && <>
      <section className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {[['Spot', fmt(spot)], ['Expiry', first.expiry_date], ['PCR (OI)', fmt(first.pcr, 4)], ['Max pain', fmt(first.max_pain, 0)], ['Snapshot', `${new Date(first.fetched_at).toLocaleString('en-IN')}${ageMin != null && ageMin > 15 ? ` · ${ageMin >= 60 ? Math.round(ageMin / 60) + ' h' : ageMin + ' min'} old` : ''}`]].map(([k, v]) =>
          <div className="panel p-4" key={k}><p className="text-xs muted">{k}</p><p className={`mt-2 ${k === 'Snapshot' ? 'text-sm' : 'text-2xl font-semibold'}`}>{v}</p></div>)}
      </section>
      <section className="panel mb-4 p-5">
        <h2 className="mb-1 font-semibold">Key levels</h2>
        <p className="mb-4 text-xs muted">Where open interest is concentrated in the latest snapshot. Informational only, not a prediction, trade signal or advice.</p>
        <div className="grid gap-4 md:grid-cols-3">
          {([['Highest call OI (often read as resistance)', top('call_oi', 'call_prev_oi'), 'text-rose-400'], ['Highest put OI (often read as support)', top('put_oi', 'put_prev_oi'), 'text-emerald-400']] as const).map(([title, list, c]) =>
            <div key={title}><p className="mb-2 text-xs muted">{title}</p>
              {list.map(l => <p key={l.strike} className="flex justify-between border-b border-slate-800 py-1 text-sm"><span className={`font-semibold ${c}`}>{fmt(l.strike, 0)}</span><span>{fmt(l.oi, 0)} <span className={`text-xs ${tone(l.change)}`}>({l.change == null ? '—' : (l.change > 0 ? '+' : '') + fmt(l.change, 0)})</span></span></p>)}
            </div>)}
          <div><p className="mb-2 text-xs muted">Summary</p>
            <p className="flex justify-between border-b border-slate-800 py-1 text-sm"><span>Max pain</span><span className="font-semibold">{fmt(first.max_pain, 0)}</span></p>
            <p className="flex justify-between border-b border-slate-800 py-1 text-sm"><span>PCR (OI)</span><span className="font-semibold">{fmt(first.pcr, 2)}</span></p>
            <p className="flex justify-between border-b border-slate-800 py-1 text-sm"><span>Spot vs max pain</span><span className="font-semibold">{spot != null && first.max_pain != null ? (spot - first.max_pain > 0 ? '+' : '') + fmt(spot - first.max_pain, 0) : '—'}</span></p>
            <p className="mt-2 text-xs muted">Figures in brackets: OI change vs previous day.</p></div>
        </div>
      </section>
      <section className="panel mb-4 p-5">
        <h2 className="mb-3 font-semibold">Open interest by strike</h2>
        <div className="h-64"><ResponsiveContainer width="100%" height="100%"><BarChart data={view.map(r => ({ strike: r.strike_price, Calls: r.call_oi, Puts: r.put_oi }))}>
          <XAxis dataKey="strike" tick={{ fill: '#94a3b8', fontSize: 11 }} /><YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} tickFormatter={v => (v / 1e5).toFixed(0) + 'L'} width={44} />
          <Tooltip contentStyle={{ background: '#111827', border: '1px solid #263244' }} formatter={(v: number) => v.toLocaleString('en-IN')} /><Legend />
          <Bar dataKey="Calls" fill="#fb7185" /><Bar dataKey="Puts" fill="#34d399" /></BarChart></ResponsiveContainer></div>
      </section>
      <section className="panel p-5">
        <div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">Strikes {all ? '(all)' : '(nearest 25 to spot)'}</h2><button className="text-sm text-blue-400" onClick={() => setAll(!all)}>{all ? 'Show nearest only' : 'Show all'}</button></div>
        <div className="overflow-x-auto"><table className="w-full text-right text-sm">
          <thead className="muted border-b border-slate-700"><tr><th className="py-2">Call OI</th><th>OI chg</th><th>IV</th><th>LTP</th><th className="bg-slate-800/60 text-center">Strike</th><th>LTP</th><th>IV</th><th>OI chg</th><th>Put OI</th></tr></thead>
          <tbody>{view.map(r => { const cc = chg(r.call_oi, r.call_prev_oi), pc = chg(r.put_oi, r.put_prev_oi); return <tr key={r.strike_price} className={`border-b border-slate-800 ${r === atm ? 'bg-blue-950/40' : ''}`}>
            <td className="py-2"><span className="inline-block rounded bg-rose-500/20 px-1" style={{ width: `${Math.max(2, (r.call_oi || 0) / maxOi * 100)}%`, minWidth: 48 }}>{fmt(r.call_oi, 0)}</span></td>
            <td className={tone(cc)}>{fmt(cc, 0)}</td><td>{fmt(r.call_iv)}</td><td>{fmt(r.call_ltp)}</td>
            <td className="bg-slate-800/60 text-center font-semibold">{fmt(r.strike_price, 0)}</td>
            <td>{fmt(r.put_ltp)}</td><td>{fmt(r.put_iv)}</td><td className={tone(pc)}>{fmt(pc, 0)}</td>
            <td><span className="inline-block rounded bg-emerald-500/20 px-1" style={{ width: `${Math.max(2, (r.put_oi || 0) / maxOi * 100)}%`, minWidth: 48 }}>{fmt(r.put_oi, 0)}</span></td></tr>; })}</tbody>
        </table></div>
        <p className="mt-3 text-xs muted">Source: Upstox option chain via n8n. PCR = total put OI ÷ total call OI. OI chg = OI − previous-day OI. Informational only, not trading advice.</p>
      </section>
    </>}
    <OptionsVsMacro />
  </main>;
}
