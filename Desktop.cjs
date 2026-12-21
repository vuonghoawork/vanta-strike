const http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const host='127.0.0.1',port=8180,url='http://'+host+':'+port+'/'
const html=path.join(__dirname,'index.html')
const marker='VantaStrike-Desktop-1'
function openPage(){
 if(!process.argv.includes('--open'))return
 const chrome=[process.env.ProgramFiles,process.env['ProgramFiles(x86)'],process.env.LOCALAPPDATA].filter(Boolean).map(dir=>path.join(dir,'Google/Chrome/Application/chrome.exe')).find(f=>fs.existsSync(f))
 const child=require('node:child_process').spawn(chrome||'explorer.exe',chrome?['--new-tab',url]:[url],{detached:true,stdio:'ignore'})
 child.on('error',()=>console.error('Open '+url));child.unref()
}
const server=http.createServer((req,res)=>{
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Vanta',marker)
 if(req.headers.host!==host+':'+port||!['GET','HEAD'].includes(req.method)){res.writeHead(403);return res.end()}
 const reqPath=(req.url||'/').split('?')[0]
 if(reqPath==='/Models/male/pack.js'){
  const pack=path.join(__dirname,'Models/male/pack.js')
  return fs.readFile(pack,(err,buf)=>{
   if(err){res.writeHead(404);return res.end()}
   res.setHeader('Content-Type','application/javascript; charset=utf-8');res.end(buf)
  })
 }
 if(reqPath.startsWith('/Models/weapons/')&&/^[a-z0-9_]+\.glb$/i.test(reqPath.slice(16))){
  const file=path.join(__dirname,'Models/weapons',reqPath.slice(16))
  return fs.readFile(file,(err,buf)=>{
   if(err){res.writeHead(404);return res.end()}
   res.setHeader('Cache-Control','no-cache')
   res.setHeader('Content-Type','model/gltf-binary');res.end(buf)
  })
 }
 if(reqPath==='/Models/male/idle.fbx'||reqPath==='/Models/male/tex.jpg'||reqPath==='/Models/female/idle.fbx'||reqPath==='/Models/female/tex.jpg'){
  const file=path.join(__dirname,reqPath.slice(1))
  return fs.readFile(file,(err,buf)=>{
   if(err){res.writeHead(404);return res.end()}
   res.setHeader('Cache-Control','no-store')
   res.setHeader('Content-Type',reqPath.endsWith('.jpg')?'image/jpeg':'application/octet-stream');res.end(buf)
  })
 }
 if(reqPath==='/favicon.ico'){res.writeHead(204);return res.end()}
 if(reqPath!=='/'){res.writeHead(404);return res.end()}
 fs.readFile(html,'utf8',(err,page)=>{
  if(err){res.writeHead(500);return res.end('index.html unavailable')}
  res.setHeader('Content-Type','text/html; charset=utf-8')
  res.end(page.replace('<title>','<meta name="vanta-local" content="1"><title>'))
 })
})
server.on('error',err=>{
 if(err.code!=='EADDRINUSE')throw err
 const req=http.get(url,{agent:false,timeout:2500},res=>{
  res.resume()
  if(res.statusCode===200&&res.headers['x-vanta']===marker)openPage()
  else console.error('Port 8180 busy')
 })
 req.on('timeout',()=>req.destroy())
 req.on('error',()=>console.error('Cannot connect to '+url))
})
server.listen(port,host,()=>{console.log('Vanta Strike  |  '+url+'  |  Ctrl+C to stop');openPage()})
