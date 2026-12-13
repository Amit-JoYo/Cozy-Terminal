import { AIRPORTS } from '../sim/config';
import type { GameStore } from './store';

declare const __BUILD__: { sha: string; date: string };
export const BUILD = typeof __BUILD__ !== 'undefined' ? __BUILD__ : { sha: 'dev', date: '' };
export const REPO = 'Amit-JoYo/Cozy-Terminal';

interface Logged { at: string; msg: string }
const errors: Logged[] = [];
export function noteError(msg: string) {
  errors.push({ at: new Date().toISOString().slice(11, 19), msg: msg.slice(0, 300) });
  if (errors.length > 12) errors.shift();
}
export const recentErrors = (): Logged[] => [...errors];

/** Remember uncaught errors so they can be attached to a bug report. Call once at start-up. */
export function installDiagnostics() {
  if (typeof window === 'undefined') return;
  window.addEventListener('error', e => noteError(`${e.message} (${(e.filename || '').split('/').pop()}:${e.lineno})`));
  window.addEventListener('unhandledrejection', e => noteError('Promise: ' + String((e.reason && (e.reason as Error).message) || e.reason)));
}

export interface GfxInfo { renderer: string; canvas: [number, number]; dpr: number; fps: number }

/** A plain-text summary of the device and the game, for bug reports. It never contains personal data. */
export function buildReport(store: GameStore, gfx: GfxInfo | null, extra?: string): string {
  const s = store.save, w = store.world, nav = typeof navigator !== 'undefined' ? navigator : null, sc = typeof screen !== 'undefined' ? screen : null;
  const own = AIRPORTS.filter(a => s.airports[a.id].unlocked).map(a => a.id).join(', ');
  const lines = [
    `Cozy Terminal ${BUILD.sha}${BUILD.date ? ' (' + BUILD.date + ')' : ''}`,
    `Page: ${typeof location !== 'undefined' ? location.href.split('#')[0] : ''}`,
    `Device: ${nav?.userAgent ?? 'unknown'}`,
    `Screen: ${sc ? `${sc.width}x${sc.height}` : '?'}, window ${typeof innerWidth !== 'undefined' ? `${innerWidth}x${innerHeight}` : '?'}, touch ${nav ? nav.maxTouchPoints : '?'}`,
    gfx ? `Graphics: ${gfx.renderer}, canvas ${gfx.canvas[0]}x${gfx.canvas[1]}, pixel ratio ${gfx.dpr}, ${gfx.fps} fps, sharp mode ${s.settings.hiDpi ? 'on' : 'off'}` : 'Graphics: not started',
    `Game: ${w.def.name}, day ${w.ap.day}, level ${w.level}, coins ${Math.round(s.coins)}, diamonds ${s.gems}, speed ${store.speed}${store.paused ? ' (paused)' : ''}, language ${s.settings.lang}`,
    `Airports owned: ${own}; passengers served ${s.lifePax}; passengers on screen ${w.pax.length}`,
  ];
  if (extra) lines.push(extra);
  const errs = recentErrors();
  lines.push(errs.length ? 'Recent errors:\n' + errs.map(e => `  ${e.at} ${e.msg}`).join('\n') : 'Recent errors: none');
  return lines.join('\n');
}

/** Opens a new GitHub issue with the report already filled in (people can also paste the report anywhere else). */
export function feedbackUrl(report: string, title = 'Playtest feedback'): string {
  const body = `**What happened / what I think**\n\n\n**What I expected**\n\n\n**Details (added automatically)**\n\`\`\`\n${report}\n\`\`\`\n`;
  return `https://github.com/${REPO}/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body.slice(0, 6000))}`;
}

export async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* fall back below */ }
  try {
    const ta = document.createElement('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select();
    const ok = document.execCommand('copy'); ta.remove(); return ok;
  } catch { return false; }
}
export function downloadText(name: string, text: string) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}
