// Tegninger: fisk etter mål fra content.ts, linosnitt-ikoner, hatter og mannskap. Bare faste strenger, aldri tekst fra spillere.
import { FISH, PLAYER_COLORS, type FishId, type HatId, type Mutation } from '../sim/content';

let uid = 0;
const INK = '#12262c';

/** Fisk sett fra siden, nesa mot venstre. viewBox 240x150. */
export function fishSvg(id: FishId, mut?: Mutation | null): string {
  const s = FISH[id].shape, u = 'f' + ++uid;
  let c = s.color, bl = s.belly, ac = s.accent;
  if (mut === 'gyllen') { c = '#f2b51d'; bl = '#fff0a8'; ac = '#a8650a'; }
  if (mut === 'spokelse') { c = '#a9efe4'; bl = '#effffb'; ac = '#5cb9ad'; }
  if (mut === 'eksplosiv') { c = '#e23a24'; bl = '#ffb08c'; ac = '#5b0f08'; }
  const eye = (x: number, y: number, r: number, dx = -.25, dy = .1) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fffdf2" stroke="${INK}" stroke-width="2.4"/><circle cx="${x + dx * r}" cy="${y + dy * r}" r="${r * .5}" fill="${INK}"/>`;
  const st = `stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
  let g = '';
  const std = (H: number, o: { top?: string; pat?: string; extra?: string; mouth?: string; tail?: number; er?: number; ex?: number } = {}) => {
    const cy = 75, L = 14, T = 192, tl = o.tail ?? 1;
    const body = `M${L} ${cy + 2}C${L + 22} ${cy - H * .8} ${L + 58} ${cy - H * 1.08} ${L + 86} ${cy - H}S${T - 26} ${cy - H * .3} ${T} ${cy - 6}V${cy + 7}C${T - 30} ${cy + H * .35} ${L + 128} ${cy + H * .95} ${L + 84} ${cy + H}S${L + 14} ${cy + H * .7} ${L} ${cy + 2}Z`;
    return `<path d="M${T - 6} ${cy - 5}L${T + 34} ${cy - 27 * tl}Q${T + 19} ${cy} ${T + 34} ${cy + 27 * tl}L${T - 6} ${cy + 6}Z" fill="${ac}" ${st}/>
${o.top ?? `<path d="M${L + 58} ${cy - H * .93}L${L + 78} ${cy - H - 17}L${L + 104} ${cy - H * .85}Z M${L + 116} ${cy - H * .74}L${L + 134} ${cy - H * .74 - 11}L${L + 150} ${cy - H * .42}Z" fill="${ac}" ${st}/>`}
<path d="M${L + 92} ${cy + H * .92}L${L + 116} ${cy + H + 11}L${L + 126} ${cy + H * .62}Z" fill="${ac}" ${st}/>
<clipPath id="${u}"><path d="${body}"/></clipPath><path d="${body}" fill="${c}"/><g clip-path="url(#${u})"><path d="M0 ${cy + H * .12}Q100 ${cy + H * .42} 240 ${cy}V150H0Z" fill="${bl}"/>${o.pat ?? ''}</g><path d="${body}" fill="none" ${st}/>
<path d="M${L + 46} ${cy - H * .6}Q${L + 58} ${cy} ${L + 45} ${cy + H * .66}" fill="none" ${st}/><path d="M${L + 56} ${cy + 5}L${L + 86} ${cy + 15}L${L + 60} ${cy + 19}Z" fill="${ac}" ${st}/>
${o.mouth ?? `<path d="M${L + 1} ${cy + 3}Q${L + 10} ${cy + 9} ${L + 19} ${cy + 8}" fill="none" ${st}/>`}${eye(L + (o.ex ?? 28), cy - H * .26, o.er ?? 8)}${o.extra ?? ''}`;
  };
  const spots = (n: number, y0: number, dy: number, r: number, col = ac) => Array.from({ length: n }, (_, i) => `<circle cx="${72 + (i * 47) % 118}" cy="${y0 + (i * 29) % dy}" r="${r * (1 + (i % 3) * .35)}" fill="${col}"/>`).join('');
  switch (id) {
    case 'sild': g = std(24, { pat: `<path d="M50 66H200M52 74H200M56 82H190" stroke="${ac}" stroke-width="1.6" opacity=".5"/>` }); break;
    case 'makrell': g = std(22, { pat: Array.from({ length: 13 }, (_, i) => `<path d="M${62 + i * 11} 48q6 9 -1 14t2 10" stroke="${ac}" stroke-width="4" fill="none"/>`).join('') }); break;
    case 'torsk': g = std(31, { pat: spots(16, 48, 32, 3), extra: `<path d="M24 88q1 9 6 13" fill="none" ${st}/>`, tail: .8 }); break;
    case 'sei': g = std(27, { pat: '<path d="M52 70Q120 66 200 75" stroke="#eef5f2" stroke-width="3.5" fill="none"/>' }); break;
    case 'uer': g = std(38, { top: `<path d="M60 42L66 20L76 36L84 14L93 33L102 13L109 34L120 18L126 40L140 28L148 52Z" fill="${ac}" ${st}/>`, er: 14, ex: 33, pat: '<path d="M78 40q7 30-2 66M112 36q7 34-2 74M144 46q6 26-2 52" stroke="#a8221055" stroke-width="9" fill="none"/>' }); break;
    case 'steinbit': g = std(23, { top: `<path d="M56 56Q70 34 110 40T196 66Z" fill="${ac}" ${st}/>`, tail: .55, pat: Array.from({ length: 7 }, (_, i) => `<path d="M${76 + i * 17} 44v40" stroke="${ac}" stroke-width="6" opacity=".7"/>`).join(''), mouth: `<path d="M13 74Q24 90 40 88L36 78Z" fill="#7b1f1a" ${st}/><path d="M17 77l4 8 4-6 4 9 4-8" fill="#fffdf2" stroke="${INK}" stroke-width="1.8"/>`, ex: 32 }); break;
    case 'laks': g = std(29, { pat: spots(13, 48, 20, 2.3, INK) + `<path d="M50 76Q120 70 200 76" stroke="${ac}" stroke-width="7" fill="none" opacity=".85"/>`, mouth: `<path d="M11 74Q14 88 24 86Q20 82 34 82" fill="none" ${st}/>`, extra: `<g transform="rotate(7 98 118)"><rect x="70" y="110" width="58" height="17" fill="#fffdf2" ${st}/><path d="M76 118h9m4 0h14m4 0h15" stroke="${INK}" stroke-width="3"/></g>` }); break;
    case 'kveite': g = `<path d="M186 68L228 44Q214 76 228 108L186 86Z" fill="${ac}" ${st}/><path d="M44 52Q104 -6 176 58L186 68V86L176 94Q106 158 46 100Z" fill="${ac}" ${st}/><path d="M12 80Q34 46 90 38T190 72V84Q146 122 88 118T12 80Z" fill="${c}" ${st}/>${spots(15, 52, 52, 3.4, bl + '88')}<path d="M60 78Q90 58 116 76T188 78M12 80Q24 88 36 82" fill="none" ${st}/>${eye(42, 62, 9, -.1, -.2)}${eye(62, 53, 8, .3, -.1)}`; break;
    case 'breiflabb': g = `<path d="M176 74L226 50Q214 76 228 104L176 88Z" fill="${ac}" ${st}/><path d="M118 42L128 16L140 40L152 24L160 54Z" fill="${ac}" ${st}/><path d="M52 40Q30 4 14 22" fill="none" ${st}/><circle cx="13" cy="25" r="7" fill="#ffd54a" ${st}/><path d="M10 74Q20 34 70 32Q140 36 182 74V88Q130 130 72 128Q20 126 8 92Z" fill="${c}" ${st}/><path d="M10 80Q56 62 92 84Q64 122 18 108Q6 96 10 80Z" fill="#5e1713" ${st}/><path d="M14 79l6 13 6-16 7 14 7-17 8 15 8-14 7 14 8-9 6 7M22 109l5-13 7 14 6-14 8 14 6-15 8 11 5-10" fill="#fffdf2" stroke="${INK}" stroke-width="1.8"/>${spots(9, 46, 22, 3.5)}<path d="M112 94L146 116L118 112Z" fill="${ac}" ${st}/>${eye(56, 48, 9, 0, .2)}${eye(82, 48, 8, 0, .2)}`; break;
    case 'blobfisk': g = `<path d="M178 82Q214 62 222 80T184 104Z" fill="${ac}" ${st}/><path d="M16 96Q12 26 88 22Q160 26 188 84Q196 118 160 128Q60 142 26 124Q14 116 16 96Z" fill="${c}" ${st}/><path d="M28 118Q92 136 176 116Q172 126 150 130Q60 140 28 118Z" fill="${bl}"/><path d="M126 92Q156 86 160 106Q140 118 124 106Z" fill="${ac}" ${st}/><path d="M34 106Q66 86 104 108" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><path d="M54 66Q66 58 76 72Q84 96 66 96Q46 96 52 78Z" fill="${ac}" ${st}/>${eye(42, 64, 9, 0, .35)}${eye(94, 62, 9, 0, .35)}<path d="M31 54L51 57M84 55L105 49" ${st}/>`; break;
    case 'manefisk': g = `<path d="M118 34Q138 -14 152 6Q158 26 150 46Z M118 116Q138 164 152 144Q158 124 150 104Z" fill="${ac}" ${st}/><path d="M156 38Q188 44 184 75T156 112Z" fill="${ac}" ${st}/><path d="M22 76Q34 22 100 20Q160 24 166 75T100 130Q34 128 22 76Z" fill="${c}" ${st}/><path d="M26 86Q90 106 162 88Q154 128 100 130Q40 128 26 86Z" fill="${bl}"/>${spots(10, 32, 34, 5, bl + 'aa')}<ellipse cx="25" cy="78" rx="6" ry="8" fill="#5e1713" ${st}/><path d="M88 74L114 64Q118 78 92 86Z" fill="${ac}" ${st}/>${eye(54, 58, 11)}`; break;
    case 'hakjerring': g = `<path d="M190 70L232 26Q218 66 226 104L190 84Z" fill="${ac}" ${st}/><path d="M92 46L112 12L128 48Z M156 58L166 42L174 62Z" fill="${ac}" ${st}/><path d="M6 66Q50 36 110 42T196 70V84Q140 104 88 104Q30 100 20 88Z" fill="${c}" ${st}/><path d="M22 90Q90 98 194 82Q140 104 88 104Q34 102 22 90Z" fill="${bl}"/><path d="M20 88Q40 74 62 88Q42 100 20 88Z" fill="#5e1713" ${st}/><path d="M24 87l5 6 5-9 5 10 5-10 5 9 5-6" fill="#fffdf2" stroke="${INK}" stroke-width="1.6"/><path d="M72 60v26M81 60v26M90 60v26" ${st}/><path d="M92 96L118 128L122 98Z" fill="${ac}" ${st}/>${eye(44, 62, 7, 0, 0)}<path d="M33 52L53 56" ${st}/><path d="M118 62l10 5m12-9l11 7" stroke="${bl}" stroke-width="3"/>`; break;
  }
  const extra = mut === 'gigantisk' ? '' : mut === 'eksplosiv' ? `<path d="M106 36q-4-20 12-26" fill="none" ${st}/><path d="M118 0l4 7 8-2-4 7 6 6-9 0-3 8-4-7-8 1 5-7-4-7 8 1z" fill="#ffd54a" stroke="${INK}" stroke-width="2"/>` : '';
  return `<svg viewBox="0 0 240 150" aria-hidden="true"${mut === 'spokelse' ? ' style="opacity:.82"' : ''}>${g}${extra}</svg>`;
}

const I: Record<string, string> = {
  magnetkrok: '<path d="M10 8h14v28a8 8 0 0 0 16 0V8h14v28a22 22 0 0 1-44 0z"/><path class="k" d="M10 19h14M40 19h14"/><path d="M2 2l6 4M62 2l-6 4M32 2v8"/>',
  energidrikk: '<path d="M20 8h24l4 6v38l-4 6H20l-4-6V14z"/><path class="kf" d="M36 18L22 36h9l-3 14 14-18h-9z"/>',
  blyhyre: '<path d="M24 6h16l4 8 14 8-4 18-8-3v21H18V37l-8 3-4-18 14-8z"/><path class="k" d="M32 16v42M24 10q8 8 16 0"/><circle class="kf" cx="37" cy="28" r="2.4"/><circle class="kf" cx="37" cy="40" r="2.4"/>',
  torskboks: '<path d="M8 32h48v22q-24 9-48 0z"/><path d="M8 28Q32 20 56 28L52 18Q32 12 12 18z"/><path d="M30 18Q24 4 14 4q8 3 6 12M36 18Q44 2 54 6q-9 2-8 12"/><path class="k" d="M14 42h36"/><path class="kf" d="M24 47q8-6 14 0l6-4v8l-6-4q-6 6-14 0z"/>',
  fagforening: '<path d="M14 20q0-6 5-6t5 6q0-8 5-8t5 8q0-7 5-7t5 7q0-5 5-4t5 6v14q0 10-10 13v11H22V47q-8-4-8-14z"/><path class="k" d="M24 20v12M34 20v12M44 21v11M14 36h22q6 0 4-5"/>',
  kjedelyn: '<path d="M44 4l12 10-26 28-8 14-10-8 12-10z"/><path class="k" d="M40 14l8 7M34 21l8 7"/><path d="M8 4L2 18h7L4 32 18 14h-8l5-10zM56 32l-8 12h6l-4 14 12-17h-7l4-9z"/>',
  dobbelkrok: '<path class="s" d="M32 6v20M32 26q0 28-14 28Q6 54 8 40l7 6M32 26q0 28 14 28 12 0 10-14l-7 6"/><circle cx="32" cy="7" r="5"/><circle class="kf" cx="32" cy="7" r="2"/>',
  flaks: '<path d="M26 4h12v12q10 5 10 16v24q0 4-4 4H20q-4 0-4-4V32q0-11 10-16z"/><path class="k" d="M24 11h16"/><g class="kf"><circle cx="27" cy="35" r="5"/><circle cx="37" cy="35" r="5"/><circle cx="32" cy="28" r="5"/><path d="M31 36h3l2 14h-3z"/></g>',
  staltrad: '<path d="M10 8h44v9H10zM10 47h44v9H10zM16 17h32v30H16z"/><path class="k" d="M16 23l32-4M16 30l32-4M16 37l32-4M16 44l32-4"/><path class="s" d="M48 40q14 2 8 20"/>',
  turbosveiv: '<circle cx="28" cy="34" r="22"/><path class="k" d="M28 34q4-5 7 0t-6 8-13-6 7-15 19 6"/><path d="M44 20l12-12 6 6-12 12z"/>',
  flytekork: '<path fill-rule="evenodd" d="M32 6a26 26 0 1 0 0 52 26 26 0 0 0 0-52zm0 16a10 10 0 1 1 0 20 10 10 0 0 1 0-20z"/><path class="k" style="stroke-width:7" d="M32 5v18M32 41v18M5 32h18M41 32h18"/>',
  naboensmotor: '<path d="M12 6h32l6 6v14H12z"/><path d="M24 26h16v18h-6l2 6H22l4-6h-2z"/><path d="M14 52q8-8 15 0t15 0q2 8-7 8-6 0-8-4-3 4-9 4-7 0-6-8z"/><path class="k" d="M18 14h20M18 20h12"/><path d="M50 14h12v5H50z"/>',
  lensepumpe: '<path d="M22 14h20v44H22z"/><path d="M12 4h40v6H12zM30 8h4v8h-4zM42 24h12q6 0 6 6v8H50v-4h-8z"/><path d="M55 44q6 8 0 12-6-4 0-12z"/><path class="k" d="M26 24h12M26 32h12M26 40h12"/>',
  gullagn: '<circle cx="32" cy="32" r="28"/><g class="kf"><circle cx="32" cy="32" r="5"/><path d="M28 24L20 11a24 24 0 0 1 24 0l-8 13a9 9 0 0 0-8 0zM41 32h15a24 24 0 0 1-12 21l-7-13a9 9 0 0 0 4-8zM23 32H8a24 24 0 0 0 12 21l7-13a9 9 0 0 1-4-8z"/></g>',
  maneskinn: '<path d="M40 4A22 22 0 1 0 54 38 18 18 0 0 1 40 4z"/><path class="s" d="M4 56q7-6 14 0t14 0 14 0 14 0"/><circle class="kf" cx="27" cy="22" r="3"/><circle class="kf" cx="22" cy="33" r="2"/>',
  gummiklubbe: '<path d="M40 4q18 2 18 16 0 8-8 12L20 56q-8 6-13-1t1-12L32 14q2-10 8-10z"/><path class="k" d="M44 12q6 2 6 8M14 46l6 7M20 41l6 7"/><path class="s" d="M4 20q6-4 10 0M8 10q6-2 10 4M50 44q6 2 8 8M42 50q4 4 4 10"/>',
  gullklubbe: '<path d="M38 4q18 0 20 16 0 8-8 12L22 54q-8 6-13-1t1-12L30 14q2-10 8-10z"/><path class="kf" d="M42 9l3 6 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z"/><path class="s" d="M6 6v10M1 11h10M54 44v12M48 50h12"/>',
  dypfryser: '<path d="M4 22h56v34H4zM4 8h56v10H4z"/><path class="k" d="M32 27v24M22 33l20 12M42 33L22 45M28 28l4 4 4-4M28 50l4-4 4 4"/><path class="kf" d="M26 11h12v4H26z"/>',
  autopilot: '<circle cx="32" cy="32" r="27"/><circle class="k" cx="32" cy="32" r="19"/><path class="kf" d="M44 18L36 36 20 46 28 28z"/><path d="M29 1h6v8h-6zM29 55h6v8h-6zM1 29h8v6H1zM55 29h8v6h-8z"/><path class="k" d="M24 52q8 5 16 0"/>',
  fiskehvisker: '<path d="M6 10h34q8 0 8 8v10q0 8-8 8H24L12 46l2-10H6q-4 0-4-6V16q0-6 4-6z"/><path class="k" d="M12 20h24M12 27h16"/><path d="M26 52q12-12 26-2l9-6v16l-9-6q-14 10-26-2z"/><circle class="kf" cx="35" cy="50" r="2"/>',
  livline: '<path class="s" d="M6 8q24 0 20 16T44 40"/><circle cx="48" cy="46" r="13"/><circle class="kf" cx="48" cy="46" r="5"/><path class="k" d="M48 33v7M48 52v7M35 46h7M54 46h7"/><path d="M2 2h12v12H2z"/>',
  megafon: '<path d="M6 24l34-16v42L6 38z"/><path d="M12 38h12l4 18H16z"/><path class="s" d="M46 20q8 9 0 18M53 13q13 16 0 32"/><path class="k" d="M14 26v9"/>',
  forsikring: '<path d="M12 4h30l12 12v44H12z"/><path class="k" d="M20 20h16M20 28h26M20 36h26M20 44h12"/><path class="kf" d="M42 4v12h12z"/><circle class="kf" cx="44" cy="50" r="6"/>',
  tran: '<path d="M4 24q16 26 40 12l16 18-6 6-16-18Q12 50 2 28z"/><path d="M8 22q18 14 34 2-4-16-18-16T8 22z"/><path class="kf" d="M18 20q8 5 15 0-3-7-8-7t-7 7z"/><path d="M50 6q7 9 0 14-7-5 0-14z"/>',
  sjark: '<path d="M2 38h60l-7 16H10z"/><path d="M14 18h20v18H14zM10 13h28v5H10zM42 6h4v30h-4z"/><path class="kf" d="M18 22h5v7h-5zM26 22h5v7h-5z"/><path d="M46 8l13 25H46z"/><path class="k" d="M8 44h50"/>',
  reparasjon: '<path fill-rule="evenodd" d="M28 8a24 24 0 1 0 0 48h34v-9H45A24 24 0 0 0 28 8zm0 14a10 10 0 1 1 0 20 10 10 0 0 1 0-20z"/><path class="k" d="M28 14a18 18 0 0 0-17 13"/>',
  agn: '<path class="s" style="stroke-width:9" d="M8 50q8 8 14 0t6-20 14-14 14 6"/><circle cx="55" cy="21" r="7"/><circle class="kf" cx="57" cy="19" r="2"/><path class="k" d="M12 45l7 9M22 38l9 4M28 25l9 5M40 11l4 9"/>',
  fiskefelt: '<path d="M2 20q14-14 28 0l9-7v14l-9-7q-14 14-28 0zM24 44q15-14 28 0l10-8v16l-10-8q-13 14-28 0z"/><circle class="kf" cx="10" cy="19" r="2"/><circle class="kf" cx="32" cy="43" r="2"/><path class="s" d="M46 14q4-4 8 0M4 48q4-4 8 0"/>',
  vrak: '<path class="s" style="stroke-width:7" d="M32 16v40M10 38q3 18 22 18t22-18M20 24h24"/><circle cx="32" cy="9" r="8"/><circle class="kf" cx="32" cy="9" r="3"/><path d="M3 43l8-13 8 13zM45 43l8-13 8 13z"/>',
  storm: '<path d="M14 38a12 12 0 0 1 0-24 17 17 0 0 1 32-3 13 13 0 0 1 4 27z"/><path d="M34 30L20 47h9l-5 15 17-21h-9l8-11z" stroke="var(--kutt)" stroke-width="3"/><path class="s" d="M12 44l-4 9M50 44l-4 9"/>',
  mysterium: '<path class="s" style="stroke-width:10" d="M16 20Q16 7 32 7t16 13q0 9-10 13-6 3-6 10"/><path d="M26 50h12v11H26z"/>',
  stang: '<path class="s" style="stroke-width:5" d="M6 58L52 8"/><path class="s" style="stroke-width:2.4" d="M52 8q8 14 4 34M20 43l10-1"/><circle cx="20" cy="50" r="7"/><path d="M52 42h8q0 11-6 11-5 0-5-5l3 2z"/>',
  oese: '<path d="M10 22h44l-6 36H16z"/><path class="s" d="M10 22Q32-10 54 22"/><path class="k" d="M12 31h40"/><path d="M50 6q6 8 0 11-6-3 0-11z"/>',
  klubbe: '<path d="M42 5q10-3 16 4t2 15L32 42 14 60q-4 3-8-1t-1-8l19-18z"/><path class="k" d="M12 47l6 6M17 42l6 6M45 12l4 3"/>',
  sol: '<circle cx="32" cy="32" r="14"/><path class="s" d="M32 3v9M32 52v9M3 32h9M52 32h9M12 12l6 6M46 46l6 6M12 52l6-6M46 18l6-6"/>',
  kveld: '<path d="M12 40a20 20 0 0 1 40 0z"/><path class="s" d="M2 40h60M10 49h44M20 58h24M32 6v7M8 18l6 5M56 18l-6 5"/>',
  mane: '<path d="M40 4A28 28 0 1 0 60 42 24 24 0 0 1 40 4z"/>',
  havn: '<path d="M26 16h12l5 42H21zM24 8h16v7H24zM28 1h8v6h-8z"/><path class="k" d="M24 28h16M22 42h20"/><path class="s" d="M44 11l14-5M44 13l14 5M20 11L6 6M20 13L6 18"/>',
  krone: '<path d="M6 18l13 12L32 8l13 22 13-12-5 34H11z"/><path class="k" d="M12 44h40"/>',
  napp: '<path d="M26 2h12l-2 38h-8zM26 47h12v13H26z"/>',
};
I.livboye = I.flytekork!;
/** Linosnitt i én farge (currentColor). Kutt tegnes i --kutt. */
export const icon = (id: string) => `<svg class="lino" viewBox="0 0 64 64" aria-hidden="true">${I[id] ?? I.mysterium}</svg>`;

const HAT: Record<HatId, string> = {
  ingen: '<path d="M46 26q5-6 11-3M50 20q4-3 8 0" fill="none" stroke="#6b4632" stroke-width="2.4" stroke-linecap="round"/>',
  sydvest: '<path d="M27 34Q28 8 50 8t23 26Q90 38 92 46 50 32 10 46q3-9 17-12z" fill="#ffcf2e" stroke="#12262c" stroke-width="3" stroke-linejoin="round"/><path d="M28 33q22-7 44 0" fill="none" stroke="#12262c" stroke-width="2.4"/>',
  'bøtte': '<path d="M22 38L29 4h42l7 34q-28-7-56 0z" fill="#8fa3ab" stroke="#12262c" stroke-width="3" stroke-linejoin="round"/><path d="M25 14h50M24 38Q50 60 76 38" fill="none" stroke="#12262c" stroke-width="2.4"/>',
  trakt: '<path d="M20 36L44 14 46-3h8l2 17 24 22q-30-8-60 0z" fill="#ff6a2b" stroke="#12262c" stroke-width="3" stroke-linejoin="round"/>',
  badeand: '<path d="M22 30Q20 14 36 16q4 5 14 4-6-18 10-20 17 0 14 15 8 0 8 5-4 5-12 3-1 8-8 11-24 6-40-4z" fill="#ffd21f" stroke="#12262c" stroke-width="3" stroke-linejoin="round"/><path d="M73 14q10-2 10 4-4 5-12 3z" fill="#ff7a1f" stroke="#12262c" stroke-width="2.4"/><circle cx="65" cy="9" r="2.6" fill="#12262c"/>',
  'måke': '<path d="M14 24q18-14 38-6Q54 0 66 1q11 1 10 12l10 4-11 4Q72 36 50 36 26 36 14 24z" fill="#fbfaf2" stroke="#12262c" stroke-width="3" stroke-linejoin="round"/><path d="M20 23q16-6 34 2-12 10-34-2z" fill="#93a4ab" stroke="#12262c" stroke-width="2.4"/><path d="M76 12l12 4-12 4z" fill="#ff9b1f" stroke="#12262c" stroke-width="2"/><circle cx="68" cy="10" r="2.6" fill="#12262c"/>',
  krone: '<path d="M24 36L18 6l17 13L50 0l15 19L82 6l-6 30q-26-7-52 0z" fill="#ffc21f" stroke="#12262c" stroke-width="3" stroke-linejoin="round"/><path d="M42 26q7-6 13 0l6-4v8l-6-4q-6 6-13 0z" fill="#3f7fa0" stroke="#12262c" stroke-width="1.8"/>',
};
/** Stirrende fisker i oljehyre med spillerfarge. */
export function avatar(color: number, hat: HatId, dead = false): string {
  const c = PLAYER_COLORS[color % 4] ?? PLAYER_COLORS[0], e = (x: number) => dead ? `<path d="M${x - 5} 46l10 10m0-10l-10 10" stroke="#12262c" stroke-width="3.4" stroke-linecap="round"/>` : `<circle cx="${x}" cy="51" r="8" fill="#fffdf2" stroke="#12262c" stroke-width="2.6"/><circle cx="${x + (x < 50 ? 1.5 : -1.5)}" cy="52" r="3" fill="#12262c"/>`;
  return `<svg viewBox="0 -6 100 112" aria-hidden="true"><path d="M8 108q0-28 24-32h36q24 4 24 32z" fill="${c}" stroke="#12262c" stroke-width="3"/><path d="M50 82v26" stroke="#12262c" stroke-width="2.6"/><circle cx="57" cy="92" r="2.4" fill="#12262c"/><path d="M27 44Q27 22 50 22t23 22v18Q72 82 50 82T27 62z" fill="#eeb48c" stroke="#12262c" stroke-width="3"/><path d="M28 62q6 0 10 4h24q4-4 10-4-1 22-22 22T28 62z" fill="#a4532c" stroke="#12262c" stroke-width="2.6"/><path d="M43 71h14" stroke="#12262c" stroke-width="3.2" stroke-linecap="round"/><path d="M50 53q6 9 0 10-5 0-4-4" fill="#e39a72" stroke="#12262c" stroke-width="2.4"/>${e(39)}${e(61)}${HAT[hat] ?? ''}</svg>`;
}
