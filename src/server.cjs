const {WebSocketServer}=require('ws'),http=require('http'),os=require('os'),fs=require('fs'),{Vector3:V,Ray,Box3,Sphere}=require('three')
const html=fs.readFileSync(__dirname+'/VantaStrike.html')
const qr=require('qrcode-generator')
function invitations(){
return Object.entries(os.networkInterfaces()).sort(([a],[b])=>Number(/wi-fi|wlan/i.test(b))-Number(/wi-fi|wlan/i.test(a))).flatMap(([name,items])=>items.filter(i=>i.family==='IPv4'&&!i.internal).map(i=>{
let url='http://'+i.address+':'+port+'/',q=qr(0,'M')
q.addData(url);q.make()
return {url,img:q.createDataURL(6,24)}
}))
}
const server=http.createServer((req,res)=>{
res.setHeader('Cache-Control','no-store')
if(req.url==='/invite'&&req.socket.remoteAddress==='127.0.0.1'){
res.setHeader('Content-Type','application/json');return res.end(JSON.stringify(invitations()))
}
if(req.url!=='/'){res.writeHead(404);return res.end()}
res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html)
})
const wss=new WebSocketServer({server,maxPayload:1024,verifyClient:({origin,req})=>origin==='http://'+req.headers.host})
const blocks=[[-8,-8,5,3,4],[8,8,5,3,4],[8,-8,4,2,5],[-8,8,4,2,5],[-15,0,3,3,6],[15,0,3,3,6],[0,-15,6,1.9,3],[0,15,6,1.9,3],[-5,0,2,1.45,2],[5,0,2,1.45,2]].map(([x,z,w,h,d])=>new Box3(new V(x-w/2,0,z-d/2),new V(x+w/2,h,z+d/2)))
const spawns=[[-16,-15],[16,15],[-16,15],[16,-15],[0,9],[0,-9],[-10,0],[10,0]]
const players=new Map(),ray=new Ray(),point=new V(),sphere=new Sphere()
let serial=0,reset=0,winner=''
function send(ws,data){if(ws.readyState===1&&ws.bufferedAmount<65536)ws.send(JSON.stringify(data))}
function all(data){for(const ws of players.keys())send(ws,data)}
function spawn(a){
let best=-1
for(let [x,z] of spawns){
let dist=Math.min(100,...Array.from(players.values(),b=>b===a||!b.hp?100:Math.hypot(x-b.x,z-b.z)))
if(dist>best){best=dist;a.x=x;a.z=z}
}
Object.assign(a,{hp:100,slide:0,climbing:false,y:1.65,yaw:Math.atan2(a.x,a.z),pitch:0,dead:0,shield:Date.now()+1800,next:0,life:a.life+1})
}
function snapshot(){
let now=Date.now()
all({type:'state',winner,reset:Math.max(0,reset-now),list:Array.from(players.values(),a=>({...a,dead:Math.max(0,a.dead-now),shield:a.shield>now}))})
}
function shoot(a,m,now){
if(now<a.next||players.size<2)return
a.next=now+(a.w?615:79);a.shield=0
let start=new V(a.x,a.y,a.z),damage=new Map(),aim=new V(0,0,-1)
const {Euler}=require('three')
let rotation=new Euler(a.pitch,a.yaw,0,'YXZ')
for(let j=0;j<(a.w?10:1);j++){
let radius=a.w?Math.sqrt(j/9)*(m.ads?.068:.099):m.ads?.001:.006
let d=aim.clone().set(Math.cos(j*2.4+now)*radius,Math.sin(j*2.4+now)*radius,-1).normalize().applyEuler(rotation)
ray.set(start,d)
let dist=70,target,value
for(let b of blocks)if(ray.intersectBox(b,point))dist=Math.min(dist,point.distanceTo(start))
for(let b of players.values()){
if(b===a||!b.hp||b.shield>now)continue
for(let [offset,size] of [[0,.276],[.48,.39],[.94,.34],[1.33,.29]]){
sphere.set(new V(b.x,b.y-offset*(1-.43*b.slide),b.z),size)
if(ray.intersectSphere(sphere,point)&&point.distanceTo(start)<dist){
dist=point.distanceTo(start);target=b;value=a.w?16:offset?24:44
}
}
}
if(target)damage.set(target,(damage.get(target)||0)+value)
}
all({type:'shot',id:a.id})
for(let [b,n] of damage){
b.hp=Math.max(0,b.hp-n)
if(!b.hp){b.dead=now+3000;b.deaths++;a.kills++}
all({type:'hit',from:a.id,to:b.id,kill:!b.hp,name:a.name,victim:b.name})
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
a={id,name,life:0,kills:0,deaths:0,w:m.primary===1?1:0,load:[0,1,2].map(i=>[1,2].includes(m.load?.[i])?m.load[i]:0)};spawn(a);players.set(ws,a)
send(ws,{type:'welcome',id});snapshot();return
}
if(!a.hp||reset||m.life!==a.life||![m.x,m.y,m.z,m.yaw,m.pitch].every(Number.isFinite))return
const slide=Number.isFinite(m.slide)?Math.max(0,Math.min(1,m.slide)):0
if(Math.abs(m.x)>19.55||Math.abs(m.z)>19.55||m.y+slide*.68<1.64||m.y>6.35||Math.abs(m.pitch)>1.6||Math.abs(m.yaw)>1e6)return
if(blocks.some(b=>m.y+slide*.68<1.648+b.max.y&&m.x>b.min.x-.44&&m.x<b.max.x+.44&&m.z>b.min.z-.44&&m.z<b.max.z+.44))return
if(Math.hypot(m.x-a.x,m.z-a.z)>5+Math.min(12,(now-last)*.009))return
last=now
Object.assign(a,{x:m.x,y:m.y,z:m.z,yaw:m.yaw,pitch:m.pitch,slide,climbing:m.climbing===true,w:m.w===1?1:0})
if(!a.climbing&&m.type==='fire')shoot(a,m,now)
})
ws.on('close',()=>{clearTimeout(timer);players.delete(ws);if(!players.size){winner='';reset=0}})
})
setInterval(()=>{
if(!players.size)return
let now=Date.now()
if(reset&&now>=reset){
reset=0;winner=''
for(let a of players.values()){a.kills=a.deaths=0;spawn(a)}
}
for(let a of players.values())if(a.dead&&now>=a.dead&&!reset)spawn(a)
snapshot()
},50).unref()
let port=8181
const auto=process.argv.includes('--open')
function openGame(){
 if(!auto)return
 const url='http://127.0.0.1:'+port+'/#lan'
 const chrome=[process.env.ProgramFiles,process.env['ProgramFiles(x86)'],process.env.LOCALAPPDATA].filter(Boolean).map(base=>base+'/Google/Chrome/Application/chrome.exe').find(p=>fs.existsSync(p))
 const child=require('child_process').spawn(chrome||'explorer.exe',chrome?['--new-tab',url]:[url],{detached:true,stdio:'ignore'})
 child.on('error',()=>console.log('Mo trinh duyet tai '+url))
 child.unref()
}
function probe(n){
 return new Promise(resolve=>{
  const req=http.get({host:'127.0.0.1',port:n,path:'/',agent:false,timeout:1800},res=>{
   let data=''
   res.setEncoding('utf8')
   res.on('data',s=>{data+=s;if(data.length>2000000){resolve('busy');res.destroy()}})
   res.on('end',()=>resolve(data===html.toString('utf8')?'current':data.includes('<title>VANTA STRIKE')?'old':'busy'))
   res.on('error',()=>resolve('busy'))
  })
  req.on('timeout',()=>req.destroy())
  req.on('error',e=>resolve(e.code==='ECONNREFUSED'?'free':'busy'))
 })
}
function listen(){
 server.listen(port,'0.0.0.0',()=>{
  console.log('VANTA STRIKE  |  LAN  |  Ctrl+C de dong phong\nMay chu  http://127.0.0.1:'+port+'/')
  for(let net of Object.values(os.networkInterfaces()).flat())if(net.family==='IPv4'&&!net.internal)console.log('May khac  http://'+net.address+':'+port+'/')
  openGame()
 })
}
server.on('error',async err=>{
 if(auto&&err.code==='EADDRINUSE'&&await probe(port)==='current'){openGame();return}
 console.error(err.message);process.exit(1)
})
async function launch(){
 const states=await Promise.all([8181,8182].map(probe))
 if(states.includes('current')){port=8181+states.indexOf('current');openGame();return}
 if(states[0]==='old'&&states[1]==='free')port=8182
 listen()
}
if(auto)launch();else listen()
