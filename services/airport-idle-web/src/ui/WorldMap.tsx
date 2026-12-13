import { memo, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactElement } from 'react';
import { Button } from '@fluentui/react-components';
import { AIRPORTS, airportById } from '../sim/config';
import type { AirportDef } from '../sim/config';
import { termLevel } from '../sim/stats';
import { fmt, fmtShort } from '../sim/util';
import { Icon } from './icons';
import { useStore } from './hooks';
import { t } from '../i18n';
import './worldmap.css';

/* ---------- map art: hand-authored low-poly land in lon/lat, projected like the pins ---------- */
const px = (lon: number) => (lon + 180) / 360 * 1000;
const py = (lat: number) => (90 - lat) / 180 * 500;
const pts = (s: string) => s.trim().split(/\s+/).map(p => { const [a, b] = p.split(',').map(Number); return `${px(a).toFixed(1)},${py(b).toFixed(1)}`; });
const poly = (s: string) => `M${pts(s).join('L')}Z`;

const LAND: Record<string, string> = {
  northAmerica: '-168,66 -162,70 -156,71.3 -141,69.6 -128,70 -115,68.8 -100,68 -95,71 -88,68 -82,69 -85,66 -90,64 -94,60 -93,58 -88,56 -82,55 -80,51.5 -78,55 -77,60 -72,61.5 -70,59 -64,60 -61,56 -56,52 -60,50 -66,50 -64,47 -61,45.5 -66,44 -70,43.5 -70,41.7 -73.5,40.6 -74,39.7 -75.2,38.5 -75.5,35.2 -79,33.5 -81,31 -80,27 -80.3,25.2 -82,26.5 -82.8,29 -84,30 -87,30.3 -89.5,30 -91,29.2 -94,29.5 -97,27.5 -97.5,24 -97.8,22 -96,19 -94.5,18.2 -91,18.8 -90.5,21 -87,21.5 -87.5,18 -88.5,16 -84,15.8 -83.5,11 -81.5,9 -79.5,9.5 -77.5,8.5 -78,7.5 -80.5,7.2 -83,8.5 -86,11 -88,13 -92,14.5 -96,15.8 -101,17.5 -105.5,20 -105.5,22.5 -108,25 -111,28 -113.5,31.5 -114.8,31 -112.5,27 -110,23 -112,24.5 -114.5,28 -117,32.5 -120.5,34.5 -122.5,37.5 -124.2,40.5 -124,46.2 -124.7,48.4 -127,50.5 -130,54 -134,57 -138,59 -146,60.5 -152,59.5 -154,57.5 -160,55.5 -164,54.8 -158,57.5 -162,59 -165,61.5 -166,64 -168,65.5',
  greenland: '-72,78.5 -66,81 -55,82.2 -38,83.5 -25,83 -17,81.5 -18,77 -20,74.5 -22,71 -26,68.5 -32,68 -39,65.6 -42,62.5 -44,60.2 -48,61 -51.5,64 -53.5,67 -54,70 -52,71.5 -55.5,73 -58,75.5 -66,76.5',
  baffin: '-62,66.5 -66,62.8 -72,63 -77,65 -72,68 -78,70.5 -88,71 -90,73.5 -80,73.8 -70,72 -66,69',
  victoria: '-118,70 -105,69.5 -101,70 -104,72.5 -115,73 -119,71.5',
  ellesmere: '-95,77.5 -80,76.5 -62,82 -80,83 -95,80',
  cuba: '-85,22 -82,23.2 -78,22.4 -74.2,20.3 -77.5,19.8 -80,21.8 -84,21.8',
  hispaniola: '-74.4,18.4 -72,19.9 -69,19.6 -68.4,18.4 -71,17.8',
  jamaica: '-78.4,18.2 -77,18.5 -76.2,18 -77.5,17.8',
  puertoRico: '-67.2,18.5 -65.6,18.4 -65.7,18 -67.1,18',
  iceland: '-24,65.5 -22,66.4 -18,66.2 -14.5,66.2 -13.6,65 -15,64.3 -18,63.4 -22,63.8 -24,64.5',
  britain: '-5.5,50 1.5,51 1.7,52.8 -0.2,54 -1.8,55.5 -2,57.5 -4,58.6 -6,58 -5.5,56 -4.8,54.7 -3,54.5 -3.2,53.4 -4.5,53 -4,52 -5.2,51.7 -3,51.3 -4.5,50.4',
  ireland: '-10,51.7 -6.2,52.2 -6,54.2 -7.5,55.3 -9.5,54.2 -10,53',
  eurasia: '-9,37 -9.5,39 -9,43 -2,43.5 -1.5,46 -4.7,48.5 -1.5,49.7 1.5,50.9 4,51.5 5,53.3 8.5,53.7 8.5,57 10.5,57.7 10.5,55.5 12,54.2 14,54 18,54.8 21,55.3 21.2,57 23.5,57.5 24.2,59.4 29,60 25,60.3 22.5,60 21.5,61.5 21.5,63 25,65 22,65.8 19,63.5 17.5,60.8 18.5,59.5 16.5,57 14.5,56 12.8,55.5 11.5,58.5 10.5,59.5 8,58 5.5,59 5,61.5 8,63.5 12,66 15,68.3 19,70 25,71.1 31,70.3 33,69.3 41,66.5 40,67.5 44,66.5 44,68.5 54,68.5 60,69 66,69.5 69,73 74,72.5 80,73.5 87,75 98,76.2 105,77.5 113,74 125,73.5 130,71 140,72.5 150,71.5 160,69.5 170,70 180,68.8 180,65 178,62 173,61.5 166,60 163.5,57 162.5,55 160,53 156.7,51 156,53 155.5,57 159,60.5 154,59.5 143,59.3 137,54.8 140,53 141,50 140.5,48 135,43.5 131,42.5 129.5,41 128,39.5 129.5,37 129,35.2 126.5,34.7 126.5,37.5 125,38.5 124.5,39.8 121.5,39 121.5,40.8 118,39 119,37.2 122.5,37.2 120,36 119.5,34.5 121.8,32 121.9,30.8 122,29.5 120,26.5 118,24.5 115,22.8 113.5,22.2 110.5,21 108.5,21.7 106.7,20.5 105.7,19 108.8,15.5 109.3,12 107,10.4 105,8.7 103,10.5 102.5,12 100.5,13.3 99.2,10 101,6.5 103.4,4 104.2,1.4 103,2 101,3.5 100.3,6 98.3,8 98.5,10.5 97.7,16.5 94.5,16 94.5,18.5 92,21 91,22.5 89,21.8 86.5,20.3 84.5,18.3 80.3,15.5 80.2,13 79.8,10.3 77.5,8.1 76.3,9.8 74.8,12.8 72.8,19 72.5,21.5 70.5,20.8 68.8,22.4 70,24 67,24.8 62,25.2 57.2,25.7 56.5,27 54,26.6 51.5,28 50,30 48.5,30 48,29.8 48.5,28 50,26.3 50.6,25.3 51,24.6 51.6,24.7 54,24.1 56,25.2 56.4,24.8 58.7,23.6 59.8,22.4 58.5,20.4 57.7,19 55.5,17.5 52.5,16.2 49,14.4 45,12.8 43.3,12.7 42.7,15 41,19 38.8,22 37,25 35,28 34.3,27.8 34.8,29.5 32.5,29.9 32.5,31.2 34.7,31.8 35.2,33.5 36,35.8 35.8,36.8 33,36.2 30.5,36.5 27.5,36.7 26.5,38.5 26.5,40.5 24,40.8 22.8,40.2 24,38 22.5,36.5 21.2,37.5 20,39.5 19.5,41.8 16.5,43.5 14,45 13.5,45.7 12.3,45.2 13.5,43.5 16,41.9 18.5,40.2 17,39.5 16.5,38.5 15.7,37.9 15.8,38.5 15.6,40 14,40.8 12,41.7 10.5,43 9,44.4 7,43.7 4.5,43.4 3,42.5 3.2,41.8 0.7,40.7 0,39.5 -0.5,38.3 -1.5,37.2 -4.5,36.7 -5.6,36 -6.3,36.7',
  chukotka: '-180,68.8 -176,67.5 -170,66 -171,64.5 -178,64.7 -180,65',
  sakhalin: '142,46 143.2,49 143,53.5 142.2,54 141.9,50',
  japan: '130,31.5 131.5,31.4 132,33.2 135,33.5 136.8,34.3 139,34.7 140.9,35.7 141.1,38.3 142,39.5 141.5,41.5 140,41 140,39.5 139,37.8 136.8,37 136,35.7 132.5,35.5 130.9,34.3 129.7,33.2',
  hokkaido: '140,42 141.5,42.6 143.5,42 145.5,43.3 144,44 141.8,45.4 141.5,43.5 140.3,43',
  taiwan: '120.1,23 121,25.1 122,25 121.6,23.2 120.9,21.9',
  hainan: '108.7,19.2 110.5,20.1 111,19.5 109.5,18.2',
  sriLanka: '79.8,9.8 81.8,8 81.2,6.3 80,6 79.7,8',
  sicily: '12.5,38 15.6,38.3 15.1,36.7 12.6,37.5',
  sardinia: '8.2,41 9.7,41.2 9.6,39.2 8.4,39',
  africa: '32.5,31.2 30,31.2 25,31.7 20.5,32.6 19,30.3 15,32.3 11,33.2 10.2,34.5 11,37.2 9.5,37.3 5,36.8 1,36.5 -2,35.2 -5.8,35.8 -6.5,34 -9.5,31 -10,29 -13,27.5 -16,23.8 -17,21 -16.5,19 -16.7,15.5 -17.5,14.7 -16,12.5 -14,10.5 -13,8.5 -11,7 -8,4.5 -4,5.2 0,5.8 2.5,6.3 4.5,6.2 6,4.3 8.5,4.5 9.8,3.5 9.5,2 9.2,-1 11.5,-4 12.3,-6 13.5,-9 13.2,-12 12,-17 11.8,-18 14.5,-22.5 15,-26.5 16.5,-28.6 18.2,-32 18.5,-34.3 20,-34.8 25.5,-34 28,-32.8 31,-29.8 32.8,-26.5 35,-24 35.5,-21 34.8,-19.7 37,-17.8 40.5,-15 40.5,-11 39.2,-7 39,-5 41.5,-1.5 44,1.8 48,5 51,10.5 51.2,11.8 48,11.2 44,10.4 43.3,11.7 41,14.5 39,16 37.2,19.5 35.5,24 34,27 33,28.5 32.6,29.9',
  madagascar: '49.3,-12 50.4,-15.5 49.5,-17.5 47.2,-24.5 45,-25.5 43.7,-23 44.4,-19.5 46.3,-15.8 48,-13.5',
  southAmerica: '-77.3,8.6 -75.5,10.5 -72,12 -71.3,11 -70,12.2 -68,10.6 -64,10.6 -62,10.7 -60.5,8.5 -57,6 -53,5.5 -51,4.2 -50,1.5 -48,-1 -44.5,-2.5 -40,-2.8 -35.2,-5.5 -34.8,-8 -37,-11.5 -39,-14 -39,-17.5 -40.5,-20.5 -42,-23 -45,-23.8 -48.5,-26 -48.7,-28.5 -50.5,-31 -52.5,-33.5 -54.9,-34.9 -57,-35 -58.4,-34.5 -57,-36.5 -57.5,-38.2 -62,-39 -62.2,-41 -65,-41 -63.5,-42.8 -65.5,-45 -67.5,-46.5 -66,-48 -68.5,-50.2 -68.5,-52.4 -65.5,-54.8 -68,-55.3 -71,-54.5 -74,-52 -75.5,-48.5 -73.8,-44 -73.5,-41 -73.4,-37 -71.7,-33 -71.5,-30 -70.5,-24 -70.3,-18.5 -75,-15.5 -77.5,-12 -79.5,-8 -81,-5.5 -80,-3 -80.8,-1 -80,1 -78.8,1.8 -77.5,4 -77.4,6.5 -77.7,8',
  sumatra: '95.3,5.6 98,4 104,-1.5 106,-3 105.5,-5.8 102,-4 98.5,0.5 96,3',
  java: '105.2,-6.8 108,-6.3 114.5,-7.7 114.5,-8.7 108,-7.8 105.5,-7',
  borneo: '109,1.8 111.5,1.5 113,3.2 115,5 117.5,6.8 119,5 118,1.5 117.5,-0.5 116.5,-3.8 114,-4 111.5,-3.2 110,-2.5 109.2,-0.5',
  sulawesi: '119.8,0.9 124.8,1.5 123,0.3 121.7,0.5 123,-1 121.4,-1.8 122.8,-4.2 121.5,-4.8 120.5,-3 120.3,-5.6 119.5,-5 119.7,-1.5',
  newGuinea: '131,-0.8 134,-0.8 138,-1.6 141,-2.6 145,-4.8 147.5,-6 147.8,-8 150.5,-10.5 147,-10 144,-7.8 141,-9.2 138,-8.3 137.8,-5 135,-4 132.8,-4 131.2,-2.5',
  luzon: '120.5,18.5 122.3,18.3 122,16 121.6,14 124,13 121,13.7 120,14.7 120.4,16.4',
  mindanao: '122,7 123.5,8.5 125.3,9.8 126.5,7.5 125.5,5.8 123.5,7.2',
  australia: '113.5,-22 114,-26 115,-30 115,-34 118,-35 123,-34 126,-32.3 131,-31.5 134,-32.7 135.5,-34.8 137.8,-33 138,-35.5 140,-37.7 144,-38.4 146.3,-39.1 150,-37.5 151,-34 153,-31 153.6,-28.5 153,-25.5 150.8,-23 149,-20.3 146.2,-18.8 145.4,-15 143.8,-14 142.5,-10.8 141.5,-13 141.5,-17.5 140,-17.6 137,-16 135.5,-14.8 136.8,-12.2 133,-11.5 131,-12.2 129.5,-14.8 127,-14 125,-15 122,-17.5 121,-19.5 117,-20.5 114.5,-21.8',
  tasmania: '144.7,-40.7 148.3,-40.9 147.8,-43.2 146,-43.5',
  nzNorth: '172.7,-34.5 174.5,-36 176.5,-37.5 178.5,-37.7 177,-39.5 175.2,-41.5 174.8,-39.7 173.8,-39.2 174.6,-37.5 173,-35.2',
  nzSouth: '172.7,-40.5 174.3,-41.5 173,-43.5 171,-44.5 169,-46.5 166.5,-46 168,-44 171,-42.5 172.2,-41',
};
const ICE = ['greenland', 'baffin', 'ellesmere', 'victoria'];
const ANTARCTICA = '-180,-78 -150,-76 -120,-73.5 -100,-73.2 -85,-73 -74,-72 -67,-67.5 -61,-64.2 -58,-63.8 -62,-68 -60,-71 -45,-77 -30,-76 -20,-72 0,-70 30,-69.5 60,-67.5 70,-69 90,-66 110,-66 130,-66 150,-69 165,-71.5 170,-77 180,-78 180,-90 -180,-90';
const PATCHES: { cls: string; d: string }[] = [
  { cls: 'sand', d: '-17,21 -12,27 -5,31 10,32 25,31 33,28 37,22 30,15 15,14 5,15 -5,16 -16,17' },
  { cls: 'sand', d: '36,29 43,29 48,28 52,24 56,22 55,17 48,15 43,16 38,22' },
  { cls: 'sand', d: '-117,36 -110,37 -106,32 -112,31 -116,33' },
  { cls: 'sand', d: '88,45 100,43 112,43 118,42 110,38 98,37 90,40' },
  { cls: 'sand', d: '15,-18 24,-17 25,-26 20,-29 16,-25' },
  { cls: 'sand', d: '-71,-18 -68,-20 -68,-27 -70.5,-27' },
  { cls: 'red', d: '121,-20 130,-15 140,-19 141,-27 137,-32 127,-31 122,-27' },
  { cls: 'forest', d: '-74,-3 -62,3 -52,0 -52,-9 -62,-12 -72,-9' },
  { cls: 'forest', d: '11,3 24,4 30,0 26,-6 14,-6' },
  { cls: 'forest', d: '60,62 100,66 130,64 130,56 100,52 60,55' },
  { cls: 'forest', d: '-130,62 -100,60 -80,52 -90,50 -120,52' },
  { cls: 'forest', d: '98,22 108,22 108,12 100,8 98,16' },
  { cls: 'forest', d: '-88,40 -78,45 -70,45 -76,35 -86,33' },
];
const PEAKS: [number, number][] = [[-114, 51], [-111, 46.5], [-108, 41], [-81, 38.5], [-72, -8], [-69.5, -18], [-70, -30], [-72.5, -42], [11, 47.6], [4.5, 45.6], [13.5, 46.6], [60.5, 58], [60.5, 64], [76, 34], [83, 30], [90, 28.5], [-5, 31.5], [37, 9]];
const CLOUDS: { y: number; s: number; dur: number; delay: number }[] = [
  { y: 52, s: 1, dur: 140, delay: -30 }, { y: 150, s: .8, dur: 170, delay: -110 }, { y: 255, s: 1.15, dur: 190, delay: -60 },
  { y: 365, s: .9, dur: 150, delay: -20 }, { y: 205, s: .7, dur: 210, delay: -150 }, { y: 100, s: .85, dur: 180, delay: -90 },
];
const WAVES: [number, number][] = [[60, 250], [110, 330], [210, 300], [375, 250], [420, 330], [480, 395], [585, 280], [610, 395], [700, 270], [760, 140], [740, 420], [930, 215], [940, 100], [980, 400], [140, 430], [30, 120], [330, 60], [520, 40], [880, 40], [230, 90], [455, 205], [920, 280]];

const landPaths = Object.values(LAND).map(poly);
const icePaths = ICE.map(k => poly(LAND[k]));
const antPath = poly(ANTARCTICA);
const peakPath = (lon: number, lat: number) => { const x = px(lon), y = py(lat); return `M${(x - 5).toFixed(1)},${y.toFixed(1)}L${x.toFixed(1)},${(y - 8).toFixed(1)}L${(x + 5).toFixed(1)},${y.toFixed(1)}Z`; };
const cloudPath = 'M-34,6c-9,0-12-9-5-12 1-9 12-11 17-5 4-8 18-8 21 1 9-3 15 4 11 11z';

const MapArt = memo(function MapArt() {
  const grid: ReactElement[] = [];
  for (let lon = -150; lon <= 150; lon += 30) grid.push(<line key={'x' + lon} x1={px(lon)} x2={px(lon)} y1="0" y2="500" />);
  for (let lat = -60; lat <= 60; lat += 30) grid.push(<line key={'y' + lat} x1="0" x2="1000" y1={py(lat)} y2={py(lat)} className={lat === 0 ? 'eq' : ''} />);
  return (
    <svg className="wm-svg" viewBox="0 0 1000 500" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <defs>
        <linearGradient id="wm-sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#d8f0ee" /><stop offset=".55" stopColor="#b5dfe3" /><stop offset="1" stopColor="#8fc3d1" /></linearGradient>
        <radialGradient id="wm-glow" cx=".5" cy=".45" r=".75"><stop offset=".6" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#3b7f93" stopOpacity=".28" /></radialGradient>
        <linearGradient id="wm-landg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#e1e6bd" /><stop offset=".5" stopColor="#d3e1a8" /><stop offset="1" stopColor="#c9dd9e" /></linearGradient>
        <filter id="wm-blur" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="3" /></filter>
        <clipPath id="wm-clip">{landPaths.map((d, i) => <path key={i} d={d} />)}</clipPath>
      </defs>
      <rect width="1000" height="500" fill="url(#wm-sea)" />
      <g className="wm-grid">{grid}</g>
      <g className="wm-waves">{WAVES.map(([x, y], i) => <path key={i} d={`M${x},${y}q4,-4 8,0t8,0`} />)}</g>
      <g className="wm-shelf">{landPaths.map((d, i) => <path key={i} d={d} />)}<path d={antPath} /></g>
      <g className="wm-shadow" filter="url(#wm-blur)" transform="translate(0,4)">{landPaths.map((d, i) => <path key={i} d={d} />)}<path d={antPath} /></g>
      <g className="wm-edge">{landPaths.map((d, i) => <path key={i} d={d} />)}</g>
      <g className="wm-land">{landPaths.map((d, i) => <path key={i} d={d} fill="url(#wm-landg)" />)}</g>
      <g clipPath="url(#wm-clip)">
        {PATCHES.map((p, i) => <path key={i} d={poly(p.d)} className={'wm-patch ' + p.cls} />)}
        {icePaths.map((d, i) => <path key={i} d={d} className="wm-ice" />)}
      </g>
      <path d={antPath} className="wm-ice wm-ant" />
      <g className="wm-peaks">{PEAKS.map(([a, b], i) => <path key={i} d={peakPath(a, b)} />)}</g>
      <g className="wm-clouds">{CLOUDS.map((c, i) => <g key={i} transform={`translate(0,${c.y}) scale(${c.s})`}><path className="wm-cloud" d={cloudPath} style={{ animationDuration: c.dur + 's', animationDelay: c.delay + 's' }} /></g>)}</g>
      <rect width="1000" height="500" fill="url(#wm-glow)" />
    </svg>
  );
});

/* ---------- helpers ---------- */
const SHORT: Record<string, string> = { pinewood: 'Pinewood', harbor: 'Harbor City', summit: 'Summit', sunport: 'Sunport', lagoon: 'Lagoon', frostgate: 'Frostgate', dragon: 'Dragon Bay', outback: 'Outback' };
const LABEL_SIDE: Record<string, string> = { pinewood: 'bottom', harbor: 'right', summit: 'right', sunport: 'bottom', lagoon: 'right', frostgate: 'left', dragon: 'bottom', outback: 'left' };
const shortName = (a: AirportDef) => t(SHORT[a.id] ?? a.name.split(' ')[0]);

type Status = 'active' | 'owned' | 'sale' | 'locked';
const STATUS_ICON: Record<Status, string> = { active: 'plane', owned: 'home', sale: 'coin', locked: 'lock' };
const statusText = (s: Status) => s === 'active' ? t('You are here') : s === 'owned' ? t('Owned') : s === 'sale' ? t('For sale') : t('Locked');
const reqText = (a: AirportDef) => a.requires ? t('{name} terminal level {n}', { name: t(airportById(a.requires.airport).name), n: a.requires.level }) : '';

function eventWarnings(a: AirportDef): { icon: string; text: string }[] {
  const out: { icon: string; text: string }[] = [];
  if (a.events.storm >= 1.5) out.push({ icon: 'storm', text: t('Frequent storms') });
  if (a.events.rush >= 2) out.push({ icon: 'clock', text: t('Constant rush hours') });
  if (a.events.strike >= 1.2) out.push({ icon: 'bolt', text: t('Staff breaks') });
  return out;
}

function arc(a: AirportDef, b: AirportDef) {
  const x1 = a.geo.x, y1 = a.geo.y, x2 = b.geo.x, y2 = b.geo.y, dist = Math.hypot(x2 - x1, y2 - y1);
  const lift = Math.min(dist * 0.3, 95);
  return { d: `M${x1},${y1}Q${(x1 + x2) / 2},${(y1 + y2) / 2 - lift} ${x2},${y2}`, dist };
}

type Info = { def: AirportDef; st: ReturnType<ReturnType<typeof useStore>['airportStatus']>; status: Status; level: number };

/* ---------- main component ---------- */
export function WorldMap() {
  const store = useStore();
  const rootRef = useRef<HTMLDivElement>(null);
  const [sel, setSel] = useState(() => store.save.active);
  const [won, setWon] = useState<string | null>(null);
  const reduced = store.settings.reduced || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const active = store.save.active, coins = store.save.coins;

  useEffect(() => {
    rootRef.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') store.openWorld(false); };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [store]);

  useEffect(() => {
    if (!won) return;
    const timer = setTimeout(() => store.openWorld(false), reduced ? 0 : 1100);
    return () => clearTimeout(timer);
  }, [won, reduced, store]);

  const info: Info[] = AIRPORTS.map(def => {
    const st = store.airportStatus(def);
    const status: Status = !st.unlocked ? (st.reqMet ? 'sale' : 'locked') : def.id === active ? 'active' : 'owned';
    return { def, st, status, level: st.unlocked ? termLevel(st.ap.pax, def) : 0 };
  });
  const byId = Object.fromEntries(info.map(i => [i.def.id, i]));
  const owned = info.filter(i => i.st.unlocked), ready = info.filter(i => !i.st.unlocked && i.st.affordable).length;
  const income = owned.reduce((s, i) => s + i.st.ap.rate, 0);
  const cur = byId[sel] ?? byId[active];

  const routes = useMemo(() => AIRPORTS.filter(a => a.requires).map(a => ({ a, from: airportById(a.requires!.airport), ...arc(airportById(a.requires!.airport), a) })), []);

  const buy = (id: string) => { if (store.unlockAirport(id)) setWon(id); };
  const visit = (id: string) => { store.switchAirport(id); store.openWorld(false); };

  const aria = (i: Info) => {
    const name = t(i.def.name);
    if (i.status === 'active') return t('{name}, you are here, terminal level {n}', { name, n: i.level });
    if (i.status === 'owned') return t('{name}, owned, terminal level {n}', { name, n: i.level });
    if (i.status === 'sale') return t('{name}, for sale, {price} coins', { name, price: fmt(i.def.unlockCost) });
    return t('{name}, locked, requires {req}', { name, req: reqText(i.def) });
  };

  return (
    <div className={'worldmap' + (reduced ? ' wm-calm' : '')} ref={rootRef} tabIndex={-1} role="dialog" aria-label={t('World map')}
      onKeyDown={e => { if (e.code === 'Space') e.stopPropagation(); }}>
      <div className="wm-bar">
        <div className="wm-title">
          <span className="wm-globe"><Icon n="globe" size={22} /></span>
          <div className="wm-titletext">
            <h2>{t('World map')}</h2>
            {ready > 0
              ? <small className="wm-ready"><Icon n="star" size={13} fill /> {ready === 1 ? t('{n} airport ready to buy', { n: ready }) : t('{n} airports ready to buy', { n: ready })}</small>
              : <small>{t('{n} of {total} airports open', { n: owned.length, total: AIRPORTS.length })}</small>}
          </div>
        </div>
        <div className="wm-stats">
          <div className="wm-stat" title={t('Passive income of all your airports')}><Icon n="plane" size={16} /><b>+{fmtShort(income)}</b><small>{t('coins/min')}</small></div>
          <div className="wm-stat coin"><Icon n="coin" size={16} /><b>{fmtShort(coins)}</b><small>{t('coins')}</small></div>
        </div>
        <button className="wm-close" onClick={() => store.openWorld(false)} aria-label={t('Close world map')}><Icon n="close" size={20} /></button>
      </div>

      <div className="wm-body">
        <div className="wm-left">
          <div className="wm-map">
            <div className="wm-zoom">
            <MapArt />
            <svg className="wm-svg wm-routes" viewBox="0 0 1000 500" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
              {routes.map(r => {
                const a = byId[r.a.id], f = byId[r.from.id], both = a.st.unlocked && f.st.unlocked;
                const hot = r.a.id === sel || r.from.id === sel;
                return both
                  ? (
                    <g key={r.a.id}>
                      <path d={r.d} className="wm-under" />
                      <path d={r.d} className={'wm-route owned' + (hot ? ' hot' : '')} />
                      {!reduced && (
                        <g className="wm-jet"><path d="M8,0L-5,-5.5L-2.5,0L-5,5.5Z" /><animateMotion path={r.d} dur={Math.round(r.dist / 38) + 's'} repeatCount="indefinite" rotate="auto" /></g>
                      )}
                    </g>
                  )
                  : (
                    <g key={r.a.id}>
                      <path d={r.d} className="wm-under" />
                      <path d={r.d} className={'wm-route path' + (a.st.reqMet ? ' ready' : '') + (hot ? ' hot' : '')} />
                    </g>
                  );
              })}
            </svg>
            <div className="wm-pins">
              {info.map(i => {
                const { def, status } = i, isNew = !i.st.unlocked && i.st.affordable;
                return (
                  <button key={def.id} type="button" aria-label={aria(i)} aria-pressed={sel === def.id}
                    className={`wm-pin p-${def.id} ${status}${sel === def.id ? ' sel' : ''}${isNew ? ' new' : ''}`}
                    style={{ left: def.geo.x / 10 + '%', top: def.geo.y / 5 + '%' }} onClick={() => setSel(def.id)}>
                    <span className="wm-hit" />
                    {status === 'active' && <span className="wm-ring" />}
                    <span className="wm-dot"><Icon n={STATUS_ICON[status]} size={18} /></span>
                    {isNew && <span className="wm-new">{t('NEW')}</span>}
                    <span className={`wm-label ${LABEL_SIDE[def.id] ?? 'bottom'}`}>
                      <b>{shortName(def)}</b>
                      {status === 'sale' && <small className="price">{fmtShort(def.unlockCost)}</small>}
                      {(status === 'owned' || status === 'active') && <small className="lvl">{t('Lv {n}', { n: i.level })}</small>}
                    </span>
                  </button>
                );
              })}
              {won && <WinBurst def={airportById(won)} />}
            </div>
            </div>
            {won && <div className="wm-won" role="status"><Icon n="star" size={20} fill /> {t('Welcome to {name}!', { name: t(airportById(won).name) })}</div>}
          </div>

          <nav className="wm-list" aria-label={t('Airports')}>
            {info.map(i => (
              <button key={i.def.id} type="button" className={`wm-chip ${i.status}${sel === i.def.id ? ' sel' : ''}`} aria-pressed={sel === i.def.id} aria-label={aria(i)}
                onClick={() => setSel(i.def.id)}>
                <span className="wm-chipicon"><Icon n={STATUS_ICON[i.status]} size={14} /></span>
                <span className="wm-chipname">{shortName(i.def)}</span>
                {!i.st.unlocked && i.st.affordable && <span className="wm-chipnew" />}
              </button>
            ))}
          </nav>
        </div>

        <Detail key={cur.def.id} info={cur} coins={coins} onBuy={buy} onVisit={visit} />
      </div>
    </div>
  );
}

function WinBurst({ def }: { def: AirportDef }) {
  return (
    <span className="wm-burst" style={{ left: def.geo.x / 10 + '%', top: def.geo.y / 5 + '%' }} aria-hidden="true">
      {Array.from({ length: 14 }, (_, k) => <i key={k} style={{ '--a': k * (360 / 14) + 'deg', '--d': 34 + (k % 3) * 14 + 'px' } as CSSProperties} />)}
    </span>
  );
}

function Detail({ info, coins, onBuy, onVisit }: { info: Info; coins: number; onBuy: (id: string) => void; onVisit: (id: string) => void }) {
  const store = useStore();
  const { def, st, status, level } = info;
  const s = def.slots, warns = eventWarnings(def);
  const req = def.requires, reqDef = req ? airportById(req.airport) : null;
  const reqLevel = req ? termLevel(store.save.airports[req.airport].pax, reqDef!) : 0;
  const missing = def.unlockCost - coins;
  const head: CSSProperties = { background: `linear-gradient(135deg, ${def.palette.grass}, ${def.palette.plaza})` };

  let action: ReactElement;
  if (status === 'active') action = <Button size="large" appearance="primary" disabled className="wm-action" icon={<Icon n="plane" size={18} />}>{t('You are here')}</Button>;
  else if (status === 'owned') action = <Button size="large" appearance="primary" className="wm-action" icon={<Icon n="plane" size={18} />} onClick={() => onVisit(def.id)}>{t('Visit')}</Button>;
  else if (st.affordable) action = <Button size="large" appearance="primary" className="wm-action wm-buy" icon={<Icon n="coin" size={18} />} onClick={() => onBuy(def.id)}>{t('Buy for {price} coins', { price: fmtShort(def.unlockCost) })}</Button>;
  else if (st.reqMet) action = <Button size="large" disabled className="wm-action" icon={<Icon n="coin" size={18} />}>{t('Need {n} more coins', { n: fmtShort(missing) })}</Button>;
  else action = <Button size="large" disabled className="wm-action" icon={<Icon n="lock" size={18} />}>{t('Locked')}</Button>;

  return (
    <aside className="wm-card" aria-label={t('{name} details', { name: t(def.name) })}>
      <div className="wm-cardbody">
        <div className={`wm-cardhead ${status}`} style={head}>
          <span className="wm-badge"><Icon n={STATUS_ICON[status]} size={13} /> {statusText(status)}</span>
          <h3>{t(def.name)}</h3>
          <small>{t(def.region)}</small>
        </div>
        <p className="wm-tag">{t(def.tagline)}</p>
        <p className="wm-challenge"><b>{t('Challenge:')}</b> {t(def.challenge)}</p>
        <div className="wm-facts">
          <span><Icon n="plane" size={14} />{t('{n} gates', { n: s.gates })}</span>
          <span><Icon n="shield" size={14} />{t('{n} lanes', { n: s.lanes })}</span>
          <span><Icon n="desk" size={14} />{t('{n} desks', { n: s.desks })}</span>
          <span><Icon n="bag" size={14} />{t('{n} shop slots', { n: s.shopsPerRow * 2 })}</span>
          <span className="money"><Icon n="coin" size={14} />{t('income x{n}', { n: +def.incomeMul.toFixed(2) })}</span>
        </div>
        <div className="wm-warns">
          {warns.length > 0 ? warns.map(w => <span key={w.text}><Icon n={w.icon} size={14} />{w.text}</span>) : <span className="calm">{t('Calm skies, no special hazards')}</span>}
        </div>

        {st.unlocked ? (
          <div className="wm-kpis">
            <div><small>{t('Terminal level')}</small><b>{level}</b></div>
            <div><small>{t('Passengers')}</small><b>{fmtShort(st.ap.pax)}</b></div>
            <div><small>{t('Coins / min')}</small><b>{fmtShort(st.ap.rate)}</b></div>
          </div>
        ) : (
          <div className="wm-unlock">
            <div className="wm-price"><Icon n="coin" size={18} /><b>{fmt(def.unlockCost)}</b><small>{t('coins to open')}</small></div>
            {req && (
              <div className={'wm-req' + (st.reqMet ? ' met' : '')}>
                <div className="wm-reqtext"><Icon n={st.reqMet ? 'star' : 'link'} size={14} fill={st.reqMet} /> {st.reqMet ? t('Requirement met: {req}', { req: reqText(def) }) : t('Requires: {req}', { req: reqText(def) })}</div>
                <div className="wm-track" aria-hidden="true"><i style={{ width: Math.min(100, reqLevel / req.level * 100) + '%' }} /></div>
                <small>{st.reqMet ? t('{name} is level {n}', { name: shortName(reqDef!), n: reqLevel }) : t('{name} is level {n}, needs {need}', { name: shortName(reqDef!), n: reqLevel, need: req.level })}</small>
              </div>
            )}
            {st.reqMet && !st.affordable && (
              <div className="wm-req met">
                <div className="wm-track coin" aria-hidden="true"><i style={{ width: Math.min(100, coins / def.unlockCost * 100) + '%' }} /></div>
                <small>{t('{a} of {b} coins saved', { a: fmtShort(Math.min(coins, def.unlockCost)), b: fmtShort(def.unlockCost) })}</small>
              </div>
            )}
          </div>
        )}
      </div>
      <div className="wm-actions">{action}</div>
    </aside>
  );
}
