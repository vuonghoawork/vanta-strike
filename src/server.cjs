const {WebSocketServer}=require('ws'),http=require('http'),os=require('os'),fs=require('fs'),{Vector3:V,Ray,Box3,Sphere}=require('three')
const html=fs.readFileSync(__dirname+'/index.html')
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
