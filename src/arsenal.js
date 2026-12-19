import {Vector3,Ray} from 'three'
export const mags=[30,7,12,1,2], refill=[1.18,1.6,1.05], durations=[0,.30,.31,.42,.74,.65]
export const pickupDuration=.42
export const slotOf=n=>Number.isInteger(n)&&n>=0&&n<5?n:0
export const heldSlot=n=>Number.isInteger(n)&&n>=-1&&n<5?n:-1
export const startOwned=()=>[false,false,true,true,true]
export const startWeapon=n=>[2,3,4].includes(n)?n:2
export const maps=[
 {
  name:'Đỉnh tháp 07',day:false,
  blocks:[[-8,-8,5,3,4],[8,8,5,3,4],[8,-8,4,2,5],[-8,8,4,2,5],[-15,0,3,3,6],[15,0,3,3,6],[0,-15,6,1.9,3],[0,15,6,1.9,3],[-5,0,2,1.45,2],[5,0,2,1.45,2]],
  spawns:[[-16,-15],[16,15],[-16,15],[16,-15],[0,9],[0,-9],[-10,0],[10,0]],
  groundSpawns:[
   [0,-2.6,5.8,.4],[1,2.6,5.8,-.5],
   [1,-2.6,-5.8,2.6],[0,2.6,-5.8,-2.5],
   [0,-12.2,-12.2,.8],[0,12.2,12.2,-2.3],
   [1,-12.2,12.2,-.7],[1,12.2,-12.2,2.4],
   [0,0,0,.2],[1,-11.5,0,1.4],[0,11.5,0,-1.4]
  ]
 },
 {
  name:'Trạm quang năng 12',day:true,
  blocks:[[0,0,5,1.8,5],[-11,-11,6,3,3],[11,11,6,3,3],[11,-11,3,3,6],[-11,11,3,3,6],[-7,0,2.5,2.4,6],[7,0,2.5,2.4,6],[0,-11,6,1.5,2.5],[0,11,6,1.5,2.5],[-15,4,3,2,3],[15,-4,3,2,3]],
  spawns:[[-16,-16],[16,16],[-16,16],[16,-16],[0,7.5],[0,-7.5],[-11.5,0],[11.5,0]],
  groundSpawns:[
   [0,-2.8,6.2,.35],[1,2.8,6.2,-.45],
   [1,-2.8,-6.2,2.5],[0,2.8,-6.2,-2.4],
   [0,-15.5,-11,.7],[0,15.5,11,-2.2],
   [1,-15.5,11,-.6],[1,15.5,-11,2.3],
   [0,-11.5,-4.5,1.2],[1,11.5,4.5,-1.3],
   [0,0,15.5,.1]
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
 if(action===1)return [.24*swing,-1.24*sweep,.82*swing,0]
 if(action===2)return [-.14*swing,1.35*sweep,-.97*swing,0]
 if(action===3)return [1.18*sweep,.43*swing,.27*swing,.16*swing]
 if(action===4)return [.46*sweep,-.48*swing,-1.24*swing,.43*swing**3]
 return [1.54*sweep+.5*swing,-.28*swing,.36*swing,0]
}

