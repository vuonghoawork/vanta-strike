import {Vector3,Ray} from 'three'
export const mags=[30,7,12,1,2], refill=[1.18,1.6,1.05], durations=[0,.30,.31,.42,.74,.65]
export const slotOf=n=>Number.isInteger(n)&&n>=0&&n<5?n:0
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

