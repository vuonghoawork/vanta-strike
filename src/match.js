import {decodeMove,encodeState} from './wire.js'
import {projectileCount,isBarret,barretDamage,mags,refill,durations,pickupDuration,slotOf,heldSlot,startOwned,startWeapon,maps,reach,throwFrag,advanceFrag,blastPower,gesture} from './arsenal.js'
import {samplePose,framePair} from './timeline.js'
import {sentinel,battlePose,lowerBy,bodyHitParts} from './avatar.js'
import {Vector3 as V,Ray,Box3,Raycaster,Euler} from 'three'
export function createMatch(wss,initialMap=0){
let mapId=maps[initialMap]?initialMap:0
let blocks=[],surfaces=[],spawns=[],bounds=[],pickups=[],pickupSerial=0
function loadMap(id){
 mapId=maps[id]?id:0
 const def=maps[mapId]
 blocks=def.blocks.map(([x,z,w,h,d])=>new Box3(new V(x-w/2,0,z-d/2),new V(x+w/2,h,z+d/2)))
 surfaces=[...blocks,new Box3(new V(-21,-.1,-21),new V(21,0,21))]
 for(const s of [-1,1]){
  surfaces.push(new Box3(new V(-21,0,s*20.7-.3),new V(21,3.6,s*20.7+.3)),new Box3(new V(s*20.7-.3,0,-21),new V(s*20.7+.3,3.6,21)))
  for(const px of [-14,14]){
   surfaces.push(
    new Box3(new V(px-.7,0,s*20.8-.75),new V(px+.7,8,s*20.8+.75)),
    new Box3(new V(s*20.8-.75,0,px-.7),new V(s*20.8+.75,8,px+.7))
   )
  }
 }
 spawns=def.spawns
 bounds=surfaces.map(b=>b.clone().expandByScalar(.085))
 pickupSerial=0
 pickups=def.groundSpawns.map(([w,x,z,rot])=>({id:++pickupSerial,w,x,z,rot,ammo:mags[w],skin:0,respawnAt:0,dropped:false,ownerId:0,lockUntil:0}))
}
loadMap(mapId)
const bombs=[]
let bombId=0
const players=new Map(),ray=new Ray(),point=new V(),probe=new Raycaster()
const bodies=new WeakMap()
function prepareBody(player,now,state=player){
 let b=bodies.get(player)
 if(!b){
  b=sentinel(player.load[0])
  b.hitParts=bodyHitParts(b)
  bodies.set(player,b)
 }
 Object.assign(b,{...state,weapon:state.w,remaining:state.reload||0,swap:state.sw||0,ads:state.ads||0,pickup:state.pk||0,climbU:state.climbU||0,blast:state.blast||0})
 b.root.position.set(state.x,state.y,state.z)
 b.root.rotation.y=state.yaw
 battlePose(b)
 b.root.updateMatrixWorld(true)
 return b
}
let serial=0,reset=0,winner=''
function send(ws,data){if(ws.readyState===1&&!(ws.bufferedAmount>524288))ws.send(JSON.stringify(data))}
function all(data){for(const ws of players.keys())send(ws,data)}
function spawn(a){
let best=-1
for(let [x,z] of spawns){
let dist=Math.min(100,...Array.from(players.values(),b=>b===a||!b.hp?100:Math.hypot(x-b.x,z-b.z)))
if(dist>best){best=dist;a.x=x;a.z=z}
}
Object.assign(a,{hp:300,moveFwd:0,moveSide:0,sprint:false,boots:false,scope:false,airDash:0,doubleJump:0,grenades:0,owned:startOwned(),w:startWeapon(a.primary),action:0,actionStart:0,crouch:0,prone:0,air:false,phase:0,stride:0,fired:0,slide:0,climbing:false,climbU:0,climbLip:null,climbN:null,y:1.65,yaw:Math.atan2(a.x,a.z),pitch:0,dead:0,reloadEnd:0,swapEnd:0,pickupEnd:0,ads:0,shield:Date.now()+1800,next:0,life:a.life+1})
}
const history=[]
let seq=0,lootKey,lootVersion=0
const channels=new WeakMap()
function snapshot(){
let now=Date.now()
for(const a of players.values())if(a.action&&now-a.actionStart>=1000*durations[a.action])a.action=0
const frame={type:'state',seq:++seq,at:now,map:mapId,pickups:pickups.filter(g=>g.respawnAt<=now).map(g=>[g.id,g.w,g.x,g.z,g.rot,g.skin||0,g.ammo??mags[g.w]]),bombs:bombs.map(b=>[b.id,...b.pos.toArray(),...b.v.toArray(),b.fuse,b.owner.load[5],b.owner.load[0]]),winner,reset:Math.max(0,reset-now),list:Array.from(players.values(),({reloadEnd,swapEnd,pickupEnd,owned,...a})=>({ ...a,owned:owned.reduce((m,v,i)=>m|(v?1<<i:0),0),actionAge:a.action?(now-a.actionStart)/1000:0,blast:Math.max(0,.075-(now-a.fired)/1000),reload:Math.max(0,(reloadEnd-now)/1000),sw:Math.max(0,(swapEnd-now)/1000),pk:Math.max(0,(pickupEnd-now)/1000),dead:Math.max(0,a.dead-now),shield:a.shield>now}))}
history.push(frame);while(history.length>64||now-history[0].at>1500)history.shift()
const key=JSON.stringify(frame.pickups)
if(key!==lootKey){lootVersion++;lootKey=key}
let full,thin,legacy
for(const ws of players.keys()){
 if(ws.readyState!==1||ws.bufferedAmount>32768)continue
 const link=channels.get(ws)
 if(link.wire!==2){ws.send(legacy??=JSON.stringify(frame));continue}
 // Refresh static loot on changes, on join and periodically after packet loss.
 if(link.loot!==lootVersion||now-link.sent>=1000){
  ws.send(full??=JSON.stringify(encodeState(frame)))
  link.loot=lootVersion;link.sent=now
 }else ws.send(thin??=JSON.stringify(encodeState({...frame,pickups:undefined})))
}
}
function shoot(a,m,now){
if(a.w>=0&&!a.owned[a.w])return
if(now<a.next-22)return
const pair=framePair(history,m.view,now)
const paths=[],targets=[],heads=new Set()
const action=a.w<0?([6,7,8].includes(m.action)?m.action:7):a.w===3?([1,2,3,4].includes(m.action)?m.action:1):a.w===4?5:0
if(action===5&&!a.grenades)return
if((a.w>=0&&a.w!==3)||a.action!==action||now-a.actionStart>durations[action]*1000){a.action=action;a.actionStart=now}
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
a.next=Math.max(a.next,now)+(a.w<0?(action===8?220:120):a.w===3?(action===4?220:170):action?durations[action]*1000:[79,isBarret(a.w,a.load)?1380:615,205][a.w]);if(players.size>1)a.shield=0
let start=new V(a.x,a.y,a.z),damage=new Map(),aim=new V(0,0,-1)

let rotation=new Euler(a.pitch,a.yaw,0,'YXZ')
if(Array.isArray(m.aim)&&m.aim.length===3&&m.aim.every(Number.isFinite)){
 const dir=new V(...m.aim).normalize()
 if(m.freeBody||dir.dot(aim.clone().applyEuler(rotation))>.20)rotation.set(Math.asin(Math.max(-1,Math.min(1,dir.y))),Math.atan2(-dir.x,-dir.z),0,'YXZ')
}
if(action&&a.w>=0&&a.w!==3)all({type:'swing',id:a.id,action})
if(action===5){
 a.grenades--
 bombs.push({...throwFrag(start,aim.clone().applyEuler(rotation)),id:++bombId,owner:a,at:now})
 return
}
const sniper=isBarret(a.w,a.load),adsAmt=m.ads===true?1:Number.isFinite(m.ads)?Math.max(0,Math.min(1,m.ads)):0
for(let j=0;j<projectileCount(a.w,a.load[2]);j++){
let radius=!sniper&&a.w===1?Math.sqrt(j/9)*(.083-.035*adsAmt):0
let d=aim.clone().set(Math.cos(j*2.4+now)*radius,Math.sin(j*2.4+now)*radius,-1).normalize().applyEuler(rotation)
ray.set(start,d)
let dist=a.w<0?1.95:a.w===3?Math.max(reach,2.65):70,target,value,head=false
for(let b of surfaces)if(ray.intersectBox(b,point))dist=Math.min(dist,point.distanceTo(start))
probe.set(start,d)
for(const [player,body] of targets){
 if(ray.distanceSqToPoint(body.root.position)>5)continue
 probe.far=dist
 const hit=probe.intersectObjects(body.hitParts,false)[0]
 if(!hit||hit.distance>=dist)continue
 target=player;dist=hit.distance
 const zone=hit.object.parent===body.helm?'head':hit.object.parent===body.torso?'torso':'limb'
 head=zone==='head'
 if(a.w<0)value=action===8?(zone==='head'?65:zone==='torso'?50:35):(zone==='head'?28:zone==='torso'?20:14)
 else if(a.w===3)value=action>=3?(zone==='head'?120:zone==='torso'?100:75):(zone==='head'?65:zone==='torso'?50:35)
 else if(a.w===2)value=zone==='head'?300:zone==='torso'?55:32
 else if(sniper)value=barretDamage(zone)
 else if(a.w===1)value=zone==='head'?24:zone==='torso'?16:10
 else value=zone==='head'?72:zone==='torso'?36:22
}
// Endpoint coordinates and contact type: air, scenery, player.
const end=start.clone().addScaledVector(d,dist)
paths.push([end.x,end.y,end.z,target?2:dist<70?1:0])
if(target&&head)heads.add(target)
if(target)damage.set(target,(damage.get(target)||0)+value)
}
if(!action)all({type:'shot',id:a.id,w:a.w,skin:a.load[a.w+1]||0,suit:a.load[0]||0,paths})
applyDamage(a,damage,now,start,heads)
}
function applyDamage(a,damage,now,origin,heads){
let changed=false
for(let [b,n] of damage){
const amount=Math.min(b.hp,n);b.hp-=amount;changed=true
if(!b.hp){b.dead=now+3000;b.deaths++;a.kills++}
all({type:'hit',damage:amount,head:!!heads?.has(b),origin:origin.toArray(),from:a.id,to:b.id,kill:!b.hp,name:a.name,victim:b.name})
if(a.kills>=10){winner=a.name;reset=now+8000;break}
}
if(changed)snapshot()
}
wss.on('connection',ws=>{
if(players.size>=8){ws.close(4001,'Full');return}
const link={wire:1,input:0}
channels.set(ws,link)
let a,count=0,until=0,last=Date.now()
const timer=setTimeout(()=>{if(!a)ws.close()},7000)
ws.on('error',()=>ws.terminate())
ws.on('message',data=>{
let now=Date.now(),m
if(now>until){count=0;until=now+1000}
if(++count>140)return ws.close()
try{m=decodeMove(JSON.parse(data))}catch{return}
if(!m)return
if(!a){
if(m.type!=='join'||players.size>=8)return ws.close(4001)
if(!players.size&&maps[m.map])loadMap(m.map)
let id=++serial,name=String(m.name||'').replace(/[^\p{L}\p{N} _-]/gu,'').trim().slice(0,14)||'Player '+id
if([...players.values()].some(b=>b.name===name))name=name.slice(0,10)+'-'+id
a={id,name,life:0,kills:0,deaths:0,primary:slotOf(m.primary),w:startWeapon(slotOf(m.primary)),owned:startOwned(),load:[0,1,2,3,4,5,6].map(i=>(i===0?[0,1,2,3,4]:[0,1,2]).includes(m.load?.[i])?m.load[i]:0)};spawn(a);prepareBody(a,now);players.set(ws,a)
link.wire=m.wire===2?2:1
send(ws,{type:'welcome',id,wire:link.wire});snapshot();return
}
if(link.wire===2&&(!Number.isSafeInteger(m.inputSeq)||m.inputSeq<=link.input))return
if(!a.hp||reset||m.life!==a.life||![m.x,m.y,m.z,m.yaw,m.pitch].every(Number.isFinite))return
const slide=Number.isFinite(m.slide)?Math.max(0,Math.min(1,m.slide)):0
const unit=v=>Number.isFinite(v)?Math.max(0,Math.min(1,v)):0
const crouch=unit(m.crouch),prone=Math.min(1-crouch,unit(m.prone))
const standingY=m.y+slide*.68+lowerBy(crouch,prone)
if(m.y<.22||standingY>9.8)return
if(Math.abs(m.x)>19.55||Math.abs(m.z)>19.55||standingY<1.64||m.y>9.8||Math.abs(m.pitch)>1.6||Math.abs(m.yaw)>1e6)return
if(blocks.some(b=>standingY<1.648+b.max.y&&m.x>b.min.x-.44&&m.x<b.max.x+.44&&m.z>b.min.z-.44&&m.z<b.max.z+.44))return
if(Math.hypot(m.x-a.x,m.z-a.z)>8+Math.min(18,(now-last)*.022))return
last=now
if(link.wire===2)link.input=m.inputSeq
const signed=v=>Number.isFinite(v)?Math.max(-1,Math.min(1,v)):0
const nextW=heldSlot(m.w)
const climbLip=m.climbing===true&&Array.isArray(m.climbLip)&&m.climbLip.length===3&&m.climbLip.every(Number.isFinite)?m.climbLip:null
const climbN=m.climbing===true&&Array.isArray(m.climbN)&&m.climbN.length===2&&m.climbN.every(Number.isFinite)?m.climbN:null
Object.assign(a,{moveFwd:signed(m.moveFwd),moveSide:signed(m.moveSide),x:m.x,y:m.y,z:m.z,yaw:m.yaw,pitch:m.pitch,slide,crouch,prone,air:m.air===true,sprint:m.sprint===true,airDash:unit(m.airDash),doubleJump:unit(m.doubleJump),phase:Number.isFinite(m.phase)?m.phase:0,stride:unit(m.stride),climbing:m.climbing===true,climbU:m.climbing===true?unit(m.climbU):0,climbLip,climbN,ads:m.ads===true?1:unit(m.ads),w:nextW===-1||a.owned[nextW]?nextW:a.w})
if(m.type==='drop'){
 const dw=slotOf(m.dropW)
 if(a.owned[dw]&&(dw!==4||a.grenades>0)){
  let dx=a.x-Math.sin(a.yaw)*1.3,dz=a.z-Math.cos(a.yaw)*1.3
  dx=Math.max(-19.2,Math.min(19.2,dx));dz=Math.max(-19.2,Math.min(19.2,dz))
  if(blocks.some(b=>dx>b.min.x-.4&&dx<b.max.x+.4&&dz>b.min.z-.4&&dz<b.max.z+.4)){dx=a.x;dz=a.z}
  const ammoVal=dw===4?1:Number.isFinite(m.dropAmmo)?Math.max(0,Math.min(mags[dw],Math.floor(m.dropAmmo))):mags[dw]
  pickups.push({id:++pickupSerial,w:dw,x:dx,z:dz,rot:a.yaw+Math.PI*.5,ammo:ammoVal,skin:a.load[dw+1]||0,respawnAt:0,dropped:true,ownerId:a.id,lockUntil:now+250})
  if(dw===0&&a.scope){
   a.scope=false
   pickups.push({id:++pickupSerial,w:6,x:Math.max(-19.2,Math.min(19.2,dx+.38)),z:dz,rot:a.yaw,ammo:1,skin:0,respawnAt:0,dropped:true,ownerId:a.id,lockUntil:now+250})
  }
  if(pickups.length>42){const idx=pickups.findIndex(g=>g.dropped);if(idx>=0)pickups.splice(idx,1)}
  if(dw===4){a.grenades=Math.max(0,a.grenades-1);if(!a.grenades)a.owned[4]=false}
  else a.owned[dw]=false
  if(!a.owned[a.w]){
   const fallback=[0,1,2,3,4].find(i=>a.owned[i]&&(i!==4||a.grenades>0))
   a.w=fallback??-1
  }
 }
}
if(m.type==='pickup'&&standingY<2.35){
 let best=-1,bestDist=2.25
 const wantedId=Number.isInteger(m.pickupId)?m.pickupId:0
 for(let i=0;i<pickups.length;i++){
  const item=pickups[i]
  if(item.respawnAt>now)continue
  if(item.ownerId===a.id&&item.lockUntil>now)continue
  const canTake=item.w===6?!a.scope:item.w===5?!a.boots:item.w===4?(!a.owned[4]||a.grenades<mags[4]):!a.owned[item.w]
  if(!canTake)continue
  const d=Math.hypot(a.x-item.x,a.z-item.z)
  if(wantedId&&item.id===wantedId&&d<2.35){best=i;break}
  if(!wantedId&&d<bestDist){bestDist=d;best=i}
 }
 if(best>=0){
  const item=pickups[best]
  if(item.w===6){
   a.scope=true
  }else if(item.w===5){
   a.boots=true
  }else{
   a.owned[item.w]=true
   if(item.w===4)a.grenades=Math.min(mags[4],a.grenades+1)
   if(a.w<0||a.w>=2&&item.w<2)a.w=item.w
  }
  a.pickupEnd=Math.max(a.pickupEnd,now+pickupDuration*1000)
  send(ws,{type:'pickup',w:item.w,ammo:item.ammo})
  if(item.dropped)pickups.splice(best,1)
  else item.respawnAt=now+20000
 }
}
const remaining=Number.isFinite(m.reload)&&!a.climbing&&a.w>=0?Math.max(0,Math.min(refill[a.w]||0,m.reload)):0
const swapRemaining=Number.isFinite(m.sw)&&!a.climbing?Math.max(0,Math.min(.42,m.sw)):0
const pkRemaining=Number.isFinite(m.pk)&&!a.climbing?Math.max(0,Math.min(pickupDuration,m.pk)):0
a.reloadEnd=now+remaining*1000
a.swapEnd=now+swapRemaining*1000
if(pkRemaining>0)a.pickupEnd=Math.max(a.pickupEnd,now+pkRemaining*1000)
if(!remaining&&!swapRemaining&&!a.climbing&&m.type==='swing'&&(a.w<0||a.w===3)){
 const act=a.w<0?([6,7,8].includes(m.action)?m.action:7):([1,2,3,4].includes(m.action)?m.action:1)
 a.action=act;a.actionStart=now
 all({type:'swing',id:a.id,action:act})
}
if(!remaining&&!swapRemaining&&!a.climbing&&m.type==='fire')shoot(a,m,now)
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
 all({type:'burst',pos:f.pos.toArray(),id:f.id,suit:f.owner.load[0]||0})
 applyDamage(f.owner,damage,now,f.pos)
}
if(reset&&now>=reset){
reset=0;winner=''
loadMap(mapId)
for(let a of players.values()){a.kills=a.deaths=0;spawn(a)}
}
for(let a of players.values())if(a.dead&&now>=a.dead&&!reset)spawn(a)
snapshot()
},33)
interval.unref?.();return ()=>clearInterval(interval)

}