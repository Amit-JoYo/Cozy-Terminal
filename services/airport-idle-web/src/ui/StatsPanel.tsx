import { Badge } from '@fluentui/react-components';
import { STATION_NAME, Station } from '../sim/config';
import { fmt, fmtShort, mmss } from '../sim/util';
import { ACHIEVEMENTS } from '../state/achievements';
import { t } from '../i18n';
import { useStore } from './hooks';

export function StatsPanel() {
  const store = useStore(), s = store.save, ap = store.world.ap, w = store.world;
  const best = ap.reports.reduce<typeof ap.reports[number] | null>((m, r) => !m || r.coins > m.coins ? r : m, null);
  const total = Object.values(ap.byStation).reduce((a, b) => a + b, 0) || 1;
  return (
    <div className="panelbody">
      <div className="kpis">
        <div><small>{t('Total passengers')}</small><b>{fmtShort(s.lifePax)}</b></div>
        <div><small>{t('Lifetime coins')}</small><b>{fmtShort(s.lifeCoins)}</b></div>
        <div><small>{t('Best day here')}</small><b>{best ? t('Day {n}', { n: best.day }) : '-'}</b></div>
      </div>
      <h5>{t('Where the money comes from ({name})', { name: t(store.def.name) })}</h5>
      {(Object.keys(STATION_NAME) as Station[]).map(k => (
        <div key={k} className="bar"><span>{t(STATION_NAME[k])}</span><div className="track"><i style={{ width: `${Math.max(2, ap.byStation[k] / total * 100)}%` }} /></div><b>{fmtShort(ap.byStation[k])}</b></div>
      ))}
      <h5>{t('Daily reports')}</h5>
      <table className="rep"><thead><tr><th>{t('Day')}</th><th>{t('Pax')}</th><th>{t('Coins')}</th><th>{t('Avg wait')}</th><th>{t('Missed')}</th></tr></thead><tbody>
        <tr><td>{ap.day} <Badge size="small" appearance="tint">{t('live')}</Badge></td><td>{ap.today.pax}</td><td>{fmt(ap.today.coins)}</td><td>{ap.today.pax ? mmss(ap.today.wait / ap.today.pax) : '-'}</td><td>{ap.today.missed}</td></tr>
        {ap.reports.map(r => <tr key={r.day}><td>{r.day}</td><td>{r.pax}</td><td>{fmt(r.coins)}</td><td>{mmss(r.wait)}</td><td>{r.missed}</td></tr>)}
      </tbody></table>
      <h5>{t('Achievements ({a}/{b})', { a: s.achievements.length, b: ACHIEVEMENTS.length })}</h5>
      <div className="ach">
        {ACHIEVEMENTS.map(a => { const got = s.achievements.includes(a.id); return (
          <div key={a.id} className={`achv ${got ? 'got' : ''}`}>          <b>{t(a.name)}</b><small>{t(a.desc)}</small><small className="gain">{got ? t('Done') : t('Reward {n} coins', { n: fmtShort(a.reward) })}</small></div>); })}
      </div>
                <small className="muted">{t('Day {day} · {n}s into the day', { day: ap.day, n: Math.round(w.ap.dayT) })}</small>
    </div>
  );
}
