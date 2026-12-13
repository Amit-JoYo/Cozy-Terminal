import { useRef, useState } from 'react';
import { Button, MessageBar, MessageBarBody, Select, Slider, Switch, Textarea } from '@fluentui/react-components';
import { LANGS, t } from '../i18n';
import { OFFLINE_CAP_HOURS } from '../sim/config';
import { BUILD, buildReport, copyText, downloadText, feedbackUrl } from '../state/diagnostics';
import { sceneRef, useStore } from './hooks';

const ago = (ms: number) => {
  if (!ms) return t('never');
  const m = Math.max(0, Math.round((Date.now() - ms) / 60000));
  return m < 1 ? t('just now') : m < 60 ? t('{n} minutes ago', { n: m }) : m < 1440 ? t('{n} hours ago', { n: Math.round(m / 60) }) : t('{n} days ago', { n: Math.round(m / 1440) });
};

export function SettingsPanel() {
  const store = useStore(), s = store.settings, [err, setErr] = useState(''), [text, setText] = useState(''), [arm, setArm] = useState(false);
  const timer = useRef<number>(0), file = useRef<HTMLInputElement>(null);
  const reset = () => {
    if (!arm) { setArm(true); timer.current = window.setTimeout(() => setArm(false), 3000); return; }
    clearTimeout(timer.current); setArm(false); store.reset(); store.toast(t('Game reset'));
  };
  const report = () => buildReport(store, sceneRef.current?.gfx() ?? null);
  const stamp = new Date().toISOString().slice(0, 10);
  const doImport = (raw: string) => { try { store.importText(raw); setErr(''); store.toast(t('Save imported')); } catch (e) { setErr(t((e as Error).message)); } };
  return (
    <div className="panelbody settings">
      <label className="field"><span>{t('Language')} / שפה</span>
        <Select value={s.lang} onChange={(_, d) => store.setSettings({ lang: d.value as 'en' | 'he' })}>{LANGS.map(l => <option key={l.id} value={l.id}>{l.label}</option>)}</Select></label>
      <label className="field"><span>{t('Autosave')}</span>
        <Select value={String(s.autosave)} onChange={(_, d) => store.setSettings({ autosave: +d.value })}>
          <option value="0">{t('Off')}</option><option value="15">{t('Every 15 seconds')}</option><option value="30">{t('Every 30 seconds')}</option><option value="60">{t('Every minute')}</option>
        </Select></label>
      <label className="field"><span>{t('Music and ambience: {n}%', { n: Math.round(s.music * 100) })}</span>
        <Slider min={0} max={1} step={.05} value={s.music} onChange={(_, d) => { store.audio.start(); store.setSettings({ music: d.value }); }} /></label>
      <label className="field"><span>{t('Sound effects: {n}%', { n: Math.round(s.sfx * 100) })}</span>
        <Slider min={0} max={1} step={.05} value={s.sfx} onChange={(_, d) => { store.audio.start(); store.setSettings({ sfx: d.value }); }} /></label>
      <Switch label={t('Reduced motion (no bobbing, floating numbers or day and night)')} checked={s.reduced} onChange={(_, d) => store.setSettings({ reduced: d.checked })} />
      <Switch label={t('Sharp graphics on high-resolution screens (uses more battery)')} checked={s.hiDpi} onChange={(_, d) => store.setSettings({ hiDpi: d.checked })} />
      <Switch label={t('Offline earnings (up to {n} hours)', { n: OFFLINE_CAP_HOURS })} checked={s.offline} onChange={(_, d) => store.setSettings({ offline: d.checked })} />

      <h5>{t('Backup and restore')}</h5>
      <small className="muted">{t('Your game is saved in this browser only. Make a backup to keep it safe or to move it to another device.')} {t('Last backup: {when}', { when: ago(store.save.backupAt) })}</small>
      <div className="row wrap">
        <Button appearance="primary" onClick={async () => { const ok = await copyText(store.exportText()); if (ok) { store.markBackup(); store.toast(t('Save copied. Paste it somewhere safe.')); } else { setText(store.exportText()); setErr(t('Could not copy automatically. Copy the text below instead.')); } }}>{t('Copy save')}</Button>
        <Button onClick={() => { downloadText(`cozy-terminal-backup-${stamp}.json`, store.exportText()); store.markBackup(); store.toast(t('Backup file downloaded')); }}>{t('Download backup')}</Button>
        <Button onClick={() => file.current?.click()}>{t('Restore from file')}</Button>
        <input ref={file} type="file" accept=".json,application/json,text/plain" hidden onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) f.text().then(doImport).catch(() => setErr(t('The file could not be read.'))); }} />
      </div>
      <Textarea resize="vertical" value={text} onChange={(_, d) => setText(d.value)} placeholder={t('Or paste a saved game here and press Restore from text.')} rows={3} />
      <div className="row wrap">
        <Button onClick={() => doImport(text)} disabled={!text.trim()}>{t('Restore from text')}</Button>
        <Button appearance="outline" onClick={reset}>{arm ? t('Click again to confirm') : t('Reset game')}</Button>
      </div>
      {err && <MessageBar intent="error"><MessageBarBody>{err}</MessageBarBody></MessageBar>}

      <h5>{t('Help us improve the game')}</h5>
      <small className="muted">{t('Found a bug or have an idea? These buttons add your device and game details for us. No personal information is included.')}</small>
      <div className="row wrap">
        <Button appearance="primary" onClick={() => window.open(feedbackUrl(report()), '_blank', 'noopener')}>{t('Send feedback')}</Button>
        <Button onClick={async () => store.toast((await copyText(report())) ? t('Details copied') : t('Could not copy'))}>{t('Copy details')}</Button>
      </div>
      <Switch label={t('Show performance info on the map')} checked={s.showFps} onChange={(_, d) => store.setSettings({ showFps: d.checked })} />
      <small className="muted">{t('Version {v}', { v: BUILD.sha })} · {t('Last saved {n} seconds ago', { n: Math.max(0, Math.round((Date.now() - store.save.savedAt) / 1000)) })}. {t('Audio starts after your first tap or click.')}</small>
    </div>
  );
}
