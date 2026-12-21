import {Vector3,Ray} from 'three'
// Shared long-gun slot. Preserve existing saves and network loadout IDs.
export const projectileCount=(slot,skin)=>slot===1&&skin!==0?10:1
export const isBarret=(slot,load)=>slot===1&&load?.[2]===0
export const barretDamage=zone=>zone==='head'?300:zone==='torso'?150:32
export const mags=[30,7,12,1,2,1,1], refill=[1.18,1.6,1.05], durations=[0,.86,.88,1.02,.96,1.24,.34,.34,.85]
export const pickupDuration=.42
export const slotOf=n=>Number.isInteger(n)&&n>=0&&n<5?n:0
export const heldSlot=n=>Number.isInteger(n)&&n>=-1&&n<5?n:-1
export const startOwned=()=>[false,false,true,false,false]
export const startWeapon=n=>n===-1?-1:2
export const maps=[
 {
  name:'Đỉnh tháp 07',day:false,
  blocks:[[-8,-8,5,3,4],[8,8,5,3,4],[8,-8,4,2,5],[-8,8,4,2,5],[-15,0,3,3,6],[15,0,3,3,6],[0,-15,6,1.9,3],[0,15,6,1.9,3],[-5,0,2,1.45,2],[5,0,2,1.45,2]],
  spawns:[[-16,-15],[16,15],[-16,15],[16,-15],[0,9],[0,-9],[-10,0],[10,0]],
  groundSpawns:[
   [0,-2.6,5.8,.4],[1,2.6,5.8,-.5],[3,-1.2,7.2,.9],[4,1.2,7.2,-.2],
   [1,-2.6,-5.8,2.6],[0,2.6,-5.8,-2.5],[3,0,-6.5,1.1],[4,0,6.8,.4],
   [0,-12.2,-12.2,.8],[0,12.2,12.2,-2.3],[4,-14,-13,.3],[4,14,13,-.3],
   [1,-12.2,12.2,-.7],[1,12.2,-12.2,2.4],[3,-13,13,.5],[3,13,-13,-.5],
   [0,0,0,.2],[1,-11.5,0,1.4],[0,11.5,0,-1.4],[4,-8.5,0,.1],[4,8.5,0,-.1],[5,0,7.4,0],[5,-11.5,6.2,.6],[5,11.5,-6.2,-.6],[6,-1.6,6.4,.3],[6,-11.5,-6.2,.8],[6,11.5,6.2,-.8]
  ]
 },
 {
  name:'Trạm quang năng 12',day:true,
  blocks:[[0,0,5,1.8,5],[-11,-11,6,3,3],[11,11,6,3,3],[11,-11,3,3,6],[-11,11,3,3,6],[-7,0,2.5,2.4,6],[7,0,2.5,2.4,6],[0,-11,6,1.5,2.5],[0,11,6,1.5,2.5],[-15,4,3,2,3],[15,-4,3,2,3]],
  spawns:[[-16,-16],[16,16],[-16,16],[16,-16],[0,7.5],[0,-7.5],[-11.5,0],[11.5,0]],
  groundSpawns:[
   [0,-2.8,6.2,.35],[1,2.8,6.2,-.45],[3,-1.2,7.1,.8],[4,1.2,7.1,-.3],
   [1,-2.8,-6.2,2.5],[0,2.8,-6.2,-2.4],[3,0,-6.2,1.2],[4,0,5.2,.2],
   [0,-15.5,-11,.7],[0,15.5,11,-2.2],[4,-14,-14,.4],[4,14,14,-.4],
   [1,-15.5,11,-.6],[1,15.5,-11,2.3],[3,-14,14,.6],[3,14,-14,-.6],
   [0,-11.5,-4.5,1.2],[1,11.5,4.5,-1.3],[4,-11.5,3.5,.1],[4,11.5,-3.5,-.1],
   [0,0,15.5,.1],[5,0,6.8,0],[5,-11.5,-9.5,.5],[5,11.5,9.5,-.5],[6,1.6,6.2,-.3],[6,-11.5,9.5,.7],[6,11.5,-9.5,-.7]
  ]
 }
]
export const groundSpawns=maps[0].groundSpawns
export const reach=2.25
export function throwFrag(origin,direction){
 const v=direction.clone().multiplyScalar(14)
 v.y+=4.2
 return {pos:origin.clone(),v,fuse:1.65}
}
const ray=new Ray(),point=new Vector3()
export function advanceFrag(f,dt,boxes){
 while(dt>0&&f.fuse>0){
  const h=Math.min(.01,dt,f.fuse)
  dt-=h;f.fuse-=h
  f.v.y-=18*h
  for(const axis of ['x','y','z']){
   const speed=f.v[axis]
   if(!speed)continue
   f.pos[axis]+=speed*h
   for(const b of boxes)if(b.containsPoint(f.pos)){
    f.pos[axis]=speed>0?b.min[axis]-.0001:b.max[axis]+.0001
    f.v[axis]*=-.39
    if(axis==='y'){f.v.x*=.74;f.v.z*=.74;if(Math.abs(f.v.y)<.4)f.v.y=0}
    break
   }
  }
  for(const axis of ['x','z'])if(Math.abs(f.pos[axis])>20.2){
   f.pos[axis]=Math.sign(f.pos[axis])*20.2;f.v[axis]*=-.4
  }
  if(f.pos.y<.09){f.pos.y=.09;f.v.y=Math.abs(f.v.y)*.38;f.v.x*=.94;f.v.z*=.94}
 }
 return f.fuse<=0
}
export function blastPower(pos,target,boxes){
 const d=pos.distanceTo(target)
 if(d>=5.8)return 0
 ray.set(pos,target.clone().sub(pos).normalize())
 if(boxes.some(b=>ray.intersectBox(b,point)&&point.distanceTo(pos)<d-.001))return 0
 return Math.min(100,Math.ceil((5.8-d)*26))
}
// Local weapon animation and the third-person shoulder rig use the same attack phase.
export function gesture(action,time){
 const t=Math.max(0,Math.min(1,time/durations[action]))
 const swing=Math.sin(t*Math.PI),sweep=Math.sin(t*2*Math.PI)*swing
 // Dragon Blade decisive whip-cleave combos (1=R->L 2-hand whip, 2=L->R whip, 3=finisher reusing heavy cleave, 4=heavy execution cleave)
 if(action===1){
  const w=t<.22?Math.sin(t/.22*Math.PI*.5):Math.max(0,1-(t-.22)/.12)
  const u=t<.22?0:Math.min(1,(t-.22)/.54),whip=1-(1-u)**3,ret=t>.76?(t-.76)/.24:0
  return [.14*w-.08*whip*(1-ret),-.78*w+1.95*whip*(1-ret),-1.42*Math.max(w,whip*(1-ret)),.30*whip*(1-ret)]
 }
 if(action===2){
  const w=t<.22?Math.sin(t/.22*Math.PI*.5):Math.max(0,1-(t-.22)/.12)
  const u=t<.22?0:Math.min(1,(t-.22)/.54),whip=1-(1-u)**3,ret=t>.76?(t-.76)/.24:0
  return [-.10*w+.06*whip*(1-ret),.82*w-1.98*whip*(1-ret),-1.48*Math.max(w,whip*(1-ret)),.30*whip*(1-ret)]
 }
 if(action===3){
  const w=t<.32?Math.sin(t/.32*Math.PI*.5):Math.max(0,1-(t-.32)/.10)
  const u=t<.32?0:Math.min(1,(t-.32)/.46),whip=1-(1-u)**3,ret=t>.78?(t-.78)/.22:0
  return [.08*w-.06*whip*(1-ret),-.92*w+2.05*whip*(1-ret),-1.52*Math.max(w,whip*(1-ret)),.36*whip*(1-ret)]
 }
 if(action===4){
  const w=t<.36?Math.sin(t/.36*Math.PI*.5):Math.max(0,1-(t-.36)/.10)
  const u=t<.36?0:Math.min(1,(t-.36)/.44),whip=1-(1-u)**3,ret=t>.80?(t-.80)/.20:0
  return [.08*w-.06*whip*(1-ret),-.95*w+2.10*whip*(1-ret),-1.54*Math.max(w,whip*(1-ret)),.38*whip*(1-ret)]
 }
 if(action===6)return [.35*swing,.45*swing,-.38*swing,.58*swing]
 if(action===7)return [.32*swing,-.48*swing,.38*swing,.60*swing]
 if(action===8)return [.38*swing,-.62*swing,.48*swing,.74*swing]
 if(action===5){
  if(t<.45){
   const w=Math.sin(t/.45*Math.PI*.5)
   return [.58*w,-.24*w,.30*w,-.14*w]
  }
  if(t<.68){
   const u=(t-.45)/.23,whip=1-(1-u)**3
   return [.58*(1-whip)-.54*whip,-.24*(1-whip)+.12*whip,.30*(1-whip)-.18*whip,-.14*(1-whip)+.28*whip]
  }
  const r=(t-.68)/.32,ease=1-(1-r)**2
  return [-.54*(1-ease),.12*(1-ease),-.18*(1-ease),.28*(1-ease)]
 }
 return [1.54*sweep+.5*swing,-.28*swing,.36*swing,0]
}

