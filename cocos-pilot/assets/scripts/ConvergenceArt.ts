import {towerResources as resources} from './TowerResources';
import {Color,Graphics,ImageAsset,isValid,Node,Sprite,SpriteFrame,Texture2D,UITransform} from 'cc';
import {convergencePoses} from './shared/js/xianxia/TowerConvergence';

// 2026-12 水墨统一第一批（规则 docs/xianxia/sect-tower-v1/95-skill-vfx-style-rules.md 御剑流）：
// 去掉冰蓝、青色与金黄。剑芒改墨白 convergence-ink-aura-v1，收束剑改钢灰 convergence-steel-sword-v1（原图保留）。
// 聚剑阶段只有少数主剑（每 3 把中第 1 把的主层）带剑芒和完整尾流，其余剑只留淡墨短痕；阵纹为带粗细、浓淡变化的墨环。
const PAPER=[239,245,250],STEEL=[145,192,232],MID_INK=[58,78,94],INK=[22,33,41];
const SWORD='tiandi-solid-sword-v2',STEEL_SWORD='convergence-steel-sword-v1',AURA='convergence-ink-aura-v1';
/** Gathering poses are `${zone}:${sword}:${layer}`; strike and terminal poses are always lead swords. */
const isLead=(p:any)=>{const m=/:(\d+):(\d+)$/.exec(String(p.id));return !m||m[2]==='0'&&Number(m[1])%3===0};
/** Fixed pseudo-random 0..1 per index, so redraws of the same frame are identical. */
const grain=(i:number)=>{const v=Math.sin(i*127.1+311.7)*43758.5453;return v-Math.floor(v)};
/** Two ranks of ceremonial swords, consumed by the existing combat beats. */
export class ConvergenceArt {
 private requested=false;private dead=false;
 private images:ImageAsset[]=[];private textures:Texture2D[]=[];
 private frame:SpriteFrame|null=null;private gold:SpriteFrame|null=null;private aura:SpriteFrame|null=null;
 private actors=new Map<string,{node:Node;ui:UITransform;sprite:Sprite;auraNode:Node;auraUi:UITransform;auraSprite:Sprite}>();
 private trails:Graphics|null=null;
 readonly covered=new Set<string>();
 preload(){
  if(this.requested||this.dead)return;this.requested=true;
  for(const name of [SWORD,STEEL_SWORD,AURA]){
   resources.load(`tower-skill-fx/${name}`,ImageAsset,(error,image)=>{
    if(this.dead||error||!image)return;
    image.addRef();this.images.push(image);const texture=new Texture2D();texture.image=image;this.textures.push(texture);
    const frame=new SpriteFrame();frame.texture=texture;
    if(name===SWORD)this.frame=frame;
    else if(name===STEEL_SWORD)this.gold=frame;
    else this.aura=frame;
   });
  }
 }
 cameraKick(state:any){
  if(state?.player?.hp<=0)return {x:0,y:0};
  let age=1;
  for(const e of state?.effects||[]){
   if(e.kind!=='hit'||e.hostile||!(e.damage>0)||e.impact?.skill!=='evo_wanjian'||e.impact.pulseIndex!==e.impact.pulseCount)continue;
   const a=state.time-(e.startedAt??e.expiresAt-.25);if(a>=0&&a<age)age=a;
  }
  const fade=Math.max(0,1-age/.14);
  return {x:Math.sin(age*170)*2.5*fade,y:Math.sin(age*125)*3.5*fade};
 }
 syncTower(parent:Node,state:any,camera:{x:number;y:number}){
  this.preload();this.covered.clear();const seen=new Set<string>();this.trails?.clear();
  if(this.frame&&isValid(parent,true)&&state.player?.hp>0){
   if(!this.trails){const node=new Node('万剑阵纹与剑迹');node.layer=parent.layer;parent.addChild(node);this.trails=node.addComponent(Graphics)}
   const g=this.trails;
   for(const z of state.zones||[]){
    if(z.kind!=='sword_rain'||z.formId!=='evo_wanjian'||z.hostile||z.ticks<=0)continue;
    this.covered.add(z.id);
    const age=Math.max(0,state.time-z.startedAt),open=Math.min(1,age/.16);
    const x=z.x-camera.x,y=z.y-camera.y+52;
    const fade=Math.min(1,(z.ticks||1)/3)*open;
    for(let ring=0;ring<2;ring++){
     const radius=(184+ring*48)*(.85+.15*open),spin=age*(ring?-.12:.12),SEG=48;
     // Brush ring: ink body with varying width, a broken paper-white edge, and dry gaps.
     for(let i=0;i<SEG;i++){
      const k=grain(i+ring*SEG);if(k<.12)continue;
      const a0=spin+i*Math.PI*2/SEG,a1=a0+Math.PI*2/SEG*1.04;
      const ink=(ring?2.5:4)+k*(ring?2.5:4),paper=(ring?.6:.9)+k*(ring?.6:1.1);
      g.strokeColor=new Color(MID_INK[0],MID_INK[1],MID_INK[2],Math.round((ring?70:120)*fade*(.6+.4*k)));g.lineWidth=ink;
      g.moveTo(x+Math.cos(a0)*radius,y+Math.sin(a0)*radius);g.lineTo(x+Math.cos(a1)*radius,y+Math.sin(a1)*radius);g.stroke();
      if(k<.3)continue;
      g.strokeColor=new Color(PAPER[0],PAPER[1],PAPER[2],Math.round((ring?40:70)*fade*k));g.lineWidth=paper;
      g.moveTo(x+Math.cos(a0)*radius,y+Math.sin(a0)*radius);g.lineTo(x+Math.cos(a1)*radius,y+Math.sin(a1)*radius);g.stroke();
     }
     for(let i=0;i<16;i++){
      const a=i*Math.PI/8+spin,dx=Math.cos(a),dy=Math.sin(a),nx=-dy*1.6,ny=dx*1.6;
      // Short tapered ticks instead of uniform cyan lines.
      g.fillColor=new Color(PAPER[0],PAPER[1],PAPER[2],Math.round((ring?45:80)*fade));
      g.moveTo(x+dx*(radius-6)+nx,y+dy*(radius-6)+ny);g.lineTo(x+dx*(radius+6),y+dy*(radius+6));g.lineTo(x+dx*(radius-6)-nx,y+dy*(radius-6)-ny);g.close();g.fill();
     }
    }
   }
   for(const p of convergencePoses(state)){
    let a=this.actors.get(p.id);
    if(!a){
     const auraNode=new Node(`归宗墨白剑芒-${p.id}`);auraNode.layer=parent.layer;parent.addChild(auraNode);
     const auraUi=auraNode.addComponent(UITransform);auraUi.setAnchorPoint(.25,.5);
     const auraSprite=auraNode.addComponent(Sprite);auraSprite.sizeMode=Sprite.SizeMode.CUSTOM;auraSprite.trim=false;
     const node=new Node(`万剑归宗-${p.id}`);node.layer=parent.layer;parent.addChild(node);
     const ui=node.addComponent(UITransform);ui.setAnchorPoint(12/1280,.5);
     const sprite=node.addComponent(Sprite);sprite.sizeMode=Sprite.SizeMode.CUSTOM;sprite.trim=false;
     a={node,ui,sprite,auraNode,auraUi,auraSprite};this.actors.set(p.id,a)}
    a.sprite.spriteFrame=p.terminal?(this.gold||this.frame):this.frame;
    a.node.setPosition(p.x-camera.x,p.y-camera.y);a.node.angle=p.angle*180/Math.PI;
    a.ui.setContentSize(p.span*1280/1256,p.span*224/1256);
    // 2026-12-05 打击感精修第二批（95 规则第 3 条：少数主剑带白芯尾流，其余只留淡墨）：起手放射只有 6–8 把主剑
    // 保留剑芒和完整墨白尾流；其余主层剑退到 40% 透明，回声层（j>0）不再画剑身，只留一笔淡墨短痕。
    const lead=isLead(p),echo=/:\d+:[1-9]\d*$/.test(String(p.id));
    a.node.active=!echo;
    a.sprite.color=new Color(255,255,255,Math.round(p.alpha*(lead?1:.4)));seen.add(p.id);
    // The source crescent is flattened along the blade, leaving its metal core readable.
    // Both surfaces share the same pose and simulation clock, including pause/fade.
    a.auraNode.active=!!this.aura&&lead;a.auraSprite.spriteFrame=this.aura;
    a.auraNode.setPosition(p.x-camera.x,p.y-camera.y);a.auraNode.angle=a.node.angle;
    const breath=1+.045*Math.sin(state.time*9+p.x*.013+p.y*.017);
    a.auraUi.setContentSize(p.span*1.45,p.span*(p.terminal?.57:.49)*breath);
    a.auraSprite.color=new Color(255,255,255,Math.round(p.alpha*(p.terminal?.78:.44+.25*p.flight)));
    if(lead&&p.flight>0&&Number.isFinite(p.tailX)){
     // Lead sword trail: ink outside, paper-white core.
     const cx=(p.x+p.tailX)/2-camera.x+8,cy=(p.y+p.tailY)/2-camera.y;
     for(const [c,w,k] of [[MID_INK,5,.45],[PAPER,1.6,.7]] as [number[],number,number][]){
      g.strokeColor=new Color(c[0],c[1],c[2],Math.round(p.alpha*k));g.lineWidth=w;
      g.moveTo(p.tailX-camera.x,p.tailY-camera.y);g.quadraticCurveTo(cx,cy,p.x-camera.x,p.y-camera.y);g.stroke();
     }
    }else if(!lead){
     // Other swords: a short faint ink mark behind the hilt.
     const dx=Math.cos(p.angle),dy=Math.sin(p.angle),len=14+18*p.flight,hx=p.x-camera.x,hy=p.y-camera.y;
     g.fillColor=new Color(MID_INK[0],MID_INK[1],MID_INK[2],Math.round(p.alpha*.3));
     g.moveTo(hx-dy*1.6,hy+dx*1.6);g.lineTo(hx-dx*len,hy-dy*len);g.lineTo(hx+dy*1.6,hy-dx*1.6);g.close();g.fill();
    }
   }
   for(const e of state.effects||[])if(e.kind==='convergence'&&seen.has(e.id)){
    this.covered.add(e.id);
    const age=state.time-(e.startedAt??e.expiresAt-.25),fade=Math.max(0,1-age/.25);
    // Strike line: ink wash, then white light (terminal: broad white over a wide ink halo; was gold / ice blue).
    const layers:[number[],number,number][]=e.terminal?[[INK,22,120],[PAPER,8,150],[PAPER,3,230]]:[[MID_INK,5,130],[PAPER,1,230]];
    for(const [c,w,k] of layers){
     g.strokeColor=new Color(c[0],c[1],c[2],Math.round(k*fade));g.lineWidth=w*(w>3?fade:1);
     g.moveTo(e.x-camera.x,e.y-camera.y+52);g.lineTo(e.toX-camera.x,e.toY-camera.y+52);g.stroke();
    }
   }
   // Impact halos require real positive damage; an empty cast never shakes or bursts.
   const marks=new Set<string>();
   for(const h of state.effects||[]){
    if(h.kind!=='hit'||h.hostile||!(h.damage>0)||h.impact?.skill!=='evo_wanjian')continue;
    const age=state.time-(h.startedAt??h.expiresAt-.25);if(age<0||age>=.23)continue;
    const key=`${h.impact.castId}:${h.impact.pulseIndex}`;if(marks.has(key))continue;marks.add(key);
    const terminal=h.impact.pulseIndex===h.impact.pulseCount,fade=1-age/.23;
    const x=h.x-camera.x,y=h.y-camera.y+52,radius=8+age*(terminal?280:125);
    // Ink halo spreading under a paper-white ring (was gold / ice blue).
    g.strokeColor=new Color(MID_INK[0],MID_INK[1],MID_INK[2],Math.round((terminal?150:100)*fade));
    g.lineWidth=terminal?7:3.5;g.circle(x,y,radius+3);g.stroke();
    g.strokeColor=terminal?new Color(PAPER[0],PAPER[1],PAPER[2],Math.round(230*fade)):new Color(STEEL[0],STEEL[1],STEEL[2],Math.round(170*fade));
    g.lineWidth=terminal?3:1.5;g.circle(x,y,radius);g.stroke();
    // Terminal spray: alternating ink and white dots instead of a white starburst.
    if(terminal)for(let i=0;i<12;i++){
     const a=i*Math.PI/6+grain(i)*.3,dx=Math.cos(a),dy=Math.sin(a),d=radius+(10+14*grain(i+12))*fade,c=i%2?MID_INK:PAPER;
     g.fillColor=new Color(c[0],c[1],c[2],Math.round((i%2?190:220)*fade));g.circle(x+dx*d,y+dy*d,1.5+2*grain(i+24));g.fill();
    }
   }
  }
  for(const [id,a] of this.actors)if(!seen.has(id)){a.node.destroy();a.auraNode.destroy();this.actors.delete(id)}
  return this.covered;
 }
 clearBindings(){for(const a of this.actors.values()){a.node.destroy();a.auraNode.destroy()}this.actors.clear();this.trails?.node.destroy();this.trails=null}
 reset(){this.clearBindings();this.covered.clear()}
 destroy(){this.dead=true;this.reset();this.frame?.destroy();this.gold?.destroy();this.aura?.destroy();for(const t of this.textures)t.destroy();for(const i of this.images)i.decRef();this.images=[];this.textures=[]}
}
