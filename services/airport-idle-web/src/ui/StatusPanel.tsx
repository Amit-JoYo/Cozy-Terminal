import { useEffect, useRef } from 'react';
import { Badge, Button, ProgressBar } from '@fluentui/react-components';
import { CHANNELS } from '../sim/config';
import { Icon } from './icons';
import { useStore } from './hooks';
import { CAB_H, CAB_W, drawCabin } from '../game/cabin';
import { fmtShort, mmss } from '../sim/util';
import { SHOP_CHANCE, termLevel } from '../sim/stats';
import { arrivalRows, departureRows } from '../sim/boards';
import type { BoardRow } from '../sim/boards';
import { getLang, t } from '../i18n';

const stat = (per: number, busy: number, crit: number): [string, 'success' | 'warning' | 'danger'] => per >= crit ? ['Critical', 'danger'] : per >= busy ? ['Busy', 'warning'] : ['OK', 'success'];
const shortShop = (name: string) => getLang() === 'he' ? t(name) : name.split(' ')[0];

const BOARD_TONE: Record<string, string> = { BOARDING: 'go', 'GATE CLOSING': 'warn', DEPARTED: 'dim', SCHEDULED: '', LANDING: 'info', LANDED: 'go', ARRIVED: 'dim', CONNECTING: 'xfer' };
/** The two flight boards as readable lists: departures and arrivals with flight, city, gate and status. */
function Board({ title, from, rows }: { title: string; from: boolean; rows: BoardRow[] }) {
  return (
    <div className="board">
      <b className="btitle">{title}</b>
      <div className="bhead"><span>{t('FLIGHT')}</span><span>{from ? t('FROM') : t('TO')}</span><span>{t('GATE')}</span><span>{t('STATUS')}</span></div>
      {rows.length ? rows.map(r => <div key={r.no + r.gate} className={'brow ' + (r.hot ? 'hot' : '')}><span className="bno">{r.no}</span><span className={r.intl ? 'intl' : ''}>{t(r.city)}{r.intl ? ' ✈' : ''}</span><span>{r.gate}</span><span className={'bst ' + BOARD_TONE[r.status]}>{t(r.status)}</span></div>) : <div className="brow dim"><span>{t('No flights yet')}</span></div>}
    </div>
  );
}
export function FlightBoards() {
  const store = useStore(), w = store.world;
  return (
    <section className="card boards">
      <Board title={t('Departures')} from={false} rows={departureRows(w, 6)} />
      <Board title={t('Arrivals')} from rows={arrivalRows(w, 6)} />
    </section>
  );
}

export function CabinView() {
  const store = useStore(), ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let raf = 0, last = 0; const c = ref.current!.getContext('2d')!;
    const f = (now: number) => { raf = requestAnimationFrame(f); if (now - last < 50 || document.hidden) return; last = now; drawCabin(c, store.world, store.cabSel); }; raf = requestAnimationFrame(f);
    return () => cancelAnimationFrame(raf);
  }, [store]);
  const g = store.world.gates[store.cabSel] ?? store.world.gates[0];
  return (
    <section className="card cabin">
      <div className="row between"><b>{t('Boarding view')}</b>
        <div className="chips">{store.world.gates.map((x, i) => <Button key={x.name} size="small" appearance={i === store.cabSel ? 'primary' : 'outline'} onClick={() => store.selectGate(i)}>{x.name}</Button>)}</div></div>
      <canvas ref={ref} width={CAB_W} height={CAB_H} className="cabcanvas" aria-label={t('Boarding view for gate {name}', { name: g?.name ?? '' })} />
      <small className="muted">{g ? (g.state === 'boarding' ? t('{seated}/{cap} seated · {gq} in gate queue · {hall} in hall', { seated: g.seated, cap: g.cap, gq: g.gq.length, hall: g.hall.length }) : t('Gate {name}: {state}', { name: g.name, state: t(g.state) })) : ''}</small>
    </section>
  );
}

function Station({ icon, name, line, per, status, earned, bar }: { icon: string; name: string; line: string; per: number; status: [string, 'success' | 'warning' | 'danger' | 'informative']; earned: number; bar: number }) {
  return (
    <div className="station">
      <div className="ic"><Icon n={icon} /></div>
      <div className="meta"><b>{name}</b><small>{line}</small>
        <ProgressBar value={Math.min(1, Math.max(.04, per / bar))} thickness="medium" color={status[1] === 'danger' ? 'error' : status[1] === 'warning' ? 'warning' : 'success'} />
        <small className="muted">{t('Earned here: {n}', { n: fmtShort(earned) })}</small></div>
              <Badge appearance="tint" color={status[1]}>{t(status[0])}</Badge>
    </div>
  );
}

export function StatusPanel() {
  const store = useStore(), w = store.world, st = w.st, ap = w.ap;
  const chkPools = [w.chk, ...w.kiosks], cq = chkPools.reduce((a, p) => a + p.q.length, 0), nC = chkPools.reduce((a, p) => a + p.srv.length, 0);
  const sq = w.sec.q.length + (w.pri?.q.length ?? 0), nL = w.sec.srv.length + (w.pri ? 1 : 0);
  const hq = w.gates.reduce((a, g) => a + g.hall.length + g.gq.length, 0);
  const cr = w.chk.srv.length * 60 / st.checkT + w.kiosks.length * 60 / st.kioskT, sr = w.sec.srv.length * 60 / st.scanT + (w.pri ? 60 / st.priT : 0);
  const sC = stat(cq / nC, 5, 10), sS = stat(sq / nL, 5, 10), sG = stat(hq / w.gates.length, 14, 26);
  const mq = w.shops.reduce((m, s) => Math.max(m, s.q.length), 0), sH: [string, 'success' | 'warning' | 'danger' | 'informative'] = w.shops.length ? stat(mq, 3, 5) : ['None', 'informative'];
  const ranks = [
    { area: t('Check-in'), v: cq / nC / 10, s: sC[0], advice: t('add a desk or kiosk, or speed up check-in') },
    { area: t('Security'), v: sq / nL / 10, s: sS[0], advice: t('open a lane or upgrade scanners') },
    { area: t('The gate area'), v: hq / w.gates.length / 26, s: sG[0], advice: t('open a gate, buy a larger aircraft or speed up agents') },
  ].sort((a, b) => b.v - a.v);
  const worst = ranks[0];
  const tip = worst.s === 'Critical' ? t('{area} is critical: {advice}.', { area: worst.area, advice: worst.advice }) : worst.s === 'Busy' ? t('{area} is busy: {advice}.', { area: worst.area, advice: worst.advice })
    : t('Smooth flow! Spend coins on a new build or a station income upgrade.');
  const lvl = w.level, into = (ap.pax - (lvl - 1) * store.def.paxPerLevel) / store.def.paxPerLevel;
  const nDesk = w.chk.srv.length, nKiosk = w.kiosks.length, nLane = w.sec.srv.length;
  const nBag = w.bag?.srv.length ?? 0;
  const desks = [nDesk === 1 ? t('{n} desk', { n: nDesk }) : t('{n} desks', { n: nDesk }), ...(nKiosk ? [nKiosk === 1 ? t('{n} kiosk', { n: nKiosk }) : t('{n} kiosks', { n: nKiosk })] : []), ...(nBag ? [nBag === 1 ? t('{n} bag drop', { n: nBag }) : t('{n} bag drops', { n: nBag })] : [])].join(' + ');
  const lanes = [nLane === 1 ? t('{n} lane', { n: nLane }) : t('{n} lanes', { n: nLane }), ...(w.pri ? [t('priority')] : [])].join(' + ');
  const arrivals = (['taxi', 'van', 'bus', 'train', 'xfer'] as const).filter(c => st.arr[c].on).map(c => t('{name} every {n}s', { name: t(CHANNELS[c].name), n: Math.round(st.arr[c].every) })).join(' · ');
  const shops = w.shops.map(s => `${shortShop(s.def!.name)} ${s.q.length + (s.srv[0].cur ? 1 : 0)}`).join(' · ');
  const gates = w.gates.map(g => `${g.name} ${g.state === 'boarding' ? `${g.seated}/${g.cap}` : t(g.state)}`).join(' · ');
  return (
    <div className="panelbody">
      <div className="tip"><Icon n="star" size={18} /><span>{tip}</span></div>
      <div className="row between small"><span>{t('Terminal level')} <b>{lvl}</b></span><span className="muted">{t('{n}% to level {l}', { n: Math.round(into * 100), l: termLevel(ap.pax, store.def) + 1 })}</span></div>
      <ProgressBar value={into} thickness="large" />
      <small className="muted">{t('Arrivals:')} {arrivals}</small>
      <div className="stations">
        <Station icon="desk" name={t('Check-in')} line={`${desks} · ${t('{n} in line', { n: cq + (w.bag?.q.length ?? 0) })} · ${t('{n}/min', { n: Math.round(cr) })}`} per={cq / nC} bar={12} status={sC} earned={ap.byStation.check} />
        <Station icon="shield" name={t('Security')} line={`${t('One shared line → {lanes}', { lanes })} · ${t('{n} in line', { n: sq })} · ${t('{n}/min', { n: Math.round(sr) })}`} per={sq / nL} bar={12} status={sS} earned={ap.byStation.sec} />
        <Station icon="bag" name={t('Shops')} line={w.shops.length ? `${shops} · ${t('about {n}% of passengers shop', { n: Math.round(SHOP_CHANCE * 100) })}` : t('No shops yet: build one in Build → Shops')} per={mq} bar={6} status={sH} earned={ap.byStation.shop} />
        <Station icon="plane" name={t('Gates & boarding')} line={`${gates} · ${t('{n} at gates', { n: hq })}`} per={hq / w.gates.length} bar={30} status={sG} earned={ap.byStation.gate} />
        {w.arrival ? <div className="station"><div className="ic"><Icon n="link" /></div><div className="meta"><b>{t('Transfer hub')}</b><small>{w.arrival.state === 'away' ? t('Next connecting flight in {n}s', { n: Math.max(0, Math.ceil(w.arrival.t)) }) : t('A1: {state}', { state: t(w.arrival.state) })}</small></div><Badge appearance="tint" color="success">{t('Active')}</Badge></div> : null}
      </div>
      <FlightBoards />
      <CabinView />
      <h5>{t('Arrivals feed')}</h5>
      <ul className="feed">{w.feed.length ? w.feed.map((f, i) => <li key={i}><small>{t('D{d}', { d: f.d })} {Math.floor(f.t / 60)}:{String(f.t % 60).padStart(2, '0')}</small> {f.msg}</li>) : <li><small>{t('Waiting for the first arrival...')}</small></li>}</ul>
      <small className="muted">{t('Average wait today: {time}', { time: ap.today.pax ? mmss(ap.today.wait / ap.today.pax) : mmss(0) })}</small>
    </div>
  );
}
