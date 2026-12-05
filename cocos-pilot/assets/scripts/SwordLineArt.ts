import {towerResources as resources} from './TowerResources';
import {Color,Graphics,ImageAsset,isValid,Node,Rect,Size,Sprite,SpriteFrame,Texture2D,UITransform} from 'cc';

type Sword={node:Node;sprite:Sprite;ui:UITransform;impact:Graphics};
type Segment={node:Node;sprite:Sprite;ui:UITransform};
/** Container sized to the whole tear; each segment shows one vertical slice of the texture. */
type Rift={node:Node;ui:UITransform;segments:Segment[]};
type Actor={node:Node;rift:Rift;seen:boolean;sword?:Sword};
type RiftTarget={targetId:any;x:number;y:number;radius:number;side:number};
type Track={id:string;x:number;y:number;toX:number;toY:number;width:number;started:number;
 sword:boolean;lift:number;visualLength:number;hits:{along:number;across:number}[];targets:Map<any,RiftTarget>};
const CAP=8,SOURCE_DURATION=.25;
const SWORD_WIDTH=1376,SWORD_HEIGHT=320,SWORD_SPAN=1252;
const FLIGHT_DURATION=.62,SWORD_DURATION=.72;
const RIFT_OPEN_AT=.5,RIFT_OPEN_FOR=.28,RIFT_CLOSE_AT=1.3,RIFT_CLOSE_FOR=.42;
// 2026-12-05 打击感精修第二批：裂隙完全张开的时刻（.78 s），线上目标在此补一次表现回响，持续 .2 s。
export const RIFT_FULL_AT=RIFT_OPEN_AT+RIFT_OPEN_FOR;
const RIFT_ECHO_FOR=.2,RIFT_TARGET_CAP=5;
// The tear opens slice by slice from the launch point toward the tip. Every slice still
// finishes at RIFT_OPEN_AT+RIFT_OPEN_FOR, so the overall timing is unchanged.
const RIFT_SEGMENTS=24,RIFT_SPREAD=.14,RIFT_WIDTH=816,RIFT_HEIGHT=344;
const RIFT_TEXTURE='tower-skill-fx/line-rift-ink-v3';
const DURATION=1.82;
const ANTICIPATION=.025,IMPACT_DURATION=.12;

/** Approved 剑破虚空 art. Each real hit owns one frozen line and one visual tail.
 * Absolute simulation time preserves pause/resume without extending damage.
 */
export class SwordLineArt {
 private requested=false;private dead=false;
 private swordImage:ImageAsset|null=null;private swordTexture:Texture2D|null=null;
 private swordFrame:SpriteFrame|null=null;
 private riftImage:ImageAsset|null=null;private riftTexture:Texture2D|null=null;
 private riftFrame:SpriteFrame|null=null;private riftFrames:SpriteFrame[]=[];
 private actors=new Map<string,Actor>();private tracks=new Map<string,Track>();
 private drawn=new Set<string>();
 private lastTime=-1;
 get ready(){return !!this.swordFrame}
 preload(){
  if(this.requested||this.dead)return;this.requested=true;
  resources.load('tower-skill-fx/line-sunlight-sword-ink-v1',ImageAsset,(error,image)=>{
   if(this.dead)return;
   if(error||!image||image.width!==SWORD_WIDTH||image.height!==SWORD_HEIGHT){
    console.warn('Giant sword unavailable; retaining the spatial rift.');return;
   }
   image.addRef();this.swordImage=image;
   const texture=this.swordTexture=new Texture2D();texture.image=image;
   texture.setFilters(Texture2D.Filter.LINEAR,Texture2D.Filter.LINEAR);
   const frame=this.swordFrame=new SpriteFrame();frame.texture=texture;
  });
  // 2026-12 水墨统一第三批复审：裂隙改撕裂版（纸白撕边＋分层墨色虚空），分段由出发处向剑尖撕开。
  // line-rift-ink-v3 由用户按方案 B 出图、本地去绿派生；占位 line-rift-tear-a-v1 与 v1、v2 保留。
  resources.load(RIFT_TEXTURE,ImageAsset,(error,image)=>{
   if(this.dead)return;
   if(error||!image||image.width!==RIFT_WIDTH||image.height!==RIFT_HEIGHT){
    console.warn('Reference rift unavailable; retaining the flying sword.');return;
   }
   image.addRef();this.riftImage=image;
   const texture=this.riftTexture=new Texture2D();texture.image=image;
   texture.setFilters(Texture2D.Filter.LINEAR,Texture2D.Filter.LINEAR);
   const frame=this.riftFrame=new SpriteFrame();frame.texture=texture;
   for(let i=0;i<RIFT_SEGMENTS;i++){
    const x0=Math.round(RIFT_WIDTH*i/RIFT_SEGMENTS),x1=Math.round(RIFT_WIDTH*(i+1)/RIFT_SEGMENTS);
    const slice=new SpriteFrame();slice.texture=texture;slice.rect=new Rect(x0,0,x1-x0,RIFT_HEIGHT);
    // Untrimmed sprites lay the rect out inside originalSize; it must match the slice.
    slice.originalSize=new Size(x1-x0,RIFT_HEIGHT);
    this.riftFrames.push(slice);
   }
  });
 }
 /** Only IDs actually drawn suppress the procedural fallback. Cached tracks
  * outlive combat so the traced line can open and close after the sword exits. */
 syncTower(parent:Node,effects:any[],time:number,camera:{x:number;y:number},chestHeight=70,
  viewport={width:1280,height:720}):ReadonlySet<string>{
  if(this.dead||!Number.isFinite(time)){this.reset();return this.drawn}
  this.preload();
  if(time<this.lastTime)this.reset();
  this.lastTime=time;
  // Expired actors release capacity before this tick's new impacts arrive.
  for(const [id,track] of this.tracks)if(time<track.started||time>=track.started+DURATION){
   this.tracks.delete(id);this.remove(id);
  }
  for(const e of effects){
   if(!e||e.hostile||e.kind!=='line'||e.source!=='sj_line'||!e.id||this.tracks.has(e.id))continue;
   if(e.shape!==undefined&&e.shape!=='line')continue;
   const started=e.startedAt??e.expiresAt-SOURCE_DURATION;
   const length=Math.hypot(e.toX-e.x,e.toY-e.y);
   if(![e.x,e.y,e.toX,e.toY,e.width,started,length].every(Number.isFinite)||
    e.width<=0||length<1e-6||time<started||time>=started+DURATION)continue;
   if(this.tracks.size>=CAP)continue;
   const sword=e.pulseIndex===undefined||e.pulseIndex===1;
   const dx=(e.toX-e.x)/length,dy=(e.toY-e.y)/length;
   const lift=Number.isFinite(chestHeight)?chestHeight:70;
   // Extend only presentation: the settled combat endpoint and hit receipts stay intact.
   // Include the entire blade plus overscan beyond the viewport, in chest space.
   const halfW=Number.isFinite(viewport.width)&&viewport.width>0?viewport.width/2:640;
   const halfH=Number.isFinite(viewport.height)&&viewport.height>0?viewport.height/2:360;
   const cx=Number.isFinite(camera.x)?camera.x:e.x,cy=Number.isFinite(camera.y)?camera.y:e.y;
   const exitX=Math.abs(dx)>1e-6?(cx+Math.sign(dx)*(halfW+96)-e.x)/dx:Infinity;
   const exitY=Math.abs(dy)>1e-6?(cy+Math.sign(dy)*(halfH+96)-e.y-lift)/dy:Infinity;
   const visualLength=Math.max(length,Math.max(0,Math.min(exitX,exitY))+260);
   // Combat's settled positive hit receipts, not geometric guesses or later pulses.
   const hits=sword?effects.filter(h=>h?.kind==='hit'&&h.source==='sj_line'&&!h.hostile&&!h.impact&&
    Number.isFinite(h.damage)&&h.damage>0&&[h.x,h.y].every(Number.isFinite)&&
    Math.abs((h.startedAt??h.expiresAt-SOURCE_DURATION)-started)<1e-6)
    .map(h=>({along:(h.x-e.x)*dx+(h.y-e.y)*dy,across:-(h.x-e.x)*dy+(h.y-e.y)*dx})):[];
   this.tracks.set(e.id,{id:e.id,x:e.x,y:e.y,toX:e.toX,toY:e.toY,width:e.width,started,
    sword,lift,visualLength,hits,targets:new Map()});
  }
  // 2026-12-05 打击感精修第二批：记下本次出招三刀真实命中的目标（只读命中回执），供裂隙张开时的表现回响使用。
  for(const track of this.tracks.values()){
   if(!track.sword||time>=track.started+RIFT_FULL_AT)continue;
   const length=Math.hypot(track.toX-track.x,track.toY-track.y),dx=(track.toX-track.x)/length,dy=(track.toY-track.y)/length;
   for(const h of effects){
    if(h?.kind!=='hit'||h.hostile||h.impact?.skill!=='sj_line'||!(h.damage>0)||h.targetId==null||
     ![h.x,h.y,h.startedAt].every(Number.isFinite)||h.startedAt<track.started||h.startedAt>=track.started+RIFT_FULL_AT)continue;
    if(!track.targets.has(h.targetId)&&track.targets.size>=RIFT_TARGET_CAP)continue;
    const across=-(h.x-track.x)*dy+(h.y-track.y)*dx;
    track.targets.set(h.targetId,{targetId:h.targetId,x:h.x,y:h.y,
     radius:Number.isFinite(h.targetRadius)?h.targetRadius:18,side:across<0?-1:1});
   }
  }
  this.drawn.clear();
  for(const actor of this.actors.values())actor.seen=false;
  for(const [id,track] of this.tracks)this.draw(parent,id,track,time,camera);
  for(const [id,actor] of this.actors)if(!actor.seen)this.remove(id);
  return this.drawn;
 }
 /** 2026-12-05 打击感精修第二批：裂隙完全张开（track age .78–.98 s）时，为本次出招命中过的每个目标合成一条
  * presentationOnly 命中回执，只交给打击反馈（闪光、后仰、震屏、嗡鸣）。不进 s.effects，不出伤害数字，不改战斗。
  * 方向取直线法线、指向目标一侧：裂隙向两侧撕开。 */
 riftEchoes(time:number,enemies:any[]):any[]{
  if(this.dead||!Number.isFinite(time)||time<this.lastTime)return [];
  const out:any[]=[];
  for(const track of this.tracks.values()){
   const age=time-track.started;
   if(!track.sword||!track.targets.size||age<RIFT_FULL_AT||age>=RIFT_FULL_AT+RIFT_ECHO_FOR)continue;
   const length=Math.hypot(track.toX-track.x,track.toY-track.y),dx=(track.toX-track.x)/length,dy=(track.toY-track.y)/length;
   const startedAt=track.started+RIFT_FULL_AT;
   for(const t of track.targets.values()){
    // 2026-12-05 打击感精修复审：目标已死或已移除就不补余震，免得空地上闪光、震屏、顿帧。
    const e=(enemies||[]).find(m=>m?.id===t.targetId);
    if(!e||!(e.hp>0))continue;
    let x=t.x,y=t.y;
    if(Number.isFinite(e.x)&&Number.isFinite(e.y)){x=e.x;y=e.y}
    out.push({id:`rift:${track.id}:${t.targetId}`,kind:'hit',source:'sj_line_rift',presentationOnly:true,
     targetId:t.targetId,targetRadius:t.radius,x,y,damage:1,startedAt,expiresAt:startedAt+.25,
     impact:{skill:'sj_line_rift',dirX:-dy*t.side,dirY:dx*t.side,pulseIndex:1,pulseCount:1,castId:track.id}});
   }
  }
  return out;
 }
 private draw(parent:Node,id:string,track:Track,time:number,camera:{x:number;y:number}){
  if(!isValid(parent,true)||![camera.x,camera.y].every(Number.isFinite))return;
  let actor=this.actors.get(id);
  if(actor&&(!isValid(actor.node,true)||actor.node.parent!==parent)){this.remove(id);actor=undefined}
  if(!actor){
   if(this.actors.size>=CAP)return;
   const node=new Node(`剑破虚空-${id}`);node.layer=parent.layer;parent.addChild(node);
   node.addComponent(UITransform);
   const riftNode=new Node('长虹空间裂隙');riftNode.layer=parent.layer;node.addChild(riftNode);
   const ui=riftNode.addComponent(UITransform);ui.setAnchorPoint(0,.5);
   riftNode.active=false;
   const rift={node:riftNode,ui,segments:[]};
   actor={node,rift,seen:true};this.actors.set(id,actor);
  }
  actor.seen=true;
  const dx=track.toX-track.x,dy=track.toY-track.y,age=time-track.started;
  actor.node.setPosition(track.x-camera.x,track.y-camera.y);
  actor.node.angle=Math.atan2(dy,dx)*180/Math.PI;
  this.drawn.add(id);
  actor.rift.node.active=false;
  if(track.sword)this.drawRift(actor.rift,track,track.visualLength,age);
  if(track.sword)this.drawSword(actor,track,track.visualLength,age);
 }
 private drawSword(actor:Actor,track:Track,length:number,age:number){
  if(!this.swordFrame)return;
  if(!actor.sword){
   const node=new Node('剑破虚空巨剑');node.layer=actor.node.layer;actor.node.addChild(node);
   const ui=node.addComponent(UITransform);ui.setAnchorPoint(.5,.5);
   const sprite=node.addComponent(Sprite);sprite.sizeMode=Sprite.SizeMode.CUSTOM;sprite.trim=false;
   const impactNode=new Node('巨剑命中碎芒');impactNode.layer=actor.node.layer;actor.node.addChild(impactNode);
   const impact=impactNode.addComponent(Graphics);
   sprite.spriteFrame=this.swordFrame;actor.sword={node,ui,sprite,impact};
  }
  const sword=actor.sword;
  sword.impact.clear();
  sword.node.active=age<SWORD_DURATION;
  if(!sword.node.active)return;
  const span=260,scale=span/SWORD_SPAN;
  const phase=Math.max(0,Math.min(1,(age-ANTICIPATION)/(FLIGHT_DURATION-ANTICIPATION)));
  const progress=phase;
  // Inverse-rotate a WORLD vertical lift. A local Y offset would put leftward
  // swords below the caster and rotate the chest height sideways on vertical casts.
  const combatLength=Math.hypot(track.toX-track.x,track.toY-track.y);
  const liftX=(track.toY-track.y)/combatLength*track.lift,liftY=(track.toX-track.x)/combatLength*track.lift;
  sword.ui.setContentSize(SWORD_WIDTH*scale,SWORD_HEIGHT*scale);
  sword.node.setPosition(span/2+(length-span)*progress+liftX,liftY);
  // No in-screen dissolve: the blade remains solid until it has left the screen.
  sword.sprite.color=new Color(255,255,255,255);
  const g=sword.impact;
  for(const hit of track.hits){
   const arrival=ANTICIPATION+(FLIGHT_DURATION-ANTICIPATION)*
    Math.max(0,Math.min(1,(hit.along-span)/(length-span)));
   const elapsed=age-arrival;
   if(elapsed<0||elapsed>=IMPACT_DURATION)continue;
   const fade=1-elapsed/IMPACT_DURATION,x=hit.along+liftX,y=hit.across+liftY;
   g.strokeColor=new Color(239,245,250,Math.round(255*fade));
   g.lineWidth=2+3*fade;
   g.moveTo(x-18*fade,y);g.lineTo(x+27*fade,y);g.stroke();
   g.strokeColor=new Color(145,192,232,Math.round(225*fade));g.lineWidth=1.6;
   for(let i=0;i<6;i++){
    const a=i*Math.PI/3+.3,r=5+elapsed*135;
    g.moveTo(x+Math.cos(a)*r,y+Math.sin(a)*r*.7);
    g.lineTo(x+Math.cos(a)*(r+11*fade),y+Math.sin(a)*(r+11*fade)*.7);g.stroke();
   }
  }
 }
 /** Open the full supplied contour behind the sword, preserving its pointed end.
  * Slices of the texture keep their own columns, so the tear has no cropped wall at
  * the front; each slice opens a little later the farther it is from the launch point.
  * The ink void is opaque; only the surrounding ink wash and faint haze are transparent. */
 private drawRift(rift:Rift,track:Track,length:number,age:number){
  if(!this.riftFrame||this.riftFrames.length!==RIFT_SEGMENTS)return;
  const phase=Math.max(0,Math.min(1,(age-.045-ANTICIPATION)/(FLIGHT_DURATION-ANTICIPATION)));
  if(phase<=0||age>=DURATION)return;
  const reach=Math.min(length,260+(length-260)*phase);
  const start=Math.min(22,length*.08);
  const combatLength=Math.hypot(track.toX-track.x,track.toY-track.y);
  const ox=(track.toY-track.y)/combatLength*track.lift,oy=(track.toX-track.x)/combatLength*track.lift;
  rift.node.active=true;
  if(!rift.segments.length)for(let i=0;i<RIFT_SEGMENTS;i++){
   const node=new Node(`空间裂隙-${i}`);node.layer=rift.node.layer;rift.node.addChild(node);
   const ui=node.addComponent(UITransform);ui.setAnchorPoint(0,.5);
   const sprite=node.addComponent(Sprite);sprite.sizeMode=Sprite.SizeMode.CUSTOM;sprite.trim=false;
   sprite.spriteFrame=this.riftFrames[i];rift.segments.push({node,ui,sprite});
  }
  // Leave a fine trace first, then tear open from the launch point toward the tip.
  // Hold and close back to the same seam without changing the travelled path.
  const smooth=(v:number)=>{const t=Math.max(0,Math.min(1,v));return t*t*(3-2*t)};
  const closing=1-smooth((age-RIFT_CLOSE_AT)/RIFT_CLOSE_FOR);
  const fade=Math.max(0,Math.min(1,(DURATION-age)/.1));
  const span=reach-start,color=new Color(255,255,255,Math.round(255*fade));
  let tallest=0;
  for(let i=0;i<RIFT_SEGMENTS;i++){
   const u=i/(RIFT_SEGMENTS-1),delay=RIFT_SPREAD*u;
   const opening=smooth((age-RIFT_OPEN_AT-delay)/(RIFT_OPEN_FOR-delay));
   const height=6+148*opening*closing,seg=rift.segments[i];
   const x0=span*i/RIFT_SEGMENTS,x1=span*(i+1)/RIFT_SEGMENTS;
   seg.node.setPosition(x0,0);seg.ui.setContentSize(x1-x0,height);seg.sprite.color=color;
   tallest=Math.max(tallest,height);
  }
  rift.ui.setContentSize(span,tallest);
  rift.node.setPosition(start+ox,oy);
 }
 /** Resize rebuilds bindings while preserving the same simulation phase. */
 clearBindings(){for(const id of this.actors.keys())this.remove(id)}
 reset(){this.clearBindings();this.tracks.clear();this.drawn.clear();this.lastTime=-1}
 destroy(){
  this.dead=true;this.reset();
  this.swordFrame?.destroy();this.swordTexture?.destroy();this.swordImage?.decRef();
  this.swordFrame=null;this.swordTexture=null;this.swordImage=null;
  for(const frame of this.riftFrames)frame.destroy();this.riftFrames=[];
  this.riftFrame?.destroy();this.riftTexture?.destroy();this.riftImage?.decRef();
  this.riftFrame=null;this.riftTexture=null;this.riftImage=null;
 }
 private remove(id:string){
  const actor=this.actors.get(id);
  if(actor&&isValid(actor.node,true)){actor.node.removeFromParent();actor.node.destroy()}
  this.actors.delete(id);
 }
}
