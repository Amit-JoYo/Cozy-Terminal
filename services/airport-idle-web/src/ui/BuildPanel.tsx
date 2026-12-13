import { Badge, Button, Tab, TabList } from '@fluentui/react-components';
import { STATION_NAME, Station, TABS, incPct, upgradesFor } from '../sim/config';
import { stationMul } from '../sim/stats';
import { fmtShort } from '../sim/util';
import { Icon } from './icons';
import { useStore } from './hooks';

export function BuildPanel() {
  const store = useStore(), w = store.world, tab = store.buildTab;
  const list = upgradesFor(store.def).filter(u => u.tab === tab);
  const mul = (s: Station) => stationMul(w.ap.up, s);
  return (
    <div className="panelbody">
      <div className="incomebar" aria-label="Income multiplier per station">
        {(Object.keys(STATION_NAME) as Station[]).map(s => <div key={s} className="incchip"><small>{STATION_NAME[s]}</small><b>x{mul(s).toFixed(2)}</b></div>)}
      </div>
      <TabList className="subtabs" selectedValue={tab} onTabSelect={(_, d) => { store.buildTab = d.value as typeof tab; store.publish(); }} size="small">
        {TABS.map(t => <Tab key={t} value={t}>{t}</Tab>)}
      </TabList>
      <div className="ucards">
        {list.map(u => {
          const s = store.upgradeState(u.id), one = u.max === 1, boost = Math.round(incPct(u) * 100);
          return (
            <div key={u.id} className={`ucard ${s.locked ? 'locked' : ''}`}>
              <div className="uic"><Icon n={s.locked ? 'lock' : u.icon} /></div>
              <div className="ubody">
                <div className="row between"><b>{u.name}</b>{!one && <span className="muted small">Lv {s.l}/{s.max}</span>}</div>
                <small>{u.eff}</small>
                {u.st && boost > 0 && <small className="gain">+{boost}% {STATION_NAME[u.st]} income{one ? '' : ' per level'}</small>}
                {s.locked && <small className="muted">{s.need ? `Build ${s.need} first` : `Unlocks at terminal level ${u.unlock}`}</small>}
              </div>
              {s.maxed ? <Badge appearance="tint" color="success">{one ? 'Built' : 'Maxed'}</Badge>
                : <Button appearance="primary" size="small" disabled={!s.affordable} onClick={() => store.buy(u.id)}>{s.locked ? 'Locked' : <>{one ? 'Build' : 'Buy'} · {fmtShort(s.cost)}</>}</Button>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
