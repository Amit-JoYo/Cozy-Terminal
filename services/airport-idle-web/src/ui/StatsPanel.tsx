import { Badge } from '@fluentui/react-components';
import { STATION_NAME, Station } from '../sim/config';
import { fmt, fmtShort, mmss } from '../sim/util';
import { ACHIEVEMENTS } from '../state/achievements';
import { useStore } from './hooks';

export function StatsPanel() {
  const store = useStore(), s = store.save, ap = store.world.ap, w = store.world;
  const best = ap.reports.reduce<typeof ap.reports[number] | null>((m, r) => !m || r.coins > m.coins ? r : m, null);
  const total = Object.values(ap.byStation).reduce((a, b) => a + b, 0) || 1;
  return (
    <div className="panelbody">
      <div className="kpis">
        <div><small>Total passengers</small><b>{fmtShort(s.lifePax)}</b></div>
        <div><small>Lifetime coins</small><b>{fmtShort(s.lifeCoins)}</b></div>
        <div><small>Best day here</small><b>{best ? 'Day ' + best.day : '-'}</b></div>
      </div>
      <h5>Where the money comes from ({store.def.name})</h5>
      {(Object.keys(STATION_NAME) as Station[]).map(k => (
        <div key={k} className="bar"><span>{STATION_NAME[k]}</span><div className="track"><i style={{ width: `${Math.max(2, ap.byStation[k] / total * 100)}%` }} /></div><b>{fmtShort(ap.byStation[k])}</b></div>
      ))}
      <h5>Daily reports</h5>
      <table className="rep"><thead><tr><th>Day</th><th>Pax</th><th>Coins</th><th>Avg wait</th><th>Missed</th></tr></thead><tbody>
        <tr><td>{ap.day} <Badge size="small" appearance="tint">live</Badge></td><td>{ap.today.pax}</td><td>{fmt(ap.today.coins)}</td><td>{ap.today.pax ? mmss(ap.today.wait / ap.today.pax) : '-'}</td><td>{ap.today.missed}</td></tr>
        {ap.reports.map(r => <tr key={r.day}><td>{r.day}</td><td>{r.pax}</td><td>{fmt(r.coins)}</td><td>{mmss(r.wait)}</td><td>{r.missed}</td></tr>)}
      </tbody></table>
      <h5>Achievements ({s.achievements.length}/{ACHIEVEMENTS.length})</h5>
      <div className="ach">
        {ACHIEVEMENTS.map(a => { const got = s.achievements.includes(a.id); return (
          <div key={a.id} className={`achv ${got ? 'got' : ''}`}><b>{a.name}</b><small>{a.desc}</small><small className="gain">{got ? 'Done' : `Reward ${fmtShort(a.reward)} coins`}</small></div>); })}
      </div>
      <small className="muted">Day {ap.day} · {Math.round(w.ap.dayT)}s into the day</small>
    </div>
  );
}
