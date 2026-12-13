import { useRef, useState } from 'react';
import { Button, MessageBar, MessageBarBody, Select, Slider, Switch, Textarea } from '@fluentui/react-components';
import { OFFLINE_CAP_HOURS } from '../sim/config';
import { useStore } from './hooks';

export function SettingsPanel() {
  const store = useStore(), s = store.settings, [err, setErr] = useState(''), [text, setText] = useState(''), [arm, setArm] = useState(false);
  const timer = useRef<number>(0);
  const reset = () => {
    if (!arm) { setArm(true); timer.current = window.setTimeout(() => setArm(false), 3000); return; }
    clearTimeout(timer.current); setArm(false); store.reset(); store.toast('Game reset');
  };
  return (
    <div className="panelbody settings">
      <label className="field"><span>Autosave</span>
        <Select value={String(s.autosave)} onChange={(_, d) => store.setSettings({ autosave: +d.value })}>
          <option value="0">Off</option><option value="15">Every 15 seconds</option><option value="30">Every 30 seconds</option><option value="60">Every minute</option>
        </Select></label>
      <label className="field"><span>Music and ambience: {Math.round(s.music * 100)}%</span>
        <Slider min={0} max={1} step={.05} value={s.music} onChange={(_, d) => { store.audio.start(); store.setSettings({ music: d.value }); }} /></label>
      <label className="field"><span>Sound effects: {Math.round(s.sfx * 100)}%</span>
        <Slider min={0} max={1} step={.05} value={s.sfx} onChange={(_, d) => { store.audio.start(); store.setSettings({ sfx: d.value }); }} /></label>
      <Switch label="Reduced motion (no bobbing or floating numbers)" checked={s.reduced} onChange={(_, d) => store.setSettings({ reduced: d.checked })} />
      <Switch label="Sharp graphics on high-resolution screens (uses more battery)" checked={s.hiDpi} onChange={(_, d) => store.setSettings({ hiDpi: d.checked })} />
      <Switch label={`Offline earnings (up to ${OFFLINE_CAP_HOURS} hours)`} checked={s.offline} onChange={(_, d) => store.setSettings({ offline: d.checked })} />
      <h5>Save</h5>
      <div className="row wrap">
        <Button onClick={() => { store.persist(); store.toast('Game saved'); }}>Save now</Button>
        <Button onClick={() => { setText(store.exportText()); setErr(''); }}>Export</Button>
        <Button onClick={() => { try { store.importText(text); setErr(''); store.toast('Save imported'); } catch (e) { setErr((e as Error).message); } }}>Import</Button>
        <Button appearance="outline" onClick={reset}>{arm ? 'Click again to confirm' : 'Reset game'}</Button>
      </div>
      {err && <MessageBar intent="error"><MessageBarBody>{err}</MessageBarBody></MessageBar>}
      <Textarea resize="vertical" value={text} onChange={(_, d) => setText(d.value)} placeholder="Export puts your save here. Paste a save here and press Import." rows={4} />
      <small className="muted">Last saved {Math.max(0, Math.round((Date.now() - store.save.savedAt) / 1000))} seconds ago. Audio starts after your first tap or click.</small>
    </div>
  );
}
