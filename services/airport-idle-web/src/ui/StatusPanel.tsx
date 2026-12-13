import { useEffect, useRef } from 'react';
import { Badge, Button, ProgressBar } from '@fluentui/react-components';
import { CHANNELS } from '../sim/config';
import { Icon } from './icons';
import { useStore } from './hooks';
import { CAB_H, CAB_W, drawCabin } from '../game/cabin';
import { fmtShort, mmss } from '../sim/util';
import { termLevel } from '../sim/stats';

const stat = (per: number, busy: number, crit: number): [string, 'success' | 'warning' | 'danger'] => per >= crit ? ['Critical', 'danger'] : per >= busy ? ['Busy', 'warning'] : ['OK', 'success'];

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
      <div className="row between"><b>Boarding view</b>
        <div className="chips">{store.world.gates.map((x, i) => <Button key={x.name} size="small" appearance={i === store.cabSel ? 'primary' : 'outline'} onClick={() => store.selectGate(i)}>{x.name}</Button>)}</div></div>
      <canvas ref={ref} width={CAB_W} height={CAB_H} className="cabcanvas" aria-label={`Boarding view for gate ${g?.name}`} />
      <small className="muted">{g ? (g.state === 'boarding' ? `${g.seated}/${g.cap} seated · ${g.gq.length} in gate queue · ${g.hall.length} in hall` : `Gate ${g.name}: ${g.state}`) : ''}</small>
    </section>
  );
}

function Station({ icon, name, line, per, status, earned, bar }: { icon: string; name: string; line: string; per: number; status: [string, 'success' | 'warning' | 'danger' | 'informative']; earned: number; bar: number }) {
  return (
    <div className="station">
      <div className="ic"><Icon n={icon} /></div>
      <div className="meta"><b>{name}</b><small>{line}</small>
        <ProgressBar value={Math.min(1, Math.max(.04, per / bar))} thickness="medium" color={status[1] === 'danger' ? 'error' : status[1] === 'warning' ? 'warning' : 'success'} />
        <small className="muted">Earned here: {fmtShort(earned)}</small></div>
      <Badge appearance="tint" color={status[1]}>{status[0]}</Badge>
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
  const ranks: [string, number, [string, string], string][] = [['Check-in', cq / nC / 10, sC, 'add a desk or kiosk, or speed up check-in'], ['Security', sq / nL / 10, sS, 'open a lane or upgrade scanners'], ['The gate area', hq / w.gates.length / 26, sG, 'open a gate, buy a larger aircraft or speed up agents']].sort((a, b) => (b[1] as number) - (a[1] as number)) as never;
  const worst = ranks[0];
  const tip = worst[2][0] !== 'OK' ? `${worst[0]} is ${worst[2][0].toLowerCase()}: ${worst[3]}.` : 'Smooth flow! Spend coins on a new build or a station income upgrade.';
  const lvl = w.level, into = (ap.pax - (lvl - 1) * store.def.paxPerLevel) / store.def.paxPerLevel;
  return (
    <div className="panelbody">
      <div className="tip"><Icon n="star" size={18} /><span>{tip}</span></div>
      <div className="row between small"><span>Terminal level <b>{lvl}</b></span><span className="muted">{Math.round(into * 100)}% to level {termLevel(ap.pax, store.def) + 1}</span></div>
      <ProgressBar value={into} thickness="large" />
      <small className="muted">Arrivals: {(['taxi', 'van', 'bus', 'train', 'xfer'] as const).filter(c => st.arr[c].on).map(c => `${CHANNELS[c].name} every ${Math.round(st.arr[c].every)}s`).join(' · ')}</small>
      <div className="stations">
        <Station icon="desk" name="Check-in" line={`${w.chk.srv.length} desk${w.chk.srv.length > 1 ? 's' : ''}${w.kiosks.length ? ` + ${w.kiosks.length} kiosk${w.kiosks.length > 1 ? 's' : ''}` : ''} · ${cq} in line · ${Math.round(cr)}/min`} per={cq / nC} bar={12} status={sC} earned={ap.byStation.check} />
        <Station icon="shield" name="Security" line={`One shared line → ${w.sec.srv.length} lane${w.sec.srv.length > 1 ? 's' : ''}${w.pri ? ' + priority' : ''} · ${sq} in line · ${Math.round(sr)}/min`} per={sq / nL} bar={12} status={sS} earned={ap.byStation.sec} />
        <Station icon="bag" name="Shops" line={w.shops.length ? `${w.shops.map(s => `${s.def!.name.split(' ')[0]} ${s.q.length + (s.srv[0].cur ? 1 : 0)}`).join(' · ')} · about 45% of passengers shop` : 'No shops yet: build one in Build → Shops'} per={mq} bar={6} status={sH} earned={ap.byStation.shop} />
        <Station icon="plane" name="Gates & boarding" line={`${w.gates.map(g => `${g.name} ${g.state === 'boarding' ? `${g.seated}/${g.cap}` : g.state}`).join(' · ')} · ${hq} at gates`} per={hq / w.gates.length} bar={30} status={sG} earned={ap.byStation.gate} />
        {w.arrival ? <div className="station"><div className="ic"><Icon n="link" /></div><div className="meta"><b>Transfer hub</b><small>{w.arrival.state === 'away' ? `Next connecting flight in ${Math.max(0, Math.ceil(w.arrival.t))}s` : 'A1: ' + w.arrival.state}</small></div><Badge appearance="tint" color="success">Active</Badge></div> : null}
      </div>
      <CabinView />
      <h5>Arrivals feed</h5>
      <ul className="feed">{w.feed.length ? w.feed.map((f, i) => <li key={i}><small>D{f.d} {Math.floor(f.t / 60)}:{String(f.t % 60).padStart(2, '0')}</small> {f.msg}</li>) : <li><small>Waiting for the first arrival...</small></li>}</ul>
      <small className="muted">Average wait today: {ap.today.pax ? mmss(ap.today.wait / ap.today.pax) : '0m 00s'}</small>
    </div>
  );
}
