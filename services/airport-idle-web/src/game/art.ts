import { SHOPS } from '../sim/config';

/**
 * Optional hand-made art. Drop PNG files into `public/art/` (see docs/ART-PACK.md) and they replace the generated sprites of the same name;
 * anything missing keeps its generated look. Files are listed in `art/manifest.json`, which the build creates automatically.
 */
const pack = new Map<string, HTMLImageElement>();
export const artCount = () => pack.size;
/** How many numbered variants of a piece exist (decor_statue1, decor_statue2, ...), so each placed piece can look different. */
export function artVariants(base: string) { let n = 0; while (pack.has(base + (n + 1))) n++; return n; }
export const getArt = (...names: string[]) => { for (const n of names) { const i = pack.get(n); if (i) return i; } return null; };

export async function loadArtPack(): Promise<number> {
  try {
    const res = await fetch(new URL('art/manifest.json', document.baseURI).href, { cache: 'no-cache' });
    if (!res.ok || !(res.headers.get('content-type') ?? '').includes('json')) return 0;
    const files = (await res.json()) as string[];
    await Promise.all(files.map(file => new Promise<void>(done => {
      const img = new Image(); img.onload = () => { pack.set(file.replace(/\.\w+$/, '').toLowerCase(), img); done(); }; img.onerror = () => done();
      img.src = new URL('art/' + file, document.baseURI).href;
    })));
  } catch { /* no art pack: the generated sprites are used */ }
  return pack.size;
}

/** Where a piece of art goes inside the generated sprite's canvas (logical units), so art of any resolution lines up with the game. */
export interface ArtSpec { names: string[]; fit: [number, number, number, number]; flipY?: boolean }
/** The six generic storefronts (shop1..shop6) are shared out between the ten shops by what they sell; a shop-specific shop_<id> file still wins. */
const SHOP_ART: Record<string, number> = { news: 1, books: 2, coffee: 3, food: 3, toys: 4, tech: 4, duty: 5, lounge: 5, pharma: 6, spa: 6 };
const VEH: Record<string, [number, number]> = { car: [24, 44], taxi: [24, 44], van: [28, 60], bus: [32, 96] };

/** Maps an internal texture key to the art file that may replace it. All vehicles, people and planes are drawn FACING UP in art files. */
export function artSpec(key: string): ArtSpec | null {
  const dv = /^(dc_(?:plants|fountain|statue|aquarium))(\d+)$/.exec(key);   // a numbered variant of a decor piece
  if (dv) { const base = artSpec(dv[1]); return base && { ...base, names: ['decor_' + dv[1].slice(3) + dv[2], ...base.names] }; }
  switch (key) {
    case 'st_desk': return { names: ['desk'], fit: [2, 2, 18, 36] };
    case 'st_bag': return { names: ['bagdrop'], fit: [2, 2, 18, 36] };
    case 'dc_plants': return { names: ['decor_plants', 'plants'], fit: [0, 0, 30, 30] };
    case 'dc_fountain': return { names: ['decor_fountain', 'fountain'], fit: [0, 0, 54, 54] };
    case 'dc_statue': return { names: ['decor_statue', 'statue'], fit: [0, 0, 32, 32] };
    case 'dc_aquarium': return { names: ['decor_aquarium', 'aquarium'], fit: [0, 0, 60, 28] };
    case 'st_claim': return { names: ['claim'], fit: [2, 2, 28, 98] };
    case 'st_kioskfalse': return { names: ['kiosk'], fit: [3, 3, 18, 26] };
    case 'st_kiosktrue': return { names: ['kiosk_on', 'kiosk'], fit: [3, 3, 18, 26] };
    case 'st_lanefalse': return { names: ['lane'], fit: [6, 4, 100, 42] };
    case 'st_lanetrue': return { names: ['lane_priority', 'lane'], fit: [6, 4, 100, 42] };
    case 'g_tug': return { names: ['tug'], fit: [3, 3, 18, 26] };
    case 'g_cart': return { names: ['cart'], fit: [3, 3, 14, 22] };
    case 'g_loader': return { names: ['loader'], fit: [3, 3, 14, 40] };
    case 'g_fuel': return { names: ['fuel_truck'], fit: [3, 3, 20, 46] };
    case 'g_cab': return { names: ['bridge_cab'], fit: [3, 3, 18, 18] };
    case 'g_train': return { names: ['train'], fit: [6, 6, 420, 38] };
  }
  const shop = /^st_shop_(.+)$/.exec(key);
  if (shop) { const d = SHOPS.find(s => s.id === shop[1]); return { names: ['shop_' + shop[1], 'shop' + (SHOP_ART[shop[1]] ?? 1), 'shop'], fit: [3, 3, 80, 64], flipY: d ? !d.top : false }; }
  const veh = /^v_(car|taxi|van|bus)_/.exec(key);
  if (veh) { const [w, h] = VEH[veh[1]]; return { names: ['vehicle_' + veh[1]], fit: [4, 4, w, h], flipY: true }; }
  return null;
}
