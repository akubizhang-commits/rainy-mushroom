import {sancaiVertices} from './TowerSancai.js'

// Presentation only: no random source, combat mutation or wall clock.
// 2026-11-14 用户反馈颜色太深：流光、落剑与阵眼改用国画矿物色（石青、朱砂、石绿），降饱和、略提亮。
// 原值 water[100,205,255] fire[255,111,72] wood[145,242,111]。
// 2026-12 水墨统一（用户确认 天水蓝、地赭金、人石绿）：water=天（上）水蓝，fire=地（右下）赭金，wood=人（左下）石绿；
// 键名不变。上一版 water[132,190,212] fire[226,140,112] wood[150,200,138]。
export const SANCAI_COLORS = {
 water:[124,164,192], fire:[206,168,98], wood:[118,168,136],
}
const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t})
const scale=(p,s)=>({x:p.x*s,y:p.y*s})
const clamp=x=>Math.max(0,Math.min(1,x))
const SANCAI_DURATION=6,SANCAI_STRIKES=6
export function sancaiMotion(radius,age,pulseIndex,reduced=false){
 const empty={visible:false,fade:0,breath:1,swords:[],flows:[],blades:[]}
 // 2026-11-09：持续6秒共6击；三剑首轮落下后钉在阵眼，第二轮(第4–6击)在原阵眼再次斩落发光。
 if(age<0||age>=SANCAI_DURATION)return empty
 const v=sancaiVertices({radius}),order=[0,2,1],tones=['water','fire','wood']
 const fade=clamp(age/.12)*clamp((SANCAI_DURATION-age)/.3)
 const swords=order.map((vi,i)=>{
  const progress=clamp((age-(.35+i-.28))/.28),landed=pulseIndex>i
  const strike=pulseIndex>i+3?.35+i+3:.35+i
  return {...v[vi],tone:tones[i],landed,progress,
   lift:reduced||landed?0:145*(1-progress*progress),
   visible:reduced?landed:progress>0,
   impact:landed?clamp(1-(age-strike)/.32):0}
 })
 const flows=[],blades=[]
 if(!reduced){
  // Water -> wood -> fire are the two directed generating links.
  for(let edge=0;edge<2;edge++)for(let runner=0;runner<2;runner++){
   const t=(age*.48+runner*.5+edge*.17)%1
   flows.push({tone:edge?'wood':'water',points:Array.from({length:9},(_,k)=>
    mix(v[edge],v[edge+1],clamp(t-k*.017)))})
  }
  // Glints on the closing edge are symmetric: no implied fire -> water cycle.
  const t=(1-Math.cos(age*2.3))*.5
  flows.push({tone:'fire',points:[mix(v[2],v[0],clamp(t-.035)),mix(v[2],v[0],t)]})
  for(let wave=0;wave<Math.min(SANCAI_STRIKES,pulseIndex);wave++)for(let j=0;j<4;j++){
   const u=(age-(.35+wave+j*.038))/.36
   if(u<0||u>=1)continue
   const start=scale(v[(wave+j)%3],.82)
   const end=scale(mix(v[(wave+j+1)%3],v[(wave+j+2)%3],.2+j*.19),.82)
   const control=scale(v[(wave+j+1)%3],.18)
   const points=Array.from({length:9},(_,k)=>{
    const t=clamp(u-k*.044)
    return mix(mix(start,control,t),mix(control,end,t),t)
   })
   blades.push({wave,tone:wave%3===2?tones[j%3]:tones[wave%3],points,alpha:Math.sin(Math.PI*u)})
  }
 }
 return {visible:true,fade,breath:reduced?1:.87+.13*Math.sin(age*4.3),
  swords,flows,blades}
}
