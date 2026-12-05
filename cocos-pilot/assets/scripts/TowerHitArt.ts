import {Color,gfx,Graphics,ImageAsset,Node,Sprite,SpriteFrame,Texture2D,UITransform,isValid} from 'cc';
import {towerResources as resources} from './TowerResources';
import {presentationPreferences} from './TowerPreferences';
import {collectHitFeedback,skillHitFeedback} from './shared/js/xianxia/TowerHitFeedback';
// 2026-11-30 全技能打击感: every settled hit now also flashes on the target (soft additive glow, tinted with the
// skill's colour, size and length by tier), the cut is thicker, and more sparks fly on medium/heavy hits.
// 九天雷火 keeps its own node flashes, so it gets no extra target flash.
const GLOW='tower-skill-fx/leihuo-glow-v1';
// 2026-12-05 打击感精修第一批：所有技能统一为纸白内核 + 淡墨晕（不再有纯白闪光与纯白三角星），
// 碎屑一律墨点与白芒交替（剑阵末击白芒按阵色轮换），重档闪光面积约减半；剑阵末击不再用暖金。
const FLASH={light:{life:.08,size:46,alpha:.55},medium:{life:.11,size:70,alpha:.72},heavy:{life:.12,size:78,alpha:.75}} as const;
const OWN_FLASH=new Set(['sj_qinglian']);
const PAPER=[239,245,250],INK=[22,33,41];
type Actor={node:Node;ui:UITransform;sprite:Sprite};
/** Shared settled-hit presentation. The host samples once for both body and
 * foreground; simultaneous skills cannot multiply a monster's displacement. */
export class TowerHitArt {
 poses:any[]=[];
 readonly covered=new Set<string>();
 readonly bodies=new Map<string,any>();
 private glow:{image:ImageAsset;texture:Texture2D;frame:SpriteFrame}|null=null;private requested=false;private dead=false;
 private pool:Actor[]=[];private inkPool:Actor[]=[];
 reset(){this.poses=[];this.covered.clear();this.bodies.clear()}
 /** extra: presentation-only receipts (剑破虚空裂隙回响); they get poses but never enter `covered`. */
 sample(s:any,extra:any[]=[]){
  this.reset();
  if(!s?.player||s.player.hp<=0||!Number.isFinite(s.time))return;
  this.poses=collectHitFeedback(extra.length?[...(s.effects||[]),...extra]:s.effects,s.time);
  for(const hit of s.effects||[]){
   const at=hit?.revealAt??hit?.startedAt??hit?.expiresAt-.25;
   if(hit?.id&&skillHitFeedback(hit,at))this.covered.add(hit.id);
  }
  // Reduced motion keeps the recoil (as before) but drops the 1–2 frame monster darkening.
  const still=presentationPreferences().reducedMotion;
  for(const p of this.poses)this.bodies.set(p.hit.targetId,still&&p.flash?{...p,flash:0}:p);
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
   const tint=p.tint??[214,232,244];
   const color=(alpha:number,width:number,core=false,rgb:readonly number[]=core?PAPER:tint)=>{
    g.strokeColor=new Color(rgb[0],rgb[1],rgb[2],Math.round(alpha*fade));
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
   // Wide soft halo, tinted body, paper-white edge, then separating shards. No screen flash.
   // Width is capped so heavy and terminal cuts stay a blade line instead of a white bar.
   const w=Math.min(k,1.2);
   // 2026-12-05 打击感精修第二批：周天剑阵命中先落一笔短墨痕（沿擦过方向）。
   if(p.inkMark){
    g.strokeColor=new Color(58,78,94,Math.round(150*fade));g.lineWidth=3.2*w;ray(-18*k,-2*k,18*k,4*k);
   }
   cut((shape==='shadow'?14:10)*w,70);cut((shape==='shadow'?6:4)*w,150);cut(shape==='shadow'?3:2.2,210,true);
   const base=shape==='shadow'?(p.terminal?8:6):shape==='graze'?3:shape==='cleave'||(p.terminal&&shape==='rain')?7:5;
   const count=base+(heavy?5:medium?2:0),reach=heavy?150:medium?120:100;
   for(let i=0;i<count;i++){
    const angle=(i/count)*Math.PI*2+.35+(p.hit.targetId?.toString().length??0)*.7,travel=(6+age*reach)*k;
    const a=Math.cos(angle),b=Math.sin(angle),len=(heavy?10:7)*fade;
    if(i%2===0){
     g.fillColor=new Color(INK[0],INK[1],INK[2],Math.round(220*fade));const r=(heavy?3:2.4)*(.6+.4*fade),u=x+a*travel,v=y+b*travel*.7;
     for(let k=0;k<8;k++){const q=k*Math.PI/4;k?g.lineTo(u+Math.cos(q)*r,v+Math.sin(q)*r):g.moveTo(u+r,v)}g.close();g.fill();continue;
    }
    color(230,heavy?1.8:1.4,true,p.palette?p.palette[(i>>1)%p.palette.length]:PAPER);ray(a*travel,b*travel*.7,a*(travel+len),b*(travel+len)*.7);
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
 /** Target flash per pose: a soft ink halo (normal blend) under a tinted additive core, both pooled. */
 flash(parent:Node|null|undefined,camera:{x:number;y:number}){
  this.preload();
  const show=parent&&isValid(parent,true)&&this.glow&&!presentationPreferences().reducedMotion;
  let used=0;
  if(show)for(const p of this.poses){
   if(OWN_FLASH.has(p.skill))continue;
   const f=FLASH[(p.terminal?'heavy':p.tier) as keyof typeof FLASH]??FLASH.light;
   if(p.age>=f.life)continue;
   const u=p.age/f.life,tint=p.tint??[214,232,244];
   const size=f.size*(.7+.3*Math.min(1.6,p.strength))*(1+.5*u)*Math.max(.8,Math.min(1.8,(p.hit.targetRadius||18)/18));
   // A pair is created and parented ink-first so the halo always renders under the core.
   const i=used++;
   let ink=this.inkPool[i],core=this.pool[i];
   if(!ink||!isValid(ink.node,true)||!core||!isValid(core.node,true)){
    for(const old of [ink,core])if(old&&isValid(old.node,true))old.node.destroy();
    ink=this.inkPool[i]=this.actor(parent!,i,false);core=this.pool[i]=this.actor(parent!,i,true);
   }
   if(ink.node.parent!==parent||core.node.parent!==parent){
    ink.node.removeFromParent();core.node.removeFromParent();parent!.addChild(ink.node);parent!.addChild(core.node);
   }
   for(const [a,scale,rgb,alpha] of [[ink,1.15,INK,f.alpha*.35*(1-u)],[core,.8,tint,f.alpha*.6*(1-u)**1.3]] as [Actor,number,readonly number[],number][]){
    a.node.active=true;a.node.setPosition(p.hit.x-camera.x+p.x,p.hit.y-camera.y+p.lift*.6+p.y);
    a.ui.setContentSize(size*scale,size*scale*.8);a.sprite.spriteFrame=this.glow!.frame;
    a.sprite.color=new Color(rgb[0],rgb[1],rgb[2],Math.round(255*Math.max(0,Math.min(1,alpha))));
   }
  }
  for(const list of [this.inkPool,this.pool])
   for(let i=used;i<list.length;i++)if(isValid(list[i].node,true))list[i].node.active=false;
 }
 private actor(parent:Node,i:number,additive:boolean):Actor{
  const node=new Node(`${additive?'命中闪光':'命中墨晕'}-${i}`);node.layer=parent.layer;parent.addChild(node);
  const ui=node.addComponent(UITransform);ui.setAnchorPoint(.5,.5);
  const sprite=node.addComponent(Sprite);sprite.sizeMode=Sprite.SizeMode.CUSTOM;sprite.trim=false;
  if(additive){const r=sprite as any;r._srcBlendFactor=gfx.BlendFactor.SRC_ALPHA;r._dstBlendFactor=gfx.BlendFactor.ONE;r.updateMaterial?.()}
  return {node,ui,sprite};
 }
 destroy(){
  this.dead=true;this.reset();
  for(const a of [...this.inkPool,...this.pool])if(isValid(a.node,true))a.node.destroy();this.pool=[];this.inkPool=[];
  if(this.glow){this.glow.frame.destroy();this.glow.texture.destroy();this.glow.image.decRef();this.glow=null}
 }
}
