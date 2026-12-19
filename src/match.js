import {mags,refill,durations,slotOf,reach,throwFrag,advanceFrag,blastPower,gesture} from './arsenal.js'
import {samplePose,framePair} from './timeline.js'
import {sentinel,battlePose,lowerBy} from './avatar.js'
import {Vector3 as V,Ray,Box3,Raycaster,Euler} from 'three'
export function createMatch(wss){
const blocks=[[-8,-8,5,3,4],[8,8,5,3,4],[8,-8,4,2,5],[-8,8,4,2,5],[-15,0,3,3,6],[15,0,3,3,6],[0,-15,6,1.9,3],[0,15,6,1.9,3],[-5,0,2,1.45,2],[5,0,2,1.45,2]].map(([x,z,w,h,d])=>new Box3(new V(x-w/2,0,z-d/2),new V(x+w/2,h,z+d/2)))
const surfaces=[...blocks,new Box3(new V(-21,-.1,-21),new V(21,0,21))]
for(const s of [-1,1]){
 surfaces.push(new Box3(new V(-21,0,s*20.7-.3),new V(21,.8,s*20.7+.3)),new Box3(new V(s*20.7-.3,0,-21),new V(s*20.7+.3,.8,21)))
}
const spawns=[[-16,-15],[16,15],[-16,15],[16,-15],[0,9],[0,-9],[-10,0],[10,0]]
const bombs=[],bounds=surfaces.map(b=>b.clone().expandByScalar(.085))
let bombId=0
const players=new Map(),ray=new Ray(),point=new V(),probe=new Raycaster()
const bodies=new WeakMap()
function prepareBody(player,now,state=player){
 let b=bodies.get(player)
 if(!b){
  // Build the same armor and limbs as the renderer, without the gun or muzzle flash.
  b=sentinel(player.load[0])
  b.root.traverse(o=>{if(o.isMesh){o.geometry.computeBoundingBox();o.geometry.computeBoundingSphere()}})
  bodies.set(player,b)
 }
 Object.assign(b,{...state,weapon:state.w,remaining:state.reload||0,blast:state.blast||0})
 b.root.position.set(state.x,state.y,state.z)
 b.root.rotation.y=state.yaw
 battlePose(b)
 b.root.updateMatrixWorld(true)
 return b
}
let serial=0,reset=0,winner=''
function send(ws,data){if(ws.readyState===1&&ws.bufferedAmount<65536)ws.send(JSON.stringify(data))}
function all(data){for(const ws of players.keys())send(ws,data)}
function spawn(a){
let best=-1
for(let [x,z] of spawns){
let dist=Math.min(100,...Array.from(players.values(),b=>b===a||!b.hp?100:Math.hypot(x-b.x,z-b.z)))
if(dist>best){best=dist;a.x=x;a.z=z}
}
Object.assign(a,{hp:100,grenades:2,action:0,actionStart:0,crouch:0,prone:0,air:false,phase:0,stride:0,fired:0,slide:0,climbing:false,y:1.65,yaw:Math.atan2(a.x,a.z),pitch:0,dead:0,reloadEnd:0,shield:Date.now()+1800,next:0,life:a.life+1})
}
const history=[]
let seq=0
function snapshot(){
let now=Date.now()
const frame={type:'state',seq:++seq,at:now,bombs:bombs.map(b=>[b.id,...b.pos.toArray(),...b.v.toArray(),b.fuse,b.owner.load[5]]),winner,reset:Math.max(0,reset-now),list:Array.from(players.values(),({reloadEnd,...a})=>({ ...a,actionAge:(now-a.actionStart)/1000,blast:Math.max(0,.075-(now-a.fired)/1000),reload:Math.max(0,(reloadEnd-now)/1000),dead:Math.max(0,a.dead-now),shield:a.shield>now}))}
history.push(frame);while(history.length>32||now-history[0].at>650)history.shift()
all(frame)
}
function shoot(a,m,now){
if(now<a.next-22)return
const pair=framePair(history,m.view,now)
if(m.view&&!pair)return
const paths=[],targets=[],heads=new Set()
const action=a.w===3?([1,2,3,4].includes(m.action)?m.action:1):a.w===4?5:0
if(action===5&&!a.grenades)return
a.action=action;a.actionStart=now
a.fired=now
for(const b of players.values()){
 if(b===a||!b.hp||b.shield>now)continue
 let state=b
 if(pair){
  const [lo,hi,t]=pair
  const last=hi.list.find(s=>s.id===b.id)
  if(!last||last.life!==b.life||!last.hp||last.shield)continue
  state=samplePose(lo.list.find(s=>s.id===b.id),last,t)
 }
 targets.push([b,prepareBody(b,now,state)])
}
a.next=Math.max(a.next,now)+(action?durations[action]*1000:[79,615,205][a.w]);if(players.size>1)a.shield=0
let start=new V(a.x,a.y,a.z),damage=new Map(),aim=new V(0,0,-1)

let rotation=new Euler(a.pitch,a.yaw,0,'YXZ')
if(Array.isArray(m.aim)&&m.aim.length===3&&m.aim.every(Number.isFinite)){
 const dir=new V(...m.aim).normalize()
 if(dir.dot(aim.clone().applyEuler(rotation))>.35)rotation.set(Math.asin(dir.y),Math.atan2(-dir.x,-dir.z),0,'YXZ')
}
if(action)all({type:'swing',id:a.id,action})
if(action===5){
 a.grenades--
 bombs.push({...throwFrag(start,aim.clone().applyEuler(rotation)),id:++bombId,owner:a,at:now})
 return
}
for(let j=0;j<(a.w===1?10:1);j++){
let radius=a.w===1?Math.sqrt(j/9)*(m.ads?.068:.099):0
let d=aim.clone().set(Math.cos(j*2.4+now)*radius,Math.sin(j*2.4+now)*radius,-1).normalize().applyEuler(rotation)
ray.set(start,d)
let dist=a.w===3?reach:70,target,value,head=false
for(let b of surfaces)if(ray.intersectBox(b,point))dist=Math.min(dist,point.distanceTo(start))
probe.set(start,d)
for(const [player,body] of targets){
 if(ray.distanceSqToPoint(body.root.position)>5)continue
 probe.far=dist
 const hit=probe.intersectObject(body.root,true)[0]
 if(!hit||hit.distance>=dist)continue
 target=player;dist=hit.distance
 head=hit.object.parent===body.helm
 value=a.w===3?(action===4?100:34):a.w===2?(head?100:35):a.w===1?16:head?44:24
}
// Endpoint coordinates and contact type: air, scenery, player.
const end=start.clone().addScaledVector(d,dist)
paths.push([end.x,end.y,end.z,target?2:dist<70?1:0])
if(target&&head)heads.add(target)
if(target)damage.set(target,(damage.get(target)||0)+value)
}
if(!action)all({type:'shot',id:a.id,w:a.w,paths})
applyDamage(a,damage,now,start,heads)
}
function applyDamage(a,damage,now,origin,heads){
for(let [b,n] of damage){
const amount=Math.min(b.hp,n);b.hp-=amount
if(!b.hp){b.dead=now+3000;b.deaths++;a.kills++}
all({type:'hit',damage:amount,head:!!heads?.has(b),origin:origin.toArray(),from:a.id,to:b.id,kill:!b.hp,name:a.name,victim:b.name})
if(a.kills>=10){winner=a.name;reset=now+8000;break}
}
}
wss.on('connection',ws=>{
if(players.size>=8){ws.close(4001,'Full');return}
let a,count=0,until=0,last=Date.now()
const timer=setTimeout(()=>{if(!a)ws.close()},7000)
ws.on('error',()=>ws.terminate())
ws.on('message',data=>{
let now=Date.now(),m
if(now>until){count=0;until=now+1000}
if(++count>140)return ws.close()
try{m=JSON.parse(data)}catch{return}
if(!m)return
if(!a){
if(m.type!=='join'||players.size>=8)return ws.close(4001)
let id=++serial,name=String(m.name||'').replace(/[^\p{L}\p{N} _-]/gu,'').trim().slice(0,14)||'Player '+id
if([...players.values()].some(b=>b.name===name))name=name.slice(0,10)+'-'+id
a={id,name,life:0,kills:0,deaths:0,w:slotOf(m.primary),load:[0,1,2,3,4,5].map(i=>[1,2].includes(m.load?.[i])?m.load[i]:0)};spawn(a);prepareBody(a,now);players.set(ws,a)
send(ws,{type:'welcome',id});snapshot();return
}
if(!a.hp||reset||m.life!==a.life||![m.x,m.y,m.z,m.yaw,m.pitch].every(Number.isFinite))return
const slide=Number.isFinite(m.slide)?Math.max(0,Math.min(1,m.slide)):0
const unit=v=>Number.isFinite(v)?Math.max(0,Math.min(1,v)):0
const crouch=unit(m.crouch),prone=Math.min(1-crouch,unit(m.prone))
const standingY=m.y+slide*.68+lowerBy(crouch,prone)
if(m.y<.43||standingY>6.36)return
if(Math.abs(m.x)>19.55||Math.abs(m.z)>19.55||standingY<1.64||m.y>6.35||Math.abs(m.pitch)>1.6||Math.abs(m.yaw)>1e6)return
if(blocks.some(b=>standingY<1.648+b.max.y&&m.x>b.min.x-.44&&m.x<b.max.x+.44&&m.z>b.min.z-.44&&m.z<b.max.z+.44))return
if(Math.hypot(m.x-a.x,m.z-a.z)>5+Math.min(12,(now-last)*.009))return
last=now
Object.assign(a,{x:m.x,y:m.y,z:m.z,yaw:m.yaw,pitch:m.pitch,slide,crouch,prone,air:m.air===true,phase:Number.isFinite(m.phase)?m.phase:0,stride:unit(m.stride),climbing:m.climbing===true,w:slotOf(m.w)})
const remaining=Number.isFinite(m.reload)&&!a.climbing?Math.max(0,Math.min(refill[a.w]||0,m.reload)):0
a.reloadEnd=now+remaining*1000
if(!remaining&&!a.climbing&&m.type==='fire')shoot(a,m,now)
})
ws.on('close',()=>{clearTimeout(timer);players.delete(ws);for(let i=bombs.length-1;i>=0;i--)if(bombs[i].owner===a)bombs.splice(i,1);if(!players.size){winner='';reset=0}})
})
const interval=setInterval(()=>{
if(!players.size)return
let now=Date.now()
if(reset)bombs.length=0
for(let i=bombs.length-1;i>=0&&!reset;i--){
 const f=bombs[i],dt=(now-f.at)/1000;f.at=now
 if(!advanceFrag(f,dt,bounds))continue
 bombs.splice(i,1)
 const damage=new Map()
 for(const b of players.values()){
  if(!b.hp||b===f.owner||b.shield>now)continue
  const n=blastPower(f.pos,new V(b.x,b.y-.32*(1-b.prone),b.z),blocks)
  if(n)damage.set(b,n)
 }
 all({type:'burst',pos:f.pos.toArray(),id:f.id})
 applyDamage(f.owner,damage,now,f.pos)
}
if(reset&&now>=reset){
reset=0;winner=''
for(let a of players.values()){a.kills=a.deaths=0;spawn(a)}
}
for(let a of players.values())if(a.dead&&now>=a.dead&&!reset)spawn(a)
snapshot()
},33)
interval.unref?.();return ()=>clearInterval(interval)

}