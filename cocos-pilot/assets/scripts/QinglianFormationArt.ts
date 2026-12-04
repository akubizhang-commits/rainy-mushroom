import {Color, Graphics} from 'cc';
import {leihuoNodes} from './shared/js/xianxia/TowerSkillForms';
import {LEIHUO} from './shared/js/xianxia/TowerGrowth';
/** 九天雷火剑阵 (skill id sj_qinglian; 2026-11-14 rebuilt from 青莲剑阵, 七星 abandoned). Pure timeline for
 * QinglianVortexArt; every position is the exact judgment geometry (world offsets, true circles).
 * t = seconds since the zone started; the windup is t in [-0.8, 0).
 *  起阵: the seal fades and grows in, the fire rim ignites, the 8 thunder nodes flicker on.
 *  八雷 (t = k·0.15, k = 0..7): a thunder sword falls onto node k with a lightning bolt, landing on its pulse;
 *   the impact ring is the 75 px node reach; the sword stays planted and a ground fire burns there for 0.9 s (3 damage ticks).
 *  蓄势 (pulse 9, t = 1.2): the centre gathers light.
 *  合围 (pulse 10, t = 1.35): the main sword strikes the centre, lightning chains all 8 nodes, the whole 200 px
 *   circle flashes, then everything fades by the end (2.1 s).
 * The procedural seal is a placeholder until the user-drawn plate (design/xianxia-leihuo-2026-11-14) arrives.
 */
export const LEIHUO_ART = {
 windup: .8, fall: .15, drop: 320, boltLife: .12, boltLead: .05, swordScale: 1.7, mainScale: 2.6,
 finaleAt: (LEIHUO.finalePulse - 1) * LEIHUO.interval, chargeFrom: (LEIHUO.nodeCount - 1) * LEIHUO.interval, end: 2.1, fadeOut: .45,
} as const;
const clamp = (value: number, low = 0, high = 1) => Math.max(low, Math.min(high, value));
const ease = (value: number) => { const t = clamp(value); return t * t * (3 - 2 * t) };
type Pt = {x: number; y: number};
// Stable pseudo-random jitter: a lightning shape is fixed for 40 ms, so pause and replay show the same frame.
const hash = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s) };
function bolt(from: Pt, to: Pt, seed: number, t: number, jag: number): Pt[] {
 const step = Math.floor(t / .04), n = 7, out: Pt[] = [from];
 const dx = to.x - from.x, dy = to.y - from.y, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
 for (let i = 1; i < n; i++) {
  const f = i / n, off = (hash(seed + i, step) - .5) * 2 * jag * Math.sin(Math.PI * f);
  out.push({x: from.x + dx * f + nx * off, y: from.y + dy * f + ny * off});
 }
 out.push(to); return out;
}
export function leihuoFrame(t: number, swordLength: number) {
 const A = LEIHUO_ART, I = LEIHUO.interval, R = LEIHUO.radius;
 const fade = clamp((A.end - t) / A.fadeOut);
 const seal = ease((t + A.windup) / .4) * fade, grow = .85 + .15 * ease((t + A.windup) / .4);
 const nodes = leihuoNodes().map((p: Pt, k: number) => {
  const on = ease((t + .5 - k * .03) / .15) * fade, local = t - k * I;
  const hit = local >= 0 && local < .25 ? Math.pow(1 - local / .25, 1.3) : 0;
  // Ground fire burns while it deals damage (3 ticks 0.3 s apart, the last at 0.9 s), then dies down in 0.15 s.
  const burn = LEIHUO.fireTicks * LEIHUO.fireEvery * I;
  return {x: p.x, y: p.y, on, struck: local >= 0, hit, fire: local >= 0 ? ease(local / .12) * clamp((burn + .15 - local) / .15) * fade : 0, local};
 });
 const bolts: {pts: Pt[]; alpha: number; width: number}[] = [];
 const swords: {x: number; y: number; angle: number; length: number; alpha: number; main: boolean; trail: number}[] = [];
 const bursts: {x: number; y: number; r: number; alpha: number; main: boolean}[] = [];
 const plant = (p: Pt, beat: number, length: number, main: boolean, seed: number) => {
  const local = t - beat;
  if (local < -A.fall) return;
  if (local >= -A.boltLead && local < A.boltLife) {
   const a = local < 0 ? .6 : Math.pow(1 - local / A.boltLife, .8);
   bolts.push({pts: bolt({x: p.x + 30, y: p.y + A.drop + 80}, p, seed, t, main ? 26 : 16), alpha: a * fade, width: main ? 4 : 2.5});
  }
  // Sword: falls straight down during the last 0.15 s, then stays planted (tip in the ground) until the end.
  const q = clamp((local + A.fall) / A.fall), drop = local < 0 ? A.drop * (1 - q * q) : -.1 * length * ease(local / .15);
  // 2026-11-29: a light streak trails the falling sword (from its hilt upward) and is gone on landing.
  swords.push({x: p.x, y: p.y + drop + length / 2, angle: -90, length, alpha: (local < 0 ? .5 + .5 * q : 1) * fade, main, trail: local < 0 ? (main ? 220 : 150) * q : 0});
  if (local >= 0 && local < .3) bursts.push({x: p.x, y: p.y, r: (main ? R : LEIHUO.nodeRadius) * (.2 + .8 * ease(local / .2)),
   alpha: Math.pow(1 - local / .3, 1.1) * fade, main});
 };
 nodes.forEach((n, k) => plant(n, k * I, A.swordScale * swordLength, false, k * 13 + 1));
 plant({x: 0, y: 0}, A.finaleAt, A.mainScale * swordLength, true, 97);
 const charge = t >= A.chargeFrom && t < A.finaleAt ? ease((t - A.chargeFrom) / (A.finaleAt - A.chargeFrom)) * fade : 0;
 const finale = t >= A.finaleAt && t < A.finaleAt + .5 ? 1 - (t - A.finaleAt) / .5 : 0;
 const chain: Pt[][] = finale > 0 ? nodes.map((n, k) => bolt(n, nodes[(k + 1) % nodes.length], 200 + k, t, 10)) : [];
 return {fade, seal, grow, spin: -(t + A.windup) * .6, nodes, bolts, swords, bursts, charge, finale, chain,
  radius: R, nodeRadius: LEIHUO.nodeRadius, nodeRing: LEIHUO.nodeRing};
}
/** 2026-11-29 motion (user: "整个阵法现在是静态的…像个贴片"). Pure function of t, so pause and replay show the same frame.
 *  spin: the seal turns in during the windup (-60° → 0) and is locked to the judgment nodes from t = 0.
 *  fire: two fire-rim copies (cut from the user plate) turn slowly in opposite directions and flicker.
 *  bolt: the thunder lines (cut from the plate) crackle, re-rolled every 50 ms; a chase light runs around the 8 seals.
 *  flames: ground-fire particles on each burning node (rise, swell, fade; white-yellow → orange → red).
 *  embers: sparks drifting up from the fire rim. Positions are world offsets from the seal centre (y up). */
export const LEIHUO_MOTION = {spinIn: -60, fireA: 16, fireB: -10, chase: 1.4, flameLife: .55, flames: 8, embers: 18, emberLife: 1.3} as const;
export function leihuoMotion(t: number, f: ReturnType<typeof leihuoFrame>) {
 const M = LEIHUO_MOTION, A = LEIHUO_ART, age = t + A.windup, live = f.seal;
 const spin = t < 0 ? M.spinIn * (1 - ease(age / A.windup)) : 0;
 const step = Math.floor(t / .05), crack = hash(step, 7);
 const fireAlpha = live * (.5 + .12 * Math.sin(t * 9) + .08 * Math.sin(t * 23 + 1) + .35 * f.finale);
 const boltAlpha = live * clamp(.25 + .55 * (crack > .55 ? crack : crack * .4) + .5 * f.finale + .3 * f.charge);
 const seals = f.nodes.map((n, k) => {
  const phase = ((age * M.chase - k / f.nodes.length) % 1 + 1) % 1;
  return {x: n.x, y: n.y, glow: n.on * clamp(.25 + .75 * Math.exp(-phase * 7) + n.hit + .6 * f.finale)};
 });
 const flames: {x: number; y: number; scale: number; alpha: number; rgb: number[]}[] = [];
 f.nodes.forEach((n, k) => {
  if (n.fire <= 0) return;
  for (let j = 0; j < M.flames; j++) {
   const life = M.flameLife * (.8 + .4 * hash(k, j + 11)), u = (((t + j * life / M.flames + k * .137) / life) % 1 + 1) % 1;
   const lane = (hash(k, j) - .5) * 44, sway = 5 * Math.sin(t * 9 + j * 2.1 + k);
   // 2026-12 水墨统一：朱砂火舌，焰心偏纸白（贴图已改灰度，颜色全由这里给）。
   const hot = clamp(1 - u * 2.2), rgb = [Math.round(196 + 36 * hot), Math.round(66 + 96 * hot * hot), Math.round(50 + 90 * hot * hot)];
   flames.push({x: n.x + lane * (1 - .5 * u) + sway * u, y: n.y - 8 + u * 56, scale: n.fire * (.5 + .7 * Math.sin(Math.PI * Math.min(1, u * 1.15))) * (1 - .3 * Math.abs(lane) / 22),
    alpha: n.fire * Math.pow(Math.sin(Math.PI * u), .7), rgb});
  }
 });
 const embers: {x: number; y: number; r: number; alpha: number}[] = [];
 for (let i = 0; i < M.embers; i++) {
  const u = (((age + i * M.emberLife / M.embers) / M.emberLife) % 1 + 1) % 1, cycle = Math.floor((age + i * M.emberLife / M.embers) / M.emberLife);
  const ang = hash(i, cycle) * Math.PI * 2, rr = f.radius * (.9 + .1 * hash(i + 3, cycle));
  embers.push({x: Math.cos(ang) * rr + 10 * Math.sin(u * 6 + i), y: Math.sin(ang) * rr + u * 70, r: 1.6 + 1.6 * hash(i, cycle + 5), alpha: live * Math.sin(Math.PI * u) * .9});
 }
 // 2026-11-29 打击感: each strike flashes white-blue and throws sparks; the finale adds a big flash and a shockwave.
 const flashes: {x: number; y: number; size: number; alpha: number; rgb: number[]}[] = [];
 const sparks: {x1: number; y1: number; x2: number; y2: number; alpha: number; width: number}[] = [];
 const burst = (x: number, y: number, local: number, count: number, reach: number, life: number, seed: number) => {
  if (local < 0 || local >= life) return;
  const u = local / life, go = ease(Math.min(1, u * 1.6));
  for (let j = 0; j < count; j++) {
   const ang = (j + hash(seed, j)) * Math.PI * 2 / count, d0 = reach * (.12 + .88 * go), len = reach * .22 * (1 - u) * (.6 + .8 * hash(seed + 1, j));
   const c = Math.cos(ang), s = Math.sin(ang) * .62; // flattened: sparks skim the ground plane
   sparks.push({x1: x + c * d0, y1: y + s * d0, x2: x + c * (d0 + len), y2: y + s * (d0 + len), alpha: f.fade * (1 - u), width: 2.4 * (1 - .6 * u)});
  }
 };
 f.nodes.forEach((n, k) => {
  const local = n.local;
  if (local >= 0 && local < .22) {
   const u = local / .22;
   flashes.push({x: n.x, y: n.y, size: 90 + 120 * ease(u), alpha: f.fade * Math.pow(1 - u, 1.4), rgb: [239, 245, 250]});
   flashes.push({x: n.x, y: n.y, size: 160 + 90 * u, alpha: f.fade * .55 * (1 - u), rgb: [150, 168, 184]});
  }
  burst(n.x, n.y, local, 12, 80, .28, 31 + k);
 });
 const fl = t - A.finaleAt;
 if (fl >= 0 && fl < .3) {
  const u = fl / .3;
  // 2026-12: finale flash kept but softer (rule 4: no large additive white-out).
  flashes.push({x: 0, y: 0, size: 240 + 380 * ease(u), alpha: f.fade * .75 * Math.pow(1 - u, 1.2), rgb: [242, 232, 208]});
 }
 burst(0, 0, fl, 28, f.radius * 1.05, .38, 211);
 const shock = fl >= 0 && fl < .4 ? {r: f.radius * (.15 + .85 * ease(fl / .32)), alpha: f.fade * (1 - fl / .4), width: 14 * (1 - fl / .4) + 2} : null;
 return {spin, fireA: age * M.fireA, fireB: age * M.fireB, fireAlpha: clamp(fireAlpha), boltAlpha, seals, flames, embers,
  eye: live * clamp(.35 + .25 * Math.sin(age * 5) + f.charge + f.finale), flashes, sparks, shock};
}
/** Effect-layer hooks kept for TowerSkillEffects; the formation itself is drawn by QinglianVortexArt. */
export function drawQinglianWindup(_g: Graphics, _x: number, _y: number, _age: number, _total: number) {}
export function drawQinglianBurst(_g: Graphics, _x: number, _y: number, _time: number, _startedAt: number,
 _duration: number, _pulseIndex: number) {}
// 2026-11-29 色调统一：从霓虹蓝紫/橙红收到与两仪、三才、四象一致的淡雅冷蓝与朱金（饱和度约降四成）。
// 2026-12 水墨统一（docs/xianxia/sect-tower-v1/95-skill-vfx-style-rules.md）：雷为纸白芯、钢灰身、中墨云（violet 键改中墨），
// 火为朱砂，金改赭金。原值 thunder[176,204,238] violet[168,174,226] core[244,247,252] fire[236,138,84] gold[240,206,140] ember[190,84,52]。
export const LEIHUO_PALETTE = {thunder: [200, 212, 222], violet: [58, 78, 94], core: [239, 245, 250],
 fire: [192, 66, 50], gold: [206, 168, 98], ember: [140, 44, 36]} as const;
export const leihuoColour = (rgb: readonly number[], alpha: number) => new Color(rgb[0], rgb[1], rgb[2], Math.round(255 * clamp(alpha)));
