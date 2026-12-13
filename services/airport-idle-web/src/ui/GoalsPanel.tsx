import { Badge, Button, ProgressBar, Tab, TabList } from '@fluentui/react-components';
import { AIRPORTS } from '../sim/config';
import { t } from '../i18n';
import { BOOST_SECONDS, PERKS, WARP_MINUTES } from '../sim/perks';
import { fmtShort, mmss } from '../sim/util';
import { TRIALS, bonusGems, dailyProgress, describe, prevDate, trialProgress } from '../state/challenges';
import type { GameStore } from '../state/store';
import { Icon } from './icons';
import { useStore } from './hooks';

const Gem = ({ n, size = 15 }: { n: number | string; size?: number }) => <span className="gemtag"><Icon n="gem" size={size} />{typeof n === 'number' ? fmtShort(n) : n}</span>;
const pct = (v: number, max: number) => Math.min(1, Math.max(0, v / max));

function resetIn(store: GameStore) {
  const now = new Date(store.clock()), next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
  const m = Math.max(0, Math.round((next - now.getTime()) / 60000)); return t('{h}h {m}m', { h: Math.floor(m / 60), m: String(m % 60).padStart(2, '0') });
}

function Daily() {
  const store = useStore(), d = store.save.daily, all = store.dailyAllClaimed();
  return (
    <>
      <div className="row between small"><span>{t('New challenges in')} <b>{resetIn(store)}</b></span><span className="muted">{t('Streak:')} <b>{d.streak === 1 ? t('{n} day', { n: d.streak }) : t('{n} days', { n: d.streak })}</b></span></div>
      <div className="ucards">
        {d.items.map((it, i) => {
          const p = dailyProgress(store.save, it), done = p >= it.target;
          return (
            <div key={it.id} className={`goal ${it.claimed ? 'claimed' : ''}`}>
              <div className="gbody"><b>{describe(it.metric, it.target)}</b>
                <ProgressBar value={pct(p, it.target)} thickness="medium" color={done ? 'success' : 'brand'} />
                <small className="muted">{fmtShort(Math.min(p, it.target))} / {fmtShort(it.target)}</small></div>
              {it.claimed ? <Badge appearance="tint" color="success">{t('Claimed')}</Badge>
                : <Button appearance={done ? 'primary' : 'outline'} size="small" disabled={!done} onClick={() => store.claimDaily(i)}>{done ? t('Claim') : ''} <Gem n={it.reward} /></Button>}
            </div>
          );
        })}
        <div className={`goal bonus ${d.bonusClaimed ? 'claimed' : ''}`}>
          <div className="gbody"><b>{t('All three done today')}</b><small className="muted">{t('A streak of consecutive days pays more diamonds (up to {n}).', { n: bonusGems(99) })}</small></div>
          {d.bonusClaimed ? <Badge appearance="tint" color="success">{t('Claimed')}</Badge>
            : <Button appearance={all ? 'primary' : 'outline'} size="small" disabled={!all} onClick={() => store.claimBonus()}>{all ? t('Claim') : ''} <Gem n={bonusGems((d.lastFull === prevDate(d.date) ? d.streak : 0) + 1)} /></Button>}
        </div>
      </div>
      <small className="muted">{t('Challenges are sized to your income, so each takes about ten minutes of play. Progress counts at any airport.')}</small>
    </>
  );
}

function Trials() {
  const store = useStore(), s = store.save;
  const order = [...AIRPORTS].sort((a, b) => (a.id === s.active ? -1 : b.id === s.active ? 1 : Number(s.airports[b.id].unlocked) - Number(s.airports[a.id].unlocked) || a.idx - b.idx));
  return (
    <div className="ucards">
      {order.map(a => {
        const open = s.airports[a.id].unlocked, list = TRIALS.filter(tr => tr.airport === a.id), got = list.filter(tr => s.trials.includes(tr.id)).length;
        return (
          <section key={a.id} className={`trialgroup ${open ? '' : 'locked'}`}>
            <div className="row between"><b>{t(a.name)}</b>{open ? <small className="muted">{t('{got}/{n} done', { got, n: list.length })}</small> : <Icon n="lock" size={16} />}</div>
            {!open && <small className="muted">{t('Open this airport on the World map to start its trials.')}</small>}
            {open && list.map(tr => {
              const p = trialProgress(s, tr), done = p >= tr.target, claimed = s.trials.includes(tr.id);
              return (
                <div key={tr.id} className={`goal ${claimed ? 'claimed' : ''}`}>
                  <div className="gbody"><b>{t(tr.name)}</b><small>{describe(tr.metric, tr.target)}</small>
                    <ProgressBar value={pct(p, tr.target)} thickness="medium" color={done ? 'success' : 'brand'} />
                    <small className="muted">{fmtShort(Math.min(p, tr.target))} / {fmtShort(tr.target)}</small></div>
                  {claimed ? <Badge appearance="tint" color="success">{t('Claimed')}</Badge>
                    : <Button appearance={done ? 'primary' : 'outline'} size="small" disabled={!done} onClick={() => store.claimTrial(tr.id)}>{done ? t('Claim') : ''} <Gem n={tr.gems} /></Button>}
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
      {s.boostT > 0 && <div className="tip"><Icon n="bolt" size={18} /><span>{t('Double income active: {time} left', { time: mmss(s.boostT) })}</span></div>}
      {PERKS.map(p => {
        const st = store.perkState(p.id), one = p.max === 1, consumable = p.kind === 'consumable';
        const extra = p.id === 'warp' ? t('You would get about {n} coins now.', { n: fmtShort(perMin * WARP_MINUTES) }) : p.id === 'double' ? t('Adds {n} minutes of double income.', { n: BOOST_SECONDS / 60 }) : '';
        return (
          <div key={p.id} className="ucard">
            <div className="uic gold"><Icon n={p.icon} /></div>
            <div className="ubody">
              <div className="row between"><b>{t(p.name)}</b>{!consumable && !one && <span className="muted small">{t('Lv {l}/{max}', { l: st.l, max: p.max })}</span>}</div>
              <small>{t(p.desc)}</small>{extra && <small className="gain">{extra}</small>}
              {p.id === 'manager' && st.l > 0 && <label className="small"><input type="checkbox" checked={store.settings.manager} onChange={e => store.setSettings({ manager: e.target.checked })} /> {t('Manager is working')}</label>}
            </div>
            {st.maxed ? <Badge appearance="tint" color="success">{one ? t('Owned') : t('Maxed')}</Badge>
              : <Button appearance="primary" size="small" disabled={!st.affordable || (p.id === 'warp' && perMin < 1)}
                onClick={() => consumable ? (p.id === 'warp' ? store.useWarp() : store.useDouble()) : store.buyPerk(p.id)}>{consumable ? t('Use') : one ? t('Get') : t('Buy')} <Gem n={st.cost} /></Button>}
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
      <div className="gembar"><span className="gembig"><Icon n="gem" size={26} /></span><div><b>{t('{n} diamonds', { n: fmtShort(store.save.gems) })}</b><small className="muted"> {t('Earn them from challenges, spend them on special upgrades.')}</small></div></div>
      <TabList className="subtabs" selectedValue={tab} size="small" onTabSelect={(_, d) => { store.goalsTab = d.value as typeof tab; store.publish(); }}>
        <Tab value="daily">{t('Daily')}</Tab><Tab value="trials">{t('Airport trials')}</Tab><Tab value="shop">{t('Diamond shop')}</Tab>
      </TabList>
      {tab === 'daily' ? <Daily /> : tab === 'trials' ? <Trials /> : <Shop />}
    </div>
  );
}
