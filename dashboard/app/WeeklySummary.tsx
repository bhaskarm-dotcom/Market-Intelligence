'use client';
import { useEffect, useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { supabase } from '@/lib/supabase';

type C = { symbol: string; trade_date: string; open_price: number | null; high_price: number | null; low_price: number | null; close_price: number | null };
const NAMES: [string, string][] = [['NIFTY', 'Nifty 50'], ['BANKNIFTY', 'Bank Nifty'], ['SENSEX', 'Sensex'], ['INDIAVIX', 'India VIX']];
const fmt = (v: number | null | undefined, d = 2) => v == null ? '—' : v.toLocaleString('en-IN', { maximumFractionDigits: d });
const tone = (v: number | null) => v == null ? '' : v >= 0 ? 'text-emerald-400' : 'text-rose-400';
// Monday of the week containing a YYYY-MM-DD date (calendar maths in UTC, no timezone drift).
const monday = (d: string) => { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7)); return t.toISOString().slice(0, 10); };
const label = (d: string) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });

export default function WeeklySummary() {
  const [rows, setRows] = useState<C[] | null>(null);
  useEffect(() => {
    const from = new Date(Date.now() - 35 * 86400e3).toISOString().slice(0, 10);
    supabase.from('index_daily_candles').select('symbol,trade_date,open_price,high_price,low_price,close_price').gte('trade_date', from).order('trade_date').then(({ data }) => setRows((data as C[]) || []));
  }, []);
  if (rows === null) return null;
  if (!rows.length) return <section className="panel mt-4 p-5"><div className="mb-2 flex items-center gap-2"><CalendarDays className="h-5 w-5 text-amber-400" /><h2 className="font-semibold">Last week</h2></div><p className="text-sm muted">No daily candle history yet. Run the "07 - Index Daily Candles" workflow.</p></section>;

  const weeks = [...new Set(rows.map(r => monday(r.trade_date)))].sort();
  const wk = weeks[weeks.length - 1], prevWk = weeks[weeks.length - 2];
  const of = (sym: string, w: string | undefined) => rows.filter(r => r.symbol === sym && monday(r.trade_date) === w);
  const dates = [...new Set(of('NIFTY', wk).map(r => r.trade_date))];
  const last = dates[dates.length - 1];

  return <section className="panel mt-4 p-5">
    <div className="mb-1 flex items-center gap-2"><CalendarDays className="h-5 w-5 text-amber-400" /><h2 className="font-semibold">Last week: {label(wk)} – {label(last || wk)}</h2></div>
    <p className="mb-4 text-xs muted">Calculated from daily candles (Upstox). Change is vs the previous week's close. Historical summary only, not a forecast.</p>
    <div className="overflow-x-auto"><table className="w-full text-right text-sm">
      <thead className="muted border-b border-slate-700"><tr><th className="py-2 text-left">Index</th><th>Open</th><th>High</th><th>Low</th><th>Close</th><th>Week %</th><th>Range %</th>{dates.map(d => <th key={d}>{new Date(d + 'T00:00:00Z').toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'UTC' })}</th>)}</tr></thead>
      <tbody>{NAMES.map(([sym, name]) => {
        const c = of(sym, wk); if (!c.length) return null;
        const hi = Math.max(...c.map(x => x.high_price ?? -Infinity)), lo = Math.min(...c.map(x => x.low_price ?? Infinity));
        const close = c[c.length - 1].close_price, open = c[0].open_price;
        const p = of(sym, prevWk); const prevClose = p.length ? p[p.length - 1].close_price : null;
        const pct = close != null && prevClose ? (close - prevClose) / prevClose * 100 : null;
        const day = (i: number) => { const prev = i > 0 ? c[i - 1].close_price : prevClose, cl = c[i].close_price; return cl != null && prev ? (cl - prev) / prev * 100 : null; };
        return <tr key={sym} className="border-b border-slate-800">
          <td className="py-2 text-left font-medium">{name}</td><td>{fmt(open)}</td><td>{fmt(hi)}</td><td>{fmt(lo)}</td><td>{fmt(close)}</td>
          <td className={tone(pct)}>{pct == null ? '—' : `${pct >= 0 ? '+' : ''}${fmt(pct)}%`}</td>
          <td className="muted">{fmt((hi - lo) / lo * 100)}%</td>
          {dates.map(d => { const i = c.findIndex(x => x.trade_date === d); const v = i >= 0 ? day(i) : null; return <td key={d} className={tone(v)}>{v == null ? '—' : `${v >= 0 ? '+' : ''}${fmt(v)}%`}</td>; })}
        </tr>; })}</tbody>
    </table></div>
  </section>;
}
