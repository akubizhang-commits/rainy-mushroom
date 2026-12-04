import {Color,gfx,Graphics,ImageAsset,Node,Sprite,SpriteFrame,Texture2D,UITransform,isValid} from 'cc';
import {towerResources as resources} from './TowerResources';
import {presentationPreferences} from './TowerPreferences';
import {collectHitFeedback,skillHitFeedback} from './shared/js/xianxia/TowerHitFeedback';
// 2026-11-30 全技能打击感: every settled hit now also flashes on the target (soft additive glow, tinted with the
// skill's colour, size and length by tier), the cut is thicker, and more sparks fly on medium/heavy hits.
// 九天雷火 keeps its own node flashes, so it gets no extra target flash.
const GLOW='tower-skill-fx/leihuo-glow-v1';
const FLASH={light:{life:.08,size:46,alpha:.55},medium:{life:.11,size:70,alpha:.72},heavy:{life:.16,size:110,alpha:.9}} as const;
const OWN_FLASH=new Set(['sj_qinglian']);
// 2026-12 水墨统一第三批：分光连斩、剑罡爆裂的命中碎屑改为墨点与白点交替，目标闪光去掉纯白内核并减弱（其余技能不变）。
const INK_SPLASH=new Set(['sj_shadow','sj_gate']);
type Actor={node:Node;ui:UITransform;sprite:Sprite};
/** Shared settled-hit presentation. The host samples once for both body and
 * foreground; simultaneous skills cannot multiply a monster's displacement. */
export class TowerHitArt {
 poses:any[]=[];
 readonly covered=new Set<string>();
 readonly bodies=new Map<string,any>();
 private glow:{image:ImageAsset;texture:Texture2D;frame:SpriteFrame}|null=null;private requested=false;private dead=false;
 private pool:Actor[]=[];
 reset(){this.poses=[];this.covered.clear();this.bodies.clear()}
 sample(s:any){
  this.reset();
  if(!s?.player||s.player.hp<=0||!Number.isFinite(s.time))return;
  this.poses=collectHitFeedback(s.effects,s.time);
  for(const hit of s.effects||[]){
   const at=hit?.revealAt??hit?.startedAt??hit?.expiresAt-.25;
   if(hit?.id&&skillHitFeedback(hit,at))this.covered.add(hit.id);
  }
  for(const p of this.poses)this.bodies.set(p.hit.targetId,p);
 }
 draw(g:Graphics,camera:{x:number;y:number}){
  for(const p of this.poses){
   const {dx,dy,strength:k,fade,age,shape}=p;
   const heavy=p.tier==='heavy'||p.terminal,medium=p.tier==='medium';
   const x=p.hit.x-camera.x+p.x,y=p.hit.y-camera.y+p.lift+p.y;
   const point=(a:number,b:number)=>({x:x+dx*a-dy*b,y:y+dy*a+dx*b});
   const ray=(a:number,b:number,c:number,d:number)=>{
    const u=point(a,b),v=point(c,d);g.moveTo(u.x,u.y);g.lineTo(v.x,v.y);g.stroke();
   };
   const tint=p.terminal&&shape==='rain'?[248,226,170]:p.tint??[214,232,244];
   const color=(alpha:number,width:number,core=false)=>{
    g.strokeColor=core?new Color(246,250,252,Math.round(alpha*fade)):new Color(tint[0],tint[1],tint[2],Math.round(alpha*fade));
    g.lineWidth=width;
   };
   const cut=(width:number,alpha:number,core=false)=>{
    color(alpha,width,core);
    if(shape==='graze'){
     const u=point(-15*k,-4*k);g.moveTo(u.x,u.y);
     for(let i=1;i<=5;i++){const t=i/5,v=point((-15+30*t)*k,(-4+10*Math.sin(t*Math.PI))*k);g.lineTo(v.x,v.y)}g.stroke();
    }else if(shape==='slash'||shape==='cross'){
     ray(-24*k,-10*k,26*k,10*k);
     if(shape==='cross')ray(-24*k,10*k,26*k,-10*k);
    }else ray(-18*k,0,28*k,0);
   };
   // Wide soft halo, tinted body, sharp white edge, then separating shards. No screen flash.
   cut((shape==='shadow'?14:10)*k,70);cut((shape==='shadow'?6:4)*k,150);cut(shape==='shadow'?3:2.2,250,true);
   if(age<.06){
    const peak=1-age/.06;
    g.fillColor=new Color(246,250,252,Math.round(235*peak));
    const v=point(16*k,0);g.moveTo(v.x,v.y);
    for(const [a,b] of [[0,4],[-11,0],[0,-4]]){const v=point(a*k,b*k);g.lineTo(v.x,v.y)}g.close();g.fill();
   }
   const base=shape==='shadow'?(p.terminal?8:6):shape==='graze'?3:shape==='cleave'||(p.terminal&&shape==='rain')?7:5;
   const count=base+(heavy?5:medium?2:0),reach=heavy?150:medium?120:100;
   for(let i=0;i<count;i++){
    const angle=(i/count)*Math.PI*2+.35+(p.hit.targetId?.toString().length??0)*.7,travel=(6+age*reach)*k;
    const a=Math.cos(angle),b=Math.sin(angle),len=(heavy?10:7)*fade;
    if(INK_SPLASH.has(p.skill)&&i%2===0){
     g.fillColor=new Color(22,33,41,Math.round(220*fade));const r=(heavy?3:2.4)*(.6+.4*fade),u=x+a*travel,v=y+b*travel*.7;
     for(let k=0;k<8;k++){const q=k*Math.PI/4;k?g.lineTo(u+Math.cos(q)*r,v+Math.sin(q)*r):g.moveTo(u+r,v)}g.close();g.fill();continue;
    }
    color(230,heavy?1.8:1.4,true);ray(a*travel,b*travel*.7,a*(travel+len),b*(travel+len)*.7);
   }
  }
 }
 private preload(){
  if(this.requested||this.dead)return;this.requested=true;
  resources.load(GLOW,ImageAsset,(error,image)=>{
   if(this.dead||error||!image)return;image.addRef();
   const texture=new Texture2D();texture.image=image;texture.setFilters(Texture2D.Filter.LINEAR,Texture2D.Filter.LINEAR);
   const frame=new SpriteFrame();frame.texture=texture;this.glow={image,texture,frame};
  });
 }
 /** Additive target flash, one per pose, pooled under the foreground node. */
 flash(parent:Node|null|undefined,camera:{x:number;y:number}){
  this.preload();
  const show=parent&&isValid(parent,true)&&this.glow&&!presentationPreferences().reducedMotion;
  let used=0;
  if(show)for(const p of this.poses){
   if(OWN_FLASH.has(p.skill))continue;
   const f=FLASH[(p.terminal?'heavy':p.tier) as keyof typeof FLASH]??FLASH.light;
   if(p.age>=f.life)continue;
   const u=p.age/f.life,tint=p.terminal&&p.shape==='rain'?[248,226,170]:p.tint??[214,232,244];
   const size=f.size*(.7+.3*Math.min(1.6,p.strength))*(1+.5*u)*Math.max(.8,Math.min(1.8,(p.hit.targetRadius||18)/18));
   const ink=INK_SPLASH.has(p.skill);
   const layers:[number,readonly number[],number][]=ink?[[.8,tint,f.alpha*.6*(1-u)**1.3]]:[[1,tint,f.alpha*(1-u)**1.3],[.45,[250,252,255],f.alpha*(1-u)**2]];
   for(const [scale,rgb,alpha] of layers){
    if(!this.pool[used]||!isValid(this.pool[used].node,true))this.pool[used]=this.actor(parent!,used);
    const a=this.pool[used];used++;
    if(a.node.parent!==parent){a.node.removeFromParent();parent!.addChild(a.node)}
    a.node.active=true;a.node.setPosition(p.hit.x-camera.x+p.x,p.hit.y-camera.y+p.lift*.6+p.y);
    a.ui.setContentSize(size*scale,size*scale*.8);a.sprite.spriteFrame=this.glow!.frame;
    a.sprite.color=new Color(rgb[0],rgb[1],rgb[2],Math.round(255*Math.max(0,Math.min(1,alpha))));
   }
  }
  for(let i=used;i<this.pool.length;i++)if(isValid(this.pool[i].node,true))this.pool[i].node.active=false;
 }
 private actor(parent:Node,i:number):Actor{
  const node=new Node(`命中闪光-${i}`);node.layer=parent.layer;parent.addChild(node);
  const ui=node.addComponent(UITransform);ui.setAnchorPoint(.5,.5);
  const sprite=node.addComponent(Sprite);sprite.sizeMode=Sprite.SizeMode.CUSTOM;sprite.trim=false;
  const r=sprite as any;r._srcBlendFactor=gfx.BlendFactor.SRC_ALPHA;r._dstBlendFactor=gfx.BlendFactor.ONE;r.updateMaterial?.();
  return {node,ui,sprite};
 }
 destroy(){
  this.dead=true;this.reset();
  for(const a of this.pool)if(isValid(a.node,true))a.node.destroy();this.pool=[];
  if(this.glow){this.glow.frame.destroy();this.glow.texture.destroy();this.glow.image.decRef();this.glow=null}
 }
}
