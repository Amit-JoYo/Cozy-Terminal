import { Button, ProgressBar } from '@fluentui/react-components';
import { AIRPORTS, DAY_LEN } from '../sim/config';
import { fmt, fmtShort } from '../sim/util';
import { SPEEDS } from '../sim/perks';
import { getLang, t } from '../i18n';
import { Icon } from './icons';
import { useIsMobile, useStore } from './hooks';

export function Header() {
  const store = useStore(), mobile = useIsMobile(), w = store.world, ap = w.ap;
  const total = AIRPORTS.reduce((a, d) => a + (store.save.airports[d.id].unlocked ? store.save.airports[d.id].rate : 0), 0);
  return (
    <header className="top">
      <div className="topbar">
        <button className="brand" onClick={() => store.openWorld()}         aria-label={t('Open the world map')}>
          <span className="logo"><Icon n="plane" size={20} fill /></span>
                  <span className="bname"><b>{t(store.def.name)}</b><small>{t('Day {day} · Level {level} · {sat}% happy', { day: ap.day, level: w.level, sat: Math.round(ap.sat) })}</small></span>
        </button>
                <div className="coins" aria-live="off"><Icon n="coin" size={22} /><b>{mobile ? fmtShort(store.save.coins) : fmt(store.save.coins)}</b><small>{total > 1 ? t('+{n}/min', { n: fmtShort(total) }) : ''}</small></div>
        <button className="langbtn" onClick={() => store.setSettings({ lang: getLang() === 'he' ? 'en' : 'he' })} aria-label="Language / שפה" lang={getLang() === 'he' ? 'en' : 'he'}>{getLang() === 'he' ? 'EN' : 'עב'}</button>
        <button className="langbtn" onClick={() => { store.audio.start(); store.setSettings({ muted: !store.settings.muted }); }} aria-label={store.settings.muted ? t('Turn sound on') : t('Turn sound off')} aria-pressed={store.settings.muted}><Icon n={store.settings.muted ? 'mute' : 'sound'} size={18} /></button>
        <button className="gems" onClick={() => { store.goalsTab = 'shop'; store.setPanel('goals'); }} aria-label={t('Diamonds: open the diamond shop')}><Icon n="gem" size={18} /><b>{fmtShort(store.save.gems)}</b></button>
        <div className="controls">
          <Button appearance={store.paused ? 'primary' : 'subtle'} icon={<Icon n={store.paused ? 'play' : 'pause'} size={18} />} aria-label={store.paused ? t('Resume') : t('Pause')} onClick={() => store.setPaused(!store.paused)} />
          {mobile
            ? <Button size="small" appearance="subtle" aria-label={t('Change game speed')} onClick={() => { const sp = SPEEDS(store.save.perks), i = sp.indexOf(store.speed); store.setSpeed(sp[(i + 1) % sp.length]); }}>{store.speed}x</Button>
            : SPEEDS(store.save.perks).map(n => <Button key={n} size="small" appearance={store.speed === n && !store.paused ? 'primary' : 'subtle'} onClick={() => store.setSpeed(n)}>{n}x</Button>)}
        </div>
      </div>
      <ProgressBar className="daybar" value={ap.dayT / DAY_LEN} thickness="medium" aria-label={t('Progress of the day')} />
    </header>
  );
}
