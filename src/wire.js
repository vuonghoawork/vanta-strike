// Ordered fields belong to protocol 2. Each pose is independently decodable.
const pose='life x y z yaw pitch w crouch prone slide phase stride air sprint climbing climbU climbLip climbN ads sw pk reload airDash doubleJump moveFwd moveSide action'.split(' ')
const player=[...pose,...'id name load primary owned hp kills deaths dead shield boots scope grenades actionAge blast'.split(' ')]
const pack=(keys,a)=>keys.map(k=>a[k]??null)
function unpack(keys,row){
 if(!Array.isArray(row)||row.length!==keys.length)return null
 const result={}
 for(let i=0;i<keys.length;i++)result[keys[i]]=row[i]
 return result
}
export function encodeMove(m){return [2,m.inputSeq,pack(pose,m)]}
export function decodeMove(m){
 if(!Array.isArray(m))return m
 const a=m[0]===2&&unpack(pose,m[2])
 return a?{...a,type:'move',inputSeq:m[1]}:null
}
export function encodeState(frame){
 return {...frame,wire:2,list:frame.list.map(a=>pack(player,a))}
}
export function decodeState(m){
 if(!m||m.type!=='state'||m.wire!==2)return m
 if(!Array.isArray(m.list)||m.list.length>8||!Number.isSafeInteger(m.seq)||!Number.isFinite(m.at))return null
 const list=m.list.map(row=>unpack(player,row))
 if(list.some(a=>!a||![a.id,a.x,a.y,a.z,a.yaw,a.pitch].every(Number.isFinite)))return null
 return {...m,list}
}

// Estimate transit variation independently of wall-clock differences.
export function playout(){
 let offset,jitter=0,cursor=-Infinity
 return {
  push(at,rx){
   const transit=rx-at
   if(offset===undefined)offset=transit
   const delta=transit-offset
   jitter+=(Math.min(120,Math.abs(delta))-jitter)*.12
   offset+=delta*(delta<0?.3:.025)
  },
  time(now,latest,internet){
   const delay=(internet?68:40)+Math.min(internet?105:55,jitter*1.8)
   cursor=Math.min(latest,Math.max(cursor,now-offset-delay))
   return cursor
  }
 }
}
