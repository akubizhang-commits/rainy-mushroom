import {towerResources as resources} from './TowerResources';
import { castActionTiming } from './shared/js/xianxia/TowerSkillTiming';
import { WeaponQualityArt } from './WeaponQualityArt';
import { isStarterEquipment } from './shared/js/xianxia/TowerEquipmentTiers';
import { Color, Graphics, ImageAsset, isValid, JsonAsset, Node, Rect, Size, Sprite, SpriteFrame, Texture2D, UIOpacity, UITransform } from 'cc';

type Pair = [number, number];
type Frame = { x: number; y: number; w: number; h: number; grip: Pair; guard: Pair; direction: Pair };
type Clip = { frames: number[]; fps: number; loop: boolean; hitFrame?: number };
type Atlas = { version: number; width: number; height: number; cellWidth: number; cellHeight: number;
 facing: 'right' | 'left'; anchor: Pair; bodyHeight: number; frames: Frame[]; clips: Record<'idle' | 'walk' | 'run' | 'slash', Clip> & {flightSlash?:Clip} };
type SealAtlas = Omit<Atlas,'clips'> & { clips: Record<string,Clip> };
type Cut = { start: number; end: number; hit: number };
type TripleAtlas = Omit<Atlas,'clips'> & { clips: { tripleSlash: Clip & { cuts: Cut[] } } };
export type CharacterSample = { time: number; x: number; y: number };
const PATH = 'tower-character/ground-actions';
const TRIPLE_PATH = 'tower-character/triple-slash';
const RENDER_BODY_HEIGHT = 108;
// Run cadence is authored for the base 220/s; scale it by actual speed so feet do not slide.
const RUN_REFERENCE_SPEED = 220;
// Must match TowerRun: a landed hit starts 0.6s of invulnerability (s.hurtUntil).
const HURT_INVULNERABLE = .6, HURT_FLASH = .2;
const FLIGHT_LEAN = 6, FLIGHT_TURN = .12;
// 2026-12-05 用户确认：普攻画面放宽到0.33秒（原0.2秒），出刀帧仍在判定那一刻，多出的时间给收招。
const BASIC_PRESENTATION = 5 / 3;
// Optional authored clips on the shared 256×384 ground cell and foot anchor.
// 2026-12：剑破虚空移除突进。玄月斩拔刀斩：用户选P2，改用拔刀斩视频剪出的 iai-draw 图集（替换方案A的 lunge-thrust，
// 后者2026-12-09起改给剑破虚空原地穿刺用，见 thrust）。
const EXTRA_CLIPS = {idle:{path:'tower-character/idle-loop',clip:'idle'},backhand:{path:'tower-character/backhand-slash',clip:'backhandSlash'},
 lunge:{path:'tower-character/iai-draw',clip:'iaiDraw'},
 // 2026-12-09 P1：剑破虚空地面改用保留的 lunge-thrust 帧原地穿刺（不位移），蓄力定在弓步起手（出刀帧前一帧）。
 thrust:{path:'tower-character/lunge-thrust',clip:'lungeThrust'},
 command:{path:'tower-character/sword-finger',clip:'commandHold'}} as const;
type ExtraKey = keyof typeof EXTRA_CLIPS;
type ExtraArt = {requested:boolean;failed:boolean;atlas:any;image:ImageAsset|null;texture:Texture2D|null;frames:SpriteFrame[]};
// Derived from the approved HD illustrations by scripts/art/prepare_held_weapons.py.
const HELD_WEAPONS:Record<string,{guard:Pair;bladePixels:number;bladeLength:number}>={
 eq_sword_biluo:{"guard":[175,60],"bladePixels":543.4722,"bladeLength":72},
 eq_sword_caiyun:{"guard":[190,128],"bladePixels":500.9361,"bladeLength":72},
 eq_sword_chengming:{"guard":[190,129],"bladePixels":450.2022,"bladeLength":72},
 eq_sword_dingyue:{"guard":[186,60],"bladePixels":533.1885,"bladeLength":72},
 eq_sword_duanliu:{"guard":[175,131],"bladePixels":519.9356,"bladeLength":72},
 eq_sword_guiyan:{"guard":[208,123],"bladePixels":489.7397,"bladeLength":72},
 eq_sword_hanguang:{"guard":[177,128],"bladePixels":498.9589,"bladeLength":72},
 eq_sword_hechuan:{"guard":[175,128],"bladePixels":506.928,"bladeLength":72},
 eq_sword_iron:{"guard":[203,123],"bladePixels":494.0162,"bladeLength":46.5},
 eq_sword_jinghong:{"guard":[177,121],"bladePixels":530.1368,"bladeLength":72},
 eq_sword_kunwu:{"guard":[190,127],"bladePixels":520.5247,"bladeLength":72},
 eq_sword_lingxi:{"guard":[188,127],"bladePixels":511.0323,"bladeLength":72},
 eq_sword_liuquan:{"guard":[208,123],"bladePixels":481.3647,"bladeLength":72},
 eq_sword_liuxia:{"guard":[166,61],"bladePixels":542.6389,"bladeLength":72},
 eq_sword_luotian:{"guard":[155,60],"bladePixels":557.2881,"bladeLength":72},
 eq_sword_ningshuang:{"guard":[199,123],"bladePixels":492.4683,"bladeLength":72},
 eq_sword_panxi:{"guard":[209,127],"bladePixels":486.4124,"bladeLength":72},
 eq_sword_qingfeng:{"guard":[163,60],"bladePixels":535.8517,"bladeLength":72},
 eq_sword_qingxiao:{"guard":[163,60],"bladePixels":551.0,"bladeLength":72},
 eq_sword_qiyao:{"guard":[162,65],"bladePixels":533.5804,"bladeLength":72},
 eq_sword_shoushan:{"guard":[200,128],"bladePixels":493.5474,"bladeLength":72},
 eq_sword_songfeng:{"guard":[193,121],"bladePixels":515.2106,"bladeLength":72},
 eq_sword_suwen:{"guard":[208,63],"bladePixels":489.5222,"bladeLength":74},
 eq_sword_taiheng:{"guard":[154,127],"bladePixels":551.6593,"bladeLength":72},
 eq_sword_tianshu:{"guard":[162,59],"bladePixels":536.4644,"bladeLength":72},
 eq_sword_tingyu:{"guard":[149,59],"bladePixels":558.7933,"bladeLength":72},
 eq_sword_wangshu:{"guard":[168,60],"bladePixels":525.9629,"bladeLength":72},
 eq_sword_xiaohan:{"guard":[166,64],"bladePixels":541.7933,"bladeLength":72},
 eq_sword_xingluo:{"guard":[212,125],"bladePixels":503.5871,"bladeLength":72},
 eq_sword_xuanjun:{"guard":[157,61],"bladePixels":557.3455,"bladeLength":72},
 eq_sword_xuanwei:{"guard":[150,63],"bladePixels":558.7021,"bladeLength":72},
 eq_sword_zhaodan:{"guard":[159,126],"bladePixels":555.1333,"bladeLength":72},
 eq_sword_zhaoyuan:{"guard":[156,63],"bladePixels":554.4872,"bladeLength":72},
 eq_sword_zhenyue:{"guard":[183,59],"bladePixels":526.833,"bladeLength":72},
 eq_sword_zhufeng:{"guard":[161,56],"bladePixels":555.9011,"bladeLength":72},
 eq_sword_zhuiri:{"guard":[160,57],"bladePixels":551.7626,"bladeLength":72},
};
/** charge: absolute end of the charge (first stroke only). */
type Attack={ start: number; release: number; end?:number; face: number; priority:number; style:string; cut?:number; variant?:string; charge?:number };
type HeldArt={image:ImageAsset;texture:Texture2D;full:SpriteFrame;blade:SpriteFrame;cut:number};
// 2026-12 用户确认：蓄力不新做动画，沿用出刀前的起手帧：蓄力前40%走到举剑帧（出刀帧前两帧）并定住，
// 蓄力结束后再走完剩余起手，出刀帧仍落在出刀那一刻。
export function windupOrdinal(t:number,start:number,charge:number|undefined,release:number,hit:number):number{
 if(charge===undefined||charge<=start)
  return Math.min(Math.max(0,hit-1),Math.floor((t-start)/Math.max(1e-8,release-start)*hit));
 const pose=Math.max(0,hit-2);
 if(t<charge)return Math.floor(Math.min(1,Math.max(0,(t-start)/((charge-start)*.4)))*pose);
 return Math.min(Math.max(0,hit-1),pose+Math.floor((t-charge)/Math.max(1e-8,release-charge)*(hit-pose)));
}
// 2026-12 用户选P2（拔刀斩视频 iai-draw，原话“P2动作没啥问题，但剑挥刀前方时，剑的长度变的太短了”）：
// 去掉视频里透视缩短的剑，游戏按装备剑的标准长度沿每帧方向画剑。图集 clip 自带分段：
// 蓄力：第0帧到 chargeHold 在前2/3蓄力内走完（压身收剑于身后低位），之后定住；突进：dashFrames 均分（剑后拉、抬到肩后）；
// 出刀：hitFrame 落在出刀那一刻（弓步、剑向右前），之后收势，画面比动作多留 LUNGE_RECOVERY 秒；收势中一动摇杆即回到跑动。
export const LUNGE_RECOVERY=20/60;
type LungeClip={hitFrame:number;chargeHold:number;dashFrames:number[]};
export function lungeOrdinal(t:number,start:number,charge:number,release:number,end:number,frames:number,clip:LungeClip):number{
 const hold=clip.chargeHold,dash=clip.dashFrames,hit=clip.hitFrame;
 if(t+1e-8<charge)return Math.min(hold,Math.floor(Math.max(0,t-start)/Math.max(1e-8,(charge-start)*2/3)*hold));
 if(t+1e-8<release)return dash[Math.min(dash.length-1,Math.floor((t-charge+1e-8)/Math.max(1e-8,release-charge)*dash.length))];
 return Math.min(frames-1,hit+Math.floor((t-release+1e-8)/Math.max(1e-8,end-release)*(frames-hit)));
}
// 剑破虚空原地穿刺：蓄力前2/3走完收剑蓄势到弓步起手（hitFrame-1）并定住到出刀；出刀帧落在出刀那一刻，
// 之后收势，画面至少留 THRUST_RECOVERY 秒（只在图集就绪时延长），一动摇杆即回到跑动。
export const THRUST_RECOVERY=24/60;
export function thrustOrdinal(t:number,start:number,charge:number,release:number,end:number,frames:number,hit:number):number{
 const hold=Math.max(0,hit-1);
 if(t+1e-8<charge)return Math.min(hold,Math.floor(Math.max(0,t-start)/Math.max(1e-8,(charge-start)*2/3)*hold));
 if(t+1e-8<release)return hold;
 return Math.min(frames-1,hit+Math.floor((t-release+1e-8)/Math.max(1e-8,end-release)*(frames-hit)));
}
const lungeClip=(c:any):c is LungeClip=>Number.isInteger(c?.chargeHold)&&c.chargeHold>=0&&c.chargeHold<c.hitFrame
 &&Array.isArray(c.dashFrames)&&c.dashFrames.length>0&&c.dashFrames.every((i:any)=>Number.isInteger(i)&&i>c.chargeHold&&i<c.hitFrame);
// 蓄力剑气（墨风剑气流，见95号规范）：纸白芯、钢蓝边、淡墨衬底≤30%，收锋笔触，不用大面积叠加光，不用红。
const QI_FORM=.05,QI_FADE=.12;
const QI_PAPER=[0xEF,0xF5,0xFA],QI_STEEL=[0x91,0xC0,0xE8];
// 2026-12 用户确认：玄月斩蓄力→突进→斩击（地面挥剑，蓄力定在举剑帧）；逐月斩先蓄力0.5秒再三连斩；
// 剑破虚空原地蓄力0.5秒后穿刺，不突进；2026-12-09 P1 用 lunge-thrust 原地穿刺帧（图集未就绪时回到地面挥剑加3°前倾）。
const CAST_STYLE:Record<string,{priority:number;style:string}>={
 basic_attack:{priority:3,style:'sweep'},
 // 2026-12-03 用户确认：逐月斩/流云斩用三连斩（流云斩原地压缩三刀）；一剑开天不跳，原地掐剑诀后释放。
 // 2026-12-05 用户确认：双月斩原地连挥两剑，用三连斩第一刀（斜斩）和第二刀（横斩）。
 sj_yujian:{priority:1,style:'command'},sj_jinghong:{priority:2,style:'command'},sj_arc:{priority:3,style:'triple'},
 sj_moon:{priority:3,style:'lunge'},sj_moon_triple:{priority:3,style:'triple'},
 sj_cross:{priority:4,style:'triple'},
 sj_line:{priority:4,style:'thrust'},sj_shadow:{priority:2,style:'seal'},
 sj_sancai:{priority:5,style:'seal'},sj_formation:{priority:5,style:'seal'},evo_sixiang:{priority:5,style:'seal'},
 sj_wanjian:{priority:5,style:'seal'},sj_qinglian:{priority:5,style:'seal'},evo_wuwo:{priority:5,style:'seal'},
 evo_wanjian:{priority:6,style:'command'},evo_tiandi:{priority:7,style:'seal'},
};

/** Presentation only. Observations never write to the run, RNG, or save state. */
export class TowerCharacterArt {
 constructor(private readonly options:{sealActions?:boolean}={}){}
 private dead = false;
 private requested = false;
 private failed = false;
 private image: ImageAsset | null = null;
 private atlas: Atlas | null = null;
 private texture: Texture2D | null = null;
 private frames: SpriteFrame[] = [];
 private sealRequested=false;
 private sealFailed=false;
 private sealAtlas:SealAtlas|null=null;
 private sealImage:ImageAsset|null=null;
 private sealTexture:Texture2D|null=null;
 private sealFrames:SpriteFrame[]=[];
 private tripleRequested=false;
 private tripleFailed=false;
 private tripleAtlas:TripleAtlas|null=null;
 private tripleImage:ImageAsset|null=null;
 private tripleTexture:Texture2D|null=null;
 private tripleFrames:SpriteFrame[]=[];
 private root: Node | null = null;
 private body: Sprite | null = null;
 private sword: Graphics | null = null;
 private heldHilt:Sprite|null=null;
 private heldBlade:Sprite|null=null;
 private heldArt=new Map<string,HeldArt>();
 private heldRequested=new Set<string>();
 private qualityArt=new WeaponQualityArt();
 private qualityLight:Graphics|null=null;
 private qualityTrail:Graphics|null=null;
 private mode: 'idle' | 'walk' | 'run' = 'idle';
 private modeAt = 0;
 private defeated = false;
 private attack: Attack | null = null;
 private chargeQi:Graphics|null=null;
 private extra:Partial<Record<ExtraKey,ExtraArt>>={};
 /** startedAt of the basic swing drawn as the backhand; live casts alternate, restores default to the forehand. */
 private backhandAt=NaN;
 private backhandNext=false;
 private bladeColor=new Color('#dce4e6');private guardColor=new Color('#d6bd7f');
 waistPosition:{x:number;y:number}|null=null;
 visibleFacing=1;
 /** Seconds of run cadence, advanced only by live simulation movement. */
 private runClock=0;
 private flightLean=0;
 private flightTurn=NaN;
 private lastFace=1;
 /** 0..1 while TowerView holds the defeat pose; null hides a defeated body. */
 defeatProgress:number|null=null;
 private fade:UIOpacity|null=null;
 private tint='';
 private setTint(g:number,b:number){
  const key=g+','+b;if(key===this.tint&&this.body!.color)return;
  this.tint=key;this.body!.color=new Color(255,g,b,255);
 }

 sample(s: any): CharacterSample {
  return { time: s.time, x: s.player.x, y: s.player.y };
 }
 observe(before: CharacterSample, s: any) {
  if (this.updateLife(s)) return;
  const elapsed = s.time - before.time;
  if (elapsed <= 0) return;
  const speed = Math.hypot(s.player.x - before.x, s.player.y - before.y) / elapsed;
  const ratio = speed / Math.max(1, s.player.moveSpeed);
  // 2026-12-05 用户确认：取消走路，摇杆一推就跑；步频随实际速度缩放。
  const mode = speed < 1 ? 'idle' : 'run';
  if (mode !== this.mode) { this.mode = mode; this.modeAt = s.time; }
  if (mode === 'run') this.runClock += elapsed * Math.min(1.6, Math.max(.6, speed / RUN_REFERENCE_SPEED));
  if ((s.loadout?.passive?.sj_flight || 0) > 0) {
   const vx = (s.player.x - before.x) / elapsed;
   const lean = Math.max(-1, Math.min(1, vx / Math.max(1, s.player.moveSpeed))) * FLIGHT_LEAN;
   this.flightLean += (lean - this.flightLean) * (1 - Math.exp(-elapsed / .12));
   const target = s.player.faceX < 0 ? -1 : 1;
   if (!Number.isFinite(this.flightTurn)) this.flightTurn = target;
   const step = elapsed * 2 / FLIGHT_TURN, gap = target - this.flightTurn;
   this.flightTurn += Math.sign(gap) * Math.min(Math.abs(gap), step);
  } else { this.flightLean = 0; this.flightTurn = NaN; }
 }
 /** Called only by a live simulation advance, never inferred from a snapshot. */
 observeCast(event: { skill: string; formId?:string; startedAt: number; releaseAt: number; bodyReleaseAt?:number; endsAt?:number; dirX: number; dirY: number; pulseIndex?:number }) {
  const form=event.formId||event.skill,preset=CAST_STYLE[form];
  if (this.dead || this.defeated || !preset || ![event.startedAt,event.releaseAt,event.dirX,event.dirY].every(Number.isFinite)) return;
  // One sword-qi gesture emits the whole volley. Replaying the hit pose on
  // continuation impacts would snap the recovering hand and blade backwards.
  if((['sj_line','sj_arc','sj_moon_triple','sj_cross'].includes(form))&&(event.pulseIndex??1)>1)return;
  // One body cannot perform several simultaneous poses. Let the strongest
  // committed action finish its release before a lower-priority action replaces it.
  if(this.attack&&this.attack.priority>preset.priority&&event.startedAt<this.attack.release-1e-8)return;
  const release = Math.ceil((event.bodyReleaseAt ?? event.releaseAt) * 60 - 1e-8) / 60;
  const basic = form === 'basic_attack';
  if (basic) { if (this.backhandNext) this.backhandAt = event.startedAt; this.backhandNext = !this.backhandNext; }
  const end = basic && event.endsAt !== undefined ? event.startedAt + (event.endsAt - event.startedAt) * BASIC_PRESENTATION : event.endsAt;
  this.attack = { start: event.startedAt, release, end, face: event.dirX < 0 ? -1 : 1,...preset,
   ...(preset.style==='triple'?{cut:0}:{}),...(basic&&this.backhandAt===event.startedAt?{variant:'backhand'}:{}) };
 }
 reset() {
  this.mode = 'idle'; this.modeAt = 0; this.attack = null; this.defeated = false; this.qualityArt.reset();
  this.runClock = 0; this.flightLean = 0; this.flightTurn = NaN; this.defeatProgress = null;
  if (this.fade && isValid(this.fade.node, true)) this.fade.opacity = 255;
 }

 private syncAction(s:any,flying=false){
  const live=s.actions?.current||s.actions?.basic;
  if(live&&s.time<live.endsAt&&CAST_STYLE[live.skill]){
   let start=live.startedAt,release=live.releaseAt,end=live.endsAt,cut:number|undefined,charge:number|undefined;
   const preset=CAST_STYLE[live.skill];
   const basic=live.skill==='basic_attack';
   const timing=basic?null:castActionTiming(live.skill,live.hits??1,live.speed??0);
   // Split the saved melee action into three complete strokes. Midpoints
   // leave recovery before the next windup; pause/restore uses the same clock.
   if(preset.style==='triple'){
    const times=castActionTiming(live.skill,live.hits??3,live.speed??0).releases.map(t=>live.startedAt+t);
    let index=0;
    while(index<times.length-1&&s.time>=(times[index]+times[index+1])/2)index++;
    start=index? (times[index-1]+times[index])/2:live.startedAt;
    release=times[index];
    end=index<times.length-1?(times[index]+times[index+1])/2:live.endsAt;
    cut=index;
   }
   // Only the first stroke charges; later cuts of a combo keep their own short windup.
   if(timing&&timing.charge>0&&!cut)charge=live.startedAt+timing.charge;
   if(basic)end=start+(end-start)*BASIC_PRESENTATION;
   // Riding keeps the flight slash and its own timing.
   if(preset.style==='lunge'&&!flying)end=release+LUNGE_RECOVERY;
   if(preset.style==='thrust'&&!flying&&this.extraReady('thrust'))end=Math.max(end,release+THRUST_RECOVERY);
   this.attack={start,release,end,
    face:(live.dirX??s.player.faceX)<0?-1:1,...preset,...(cut===undefined?{}:{cut}),...(charge===undefined?{}:{charge}),
    ...(basic&&Math.abs(live.startedAt-this.backhandAt)<1e-9?{variant:'backhand'}:{})};
  }else if(s.actions&&this.attack?.end!==undefined&&s.time>=this.attack.end)this.attack=null;
  // The lunge recovery outlasts the action; moving again drops it instead of sliding in the stance.
  else if((this.attack?.style==='lunge'||this.attack?.style==='thrust'&&!flying&&this.extraReady('thrust'))&&s.time>=this.attack.release&&!live&&this.mode!=='idle')this.attack=null;
 }

 private updateLife(s: any) {
  this.defeated = s.player.hp <= 0 || s.phase === 'lost';
  if (this.defeated) {
   this.qualityArt.reset();this.qualityLight?.clear();this.qualityTrail?.clear();
   this.waistPosition=null;
   this.attack = null; this.mode = 'idle';
   if (this.defeatProgress === null && this.root && isValid(this.root, true)) this.root.active = false;
  }
  return this.defeated;
 }

 /** False asks TowerView to retain its original procedural character. */
 draw(parent: Node, s: any, x: number, groundY: number, flying: boolean): boolean {
  this.waistPosition=null;
  if(this.chargeQi&&isValid(this.chargeQi.node,true))this.chargeQi.clear();
  this.visibleFacing=s.player.faceX<0?-1:1;
  if (this.dead || !isValid(parent, true)) return false;
  // Report handled even before assets load so the procedural fallback cannot
  // show a living, attacking character after a lethal simulation tick.
  if (this.updateLife(s)) {
   if (this.defeatProgress !== null && this.atlas && this.texture && !this.failed) {
    if (!this.root || !isValid(this.root, true) || this.root.parent !== parent) this.bind(parent);
    this.drawDefeat(s, x, groundY, flying);
   }
   return true;
  }
  this.load();
  if (!this.atlas || !this.texture || this.failed) return false;
  if (!this.root || !isValid(this.root, true) || this.root.parent !== parent) this.bind(parent);
  this.root!.active = true;
  // The saved action clock is authoritative, including after pause/restore.
  this.syncAction(s,flying);
  if(!this.drawCommand(s,x,groundY,flying)&&!this.drawSeal(s,x,groundY,flying)&&!this.drawTriple(s,x,groundY,flying))this.drawGround(s,x,groundY,flying);
  this.lastFace=this.visibleFacing;
  this.applyHurt(s);
  return true;
 }

 private drawGround(s:any,x:number,groundY:number,flying:boolean){
  const bodyTransform=this.body!.node.getComponent(UITransform)!;
  bodyTransform.setContentSize(256,384);
  bodyTransform.setAnchorPoint(this.atlas!.anchor[0]/256,1-this.atlas!.anchor[1]/384);
  let name: 'idle' | 'walk' | 'run' | 'slash' = flying ? 'idle' : this.mode;
  let ordinal = 0;
  const attack = this.attack;
  // Authored idle loop and backhand on foot only; riding keeps the planted-feet frames.
  const idleArt = !flying ? this.extraReady('idle') : null;
  const lungeReady = !flying && attack?.style === 'lunge' && attack.charge !== undefined && attack.end !== undefined ? this.extraReady('lunge') : null;
  const lungeArt = lungeReady && lungeClip(lungeReady.atlas.clips.iaiDraw) ? lungeReady : null;
  const thrustArt = !flying && attack?.style === 'thrust' && attack.charge !== undefined && attack.end !== undefined ? this.extraReady('thrust') : null;
  const backArt = flying ? null : attack?.variant === 'backhand' ? this.extraReady('backhand') : lungeArt || thrustArt;
  const slash = lungeArt ? lungeArt.atlas.clips.iaiDraw : thrustArt ? thrustArt.atlas.clips.lungeThrust : backArt ? backArt.atlas.clips.backhandSlash
   : (flying ? this.atlas!.clips.flightSlash : null) || this.atlas!.clips.slash;
  const activeFrom = slash.hitFrame!;
  if (attack && s.time >= attack.start && (!flying || this.atlas!.clips.flightSlash)) {
   const hit = slash.hitFrame!;
   // Same tolerance as the simulation's release check: start + offset can sit an ulp past the tick.
   ordinal = lungeArt ? lungeOrdinal(s.time, attack.start, attack.charge!, attack.release, attack.end!, slash.frames.length, slash)
    : thrustArt ? thrustOrdinal(s.time, attack.start, attack.charge!, attack.release, attack.end!, slash.frames.length, hit)
    : s.time + 1e-8 < attack.release
    ? windupOrdinal(s.time, attack.start, attack.charge, attack.release, hit)
    : hit + Math.floor((s.time - attack.release + 1e-8) *
      (attack.end!==undefined ? (slash.frames.length-hit)/Math.max(1e-8,attack.end-attack.release) : slash.fps));
   if (ordinal < slash.frames.length) name = 'slash';
  }
  const art = name === 'slash' ? backArt : name === 'idle' ? idleArt : null;
  const clip = name==='slash' ? slash : name === 'idle' && idleArt ? idleArt.atlas.clips.idle : this.atlas!.clips[name];
  if (name !== 'slash') {
   const age = name === 'run' ? this.runClock : Math.max(0, s.time - (flying ? 0 : this.modeAt));
   ordinal = Math.floor(age * clip.fps);
   ordinal = clip.loop ? ordinal % clip.frames.length : Math.min(ordinal, clip.frames.length - 1);
  }
  // Riding slash frames retain frame 1's planted soles while the
  // authored upper body and equipment anchors complete the sword swing.
  const index = flying && name!=='slash' ? 1 : clip.frames[ordinal];
  const atlas = art ? art.atlas : this.atlas!, frame = atlas.frames[index];
  this.body!.spriteFrame = (art ? art.frames : this.frames)[index];
  bodyTransform.setAnchorPoint(atlas.anchor[0]/256,1-atlas.anchor[1]/384);
  const faceX = s.player.faceX < 0 ? -1 : 1;
  if (!flying || !Number.isFinite(this.flightTurn)) this.flightTurn = flying ? faceX : NaN;
  // Riding turns squash through the profile over FLIGHT_TURN instead of snapping.
  const turn = flying ? this.flightTurn : 1;
  const face = name === 'slash' && !flying ? attack!.face : flying ? (turn < 0 ? -1 : 1) : faceX;
  this.visibleFacing=face;
  // Align both planted soles (frame 1, row 283) with the riding blade surface.
  this.root!.setPosition(x, groundY + (flying ? 15 + Math.sin(s.time * 3) * 2 : 0));
  const scale = RENDER_BODY_HEIGHT / this.atlas!.bodyHeight;
  // Standing idle breathes from the feet anchor; pause freezes it with the simulation clock.
  const breath = name === 'idle' && !idleArt ? Math.sin(s.time * Math.PI * 2 / 2.6) : 0;
  const turnWidth = flying ? Math.max(.08, Math.abs(turn)) : 1;
  this.root!.setScale(face * turnWidth * (this.atlas!.facing === 'left' ? -1 : 1) * scale * (1 - .004 * breath), scale * (1 + .012 * breath), 1);
  // Existing slash frames support each release; these restrained timing/lean
  // accents are procedural staging, not newly authored animation clips.
  this.root!.angle=name==='slash'&&!flying&&!art
   ?face*(attack!.style==='heavy'?-5:attack!.style==='thrust'?3:['sweep','triple','lunge'].includes(attack!.style)?-2:0)
   // 2026-12-09 P6：御剑站立/移动在浮动、呼吸之外加以脚为轴的轻微衣摆摆动（±0.8°，按模拟时间，暂停即停）。
   :flying&&name!=='slash'?-this.flightLean+.8*Math.sin(s.time*Math.PI*2/1.7):0;
  // Belt center measured on the 256×384 ground-action cells. Apply the same
  // mirror, body scale, lean and flight bob as the character, not its foot anchor.
  const wx=(140-this.atlas!.anchor[0])*scale*face*(this.atlas!.facing==='left'?-1:1);
  const wy=(this.atlas!.anchor[1]-201)*scale,a=this.root!.angle*Math.PI/180;
  this.waistPosition={x:x+wx*Math.cos(a)-wy*Math.sin(a),
   y:groundY+(flying?15+Math.sin(s.time*3)*2:0)+wx*Math.sin(a)+wy*Math.cos(a)};
  this.drawSword(frame, s.loadout?.weapon, s.loadout?.weaponId,atlas,s.time,name==='slash'&&ordinal>=activeFrom&&ordinal<slash.frames.length-1,`${face}:${flying}`);
  this.drawChargeQi(frame,atlas,s,attack);
 }
 /** Landed-hit flash and a 3-unit recoil, derived from the saved invulnerability clock. */
 private applyHurt(s:any){
  const age=Number.isFinite(s.hurtUntil)&&s.hurtUntil>0?s.time-(s.hurtUntil-HURT_INVULNERABLE):Infinity;
  // hurtUntil-0.6 can land a float ulp after the hit tick; treat that as the hit frame.
  const k=age>-1e-6&&age<HURT_FLASH?Math.min(1,1-age/HURT_FLASH):0;
  this.setTint(Math.round(255-75*k),Math.round(255-85*k));
  if(!k)return;
  const recoil=-this.visibleFacing*3*k,p=this.root!.position;
  this.root!.setPosition(p.x+recoil,p.y);
  if(this.waistPosition)this.waistPosition={x:this.waistPosition.x+recoil,y:this.waistPosition.y};
 }
 /** Fall backwards and fade while TowerView holds the defeat; the settlement is already saved. */
 private drawDefeat(s:any,x:number,groundY:number,flying:boolean){
  const atlas=this.atlas!,p=Math.max(0,Math.min(1,this.defeatProgress!));
  const root=this.root!;root.active=true;
  const index=atlas.clips.idle.frames[0],frame=atlas.frames[index];
  this.body!.spriteFrame=this.frames[index];
  const ui=this.body!.node.getComponent(UITransform)!;
  ui.setContentSize(256,384);ui.setAnchorPoint(atlas.anchor[0]/256,1-atlas.anchor[1]/384);
  const face=this.lastFace,fall=Math.min(1,p/.55),ease=fall*fall,scale=RENDER_BODY_HEIGHT/atlas.bodyHeight;
  root.setPosition(x-face*8*ease,groundY+(flying?15*(1-ease):0));
  root.setScale(face*(atlas.facing==='left'?-1:1)*scale,scale*(1-.06*ease),1);
  root.angle=face*76*ease;
  this.setTint(Math.round(255-60*(1-fall)),Math.round(255-70*(1-fall)));
  const fade=this.fade??=root.getComponent(UIOpacity)||root.addComponent(UIOpacity);
  fade.opacity=Math.round(255*(1-Math.max(0,(p-.5)/.5)));
  this.visibleFacing=face;
  this.drawSword(frame,s.loadout?.weapon,s.loadout?.weaponId,atlas,s.time,false,`defeat:${face}`);
 }

 clearBindings() {
  this.waistPosition=null;
  if (this.root && isValid(this.root, true)) {
   this.root.active = false;
   if (this.body) this.body.spriteFrame = null;
   this.root.removeFromParent(); this.root.destroy();
  }
  this.root = null; this.body = null; this.sword = null; this.fade = null; this.tint = '';
  this.heldHilt=null;this.heldBlade=null;this.chargeQi=null;
  this.qualityLight=null;this.qualityTrail=null;this.qualityArt.reset();
 }
 destroy() {
  if (this.dead) return;
  this.dead = true; this.clearBindings(); this.release();this.releaseSeal();this.releaseTriple();
  for(const key of Object.keys(EXTRA_CLIPS) as ExtraKey[])this.releaseExtra(key);
  for(const art of this.heldArt.values()){
   art.full.destroy();art.blade.destroy();art.texture.destroy();art.image.decRef();
  }
  this.heldArt.clear();
 }
 private release() {
  for (const frame of this.frames) frame.destroy();
  this.frames = []; this.texture?.destroy(); this.texture = null;
  this.image?.decRef(); this.image = null; this.atlas = null;
 }
 private bind(parent: Node) {
  this.clearBindings();
  const root = this.root = new Node('角色动作'); root.layer = parent.layer; parent.addChild(root);
  root.addComponent(UITransform).setContentSize(256, 384);
  const trail=new Node('武器品质拖尾');trail.layer=root.layer;root.addChild(trail);
  trail.addComponent(UITransform);this.qualityTrail=trail.addComponent(Graphics);
  // Hilt is behind the original fingers; blade and guard are in front of the robe.
  this.heldHilt=this.bindHeldSprite(root,'手持武器剑柄');
  const body = new Node('角色人身'); body.layer = parent.layer; root.addChild(body);
  const transform = body.addComponent(UITransform);
  const anchor = this.atlas!.anchor;
  transform.setContentSize(256, 384); transform.setAnchorPoint(anchor[0] / 256, 1 - anchor[1] / 384);
  this.body = body.addComponent(Sprite); this.body.sizeMode = Sprite.SizeMode.CUSTOM; this.body.trim = false;
  const sword = new Node('角色手持剑'); sword.layer = parent.layer; root.addChild(sword);
  sword.addComponent(UITransform).setContentSize(256, 384); this.sword = sword.addComponent(Graphics);
  this.heldBlade=this.bindHeldSprite(root,'手持武器剑身');
  const qi=new Node('蓄力剑气');qi.layer=root.layer;root.addChild(qi);
  qi.addComponent(UITransform);this.chargeQi=qi.addComponent(Graphics);
  const light=new Node('武器品质刃光');light.layer=root.layer;root.addChild(light);
  light.addComponent(UITransform);this.qualityLight=light.addComponent(Graphics);
 }
 private bindHeldSprite(parent:Node,name:string):Sprite{
  const node=new Node(name);node.layer=parent.layer;parent.addChild(node);
  node.addComponent(UITransform);
  const sprite=node.addComponent(Sprite);sprite.sizeMode=Sprite.SizeMode.CUSTOM;
  sprite.trim=false;sprite.color=new Color('#ffffff');node.active=false;return sprite;
 }
 private loadHeld(id:string){
  if(this.heldRequested.has(id))return;
  this.heldRequested.add(id);
  resources.load('tower-held-weapons-v2/'+id,ImageAsset,(error,image)=>{
   if(this.dead||error||!image)return;
   image.addRef();
   const texture=new Texture2D();
   // Set before upload: the engine allocates and generates the mip chain on image assignment.
   // POT padding and invisible RGB bleed are prepared offline, retaining the HD blade.
   texture.setMipFilter(Texture2D.Filter.LINEAR);
   texture.setFilters(Texture2D.Filter.LINEAR,Texture2D.Filter.LINEAR);
   texture.image=image;
   // Include the complete guard on the foreground slice, but let the hand occlude the grip.
   const cut=Math.max(0,HELD_WEAPONS[id].guard[0]-20);
   const make=(x:number,width:number)=>{
    const f=new SpriteFrame();f.texture=texture;f.rect=new Rect(x,0,width,image.height);
    f.originalSize=new Size(width,image.height);return f;
   };
   this.heldArt.set(id,{image,texture,cut,full:make(0,cut),blade:make(cut,image.width-cut)});
  });
 }
 private drawHeld(id:string,guard:Pair,dx:number,dy:number,bodyScale:number):boolean{
  this.heldHilt!.node.active=false;this.heldBlade!.node.active=false;
  const spec=HELD_WEAPONS[id];if(!spec)return false;
  this.loadHeld(id);
  const art=this.heldArt.get(id);if(!art)return false;
  const scale=spec.bladeLength/spec.bladePixels/bodyScale;
  for(const [sprite,frame,cut] of [[this.heldHilt!,art.full,0],[this.heldBlade!,art.blade,art.cut]] as [Sprite,SpriteFrame,number][]){
   sprite.node.active=true;sprite.spriteFrame=frame;
   const width=cut===0?art.cut:art.image.width-cut,ui=sprite.node.getComponent(UITransform)!;
   ui.setContentSize(width*scale,art.image.height*scale);
   ui.setAnchorPoint((spec.guard[0]-cut)/width,1-spec.guard[1]/art.image.height);
   sprite.node.setPosition(guard[0],guard[1]);sprite.node.angle=Math.atan2(dy,dx)*180/Math.PI;
  }
  return true;
 }
 private drawSeal(s:any,x:number,groundY:number,flying:boolean):boolean{
  const a=this.attack,atlas=this.sealAtlas;
  if(!a||!atlas||!this.sealFrames.length||!['seal','command'].includes(a.style)
   ||s.time<a.start||s.time>=(a.end??a.release+.2))return false;
  const face=flying?(s.player.faceX<0?-1:1):a.face;
  const side=face<0?'left':'right',end=a.end??a.release+.2;
  // Preserve an explicit release pose, then recover inside the authoritative
  // action window. Effect lifetimes never hold the character's action open.
  const recoveryAt=a.release+(end-a.release)*.3;
  const sealAt=a.start+(a.release-a.start)*.65;
  let phase:string,progress:number;
  if(s.time<sealAt){phase='Windup';progress=(s.time-a.start)/Math.max(1e-8,sealAt-a.start)}
  else if(s.time<recoveryAt){phase='Hold';progress=(s.time-sealAt)/Math.max(1e-8,recoveryAt-sealAt)}
  else{phase='Recovery';progress=(s.time-recoveryAt)/Math.max(1e-8,end-recoveryAt)}
  const clip=atlas.clips[side+phase];
  const ordinal=Math.min(clip.frames.length-1,Math.max(0,Math.floor(progress*clip.frames.length)));
  const index=clip.frames[ordinal],frame=atlas.frames[index];
  this.body!.spriteFrame=this.sealFrames[index];
  const ui=this.body!.node.getComponent(UITransform)!;
  ui.setContentSize(atlas.cellWidth,atlas.cellHeight);
  ui.setAnchorPoint(atlas.anchor[0]/atlas.cellWidth,1-atlas.anchor[1]/atlas.cellHeight);
  const scale=RENDER_BODY_HEIGHT/atlas.bodyHeight,bob=flying?15+Math.sin(s.time*3)*2:0;
  this.root!.setPosition(x,groundY+bob);this.root!.setScale(scale,scale,1);this.root!.angle=0;
  this.visibleFacing=face;
  this.waistPosition={x,y:groundY+bob+RENDER_BODY_HEIGHT*.52};
  this.drawSword(frame,s.loadout?.weapon,s.loadout?.weaponId,atlas,s.time,false,`seal:${face}:${flying}`);
  return true;
 }
 /** 2026-12-05 用户确认：御剑术、惊鸿剑、万剑归宗用剑指召剑（地面）；御剑或图集没加载好时仍用掐剑诀。 */
 private drawCommand(s:any,x:number,groundY:number,flying:boolean):boolean{
  const a=this.attack,art=flying?null:this.extraReady('command');
  if(!a||!art||a.style!=='command'||s.time<a.start||s.time>=(a.end??a.release+.2))return false;
  const end=a.end??a.release+.2,clips=art.atlas.clips;
  // Same phase split as the seal: gesture completes at 65% of the windup and holds past the release.
  const recoveryAt=a.release+(end-a.release)*.3,pointAt=a.start+(a.release-a.start)*.65;
  let clip:any,progress:number;
  if(s.time<pointAt){clip=clips.commandWindup;progress=(s.time-a.start)/Math.max(1e-8,pointAt-a.start)}
  else if(s.time<recoveryAt){clip=clips.commandHold;progress=(s.time-pointAt)/Math.max(1e-8,recoveryAt-pointAt)}
  else{clip=clips.commandRecovery;progress=(s.time-recoveryAt)/Math.max(1e-8,end-recoveryAt)}
  if(!clip?.frames?.length)return false;
  const index=clip.frames[Math.min(clip.frames.length-1,Math.max(0,Math.floor(progress*clip.frames.length)))];
  const frame=art.atlas.frames[index];
  this.body!.spriteFrame=art.frames[index];
  const ui=this.body!.node.getComponent(UITransform)!;
  ui.setContentSize(256,384);ui.setAnchorPoint(art.atlas.anchor[0]/256,1-art.atlas.anchor[1]/384);
  const face=a.face,scale=RENDER_BODY_HEIGHT/art.atlas.bodyHeight;
  this.root!.setPosition(x,groundY);this.root!.setScale(face*scale,scale,1);this.root!.angle=0;
  this.visibleFacing=face;
  this.waistPosition={x:x+(140-art.atlas.anchor[0])*scale*face,y:groundY+(art.atlas.anchor[1]-201)*scale};
  this.drawSword(frame,s.loadout?.weapon,s.loadout?.weaponId,art.atlas,s.time,false,`command:${face}`);
  return true;
 }
 /** Authored three-cut combo on foot. Riding or a missing atlas keeps the slash fallback per cut. */
 private drawTriple(s:any,x:number,groundY:number,flying:boolean):boolean{
  const a=this.attack,atlas=this.tripleAtlas;
  if(!a||a.style!=='triple'||flying||!atlas||!this.tripleFrames.length
   ||s.time<a.start||s.time>=(a.end??a.release+.2))return false;
  const cuts=atlas.clips.tripleSlash.cuts,cut=cuts[Math.min(cuts.length-1,Math.max(0,a.cut??0))];
  const end=a.end??a.release+.2;
  let ordinal:number;
  if(s.time+1e-8<a.release&&cut.hit>cut.start){
   ordinal=cut.start+windupOrdinal(s.time,a.start,a.charge,a.release,cut.hit-cut.start);
  }else{
   const span=cut.end-cut.hit+1;
   ordinal=cut.hit+Math.min(span-1,Math.max(0,Math.floor((s.time-a.release+1e-8)/Math.max(1e-8,end-a.release)*span)));
  }
  const index=atlas.clips.tripleSlash.frames[ordinal],frame=atlas.frames[index];
  this.body!.spriteFrame=this.tripleFrames[index];
  const ui=this.body!.node.getComponent(UITransform)!;
  ui.setContentSize(atlas.cellWidth,atlas.cellHeight);
  ui.setAnchorPoint(atlas.anchor[0]/atlas.cellWidth,1-atlas.anchor[1]/atlas.cellHeight);
  const face=a.face,mirror=face*(atlas.facing==='left'?-1:1),scale=RENDER_BODY_HEIGHT/atlas.bodyHeight;
  this.root!.setPosition(x,groundY);this.root!.setScale(mirror*scale,scale,1);this.root!.angle=0;
  this.visibleFacing=face;
  this.waistPosition={x:x+(140-atlas.anchor[0])*scale*mirror,y:groundY+(atlas.anchor[1]-201)*scale};
  this.drawSword(frame,s.loadout?.weapon,s.loadout?.weaponId,atlas,s.time,ordinal>=cut.hit&&ordinal<cut.end,`triple:${face}`);
  this.drawChargeQi(frame,atlas,s,a);
  return true;
 }
 /** Ink qi gathering onto the blade during the charge; a pure function of the saved clock. */
 private drawChargeQi(frame:Frame,atlas:Atlas|SealAtlas|TripleAtlas,s:any,a:Attack|null){
  const g=this.chargeQi;
  if(!g||!a||a.charge===undefined)return;
  const t=s.time;
  if(t<a.start||t>=a.charge+QI_FADE)return;
  const scale=RENDER_BODY_HEIGHT/atlas.bodyHeight,anchor=atlas.anchor;
  const gx=frame.guard[0]-anchor[0],gy=anchor[1]-frame.guard[1];
  const len=Math.hypot(...frame.direction),dx=frame.direction[0]/len,dy=-frame.direction[1]/len;
  const id=s.loadout?.weapon?.definitionId||s.loadout?.weaponId||'';
  const blade=(HELD_WEAPONS[id]?.bladeLength??(isStarterEquipment(s.loadout?.weapon)?46.5:72))/scale;
  const k=Math.min(1,Math.max(0,(t-a.start)/Math.max(1e-8,a.charge-a.start)));
  const after=Math.max(0,t-a.charge)/QI_FADE;
  const alpha=Math.min(1,(t-a.start)/QI_FORM)*(.35+.65*k)*(1-after);
  if(alpha<=0)return;
  const color=(c:number[],f:number)=>new Color(c[0],c[1],c[2],Math.round(255*Math.min(1,f)));
  // A tapered wedge from (x0,y0) with half width w to a sharp tip at (x1,y1).
  const wedge=(x0:number,y0:number,x1:number,y1:number,w:number)=>{
   const l=Math.hypot(x1-x0,y1-y0)||1,nx=-(y1-y0)/l*w,ny=(x1-x0)/l*w;
   g.moveTo(x0+nx,y0+ny);g.lineTo(x1,y1);g.lineTo(x0-nx,y0-ny);g.close();g.fill();
  };
  const along=(u:number,off=0):Pair=>[gx+dx*blade*u-dy*off,gy+dy*blade*u+dx*off];
  // 2026-12 用户试玩反馈“剑身被改的又短又丑了”：原先不透明的纸白/钢蓝楔形盖住了剑贴图，四道侧向笔触像鱼骨倒刺。
  // 改为不遮剑：两侧各一条贴着剑刃的细钢蓝描边（半透明），加一点纸白亮光从护手沿剑身走向剑尖，蓄满时停在剑尖。
  const half=(isStarterEquipment(s.loadout?.weapon)?2.2:2.8)/scale,edge=(.9+.5*k)/scale;
  for(const side of [-1,1]){
   const [x0,y0]=along(.04,side*half),[x1,y1]=along(1,side*half*.3);
   g.strokeColor=color(QI_STEEL,.55*alpha);g.lineWidth=edge;g.moveTo(x0,y0);g.lineTo(x1,y1);g.stroke();
  }
  // The glint rides out toward the tip as the charge fills, then sits on the tip while it fades.
  const u=.12+.86*k,[px,py]=along(u,0),r=(1.6+1.4*k)/scale;
  g.fillColor=color(QI_PAPER,.9*alpha);
  { const [ax,ay]=along(u-.16,0);wedge(ax,ay,px,py,r*.55) }
  g.circle(px,py,r);g.fill();
 }
 private drawSword(frame: Frame, weapon: any, weaponId: string,atlas:Atlas|SealAtlas|TripleAtlas=this.atlas!,time=0,active=false,binding='') {
  const g = this.sword!; g.clear();
  const anchor = atlas.anchor, scale = RENDER_BODY_HEIGHT / atlas.bodyHeight;
  const point = (p: Pair): Pair => [p[0] - anchor[0], anchor[1] - p[1]];
  const guard = point(frame.guard);
  const length = Math.hypot(...frame.direction), dx = frame.direction[0] / length, dy = -frame.direction[1] / length;
  const id = weapon?.definitionId || weaponId || '';
  const broad = ['zhenyue', 'xuanjun', 'tianshu', 'taiheng', 'dingyue', 'panxi', 'xingluo', 'shoushan'].some(key => id.includes(key));
  const held=this.drawHeld(id,guard,dx,dy,scale);
  // Visual length only: sized for the 108-unit body, unrelated to skill reach.
  const displayLength=held?HELD_WEAPONS[id].bladeLength:isStarterEquipment(weapon)?46.5:broad?58.5:72;
  this.qualityArt.draw(this.qualityLight!,this.qualityTrail!,{
   id,quality:weapon?.quality,time,guard,direction:[dx,dy],length:displayLength,scale,
   edge:held?(broad?2.8:1.5):(broad?4.5:2.5),warm:broad,active,binding:binding+':'+held,
  });
  if(held)return;
  const bladeLength = displayLength / scale;
  const half = (broad ? 4.5 : 2.5) / scale, gx = guard[0], gy = guard[1];
  // Keep the shaft 5 (broad: 9) design units wide. A long triangular taper
  // exposes the narrow robe repair underneath the removed source blade.
  const shoulder = bladeLength - 4 / scale;
  // The source retains its hand and grip. Replace only guard-to-tip artwork.
  g.fillColor = this.bladeColor;
  g.moveTo(gx - dy * half, gy + dx * half);
  g.lineTo(gx + dx * shoulder - dy * half, gy + dy * shoulder + dx * half);
  g.lineTo(gx + dx * bladeLength, gy + dy * bladeLength);
  g.lineTo(gx + dx * shoulder + dy * half, gy + dy * shoulder - dx * half);
  g.lineTo(gx + dy * half, gy - dx * half); g.close(); g.fill();
  g.strokeColor = this.guardColor; g.lineWidth = 3 / scale;
  g.moveTo(gx - dy * 8 / scale, gy + dx * 8 / scale);
  g.lineTo(gx + dy * 8 / scale, gy - dx * 8 / scale); g.stroke();
 }
 private load() {
  if(this.options.sealActions!==false){this.loadSeal();this.loadTriple();this.loadExtra('idle');this.loadExtra('backhand');this.loadExtra('lunge');this.loadExtra('thrust');this.loadExtra('command')}
  if (this.requested) return;
  this.requested = true;
  const fail = () => { this.failed = true; this.release(); };
  try {
   resources.load(PATH, ImageAsset, (error, image) => {
    if (this.dead || this.failed) return;
    if (error || !image) { fail(); return; }
    image.addRef(); this.image = image; this.prepare();
   });
   resources.load(PATH, JsonAsset, (error, asset) => {
    if (this.dead || this.failed) return;
    if (error || !this.valid(asset?.json)) { fail(); return; }
    this.atlas = asset.json as Atlas; this.prepare();
   });
  } catch { fail(); }
 }
 private releaseSeal(){
  for(const f of this.sealFrames)f.destroy();
  this.sealFrames=[];this.sealTexture?.destroy();this.sealTexture=null;
  this.sealImage?.decRef();this.sealImage=null;this.sealAtlas=null;
 }
 private loadSeal(){
  if(this.sealRequested)return;this.sealRequested=true;
  const fail=()=>{this.sealFailed=true;this.releaseSeal()};
  const prepare=()=>{
   if(!this.sealImage||!this.sealAtlas||this.sealTexture)return;
   const a=this.sealAtlas;
   if(this.sealImage.width!==a.width||this.sealImage.height!==a.height){fail();return}
   try{
    const texture=this.sealTexture=new Texture2D();texture.image=this.sealImage;
    texture.setFilters(Texture2D.Filter.LINEAR,Texture2D.Filter.LINEAR);
    for(const info of a.frames){
     const f=new SpriteFrame();this.sealFrames.push(f);f.texture=texture;
     f.rect=new Rect(info.x,info.y,info.w,info.h);f.originalSize=new Size(info.w,info.h);
    }
   }catch{fail()}
  };
  try{
   resources.load('tower-character/seal-actions',ImageAsset,(err,image)=>{
    if(this.dead||this.sealFailed)return;
    if(err||!image){fail();return}image.addRef();this.sealImage=image;prepare();
   });
   resources.load('tower-character/seal-actions',JsonAsset,(err,asset)=>{
    if(this.dead||this.sealFailed)return;
    const a=asset?.json;
    const pair=(p:any)=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
    const names=['rightWindup','rightHold','rightRecovery','leftWindup','leftHold','leftRecovery'];
    if(err||!a||a.version!==1||a.cellWidth!==512||a.cellHeight!==512
     ||!Number.isInteger(a.width)||!Number.isInteger(a.height)||a.width<=0||a.height<=0
     ||!Number.isFinite(a.bodyHeight)||a.bodyHeight<=0||a.bodyHeight>512
     ||!pair(a.anchor)||a.anchor.some((v:number)=>v<0||v>512)
     ||!Array.isArray(a.frames)||!a.frames.length
     ||!a.frames.every((f:any)=>f&&Number.isInteger(f.x)&&Number.isInteger(f.y)&&f.x>=0&&f.y>=0
       &&f.w===512&&f.h===512&&f.x+512<=a.width&&f.y+512<=a.height
       &&pair(f.grip)&&pair(f.guard)&&pair(f.direction)&&Math.hypot(...f.direction)>0)
     ||!names.every(name=>{const c=a.clips?.[name];return c&&Number.isFinite(c.fps)&&c.fps>0
       &&typeof c.loop==='boolean'&&Array.isArray(c.frames)&&c.frames.length
       &&c.frames.every((i:any)=>Number.isInteger(i)&&i>=0&&i<a.frames.length)})){fail();return}
    this.sealAtlas=a;prepare();
   });
  }catch{fail()}
 }
 private extraReady(key:ExtraKey){const e=this.extra[key];return e&&!e.failed&&e.frames.length?e:null}
 private releaseExtra(key:ExtraKey){
  const e=this.extra[key];if(!e)return;
  for(const f of e.frames)f.destroy();
  e.frames=[];e.texture?.destroy();e.texture=null;e.image?.decRef();e.image=null;e.atlas=null;
 }
 private loadExtra(key:ExtraKey){
  if(this.extra[key])return;
  const e:ExtraArt=this.extra[key]={requested:true,failed:false,atlas:null,image:null,texture:null,frames:[]};
  const {path,clip}=EXTRA_CLIPS[key];
  const fail=()=>{e.failed=true;this.releaseExtra(key)};
  const prepare=()=>{
   if(!e.image||!e.atlas||e.texture)return;
   if(e.image.width!==e.atlas.width||e.image.height!==e.atlas.height){fail();return}
   try{
    const texture=e.texture=new Texture2D();texture.image=e.image;
    texture.setFilters(Texture2D.Filter.LINEAR,Texture2D.Filter.LINEAR);
    for(const info of e.atlas.frames){
     const f=new SpriteFrame();e.frames.push(f);f.texture=texture;
     f.rect=new Rect(info.x,info.y,info.w,info.h);f.originalSize=new Size(info.w,info.h);
    }
   }catch{fail()}
  };
  try{
   resources.load(path,ImageAsset,(err,image)=>{
    if(this.dead||e.failed)return;
    if(err||!image){fail();return}image.addRef();e.image=image;prepare();
   });
   resources.load(path,JsonAsset,(err,asset)=>{
    if(this.dead||e.failed)return;
    const a=asset?.json;
    if(err||!this.validExtra(a,clip)){fail();return}
    e.atlas=a;prepare();
   });
  }catch{fail()}
 }
 private validExtra(a:any,name:string):boolean{
  const pair=(p:any)=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
  if(!a||a.version!==1||a.cellWidth!==256||a.cellHeight!==384||a.facing!=='right'
   ||!Number.isInteger(a.width)||!Number.isInteger(a.height)||a.width<=0||a.height<=0
   ||!Number.isFinite(a.bodyHeight)||a.bodyHeight<=0||a.bodyHeight>384
   ||!pair(a.anchor)||a.anchor[0]<0||a.anchor[0]>256||a.anchor[1]<0||a.anchor[1]>384
   ||!Array.isArray(a.frames)||!a.frames.length
   ||!a.frames.every((f:any)=>f&&Number.isInteger(f.x)&&Number.isInteger(f.y)&&f.x>=0&&f.y>=0
     &&f.w===256&&f.h===384&&f.x+256<=a.width&&f.y+384<=a.height
     &&pair(f.grip)&&pair(f.guard)&&pair(f.direction)&&Math.hypot(...f.direction)>0))return false;
  const names=name==='commandHold'?['commandWindup','commandHold','commandRecovery']:[name];
  return names.every(n=>{
   const c=a.clips?.[n];
   if(!c||!Number.isFinite(c.fps)||c.fps<=0||typeof c.loop!=='boolean'||!Array.isArray(c.frames)||!c.frames.length
    ||!c.frames.every((i:any)=>Number.isInteger(i)&&i>=0&&i<a.frames.length))return false;
   return c.loop||names.length>1||Number.isInteger(c.hitFrame)&&c.hitFrame>0&&c.hitFrame<c.frames.length;
  });
 }
 private releaseTriple(){
  for(const f of this.tripleFrames)f.destroy();
  this.tripleFrames=[];this.tripleTexture?.destroy();this.tripleTexture=null;
  this.tripleImage?.decRef();this.tripleImage=null;this.tripleAtlas=null;
 }
 private loadTriple(){
  if(this.tripleRequested)return;this.tripleRequested=true;
  const fail=()=>{this.tripleFailed=true;this.releaseTriple()};
  const prepare=()=>{
   if(!this.tripleImage||!this.tripleAtlas||this.tripleTexture)return;
   const a=this.tripleAtlas;
   if(this.tripleImage.width!==a.width||this.tripleImage.height!==a.height){fail();return}
   try{
    const texture=this.tripleTexture=new Texture2D();texture.image=this.tripleImage;
    texture.setFilters(Texture2D.Filter.LINEAR,Texture2D.Filter.LINEAR);
    for(const info of a.frames){
     const f=new SpriteFrame();this.tripleFrames.push(f);f.texture=texture;
     f.rect=new Rect(info.x,info.y,info.w,info.h);f.originalSize=new Size(info.w,info.h);
    }
   }catch{fail()}
  };
  try{
   resources.load(TRIPLE_PATH,ImageAsset,(err,image)=>{
    if(this.dead||this.tripleFailed)return;
    if(err||!image){fail();return}image.addRef();this.tripleImage=image;prepare();
   });
   resources.load(TRIPLE_PATH,JsonAsset,(err,asset)=>{
    if(this.dead||this.tripleFailed)return;
    const a=asset?.json;
    if(err||!this.validTriple(a)){fail();return}
    this.tripleAtlas=a;prepare();
   });
  }catch{fail()}
 }
 private validTriple(a:any):a is TripleAtlas{
  const pair=(p:any)=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
  if(!a||a.version!==1||a.cellWidth!==256||a.cellHeight!==384||!['left','right'].includes(a.facing)
   ||!Number.isInteger(a.width)||!Number.isInteger(a.height)||a.width<=0||a.height<=0
   ||!Number.isFinite(a.bodyHeight)||a.bodyHeight<=0||a.bodyHeight>384
   ||!pair(a.anchor)||a.anchor[0]<0||a.anchor[0]>256||a.anchor[1]<0||a.anchor[1]>384
   ||!Array.isArray(a.frames)||!a.frames.length
   ||!a.frames.every((f:any)=>f&&Number.isInteger(f.x)&&Number.isInteger(f.y)&&f.x>=0&&f.y>=0
     &&f.w===256&&f.h===384&&f.x+256<=a.width&&f.y+384<=a.height
     &&pair(f.grip)&&pair(f.guard)&&pair(f.direction)&&Math.hypot(...f.direction)>0))return false;
  const c=a.clips?.tripleSlash;
  if(!c||!Number.isFinite(c.fps)||c.fps<=0||c.loop!==false||!Array.isArray(c.frames)||!c.frames.length
   ||!c.frames.every((i:any)=>Number.isInteger(i)&&i>=0&&i<a.frames.length))return false;
  return Array.isArray(c.cuts)&&c.cuts.length===3&&c.cuts.every((k:any)=>k&&[k.start,k.hit,k.end].every(Number.isInteger)
   &&0<=k.start&&k.start<=k.hit&&k.hit<=k.end&&k.end<c.frames.length);
 }
 private valid(value: any): value is Atlas {
  const pair = (p: any) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);
  if (!value || value.version !== 1 || value.cellWidth !== 256 || value.cellHeight !== 384
   || ![value.width, value.height].every(n => Number.isInteger(n) && n > 0)
   || !['left', 'right'].includes(value.facing) || !pair(value.anchor) || value.anchor[0] < 0 || value.anchor[0] > 256
   || value.anchor[1] < 0 || value.anchor[1] > 384 || !Number.isFinite(value.bodyHeight) || value.bodyHeight <= 0 || value.bodyHeight > 384
   || !Array.isArray(value.frames) || !value.frames.length || !value.clips) return false;
  if (!value.frames.every((f: any) => f && [f.x, f.y].every(n => Number.isInteger(n) && n >= 0)
   && f.w === 256 && f.h === 384 && pair(f.grip) && pair(f.guard) && pair(f.direction) && Math.hypot(...f.direction) > 0)) return false;
  for (const name of ['idle', 'walk', 'run', 'slash', ...(value.clips.flightSlash?['flightSlash']:[])]) {
   const c = value.clips[name];
   if (!c || !Array.isArray(c.frames) || !c.frames.length || !c.frames.every((i: any) => Number.isInteger(i) && i >= 0 && i < value.frames.length)
    || !Number.isFinite(c.fps) || c.fps <= 0 || typeof c.loop !== 'boolean') return false;
  }
  return [value.clips.slash,value.clips.flightSlash].filter(Boolean).every(c=>
   !c.loop && Number.isInteger(c.hitFrame) && c.hitFrame >= 0 && c.hitFrame < c.frames.length);
 }
 private prepare() {
  if (!this.image || !this.atlas || this.texture) return;
  try {
   if (this.image.width !== this.atlas.width || this.image.height !== this.atlas.height) throw Error('Character atlas dimensions mismatch');
   if (this.atlas.frames.some(f => f.x + f.w > this.image!.width || f.y + f.h > this.image!.height)) throw Error('Character frame outside atlas');
   const texture = this.texture = new Texture2D(); texture.image = this.image;
   texture.setFilters(Texture2D.Filter.LINEAR, Texture2D.Filter.LINEAR);
   for (const info of this.atlas.frames) {
    const frame = new SpriteFrame(); this.frames.push(frame); frame.texture = texture;
    frame.rect = new Rect(info.x, info.y, info.w, info.h); frame.originalSize = new Size(info.w, info.h);
   }
  } catch { this.failed = true; this.release(); }
 }
}
