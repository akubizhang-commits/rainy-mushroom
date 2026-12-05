import {AudioClip,AudioSource,Node,isValid} from 'cc';
import {towerResources as resources} from './TowerResources';
import {presentationPreferences} from './TowerPreferences';
import {hitImpact,swingCues,formationCues,grindingFormation} from './shared/js/xianxia/TowerHitFeedback';

// 2026-12-04: hits are real blade/flesh recordings; swings (挥剑/破空) play on the actual sword release.
// 2026-12-05 打击感精修第二批：加剑破虚空裂隙嗡鸣 hit-rift。第三批：加四象阵眼元素声与合鸣。
const SOUNDS=['hit-slash','hit-crescent','hit-stab','hit-graze','hit-drop','hit-heavy','hit-rift',
 'swing-a','swing-b','swing-c','swing-wide','swing-heavy','swing-launch',
 'leihuo-charge','leihuo-strike','liangyi-grind','liangyi-rain-a','liangyi-rain-b',
 'sixiang-zhuque','sixiang-baihu','sixiang-xuanwu','sixiang-qinglong','sixiang-finale'];
// Per-sound base volume: light layers stay under heavy ones; swings sit under hits.
const VOLUME:Record<string,number>={'hit-slash':.5,'hit-crescent':.55,'hit-stab':.45,'hit-graze':.24,'hit-drop':.5,'hit-heavy':.7,'hit-rift':.5,
 'swing-a':.36,'swing-b':.3,'swing-c':.32,'swing-wide':.34,'swing-heavy':.5,'swing-launch':.34,
 'leihuo-charge':.4,'leihuo-strike':.6,'liangyi-grind':.3,'liangyi-rain-a':.3,'liangyi-rain-b':.3,
 'sixiang-zhuque':.28,'sixiang-baihu':.24,'sixiang-xuanwu':.3,'sixiang-qinglong':.28,'sixiang-finale':.5};
const MAX_PER_FRAME=3;

/** 2026-11-09 打击感（game-feel）：每个真实正伤害命中只读一次，按档位驱动
 * 音效、衰减式镜头震动和受击怪物的动画定格。全部是表现层：不写战斗状态，
 * 镜头只偏移相机，定格只替换传给怪物渲染器的动画时间。 */
export class TowerHitImpact {
 private clips=new Map<string,AudioClip>();private source:AudioSource|null=null;
 private requested=false;private dead=false;
 private seen=new Set<string>();private state:any=null;private time=-1;
 private lastSound=new Map<string,number>();private lastKick=new Map<string,number>();
 private trauma=0;private holds=new Map<string|number,{at:number;until:number}>();
 // 2026-12-04 剑阵整阵音效：雷火一条声道（蓄势被释放切断），两仪石磨一条循环声道；暂停时一起暂停。
 private chan=new Map<string,AudioSource>();private grindId:string|null=null;private held:AudioSource[]|null=null;
 // 2026-12-05 打击感精修第三批：重击顿帧窗口（模拟时间，秒）。只让宿主跳过绘制，战斗照常推进。
 private freezeFrom=-1;private freezeUntil=-1;

 preload(){
  if(this.requested||this.dead)return;this.requested=true;
  for(const name of SOUNDS)resources.load(`tower-skill-fx/${name}`,AudioClip,(err,clip)=>{
   if(this.dead||err||!clip)return;clip.addRef();this.clips.set(name,clip);
  });
 }

 /** Call once per drawn frame, before the camera and monsters are drawn.
  * extra: presentation-only receipts (剑破虚空裂隙回响), read after s.effects; never written to state. */
 sync(parent:Node|null,s:any,extra:any[]=[]){
  this.preload();
  if(this.state!==s||!Number.isFinite(s?.time)||s.time<this.time)this.reset(s);
  const dt=Math.max(0,s.time-this.time);this.time=s.time;
  this.trauma=Math.max(0,this.trauma-dt*3.2);
  // A real pause adds no new hits; only settled or failed runs stop the feedback.
  if(!['playing','paused'].includes(s.phase)||!(s.player?.hp>0)){this.trauma=0;this.holds.clear();this.stopZones();return}
  if(parent&&(!this.source||!isValid(this.source,true))&&isValid(parent,true)){
   this.source=parent.addComponent(AudioSource);this.source.playOnAwake=false;
  }
  const prefs=presentationPreferences();let played=0,kick=0;
  for(const list of [s.effects||[],extra])for(const e of list){
   if(e?.kind!=='hit'||!e.id||this.seen.has(e.id))continue;
   // revealAt: 玄月斩 sweep delays feedback until the edge reaches the target.
   const at=e.revealAt??e.startedAt??e.expiresAt-.25;if(!Number.isFinite(at)||s.time<at||s.time-at>.12)continue;
   this.seen.add(e.id);
   const impact=hitImpact(e);if(!impact)continue;
   if(impact.sound&&played<MAX_PER_FRAME&&s.time-(this.lastSound.get(impact.sound)??-9)>=impact.gap){
    const clip=this.clips.get(`hit-${impact.sound}`);
    if(clip&&this.source&&prefs.soundVolume>0){
     this.source.playOneShot(clip,VOLUME[`hit-${impact.sound}`]*prefs.soundVolume*(e.critical?1.15:1)*(impact.volume??1));
     this.lastSound.set(impact.sound,s.time);played++;
    }
   }
   if(impact.kick>0&&s.time-(this.lastKick.get(impact.skill)??-9)>=.1){
    kick=Math.max(kick,impact.kick);this.lastKick.set(impact.skill,s.time);
   }
   if(impact.stop>0&&s.phase==='playing'&&!prefs.reducedMotion){
    this.freezeFrom=at;this.freezeUntil=Math.max(this.freezeUntil,at+impact.stop);
   }
   if(impact.hold>0){
    const old=this.holds.get(e.targetId);
    if(!old||old.until<=at)this.holds.set(e.targetId,{at,until:at+impact.hold});
    else old.until=Math.max(old.until,at+impact.hold);
   }
  }
  // Swings: each real release once, started `lead` early so the whoosh peaks on the cut.
  for(const a of [s.actions?.current,s.actions?.basic])for(const cue of swingCues(a)){
   if(this.seen.has(cue.key)||s.time<cue.at)continue;this.seen.add(cue.key);
   const clip=this.clips.get(cue.sound);
   if(s.time-cue.at<=.12&&clip&&this.source&&prefs.soundVolume>0&&s.phase==='playing')this.source.playOneShot(clip,VOLUME[cue.sound]*prefs.soundVolume);
  }
  this.zoneAudio(parent,s,prefs);
  // Hits add trauma; they never reset it. Cap keeps a volley readable.
  this.trauma=Math.min(.8,this.trauma+kick);
  for(const [id,h] of this.holds)if(h.until<=s.time)this.holds.delete(id);
  if(this.seen.size>4096)this.seen.clear();
 }

 private channel(parent:Node|null,name:string){
  const old=this.chan.get(name);if(old&&isValid(old,true))return old;
  if(!parent||!isValid(parent,true))return null;
  const a=parent.addComponent(AudioSource);a.playOnAwake=false;this.chan.set(name,a);return a;
 }
 private zoneAudio(parent:Node|null,s:any,prefs:any){
  if(s.phase!=='playing'){
   if(!this.held){this.held=[];for(const a of this.chan.values())if(isValid(a,true)&&a.playing){a.pause();this.held.push(a)}}
   return;
  }
  if(this.held){for(const a of this.held)if(isValid(a,true))a.play();this.held=null}
  for(const cue of formationCues(s)){
   if(this.seen.has(cue.key)||s.time<cue.at)continue;this.seen.add(cue.key);
   const clip=this.clips.get(cue.sound);
   if(s.time-cue.at>.15||!clip||prefs.soundVolume<=0)continue;
   const v=VOLUME[cue.sound]*prefs.soundVolume;
   if(cue.channel){const a=this.channel(parent,cue.channel);if(!a)continue;a.stop();a.loop=false;a.clip=clip;a.volume=v;a.play()}
   else if(this.source)this.source.playOneShot(clip,v);
  }
  // Millstone loop: fades in over 0.3 s and out over the zone's last 0.4 s.
  const z=grindingFormation(s),g=this.clips.get('liangyi-grind');
  if(!z||!g){if(this.grindId){this.chan.get('grind')?.stop();this.grindId=null}return}
  const a=this.channel(parent,'grind');if(!a)return;
  if(this.grindId!==z.id){a.stop();a.loop=true;a.clip=g;a.play();this.grindId=z.id}
  a.volume=Math.max(0,Math.min(1,(s.time-z.startedAt)/.3,(z.expiresAt-s.time)/.4))*VOLUME['liangyi-grind']*prefs.soundVolume;
 }
 private stopZones(){
  for(const a of this.chan.values())if(isValid(a,true))a.stop();
  this.grindId=null;this.held=null;
 }
 /** Smooth decaying shake (linear trauma), never a per-frame random jitter. */
 cameraKick(time:number){
  if(this.trauma<=0||presentationPreferences().reducedMotion)return {x:0,y:0};
  // 2026-11-30: amplitude 6/3.5 → 9/5.5 px so medium hits register; still a smooth decaying sway.
  // 2026-12-05 打击感精修第一批：改为线性 trauma，中档 kick .2 ≈ 2px、重档 .4 ≈ 4px（原 trauma² 下中档不足 0.5px）。
  return {x:10*this.trauma*Math.sin(time*61),y:6*this.trauma*Math.sin(time*83+1.3)};
 }

 /** True while a heavy hit-stop holds the picture: the host skips draw() and the last
  * (impact) frame stays on screen. Simulation time keeps running. 4 ms slack = 1/4 frame at 60 fps,
  * so .066 s holds the impact frame for 4 frames and .05 s for 3. */
 frozen(s:any){
  return s===this.state&&s?.phase==='playing'&&Number.isFinite(s.time)&&s.time>=this.freezeFrom
   &&s.time+.004<this.freezeUntil&&!presentationPreferences().reducedMotion;
 }

 /** Animation time for a monster: frozen at the hit moment while the hold lasts.
  * Enemies telegraphing an attack keep real time so warnings stay accurate. */
 monsterTime(e:any,time:number){
  const h=this.holds.get(e?.id);
  if(!h||presentationPreferences().reducedMotion||e?.ai?.attack)return time;
  return time<h.until?Math.min(time,h.at):time;
 }

 reset(s:any=null){
  this.seen.clear();this.lastSound.clear();this.lastKick.clear();this.holds.clear();
  this.trauma=0;this.freezeFrom=this.freezeUntil=-1;this.state=s;this.time=Number.isFinite(s?.time)?s.time:-1;this.stopZones();
  for(const cue of formationCues(s))if(cue.at<=s.time)this.seen.add(cue.key);
  // Effects already on screen when a run is (re)attached do not replay.
  for(const e of s?.effects||[])if(e?.kind==='hit'&&e.id)this.seen.add(e.id);
  for(const a of [s?.actions?.current,s?.actions?.basic])for(const cue of swingCues(a))if(cue.at<=s.time)this.seen.add(cue.key);
 }

 destroy(){
  this.dead=true;this.reset();
  if(this.source&&isValid(this.source,true))this.source.destroy();this.source=null;
  for(const a of this.chan.values())if(isValid(a,true))a.destroy();this.chan.clear();
  for(const c of this.clips.values())c.decRef();this.clips.clear();
 }
}
