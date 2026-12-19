'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

type Leg = { type: 'CE' | 'PE'; strike: number; close: number | null; pct: number | null };
type Day = { trade_date: string; expiry_date: string; atm_strike: number | null; nifty_pct: number | null; vix_pct: number | null; vix_close: number | null; crude_symbol: string | null; crude_pct: number | null; legs: Leg[] };
const pct = (v: number | null | undefined) => v == null ? '—' : `${v > 0 ? '+' : ''}${v.toLocaleString('en-IN', { maximumFractionDigits: 2 })}%`;
const tone = (v: number | null | undefined) => v == null ? '' : v >= 0 ? 'text-emerald-400' : 'text-rose-400';
const dayName = (d: string) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

export default function OptionsVsMacro() {
  const [days, setDays] = useState<Day[] | null>(null);
  useEffect(() => {
    (async () => {
      const { data: latest } = await supabase.from('weekly_option_macro').select('expiry_date').eq('underlying_symbol', 'NIFTY').order('trade_date', { ascending: false }).limit(1).maybeSingle();
      if (!latest) { setDays([]); return; }
      const { data } = await supabase.from('weekly_option_macro').select('trade_date,expiry_date,atm_strike,nifty_pct,vix_pct,vix_close,crude_symbol,crude_pct,legs').eq('underlying_symbol', 'NIFTY').eq('expiry_date', latest.expiry_date).order('trade_date');
      setDays((data as Day[]) || []);
    })();
  }, []);
  if (days === null) return null;
  if (!days.length) return <section className="panel mt-4 p-5"><h2 className="font-semibold">Last week: options vs VIX and crude</h2><p className="mt-2 text-sm muted">No data yet. Run the "08 - Weekly Options vs Macro Analysis" workflow.</p></section>;

  const cols = [...new Map(days.flatMap(d => d.legs).map(l => [`${l.type}${l.strike}`, l])).values()].sort((a, b) => a.type.localeCompare(b.type) || a.strike - b.strike);
  return <section className="panel mt-4 p-5">
    <h2 className="font-semibold">Last week: Nifty options vs VIX and crude</h2>
    <p className="mb-4 text-xs muted">Day-over-day % change. Options: {days[0].expiry_date} expiry, strikes around {days[0].atm_strike?.toLocaleString('en-IN')}. Crude: {days[0].crude_symbol}. Historical only. Premiums move with direction, time decay and volatility together, so this is not a buy/sell signal or advice.</p>
    <div className="overflow-x-auto"><table className="w-full text-right text-sm">
      <thead className="muted border-b border-slate-700"><tr><th className="py-2 text-left">Day</th><th>Nifty</th><th>VIX</th><th>Crude mini</th>{cols.map(c => <th key={c.type + c.strike} className={c.type === 'CE' ? 'text-rose-300' : 'text-emerald-300'}>{c.strike} {c.type === 'CE' ? 'Call' : 'Put'}</th>)}</tr></thead>
      <tbody>{days.map(d => <tr key={d.trade_date} className="border-b border-slate-800">
        <td className="py-2 text-left">{dayName(d.trade_date)}</td>
        <td className={tone(d.nifty_pct)}>{pct(d.nifty_pct)}</td><td className={tone(d.vix_pct)}>{pct(d.vix_pct)}</td><td className={tone(d.crude_pct)}>{pct(d.crude_pct)}</td>
        {cols.map(c => { const l = d.legs.find(x => x.type === c.type && x.strike === c.strike); return <td key={c.type + c.strike} className={tone(l?.pct)} title={l?.close != null ? `Close ${l.close}` : undefined}>{pct(l?.pct)}</td>; })}
      </tr>)}</tbody>
    </table></div>
  </section>;
}
