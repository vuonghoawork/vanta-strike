const assert=require('node:assert/strict')
const {WebSocket,WebSocketServer}=require('ws')
const {createMatch}=require('./match.js')
const {encodeMove,decodeState,playout}=require('./wire.js')
const {samplePose,framePair}=require('./timeline.js')
const {once}=require('node:events')
async function main(){
 const clock=playout()
 let cursor=-Infinity
 for(let i=0;i<200;i++){
  if(i%7===0)continue
  const at=i*33,rx=at+1000+[15,19,40,80,110,120,180][i%7]
  clock.push(at,rx)
  const next=clock.time(rx,at,true)
  assert(next>=cursor&&next<=at);cursor=next
 }
 const a={life:1,x:1,yaw:3.13},b={life:1,x:3,yaw:-3.13}
 assert.equal(samplePose(a,b,.5).x,2)
 assert(Math.abs(samplePose(a,b,.5).yaw)>3.13)
 const history=[{at:100,seq:1},{at:230,seq:5}]
 assert(framePair(history,[1,5,.5],510))
 assert(!framePair(history,[1,5,.5],1350))
 const server=new WebSocketServer({host:'127.0.0.1',port:0})
 const stop=createMatch(server),clients=[]
 try{
  await once(server,'listening')
  async function join(wire){
   const socket=new WebSocket('ws://127.0.0.1:'+server.address().port)
   clients.push(socket)
   await once(socket,'open')
   socket.send(JSON.stringify({type:'join',wire}))
   const [welcome]=await once(socket,'message')
   const data=JSON.parse(welcome)
   assert.equal(data.wire,wire)
   return {socket,id:data.id}
  }
  const one=await join(1),two=await join(2)
  async function state(player,ok){
   for(let i=0;i<45;i++){
    const [raw]=await once(player.socket,'message')
    const m=decodeState(JSON.parse(raw))
    if(m.type==='state'&&ok(m))return [m,raw.length]
   }
   throw Error('state timeout')
  }
  const [start,legacy]=await state(one,m=>m.list.length===2)
  const actor=start.list.find(x=>x.id===two.id)
  for(const seq of [2,1,2]){
   const pkt=encodeMove({...actor,inputSeq:seq,moveSide:seq===2?1:-1,yaw:seq===2?.5:1})
   two.socket.send(JSON.stringify(pkt))
  }
  const [end,compact]=await state(two,m=>!m.pickups&&m.list.some(p=>p.id===two.id&&p.moveSide===1))
  assert.equal(end.list.find(x=>x.id===two.id).yaw,.5)
  assert(compact<legacy)
  const [sync]=await state(two,m=>!!m.pickups)
  assert.deepEqual(sync.pickups,start.pickups)
  console.log({legacy,compact,players:end.list.length})
 }finally{for(const s of clients)s.close();stop();server.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
