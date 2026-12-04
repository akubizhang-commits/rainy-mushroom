import {towerResources as resources} from './TowerResources';
import {Color,gfx,Graphics,ImageAsset,Node,Sprite,SpriteFrame,Texture2D,UITransform} from 'cc';
import {leihuoFrame,leihuoMotion,LEIHUO_PALETTE as P,leihuoColour as C} from './QinglianFormationArt';
import {YUJIAN_LENGTH} from './shared/js/xianxia/TowerYujian';
/** 九天雷火剑阵 renderer (skill id sj_qinglian; 2026-11-14 rebuilt from 青莲剑阵).
 * Ground layer (青莲阵体层): the user seal with its motion layers (turning fire rim, crackling thunder lines, chase light
 * on the seals, embers) and the ground-fire particles on struck nodes; the procedural seal is only a fallback. Air layer (剑阵落剑层, above actors): lightning bolts, falling and
 * planted thunder swords, impact rings, the centre charge and the finale chain/flash.
 * All positions are the judgment geometry from leihuoNodes. Reads combat state only.
 * Earlier attempts (lotus vortex, sword lotus, star chart, Big Dipper) are kept in design/xianxia-qixing-2026-11-14/.
 */
const SWORD={path:'tower-skill-fx/orbit-sword-v1',width:544,height:128,span:496};
// User-drawn seal (design/xianxia-leihuo-2026-11-14/prepare.py): 1024² black-keyed, centred on the 8 thunder nodes,
// whose ring is 359.2 px; it is shown so that ring lands on the 150 px judgment ring.
// 2026-11-29: v2 is the colour-graded plate (grade.py); v1 is kept.
// 2026-12 ink restyle: ink-v1 (design/xianxia-sword-qi-ink-2026-12/derive_formation.py) has paper-white thunder over a
// faint ink cloud, cinnabar fire and an ink-pattern base under the seal; v1/v2 are kept.
const PLATE={path:'tower-skill-fx/leihuo-plate-ink-v1',size:1024,nodeRingPx:359.2,fireEdgePx:468.9};
// 2026-11-29 motion layers (design/xianxia-leihuo-2026-11-14/prepare-motion.py): fire rim and thunder lines cut from
// the plate (512², same framing as the plate), plus a soft glow and a flame-tongue particle. All drawn additively.
const LAYERS={fire:'tower-skill-fx/leihuo-fire-ink-v1',bolt:'tower-skill-fx/leihuo-bolt-ink-v1',glow:'tower-skill-fx/leihuo-glow-v1',flame:'tower-skill-fx/leihuo-flame-ink-v1'};
type LayerKey=keyof typeof LAYERS;
type Tex={image:ImageAsset;texture:Texture2D;frame:SpriteFrame};
type Actor={node:Node;ui:UITransform;sprite:Sprite};
type Binding={flashes:Actor[];ground:Node;spinner:Node;plate:Actor;fireA:Actor;fireB:Actor;bolt:Actor;eye:Actor;seals:Actor[];burns:Actor[];flames:Actor[];seal:Graphics;air:Node;fx:Graphics;swords:Actor[]};
type Frame=ReturnType<typeof leihuoFrame>;
const TAU=Math.PI*2;
export class QinglianVortexArt {
 private requested=false;private dead=false;
 private image:ImageAsset|null=null;private texture:Texture2D|null=null;private frame:SpriteFrame|null=null;
 private plateImage:ImageAsset|null=null;private plateTexture:Texture2D|null=null;private plateFrame:SpriteFrame|null=null;
 private layers:Partial<Record<LayerKey,Tex>>={};
 private bindings=new Map<string,Binding>();
 preload(){
  if(this.requested||this.dead)return;this.requested=true;
  resources.load(SWORD.path,ImageAsset,(error,image)=>{
   if(this.dead||error||!image)return;
   image.addRef();this.image=image;
   const texture=this.texture=new Texture2D();texture.image=image;texture.setFilters(Texture2D.Filter.LINEAR,Texture2D.Filter.LINEAR);
   const frame=this.frame=new SpriteFrame();frame.texture=texture;
  });
  resources.load(PLATE.path,ImageAsset,(error,image)=>{
   if(this.dead||error||!image||image.width!==PLATE.size||image.height!==PLATE.size)return;
   image.addRef();this.plateImage=image;
   const texture=this.plateTexture=new Texture2D();texture.image=image;texture.setFilters(Texture2D.Filter.LINEAR,Texture2D.Filter.LINEAR);
   const frame=this.plateFrame=new SpriteFrame();frame.texture=texture;
  });
  for(const key of Object.keys(LAYERS) as LayerKey[])resources.load(LAYERS[key],ImageAsset,(error,image)=>{
   if(this.dead||error||!image)return;
   image.addRef();const texture=new Texture2D();texture.image=image;texture.setFilters(Texture2D.Filter.LINEAR,Texture2D.Filter.LINEAR);
   const frame=new SpriteFrame();frame.texture=texture;this.layers[key]={image,texture,frame};
  });
 }
 /** ground: below actors (青莲阵体层); air: above actors (剑阵落剑层), defaults to ground. */
 syncTower(ground:Node,state:any,camera:{x:number;y:number},air:Node|null=null){
  const seen=new Set<string>();
  if(this.frame&&state?.player?.hp>0){
   const casts:{key:string;x:number;y:number;t:number}[]=[];
   for(const z of state.zones||[])if(z.kind==='qinglian'&&!z.hostile)casts.push({key:z.id,x:z.x,y:z.y,t:state.time-z.startedAt});
   // Windup effect (0.8 s before the zone): the seal forms and the first sword is already falling.
   for(const e of state.effects||[])if(e.kind==='qinglian'&&e.phase==='windup'&&!e.hostile&&e.expiresAt>state.time
    &&!casts.some(c=>c.x===e.x&&c.y===e.y&&c.t>=0))casts.push({key:'w'+e.id,x:e.x,y:e.y,t:state.time-e.expiresAt});
   for(const c of casts){
    const f=leihuoFrame(c.t,YUJIAN_LENGTH);
    if(f.fade<=0)continue;
    seen.add(c.key);
    const b=this.bindings.get(c.key)??this.create(ground,air??ground,c.key);
    b.ground.setPosition(c.x-camera.x,c.y-camera.y);b.air.setPosition(c.x-camera.x,c.y-camera.y);
    this.paintPlate(b,f,c.t);this.paintAir(b,f,c.t);
   }
  }
  for(const [id,b] of this.bindings)if(!seen.has(id)){b.ground.destroy();b.air.destroy();this.bindings.delete(id)}
 }
 private stroke(g:Graphics,pts:{x:number;y:number}[],width:number,color:Color){
  g.lineWidth=width;g.strokeColor=color;g.moveTo(pts[0].x,pts[0].y);for(let i=1;i<pts.length;i++)g.lineTo(pts[i].x,pts[i].y);g.stroke();
 }
 /** User seal when loaded; the procedural seal stays as the fallback. Motion layers, seal lights and ground fire go on top. */
 private paintPlate(b:Binding,f:Frame,t:number){
  const p=b.plate,m=leihuoMotion(t,f);
  b.spinner.angle=-m.spin;
  f.nodes.forEach((n,i)=>{const a=b.burns[i];this.layer(a,'glow',(110+18*Math.sin(t*13+i))*n.fire,0,[196,72,54],n.fire*.6);a.node.setPosition(n.x,n.y+6)});
  if(!this.plateFrame){p.node.active=false;for(const a of [b.fireA,b.fireB,b.bolt,b.eye,...b.seals])a.node.active=false;this.paintSeal(b.seal,f,t);this.paintFlames(b,m);return}
  p.node.active=f.seal>0;
  const size=PLATE.size*f.nodeRing/PLATE.nodeRingPx*f.grow*(1+.03*f.finale);
  p.ui.setContentSize(size,size);p.sprite.spriteFrame=this.plateFrame;
  const lit=Math.max(f.finale,f.charge*.5,...f.nodes.map(n=>n.hit*.4));
  const flicker=.04*Math.sin(t*11)+.03*Math.sin(t*23+1);
  p.sprite.color=new Color(255,255,255,Math.round(255*Math.max(0,Math.min(1,f.seal*(.78+.22*lit+flicker)))));
  // Flowing fire rim: two copies turning in opposite directions; crackling thunder lines.
  this.layer(b.fireA,'fire',size,m.fireA,[255,236,228],m.fireAlpha*.6);
  this.layer(b.fireB,'fire',size*1.025,m.fireB,[236,206,196],m.fireAlpha*.4);
  this.layer(b.bolt,'bolt',size*(1+.006*Math.sin(t*40)),0,[236,240,244],m.boltAlpha*.55);
  // Chase light around the 8 seals and the centre eye.
  const k=size/PLATE.size;
  m.seals.forEach((s,i)=>{const a=b.seals[i];this.layer(a,'glow',150*k*(1+.35*s.glow),0,[214,222,230],s.glow*.45);a.node.setPosition(s.x*f.grow,s.y*f.grow)});
  this.layer(b.eye,'glow',260*k*(1+.3*m.eye),0,[222,198,150],m.eye*.65);
  const g=b.seal;g.clear();if(f.seal<=0){this.paintFlames(b,m);return}
  for(const n of f.nodes)if(n.hit>0){g.fillColor=C(P.core,n.hit*.55);g.circle(n.x,n.y,26*(1+.4*n.hit));g.fill();}
  // Finale (user-approved 2026-11-29): no tint over the whole plate; the fire rim of the art flares instead,
  // a soft wide band plus a bright thin line that widens slightly as it fades.
  if(f.finale>0){
   const rim=size*PLATE.fireEdgePx/PLATE.size*(.97+.05*(1-f.finale));
   g.lineWidth=18;g.strokeColor=C(P.fire,f.finale*.35);g.circle(0,0,rim);g.stroke();
   g.lineWidth=7;g.strokeColor=C(P.gold,f.finale*.6);g.circle(0,0,rim);g.stroke();
   g.lineWidth=2.5;g.strokeColor=C(P.core,f.finale*.9);g.circle(0,0,rim);g.stroke();
  }
  for(const e of m.embers)if(e.alpha>0){g.fillColor=C(P.gold,e.alpha);g.circle(e.x,e.y,e.r);g.fill();g.fillColor=C(P.fire,e.alpha*.35);g.circle(e.x,e.y,e.r*2.4);g.fill();}
  this.paintFlames(b,m);
 }
 /** Ground fire (2026-11-29, replaces the triangles): flame-tongue particles rising on each burning node. */
 private paintFlames(b:Binding,m:ReturnType<typeof leihuoMotion>){
  const tex=this.layers.flame;
  while(b.flames.length<m.flames.length)b.flames.push(this.additive(this.actor(b.ground,b.flames.length,'雷火地火')));
  b.flames.forEach((a,i)=>{
   const fl=m.flames[i];a.node.active=!!fl&&!!tex&&fl.alpha>0;if(!a.node.active)return;
   a.node.setPosition(fl.x,fl.y+28*fl.scale);a.ui.setContentSize(38*fl.scale,76*fl.scale);a.sprite.spriteFrame=tex!.frame;
   a.sprite.color=new Color(fl.rgb[0],fl.rgb[1],fl.rgb[2],Math.round(255*Math.max(0,Math.min(1,fl.alpha))));
  });
 }
 private layer(a:Actor,key:LayerKey,size:number,angle:number,rgb:number[],alpha:number){
  const tex=this.layers[key];a.node.active=!!tex&&alpha>0;if(!a.node.active)return;
  a.ui.setContentSize(size,size);a.node.angle=angle;a.sprite.spriteFrame=tex!.frame;
  a.sprite.color=new Color(rgb[0],rgb[1],rgb[2],Math.round(255*Math.max(0,Math.min(1,alpha))));
 }
 /** Additive blending. UIRenderer 3.8 exposes only the source factor publicly; both private factors are set and the
  * material is rebuilt now, because onEnable (which applies them) already ran in addComponent. */
 private additive(a:Actor){const r=a.sprite as any;r._srcBlendFactor=gfx.BlendFactor.SRC_ALPHA;r._dstBlendFactor=gfx.BlendFactor.ONE;r.updateMaterial?.();return a}
 private paintSeal(g:Graphics,f:Frame,t:number){
  g.clear();const a=f.seal;if(a<=0)return;
  const R=f.radius*f.grow,boost=1+.8*f.finale;
  // Dark base and the fire rim: two rings plus flame tongues turning slowly.
  g.fillColor=C([22,33,41],a*.35);g.circle(0,0,R);g.fill();
  g.lineWidth=10;g.strokeColor=C(P.ember,a*.35*boost);g.circle(0,0,R*.97);g.stroke();
  g.lineWidth=3;g.strokeColor=C(P.gold,a*.75*boost);g.circle(0,0,R*.97);g.stroke();
  g.lineWidth=1.5;g.strokeColor=C(P.fire,a*.55);g.circle(0,0,R*.88);g.stroke();
  for(let i=0;i<36;i++){
   const ang=f.spin+i*TAU/36,flick=.6+.4*Math.sin(t*14+i*2.3),len=R*(.05+.05*flick);
   const c=Math.cos(ang),s=Math.sin(ang),side=.05;
   g.fillColor=C(i%2?P.fire:P.gold,a*(.45+.3*flick)*boost);
   g.moveTo(c*R*.95-s*R*side*.5,s*R*.95+c*R*side*.5);g.lineTo(c*(R*.95+len),s*(R*.95+len));g.lineTo(c*R*.95+s*R*side*.5,s*R*.95-c*R*side*.5);g.close();g.fill();
  }
  // Rune ticks between the rings.
  g.lineWidth=1.5;g.strokeColor=C(P.gold,a*.45);
  for(let i=0;i<48;i++){const ang=-f.spin*.5+i*TAU/48,c=Math.cos(ang),s=Math.sin(ang),l=i%6===0?.83:.86;g.moveTo(c*R*l,s*R*l);g.lineTo(c*R*.88,s*R*.88);}
  g.stroke();
  // Radiating thunder lines from the centre to each node, and fire arcs between neighbours (inner ring).
  g.lineWidth=1.5;g.strokeColor=C(P.thunder,a*.45*boost);
  for(const n of f.nodes){g.moveTo(0,0);g.lineTo(n.x*f.grow,n.y*f.grow);}
  g.stroke();
  g.lineWidth=2;g.strokeColor=C(P.fire,a*.5*boost);g.circle(0,0,f.nodeRing*f.grow);g.stroke();
  // Thunder node seals.
  for(const n of f.nodes){
   const x=n.x*f.grow,y=n.y*f.grow,on=n.on,lit=.5+.5*Math.max(n.hit,f.finale);
   g.fillColor=C([22,33,41],on*.7);g.circle(x,y,17);g.fill();
   g.lineWidth=2.5;g.strokeColor=C(P.thunder,on*(.6+.4*lit));g.circle(x,y,17);g.stroke();
   g.lineWidth=1;g.strokeColor=C(P.violet,on*.6);g.circle(x,y,22);g.stroke();
   this.stroke(g,[{x:x-4,y:y+10},{x:x+3,y:y+2},{x:x-2,y:y},{x:x+5,y:y-10}],2,C(P.core,on*(.7+.3*lit)));
  }
  // Centre eye.
  const eye=Math.max(f.charge,f.finale);
  g.fillColor=C(P.violet,a*(.25+.4*eye));g.circle(0,0,30+12*eye);g.fill();
  g.lineWidth=3;g.strokeColor=C(P.gold,a*(.6+.4*eye));g.circle(0,0,30);g.stroke();
  g.fillColor=C(P.core,a*(.5+.5*eye));g.circle(0,0,7+6*eye);g.fill();
 }
 private paintAir(b:Binding,f:Frame,t:number){
  const g=b.fx;g.clear();const m=leihuoMotion(t,f);
  for(const p of f.bursts){
   // 2026-12 ink restyle: an ink-wash disc under the impact ring, a wide ink ring under the paper ring,
   // and the rays alternate ink and paper/ochre (no pure white starburst).
   const tone=p.main?P.gold:P.thunder;
   g.fillColor=C(P.violet,p.alpha*(p.main?.3:.24));g.circle(p.x,p.y,p.r);g.fill();
   g.lineWidth=p.main?11:7;g.strokeColor=C(P.violet,p.alpha*.4);g.circle(p.x,p.y,p.r);g.stroke();
   g.lineWidth=p.main?4:2.5;g.strokeColor=C(P.core,p.alpha*.9);g.circle(p.x,p.y,p.r);g.stroke();
   for(const odd of [0,1]){g.lineWidth=odd?1.6:3.2;g.strokeColor=C(odd?tone:P.violet,p.alpha*(odd?.8:.55));
    for(let i=odd;i<10;i+=2){const ang=i*TAU/10+.3,c=Math.cos(ang),s=Math.sin(ang);g.moveTo(p.x+c*p.r*.3,p.y+s*p.r*.3);g.lineTo(p.x+c*p.r*.75,p.y+s*p.r*.75);}
    g.stroke();}
  }
  for(const chain of f.chain){this.stroke(g,chain,6,C(P.violet,f.finale*.35*f.fade));this.stroke(g,chain,2,C(P.core,f.finale*.9*f.fade));}
  // Thunder bolts: wide ink cloud (violet key = mid ink since 2026-12), steel body, paper core (2026-11-29 refined from two strokes).
  for(const bo of f.bolts){this.stroke(g,bo.pts,bo.width*6,C(P.violet,bo.alpha*.18));this.stroke(g,bo.pts,bo.width*2.6,C(P.thunder,bo.alpha*.55));this.stroke(g,bo.pts,bo.width,C(P.core,bo.alpha));}
  // 打击感: finale shockwave and strike sparks.
  if(m.shock){g.lineWidth=m.shock.width*2.2;g.strokeColor=C(P.gold,m.shock.alpha*.3);g.circle(0,0,m.shock.r);g.stroke();
   g.lineWidth=m.shock.width;g.strokeColor=C(P.core,m.shock.alpha*.85);g.circle(0,0,m.shock.r);g.stroke();}
  m.sparks.forEach((sp,i)=>{const ink=i%2===1;g.lineWidth=sp.width*(ink?1.6:1);g.strokeColor=C(ink?P.violet:P.core,sp.alpha*(ink?.7:1));g.moveTo(sp.x1,sp.y1);g.lineTo(sp.x2,sp.y2);g.stroke();});
  const tex=this.layers.glow;
  while(b.flashes.length<m.flashes.length)b.flashes.push(this.additive(this.actor(b.air,b.flashes.length,'雷火落点闪光')));
  b.flashes.forEach((a,i)=>{const fl=m.flashes[i];a.node.active=!!fl&&!!tex&&fl.alpha>0;if(!a.node.active)return;
   a.node.setPosition(fl.x,fl.y);a.ui.setContentSize(fl.size,fl.size*.62);a.sprite.spriteFrame=tex!.frame;
   a.sprite.color=new Color(fl.rgb[0],fl.rgb[1],fl.rgb[2],Math.round(255*Math.max(0,Math.min(1,fl.alpha))));});
  if(f.charge>0){g.fillColor=C(P.thunder,f.charge*.3);g.circle(0,0,20+30*f.charge);g.fill();}
  for(const sw of f.swords)if(sw.trail>0){const top=sw.y+sw.length/2,tone=sw.main?P.gold:P.thunder;
   g.lineWidth=sw.main?14:9;g.strokeColor=C(tone,sw.alpha*.22);g.moveTo(sw.x,top);g.lineTo(sw.x,top+sw.trail);g.stroke();
   g.lineWidth=sw.main?4:2.5;g.strokeColor=C(P.core,sw.alpha*.7);g.moveTo(sw.x,top);g.lineTo(sw.x,top+sw.trail*.7);g.stroke();}
  while(b.swords.length<f.swords.length)b.swords.push(this.actor(b.air,b.swords.length));
  b.swords.forEach((a,i)=>{
   const s=f.swords[i];a.node.active=!!s;if(!s)return;
   a.node.setPosition(s.x,s.y);a.node.angle=s.angle;
   a.ui.setContentSize(s.length*SWORD.width/SWORD.span,s.length*SWORD.height/SWORD.span);
   a.sprite.spriteFrame=this.frame;
   const tint=s.main?[238,226,200]:[226,232,238];
   a.sprite.color=new Color(tint[0],tint[1],tint[2],Math.round(255*Math.max(0,Math.min(1,s.alpha))));
  });
 }
 private actor(parent:Node,i:number,name='雷火落剑'):Actor{
  const node=new Node(`${name}-${i}`);node.layer=parent.layer;parent.addChild(node);
  const ui=node.addComponent(UITransform);ui.setAnchorPoint(.5,.5);
  const sprite=node.addComponent(Sprite);sprite.sizeMode=Sprite.SizeMode.CUSTOM;sprite.trim=false;
  return {node,ui,sprite};
 }
 private graphics(parent:Node,name:string){
  const node=new Node(name);node.layer=parent.layer;parent.addChild(node);
  node.addComponent(UITransform).setContentSize(1,1);
  return {node,g:node.addComponent(Graphics)};
 }
 private create(groundParent:Node,airParent:Node,id:string):Binding{
  const ground=new Node(`雷火阵印-${id}`);ground.layer=groundParent.layer;groundParent.addChild(ground);
  // spinner turns the seal in during the windup; it is at 0° (locked to the nodes) from the first strike.
  const spinner=new Node('雷火阵印旋入');spinner.layer=ground.layer;ground.addChild(spinner);spinner.addComponent(UITransform).setContentSize(1,1);
  const plate=this.actor(spinner,0,'雷火阵印图');
  const fireA=this.additive(this.actor(spinner,0,'雷火火环流动')),fireB=this.additive(this.actor(spinner,1,'雷火火环流动'));
  const bolt=this.additive(this.actor(spinner,0,'雷火雷纹闪动')),eye=this.additive(this.actor(spinner,0,'雷火阵眼光'));
  const seals=Array.from({length:8},(_,i)=>this.additive(this.actor(spinner,i,'雷火雷印光')));
  const seal=this.graphics(spinner,'阵印光效与火星');
  const air=new Node(`雷火层-${id}`);air.layer=airParent.layer;airParent.addChild(air);
  const fx=this.graphics(air,'雷电与冲击');
  const burns=Array.from({length:8},(_,i)=>this.additive(this.actor(ground,i,'雷火地火底光')));
  const b:Binding={flashes:[],ground,spinner,plate,fireA,fireB,bolt,eye,seals,burns,flames:[],seal:seal.g,air,fx:fx.g,swords:[]};
  this.bindings.set(id,b);return b;
 }
 clearBindings(){for(const b of this.bindings.values()){b.ground.destroy();b.air.destroy();}this.bindings.clear()}
 reset(){this.clearBindings()}
 destroy(){
  this.dead=true;this.reset();
  this.frame?.destroy();this.texture?.destroy();this.image?.decRef();
  this.plateFrame?.destroy();this.plateTexture?.destroy();this.plateImage?.decRef();
  for(const l of Object.values(this.layers)){l!.frame.destroy();l!.texture.destroy();l!.image.decRef();}this.layers={};
  this.frame=null;this.texture=null;this.image=null;this.plateFrame=null;this.plateTexture=null;this.plateImage=null;
 }
}
