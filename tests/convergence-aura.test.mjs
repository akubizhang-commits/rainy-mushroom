import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import {runInNewContext} from 'node:vm'
const source=stripTypeScriptTypes(readFileSync(new URL('../cocos-pilot/assets/scripts/ConvergenceArt.ts',import.meta.url),'utf8').replace(/^import .*$/gm,''),{mode:'transform'}).replace(/^export /gm,'')
function fixture(){
 const pending=[],poses=[]
 class Node{
  constructor(name){this.name=name;this.children=[];this.layer=1;this.active=true}
  addChild(n){this.children.push(n);n.parent=this}
  addComponent(T){const c=new T();c.node=this;return c}
  setPosition(x,y){this.position={x,y}}
  destroy(){this.dead=true}
 }
 class UITransform{setAnchorPoint(x,y){this.anchor={x,y}}setContentSize(w,h){this.width=w;this.height=h}}
 class Sprite{static SizeMode={CUSTOM:1}}
 class Graphics{constructor(){this.ops=[]}clear(){this.ops=[]}moveTo(){}lineTo(){}quadraticCurveTo(){}close(){}
  stroke(){this.ops.push(['stroke',this.strokeColor])}fill(){this.ops.push(['fill',this.fillColor])}}
 class Color{constructor(r,g,b,a){Object.assign(this,{r,g,b,a})}}
 class Texture2D{destroy(){this.dead=true}}
 class SpriteFrame{destroy(){this.dead=true}}
 const Art=runInNewContext(`${source};ConvergenceArt`,{Node,UITransform,Sprite,Graphics,Color,Texture2D,SpriteFrame,ImageAsset:class{},isValid:()=>true,convergencePoses:()=>poses,resources:{load:(name,type,cb)=>pending.push({name,cb})}})
 const art=new Art(),parent=new Node('root'),state={time:1,player:{hp:100},zones:[],effects:[]}
 const load=entry=>{const image={refs:0,addRef(){this.refs++},decRef(){this.refs--}};entry.cb(null,image);return image}
 return {art,parent,state,poses,pending,load}
}
test('blue aura follows blade, remains stable on redraw, tolerates late loading and cleans up',()=>{
 const f=fixture();f.art.preload();assert.equal(f.pending.length,3)
 const images=f.pending.slice(0,2).map(f.load)
 f.poses.push({id:'one',x:30,y:70,angle:.8,span:144,alpha:220,terminal:false,flight:0})
 f.art.syncTower(f.parent,f.state,{x:1,y:2})
 const actor=f.art.actors.get('one');assert.equal(actor.auraNode.active,false)
 images.push(f.load(f.pending[2]));f.art.syncTower(f.parent,f.state,{x:1,y:2})
 assert.equal(actor.auraNode.active,true);assert.equal(actor.auraNode.angle,actor.node.angle)
 assert.deepEqual(actor.auraNode.position,actor.node.position)
 const before=JSON.stringify(f.state),alpha=actor.auraSprite.color.a,height=actor.auraUi.height
 f.art.syncTower(f.parent,f.state,{x:1,y:2})
 assert.equal(JSON.stringify(f.state),before);assert.equal(actor.auraSprite.color.a,alpha);assert.equal(actor.auraUi.height,height)
 f.poses[0].flight=.8;f.poses[0].tailX=NaN;f.art.syncTower(f.parent,f.state,{x:1,y:2});assert.ok(actor.auraSprite.color.a>alpha)
 f.poses.length=0;f.art.syncTower(f.parent,f.state,{x:1,y:2});assert.equal(f.art.actors.size,0)
 assert.ok(actor.node.dead&&actor.auraNode.dead)
 f.art.destroy();assert.ok(images.every(i=>i.refs===0))
})
// 2026-12-05 打击感精修第二批：起手放射只留主剑剑芒与墨白尾流，其余主层剑 40%，回声层只剩淡墨短痕。
test('opening burst: lead swords keep aura and trail, echo blades show only a faint ink mark',()=>{
 const f=fixture();f.art.preload();f.pending.slice(0,3).map(f.load)
 f.poses.push({id:'z:0:0',x:30,y:70,angle:.8,span:144,alpha:200,terminal:false,flight:.5,tailX:0,tailY:0},
  {id:'z:1:0',x:60,y:70,angle:.8,span:144,alpha:200,terminal:false,flight:.5},
  {id:'z:0:1',x:90,y:70,angle:.8,span:144,alpha:200,terminal:false,flight:.5})
 f.art.syncTower(f.parent,f.state,{x:0,y:0})
 const lead=f.art.actors.get('z:0:0'),other=f.art.actors.get('z:1:0'),echo=f.art.actors.get('z:0:1')
 assert.equal(lead.node.active,true);assert.equal(lead.auraNode.active,true);assert.equal(lead.sprite.color.a,200)
 assert.equal(other.node.active,true);assert.equal(other.auraNode.active,false);assert.equal(other.sprite.color.a,80)
 assert.equal(echo.node.active,false);assert.equal(echo.auraNode.active,false);assert.ok(f.art.actors.has('z:0:1'))
 const g=f.art.trails,strokes=g.ops.filter(o=>o[0]==='stroke'),fills=g.ops.filter(o=>o[0]==='fill')
 assert.equal(strokes.length,2);assert.deepEqual(fills.map(o=>o[1].a),[60,60])
 // A pose id that is no longer an echo layer is drawn again.
 f.poses[2].id='z:0:1';f.poses.splice(2,1,{...f.poses[2],id:'z:3:0'})
 f.art.syncTower(f.parent,f.state,{x:0,y:0});assert.equal(f.art.actors.get('z:3:0').node.active,true)
})
