const {WebSocketServer}=require('ws'),http=require('http'),os=require('os'),fs=require('fs'),{Vector3:V,Ray,Box3,Sphere}=require('three')
const htmlPath=__dirname+'/index.html'
const html=fs.readFileSync(htmlPath)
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
const reqPath=(req.url||'/').split('?')[0]
if(reqPath==='/invite'&&req.socket.remoteAddress==='127.0.0.1'){
res.setHeader('Content-Type','application/json');return res.end(JSON.stringify(invitations()))
}
if(reqPath==='/Models/male/pack.js'){
const packPath=__dirname+'/Models/male/pack.js'
if(fs.existsSync(packPath)){res.setHeader('Content-Type','application/javascript; charset=utf-8');return res.end(fs.readFileSync(packPath))}
}
if(reqPath.startsWith('/Models/weapons/')&&/^[a-z0-9_]+\.glb$/i.test(reqPath.slice(16))){
const wPath=__dirname+'/Models/weapons/'+reqPath.slice(16)
if(fs.existsSync(wPath)){res.setHeader('Cache-Control','no-cache');res.setHeader('Content-Type','model/gltf-binary');return res.end(fs.readFileSync(wPath))}
}
if(reqPath==='/Models/male/idle.fbx'||reqPath==='/Models/male/tex.jpg'||reqPath==='/Models/female/idle.fbx'||reqPath==='/Models/female/tex.jpg'){
const fPath=__dirname+reqPath
if(fs.existsSync(fPath)){res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type',reqPath.endsWith('.jpg')?'image/jpeg':'application/octet-stream');return res.end(fs.readFileSync(fPath))}
}
if(reqPath==='/favicon.ico'){res.writeHead(204);return res.end()}
if(reqPath!=='/'){res.writeHead(404);return res.end()}
res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html)
})
const wss=new WebSocketServer({server,maxPayload:1024,verifyClient:({origin,req})=>origin==='http://'+req.headers.host})
require('./match.js').createMatch(wss)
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
   res.on('data',s=>{data+=s;if(data.length>4000000){resolve('busy');res.destroy()}})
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
 if(err.code==='EADDRINUSE'&&port<8195){port++;listen();return}
 console.error(err.message);process.exit(1)
})
async function launch(){
 const ports=Array.from({length:15},(_,i)=>8181+i)
 const states=await Promise.all(ports.map(probe))
 const current=states.indexOf('current')
 if(current>=0){port=ports[current];openGame();return}
 const free=states.indexOf('free')
 if(free>=0)port=ports[free]
 listen()
}
if(auto)launch();else listen()
