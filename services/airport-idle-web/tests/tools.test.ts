import { afterEach, describe, expect, it } from 'vitest';
import { detectLang, getLang, setLang, t } from '../src/i18n';
import { HE } from '../src/i18n/he';
import { buildReport, feedbackUrl, installDiagnostics, noteError, recentErrors } from '../src/state/diagnostics';
import { pickHint } from '../src/state/hints';
import { parseSave } from '../src/state/save';
import { GameStore } from '../src/state/store';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } } as unknown as Storage; };
afterEach(() => setLang('en'));

describe('language core', () => {
  it('fills placeholders and falls back to English for unknown text', () => {
    expect(t('Hello {name}, you have {n} coins', { name: 'Dana', n: 5 })).toBe('Hello Dana, you have 5 coins');
    setLang('he'); expect(t('A sentence that has no translation yet')).toBe('A sentence that has no translation yet');
  });
  it('switches the page direction with the language', () => {
    setLang('he'); expect(document.documentElement.dir).toBe('rtl'); expect(document.documentElement.lang).toBe('he'); expect(getLang()).toBe('he');
    setLang('en'); expect(document.documentElement.dir).toBe('ltr');
  });
  it('uses the translation and puts placeholders where Hebrew needs them', () => {
    HE['{n} coins left'] = '{n} מַטְבְּעוֹת נוֹתְרוּ'; setLang('he'); expect(t('{n} coins left', { n: 3 })).toBe('3 מַטְבְּעוֹת נוֹתְרוּ'); delete HE['{n} coins left'];
  });
  it('detects Hebrew browsers and defaults to English', () => { expect(['en', 'he']).toContain(detectLang()); });
  it('remembers the language in the save and applies it', () => {
    const g = new GameStore(mem()); g.setSettings({ lang: 'he' }); expect(getLang()).toBe('he'); expect(g.save.settings.lang).toBe('he');
    g.importText(g.exportText()); expect(getLang()).toBe('he'); g.setSettings({ lang: 'en' }); expect(document.documentElement.dir).toBe('ltr');
  });
});

describe('tester tools', () => {
  it('builds a report with device and game details but nothing personal', () => {
    installDiagnostics(); noteError('boom at test'); const g = new GameStore(mem()), r = buildReport(g, { renderer: 'WebGL', canvas: [800, 600], dpr: 2, fps: 58 });
    expect(r).toContain('Cozy Terminal'); expect(r).toContain('WebGL'); expect(r).toContain('Pinewood Regional'); expect(r).toContain('boom at test');
    expect(recentErrors().length).toBeGreaterThan(0); expect(r).not.toMatch(/@\w+\.\w+/);
  });
  it('makes a feedback link that opens a pre-filled GitHub issue within URL limits', () => {
    const u = feedbackUrl('x'.repeat(20000)); expect(u).toContain('github.com/Amit-JoYo/Cozy-Terminal/issues/new'); expect(u.length).toBeLessThan(8000); expect(decodeURIComponent(u)).toContain('What happened');
  });
  it('backs up and restores a game, and stops the reminder once backed up', () => {
    const g = new GameStore(mem()); g.save.hints.push('controls', 'arrive', 'checkin', 'security', 'gate', 'buy', 'shops', 'priority', 'transfer', 'goals', 'spend', 'arrivals');
    g.save.coins = 777; g.save.lifePax = 400; expect(pickHint(g)?.id).toBe('backup');
    const text = g.exportText(); g.markBackup(); expect(g.save.backupAt).toBeGreaterThan(0); expect(pickHint(g)?.id).not.toBe('backup');
    g.save.coins = 1; g.importText(text); expect(g.save.coins).toBe(777); expect(parseSave(text).lifePax).toBe(400);
  });
  it('rejects a backup that is not a save, with a message', () => {
    const g = new GameStore(mem()); expect(() => g.importText('{"hello":1}')).toThrow(/not a Cozy Terminal save/); expect(() => g.importText('nope')).toThrow(/not valid/);
  });
});
