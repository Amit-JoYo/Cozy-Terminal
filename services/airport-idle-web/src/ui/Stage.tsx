import { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import { Button, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle } from '@fluentui/react-components';
import { GameScene, ViewName } from '../game/scene';
import { fmt, mmss } from '../sim/util';
import { t } from '../i18n';
import { loadArtPack } from '../game/art';
import { Icon } from './icons';
import { sceneRef, useStore } from './hooks';

function Minimap() {
  const store = useStore(), ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let raf = 0, last = 0; const cv = ref.current!, c = cv.getContext('2d')!;
    const f = (now: number) => {
      raf = requestAnimationFrame(f); if (now - last < 66 || document.hidden) return; last = now; const sc = sceneRef.current; if (!sc?.mini) return;
      const m = sc.mini; if (cv.width !== m.width) { cv.width = m.width; cv.height = m.height; }
      const l = store.world.lay, k = m.width / l.W, v = sc.view();
      c.drawImage(m, 0, 0); c.fillStyle = '#fff'; for (const p of store.world.planes) { c.beginPath(); c.arc(p.x * k, p.y * k, 2.5, 0, 7); c.fill(); }
      c.fillStyle = '#F2A541'; for (const p of store.world.vehicles) c.fillRect(p.x * k - 1, p.y * k - 2, 2, 4);
      c.strokeStyle = '#F2A541'; c.lineWidth = 2; c.strokeRect(v.x * k, v.y * k, v.w * k, v.h * k);
    };
    raf = requestAnimationFrame(f); return () => cancelAnimationFrame(raf);
  }, [store]);
  const jump = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.type === 'pointermove' && e.buttons === 0) return;
    const r = e.currentTarget.getBoundingClientRect(), l = store.world.lay;
    sceneRef.current?.lookAt((e.clientX - r.left) / r.width * l.W, (e.clientY - r.top) / r.height * l.H);
  };
  return <canvas ref={ref} className="minimap" aria-label={t('Airport map: tap to move the camera')} onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); jump(e); }} onPointerMove={jump} />;
}

function PerfBadge() {
  const store = useStore(), g = sceneRef.current?.gfx();
  return <div className="perf" aria-hidden="true">{g ? t('{fps} fps · {renderer} {w}x{h} @{dpr}x · {n} pax', { fps: g.fps, renderer: g.renderer, w: g.canvas[0], h: g.canvas[1], dpr: g.dpr, n: store.world.pax.length }) : '...'}</div>;
}

const VIEWS: [ViewName, string][] = [['landside', 'Entrance'], ['terminal', 'Terminal'], ['gates', 'Gates'], ['runway', 'Runway'], ['all', 'All']];

export function Stage() {
  const store = useStore(), host = useRef<HTMLDivElement>(null);
  const hiDpi = store.settings.hiDpi;
  useEffect(() => {
    const el = host.current!, dpr = hiDpi ? Math.min(window.devicePixelRatio || 1, 2) : 1, size = () => ({ w: Math.max(2, Math.round(el.clientWidth * dpr)), h: Math.max(2, Math.round(el.clientHeight * dpr)) });
    let game: Phaser.Game | null = null, ro: ResizeObserver | null = null, stopped = false;
    // load the optional art pack and the Hebrew font first, so the very first frame already uses them
    const ready = Promise.all([loadArtPack(), document.fonts?.load('800 12px "Noto Sans Hebrew"', 'שָׁ').catch(() => null)]);
    void Promise.race([ready, new Promise(r => setTimeout(r, 4000))]).then(() => {
      if (stopped) return;
      const scene = new GameScene(), s0 = size(); scene.dpr = dpr;
      game = new Phaser.Game({
        type: Phaser.AUTO, parent: el, backgroundColor: '#c9dcae', disableContextMenu: true, audio: { noAudio: true },
        scale: { mode: Phaser.Scale.NONE, width: s0.w, height: s0.h, zoom: 1 / dpr }, render: { antialias: true, powerPreference: 'high-performance' },
      });
      game.scene.add('game', scene, true, { store, onReady: () => { sceneRef.current = scene; store.publish(); } });
      ro = new ResizeObserver(() => { const s = size(); game?.scale.resize(s.w, s.h); });
      ro.observe(el);
    });
    return () => { stopped = true; ro?.disconnect(); sceneRef.current = null; game?.destroy(true); };
  }, [store, hiDpi]);
  const ev = store.world.event, hint = store.hint, view = sceneRef.current?.view();
  const offscreen = !!hint && (!hint.anchor || !view || hint.anchor.x < view.x || hint.anchor.x > view.x + view.w || hint.anchor.y < view.y || hint.anchor.y > view.y + view.h);
  return (
    <div className="stage">
      <div ref={host} className="phaser" />
      <div className="cambar">
        {VIEWS.map(([k, label]) => <Button key={k} size="small" appearance="outline" onClick={() => sceneRef.current?.goView(k)}>        {t(label)}</Button>)}
                <Button size="small" appearance="outline" icon={<Icon n="plus" size={16} />} aria-label={t('Zoom in')} onClick={() => sceneRef.current?.zoomBy(1.25)} />
                <Button size="small" appearance="outline" icon={<Icon n="minus" size={16} />} aria-label={t('Zoom out')} onClick={() => sceneRef.current?.zoomBy(.8)} />
      </div>
      {ev && <div className={`banner ${ev.kind}`} role="status"><Icon n={ev.kind === 'storm' ? 'storm' : ev.kind === 'rush' ? 'bolt' : 'clock'} size={18} />
                {ev.kind === 'storm' ? t('Storm: runway closed') : ev.kind === 'rush' ? t('Rush hour: extra arrivals') : t('Staff break: a desk or lane is closed')} · {t('{n}s', { n: Math.ceil(ev.t) })}</div>}
              <div className="toasts" aria-live="polite">{store.toasts.map(x => <div key={x.id} className="toast">{x.msg}</div>)}</div>
              {store.paused && <div className="paused" onClick={() => store.setPaused(false)}><span>{t('PAUSED')}</span><small>{t('tap to resume')}</small></div>}
      {hint && offscreen && (
        <div className="hintchip" role="status">
          <span>{hint.text}</span>
          {hint.action === 'settings' ? <Button size="small" appearance="primary" onClick={() => { store.dismissHint(); store.setPanel('settings'); }}>{t('Open Settings')}</Button>
            : hint.action === 'goals' ? <Button size="small" appearance="primary" onClick={() => { store.dismissHint(); store.setPanel('goals'); }}>{t('Open Goals')}</Button>
            : hint.action === 'world' ? <Button size="small" appearance="primary" onClick={() => { store.dismissHint(); store.openWorld(); }}>{t('World map')}</Button>
            : hint.anchor ? <Button size="small" appearance="primary" onClick={() => sceneRef.current?.lookAt(hint.anchor!.x, hint.anchor!.y, Math.max(.7, sceneRef.current.cssZoom()) * sceneRef.current.dpr)}>{t('Show me')}</Button> : null}
          <button className="x" aria-label={t('Dismiss hint')} onClick={() => store.dismissHint()}><Icon n="close" size={16} /></button>
        </div>)}
      {!store.audio.started && !store.settings.muted && store.settings.sfx + store.settings.music > 0 && <div className="soundchip" role="status">{t('Tap anywhere to turn on sound')}</div>}
      {store.settings.showFps && <PerfBadge />}
      <Minimap />
      <Dialog open={!!store.away} onOpenChange={(_, d) => { if (!d.open) store.dismissAway(); }}>
        <DialogSurface><DialogBody>
          <DialogTitle>{t('Welcome back!')}</DialogTitle>
          <DialogContent>{t('Your airports kept earning while you were away for {time}:', { time: store.away ? mmss(store.away.secs) : '' })} <b>{t('+{n} coins', { n: store.away ? fmt(store.away.coins) : 0 })}</b></DialogContent>
          <DialogActions><Button appearance="primary" onClick={() => store.dismissAway()}>{t('Collect')}</Button></DialogActions>
        </DialogBody></DialogSurface>
      </Dialog>
    </div>
  );
}
