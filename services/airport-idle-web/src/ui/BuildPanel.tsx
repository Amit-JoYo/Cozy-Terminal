import { Badge, Button, Tab, TabList } from '@fluentui/react-components';
import { STATION_NAME, Station, TABS, incPct, upgradesFor } from '../sim/config';
import { stationMul } from '../sim/stats';
import { fmtShort } from '../sim/util';
import { t } from '../i18n';
import { Icon } from './icons';
import { useStore } from './hooks';

export function BuildPanel() {
  const store = useStore(), w = store.world, tab = store.buildTab;
  const list = upgradesFor(store.def).filter(u => u.tab === tab);
  const mul = (s: Station) => stationMul(w.ap.up, s);
  return (
    <div className="panelbody">
      <div className="incomebar" aria-label={t('Income multiplier per station')}>
        {(Object.keys(STATION_NAME) as Station[]).map(s => <div key={s} className="incchip"><small>{t(STATION_NAME[s])}</small><b>x{mul(s).toFixed(2)}</b></div>)}
      </div>
      <TabList className="subtabs" selectedValue={tab} onTabSelect={(_, d) => { store.buildTab = d.value as typeof tab; store.publish(); }} size="small">
        {TABS.map(x => <Tab key={x} value={x}>{t(x)}</Tab>)}
      </TabList>
      <div className="ucards">
        {list.map(u => {
          const s = store.upgradeState(u.id), one = u.max === 1, boost = Math.round(incPct(u) * 100);
          return (
            <div key={u.id} className={`ucard ${s.locked ? 'locked' : ''}`}>
              <div className="uic"><Icon n={s.locked ? 'lock' : u.icon} /></div>
              <div className="ubody">
                <div className="row between"><b>{t(u.name)}</b>{!one && <span className="muted small">{t('Lv {l}/{max}', { l: s.l, max: s.max })}</span>}</div>
                <small>{t(u.eff, u.args)}</small>
                {u.st && boost > 0 && <small className="gain">{one ? t('+{n}% {station} income', { n: boost, station: t(STATION_NAME[u.st]) }) : t('+{n}% {station} income per level', { n: boost, station: t(STATION_NAME[u.st]) })}</small>}
                {s.locked && <small className="muted">{s.need ? t('Build {name} first', { name: t(s.need) }) : t('Unlocks at terminal level {n}', { n: u.unlock ?? 0 })}</small>}
              </div>
              {s.maxed ? <Badge appearance="tint" color="success">              {one ? t('Built') : t('Maxed')}</Badge>
                              : <Button appearance="primary" size="small" disabled={!s.affordable} onClick={() => store.buy(u.id)}>{s.locked ? t('Locked') : one ? t('Build · {cost}', { cost: fmtShort(s.cost) }) : t('Buy · {cost}', { cost: fmtShort(s.cost) })}</Button>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
