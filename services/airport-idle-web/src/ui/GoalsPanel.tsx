import { Badge, Button, ProgressBar, Tab, TabList } from '@fluentui/react-components';
import { AIRPORTS } from '../sim/config';
import { BOOST_SECONDS, PERKS, WARP_MINUTES } from '../sim/perks';
import { fmtShort, mmss } from '../sim/util';
import { TRIALS, bonusGems, dailyProgress, describe, prevDate, trialProgress } from '../state/challenges';
import type { GameStore } from '../state/store';
import { Icon } from './icons';
import { useStore } from './hooks';

const Gem = ({ n, size = 15 }: { n: number | string; size?: number }) => <span className="gemtag"><Icon n="gem" size={size} />{typeof n === 'number' ? fmtShort(n) : n}</span>;
const pct = (v: number, t: number) => Math.min(1, Math.max(0, v / t));

function resetIn(store: GameStore) {
  const now = new Date(store.clock()), next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
  const m = Math.max(0, Math.round((next - now.getTime()) / 60000)); return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
}

function Daily() {
  const store = useStore(), d = store.save.daily, all = store.dailyAllClaimed();
  return (
    <>
      <div className="row between small"><span>New challenges in <b>{resetIn(store)}</b></span><span className="muted">Streak: <b>{d.streak}</b> day{d.streak === 1 ? '' : 's'}</span></div>
      <div className="ucards">
        {d.items.map((it, i) => {
          const p = dailyProgress(store.save, it), done = p >= it.target;
          return (
            <div key={it.id} className={`goal ${it.claimed ? 'claimed' : ''}`}>
              <div className="gbody"><b>{describe(it.metric, it.target)}</b>
                <ProgressBar value={pct(p, it.target)} thickness="medium" color={done ? 'success' : 'brand'} />
                <small className="muted">{fmtShort(Math.min(p, it.target))} / {fmtShort(it.target)}</small></div>
              {it.claimed ? <Badge appearance="tint" color="success">Claimed</Badge>
                : <Button appearance={done ? 'primary' : 'outline'} size="small" disabled={!done} onClick={() => store.claimDaily(i)}>{done ? 'Claim' : ''} <Gem n={it.reward} /></Button>}
            </div>
          );
        })}
        <div className={`goal bonus ${d.bonusClaimed ? 'claimed' : ''}`}>
          <div className="gbody"><b>All three done today</b><small className="muted">A streak of consecutive days pays more diamonds (up to {bonusGems(99)}).</small></div>
          {d.bonusClaimed ? <Badge appearance="tint" color="success">Claimed</Badge>
            : <Button appearance={all ? 'primary' : 'outline'} size="small" disabled={!all} onClick={() => store.claimBonus()}>{all ? 'Claim' : ''} <Gem n={bonusGems((d.lastFull === prevDate(d.date) ? d.streak : 0) + 1)} /></Button>}
        </div>
      </div>
      <small className="muted">Challenges are sized to your income, so each takes about ten minutes of play. Progress counts at any airport.</small>
    </>
  );
}

function Trials() {
  const store = useStore(), s = store.save;
  const order = [...AIRPORTS].sort((a, b) => (a.id === s.active ? -1 : b.id === s.active ? 1 : Number(s.airports[b.id].unlocked) - Number(s.airports[a.id].unlocked) || a.idx - b.idx));
  return (
    <div className="ucards">
      {order.map(a => {
        const open = s.airports[a.id].unlocked, list = TRIALS.filter(t => t.airport === a.id), got = list.filter(t => s.trials.includes(t.id)).length;
        return (
          <section key={a.id} className={`trialgroup ${open ? '' : 'locked'}`}>
            <div className="row between"><b>{a.name}</b>{open ? <small className="muted">{got}/{list.length} done</small> : <Icon n="lock" size={16} />}</div>
            {!open && <small className="muted">Open this airport on the World map to start its trials.</small>}
            {open && list.map(t => {
              const p = trialProgress(s, t), done = p >= t.target, claimed = s.trials.includes(t.id);
              return (
                <div key={t.id} className={`goal ${claimed ? 'claimed' : ''}`}>
                  <div className="gbody"><b>{t.name}</b><small>{describe(t.metric, t.target)}</small>
                    <ProgressBar value={pct(p, t.target)} thickness="medium" color={done ? 'success' : 'brand'} />
                    <small className="muted">{fmtShort(Math.min(p, t.target))} / {fmtShort(t.target)}</small></div>
                  {claimed ? <Badge appearance="tint" color="success">Claimed</Badge>
                    : <Button appearance={done ? 'primary' : 'outline'} size="small" disabled={!done} onClick={() => store.claimTrial(t.id)}>{done ? 'Claim' : ''} <Gem n={t.gems} /></Button>}
                </div>
              );
            })}
          </section>
        );
      })}
    </div>
  );
}

function Shop() {
  const store = useStore(), s = store.save;
  let perMin = 0; for (const a of AIRPORTS) if (s.airports[a.id].unlocked) perMin += s.airports[a.id].rate;
  return (
    <div className="ucards">
      {s.boostT > 0 && <div className="tip"><Icon n="bolt" size={18} /><span>Double income active: {mmss(s.boostT)} left</span></div>}
      {PERKS.map(p => {
        const st = store.perkState(p.id), one = p.max === 1, consumable = p.kind === 'consumable';
        const extra = p.id === 'warp' ? `You would get about ${fmtShort(perMin * WARP_MINUTES)} coins now.` : p.id === 'double' ? `Adds ${BOOST_SECONDS / 60} minutes of double income.` : '';
        return (
          <div key={p.id} className="ucard">
            <div className="uic gold"><Icon n={p.icon} /></div>
            <div className="ubody">
              <div className="row between"><b>{p.name}</b>{!consumable && !one && <span className="muted small">Lv {st.l}/{p.max}</span>}</div>
              <small>{p.desc}</small>{extra && <small className="gain">{extra}</small>}
              {p.id === 'manager' && st.l > 0 && <label className="small"><input type="checkbox" checked={store.settings.manager} onChange={e => store.setSettings({ manager: e.target.checked })} /> Manager is working</label>}
            </div>
            {st.maxed ? <Badge appearance="tint" color="success">{one ? 'Owned' : 'Maxed'}</Badge>
              : <Button appearance="primary" size="small" disabled={!st.affordable || (p.id === 'warp' && perMin < 1)}
                onClick={() => consumable ? (p.id === 'warp' ? store.useWarp() : store.useDouble()) : store.buyPerk(p.id)}>{consumable ? 'Use' : one ? 'Get' : 'Buy'} <Gem n={st.cost} /></Button>}
          </div>
        );
      })}
    </div>
  );
}

export function GoalsPanel() {
  const store = useStore(), tab = store.goalsTab;
  return (
    <div className="panelbody">
      <div className="gembar"><span className="gembig"><Icon n="gem" size={26} /></span><div><b>{fmtShort(store.save.gems)} diamonds</b><small className="muted"> Earn them from challenges, spend them on special upgrades.</small></div></div>
      <TabList className="subtabs" selectedValue={tab} size="small" onTabSelect={(_, d) => { store.goalsTab = d.value as typeof tab; store.publish(); }}>
        <Tab value="daily">Daily</Tab><Tab value="trials">Airport trials</Tab><Tab value="shop">Diamond shop</Tab>
      </TabList>
      {tab === 'daily' ? <Daily /> : tab === 'trials' ? <Trials /> : <Shop />}
    </div>
  );
}
