import { describe, expect, it } from 'vitest';
import { HE, HE_PARTS } from '../src/i18n/he';
import { AIRPORTS, CHANNELS, SHOPS, STATION_NAME, TABS, UPGRADES } from '../src/sim/config';
import { PERKS } from '../src/sim/perks';
import { ACHIEVEMENTS } from '../src/state/achievements';
import { TRIALS } from '../src/state/challenges';
import { CITIES_DOMESTIC, CITIES_INTL } from '../src/sim/flightdata';

const sources = import.meta.glob('../src/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const files = Object.entries(sources).filter(([p]) => !p.includes('/i18n/'));

/** Every literal passed to t('...') in the source code. Calls with a ${} template are rejected, because they cannot be looked up. */
function keysIn(src: string) {
  const out: { key: string; bad: boolean }[] = [];
  const re = /(?<![\w$.])t\(\s*(?:'((?:\\.|[^'\\\n])*)'|"((?:\\.|[^"\\\n])*)"|`((?:\\.|[^`\\])*)`)/g;
  for (let m; (m = re.exec(src));) {
    const raw = m[1] ?? m[2] ?? m[3]; const bad = m[3] !== undefined && raw.includes('${');
    out.push({ key: raw.replace(/\\(['"`\\])/g, '$1').replace(/\\n/g, '\n'), bad });
  }
  return out;
}

const LETTER = /[\u05D0-\u05EA]/, MARK = /[\u05B0-\u05BC\u05C1\u05C2\u05C7]/;
const holes = (s: string) => new Set(s.match(/\{\w+\}/g) ?? []);

describe('Hebrew dictionary', () => {
  it('has an entry for every t() key in the code', () => {
    const missing: string[] = [], bad: string[] = [];
    for (const [p, src] of files) for (const { key, bad: b } of keysIn(src)) {
      if (b) bad.push(`${p}: ${key}`); else if (!(key in HE)) missing.push(`${p.replace('../src/', '')}: ${key}`);
    }
    expect(bad, 'template literals with ${} cannot be translated').toEqual([]);
    expect(missing).toEqual([]);
  });
  it('writes every entry in Hebrew with nikud on every word', () => {
    const problems: string[] = [];
    for (const [en, he] of Object.entries(HE)) {
      if (!LETTER.test(he)) { problems.push(`no Hebrew: ${en}`); continue; }
      for (const w of he.split(/[\s/·]+/)) if (LETTER.test(w) && !MARK.test(w)) problems.push(`no nikud in "${w}" (${en})`);
    }
    expect(problems).toEqual([]);
  });
  it('keeps the placeholders of the English text', () => {
    const problems = Object.entries(HE).filter(([en, he]) => { const a = holes(en), b = holes(he); return [...b].some(x => !a.has(x)); }).map(([en]) => en);
    expect(problems).toEqual([]);
  });
  it('has no key defined in two dictionary files', () => {
    const seen = new Map<string, string>(), dup: string[] = [];
    for (const [part, d] of Object.entries(HE_PARTS)) for (const k of Object.keys(d)) { if (seen.has(k)) dup.push(`${k} (${seen.get(k)} and ${part})`); else seen.set(k, part); }
    expect(dup).toEqual([]);
  });
});

describe('Hebrew for game data shown through t(field)', () => {
  const need = (label: string, texts: (string | undefined)[]) => {
    const missing = texts.filter((s): s is string => !!s && !(s in HE));
    expect(missing, label).toEqual([]);
  };
  it('covers airports, upgrades, shops, channels, stations and tabs', () => {
    need('airports', AIRPORTS.flatMap(a => [a.name, a.tagline, a.challenge, a.region]));
    need('upgrades', UPGRADES.flatMap(u => [u.name, u.eff]));
    need('shops', SHOPS.map(s => s.name));
    need('channels', Object.values(CHANNELS).map(c => c.name));
    need('stations', [...Object.values(STATION_NAME), ...TABS]);
    need('cities', [...CITIES_DOMESTIC, ...CITIES_INTL]);
    need('gate states', ['away', 'arriving', 'boarding', 'closing', 'pushback', 'deplane']);
  });
  it('covers perks, achievements and trials', () => {
    need('perks', PERKS.flatMap(p => [p.name, p.desc]));
    need('achievements', ACHIEVEMENTS.flatMap(a => [a.name, a.desc]));
    need('trials', TRIALS.map(x => x.name));
  });
});