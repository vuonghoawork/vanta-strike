const fs=require('fs'),esbuild=require('esbuild')
let code=esbuild.buildSync({entryPoints:['game.js'],bundle:true,minify:true,write:false,format:'iife'}).outputFiles[0].text
fs.writeFileSync('../index.html',fs.readFileSync('shell.html','utf8').replace('/*GAME*/',()=>code))
esbuild.buildSync({entryPoints:['server.cjs'],platform:'node',bundle:true,minify:true,outfile:'../LAN.cjs',external:['bufferutil','utf-8-validate']})
// Pack shared Mixamo animation clips into Models/male/pack.js and extract embedded textures for Male & Female FBX
const maleDir='../Models/male',femDir='../Models/female'
const b64=p=>fs.existsSync(p)?fs.readFileSync(p).toString('base64'):''
const extractFirstJpg=(fbxPath,outPath)=>{
 if(!fs.existsSync(fbxPath))return
 const buf=fs.readFileSync(fbxPath)
 let best=null
 let pos=0
 while((pos=buf.indexOf(Buffer.from([0xff,0xd8,0xff]),pos))>=0){
  const end=buf.indexOf(Buffer.from([0xff,0xd9]),pos+2)
  if(end<0)break
  const len=end+2-pos
  if(len>50000&&(!best||len>best.length))best=buf.subarray(pos,end+2)
  pos=end+2
 }
 const pngSig=Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a])
 let pp=0
 while((pp=buf.indexOf(pngSig,pp))>=0){
  const iend=buf.indexOf(Buffer.from('IEND'),pp+8)
  if(iend<0)break
  const len=iend+8-pp
  if(len>50000&&(!best||len>best.length))best=buf.subarray(pp,iend+8)
  pp=iend+8
 }
 if(best)fs.writeFileSync(outPath,best)
}
if(fs.existsSync(maleDir+'/idle.fbx')){
 extractFirstJpg(maleDir+'/idle.fbx',maleDir+'/tex.jpg')
 extractFirstJpg(femDir+'/idle.fbx',femDir+'/tex.jpg')
 const pack={
  walking:b64(maleDir+'/walking.fbx'),
  running:b64(maleDir+'/running.fbx'),
  run:b64(maleDir+'/run.fbx'),
  jump:b64(maleDir+'/jump.fbx'),
  rifleIdle:b64(maleDir+'/rifleIdle.fbx'),
  rifleRelaxIdle:b64(maleDir+'/rifleRelaxIdle.fbx'),
  pistolIdle:b64(maleDir+'/pistolIdle.fbx'),
  pistolKneelIdle:b64(maleDir+'/pistolKneelIdle.fbx'),
  rifleWalk:b64(maleDir+'/rifleWalk.fbx'),
  rifleWalkBack:b64(maleDir+'/rifleWalkBack.fbx'),
  rifleRun:b64(maleDir+'/rifleRun.fbx'),
  pistolWalk:b64(maleDir+'/pistolWalk.fbx'),
  crouchIdle:b64(maleDir+'/crouchIdle.fbx'),
  crouchWalk:b64(maleDir+'/crouchWalk.fbx'),
  crouchWalkBack:b64(maleDir+'/crouchWalkBack.fbx'),
  walkBack:b64(maleDir+'/walkBack.fbx'),
  walkBackLeft:b64(maleDir+'/walkBackLeft.fbx'),
  walkBackRight:b64(maleDir+'/walkBackRight.fbx'),
  fireRifle:b64(maleDir+'/fireRifle.fbx'),
  firePistol:b64(maleDir+'/firePistol.fbx'),
  reload:b64(maleDir+'/reload.fbx'),
  proneReload:b64(maleDir+'/proneReload.fbx'),
  swapPistol:b64(maleDir+'/swapPistol.fbx'),
  swapOverShoulder:b64(maleDir+'/swapOverShoulder.fbx'),
  proneIdle:b64(maleDir+'/proneIdle.fbx'),
  proneForward:b64(maleDir+'/proneForward.fbx'),
  slide:b64(maleDir+'/slide.fbx'),
  crouchStrafeLeft:b64(maleDir+'/crouchStrafeLeft.fbx'),
  crouchStrafeRight:b64(maleDir+'/crouchStrafeRight.fbx'),
  swordRun:b64(maleDir+'/swordRun.fbx'),
  swordSlash1:b64(maleDir+'/swordSlash1.fbx'),
  swordSlash2:b64(maleDir+'/swordSlash2.fbx'),
  swordFinisher:b64(maleDir+'/swordFinisher.fbx'),
  punchLeft:b64(maleDir+'/punchLeft.fbx'),
  punchRight:b64(maleDir+'/punchRight.fbx'),
  standingThrow:b64(maleDir+'/standingThrow.fbx'),
  runAndThrowGrenade:b64(maleDir+'/runAndThrowGrenade.fbx'),
  pickingUp:b64(maleDir+'/pickingUp.fbx'),
  rifleKneelToProne:b64(maleDir+'/rifleKneelToProne.fbx'),
  proneRightTurn:b64(maleDir+'/proneRightTurn.fbx'),
  rifleProneToKneel:b64(maleDir+'/rifleProneToKneel.fbx'),
  proneLeftTurn:b64(maleDir+'/proneLeftTurn.fbx'),
  proneBackwardsStop:b64(maleDir+'/proneBackwardsStop.fbx'),
  proneForwardStop:b64(maleDir+'/proneForwardStop.fbx'),
  strafeRight:b64(maleDir+'/strafeRight.fbx'),
  strafeLeft:b64(maleDir+'/strafeLeft.fbx'),
  unarmedIdle:b64(maleDir+'/unarmedIdle.fbx'),
  climb:b64(maleDir+'/climb.fbx'),
  femaleIdle:b64(femDir+'/idle_clip.fbx')
 }
 fs.writeFileSync(maleDir+'/pack.js','window.__MALE_FBX__='+JSON.stringify(pack)+';')
}
