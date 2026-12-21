import {bodyHitParts} from './avatar.js'
import {encodeMove,decodeState,playout} from './wire.js'
import {projectileCount,isBarret,barretDamage,mags,refill,durations,pickupDuration,slotOf,heldSlot,startOwned,startWeapon,maps,reach,throwFrag,advanceFrag,blastPower,gesture} from './arsenal.js'
import {samplePose} from './timeline.js'
import {obs,rubber,metal,pearl,brass,red,teal,armor,weave,luminous,piece,plate,beam,shell,forge,makeClimbArms,sentinel,pose,battlePose,lowerBy,bootVfx} from './avatar.js'
import {createMaleFBX,createFemaleFBX,createFirstPersonFBX,initMaleFBX,initFemaleFBX} from './maleModel.js'
import {mountWeapon,getWeaponGLB,initWeaponGLBs} from './weaponModels.js'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
const $=id=>document.getElementById(id),V=(...a)=>new T.Vector3(...a),rand=Math.random,pi=Math.PI,clamp=T.MathUtils.clamp
let r
try{r=new T.WebGLRenderer({canvas:$('view'),antialias:true})}catch(e){$('tip').textContent='Cần bật tăng tốc đồ họa WebGL 2 trong trình duyệt.';throw e}
const scene=new T.Scene(),cam=new T.PerspectiveCamera(72,1,.035,300),ctx=$('hud').getContext('2d')
scene.add(cam);cam.rotation.order='YXZ'
scene.fog=new T.FogExp2(0xb2618d,.012)
const hemi=new T.HemisphereLight(0xffe7ff,0x6969c0,1.65);scene.add(hemi)
const sun=new T.DirectionalLight(0xff975e,3);sun.position.set(7,6,-9);scene.add(sun)
const rim=new T.DirectionalLight(0x76dfff,1.5);rim.position.set(-6,3,5);scene.add(rim)
function group(parent,x=0,y=0,z=0){let g=new T.Group();parent.add(g);g.position.set(x,y,z);return g}
let detail=false
const cube=new T.BoxGeometry(),mats={}
function mesh(g,geo,m,x,y,z){let o=new T.Mesh(geo,m);o.position.set(x,y,z);g.add(o);return o}
function mat(c,lit=true){return mats[c+'_'+lit]??=lit?new T.MeshStandardMaterial({color:c,roughness:detail?.39:.58,metalness:detail?.36:.21}):new T.MeshBasicMaterial({color:c})}
function box(g,c,x,y,z,w,h,d,lit=true){if(detail&&lit)return mesh(g,new RoundedBoxGeometry(w,h,d,2,Math.min(.015,Math.min(w,h,d)*.26)*(g.parent?1:1.8)),mat(c),x,y,z)
const o=mesh(g,cube,mat(c,lit),x,y,z);o.scale.set(w,h,d);return o}
function tube(g,c,x,y,z,a,b,h,n=12,lit=true){let o=mesh(g,new T.CylinderGeometry(a,b,h,n),mat(c,lit),x,y,z);o.rotation.x=pi/2;return o}
function bake(g){
const by=new Map()
for(const o of g.children){o.updateMatrix();let a=by.get(o.material)||[];a.push((detail&&o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()).applyMatrix4(o.matrix));by.set(o.material,a)}
g.clear();for(const [m,a] of by)mesh(g,mergeGeometries(a),m,0,0,0)
}
function texture(size,draw){let c=document.createElement('canvas');c.width=c.height=size;draw(c.getContext('2d'),size);let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t}
const halo=texture(128,c=>{let a=c.createRadialGradient(64,64,0,64,64,64);a.addColorStop(0,'white');a.addColorStop(.28,'#ffffff66');a.addColorStop(1,'#ffffff00');c.fillStyle=a;c.fillRect(0,0,128,128)})
const glowMats={}
function glow(g,color,x,y,z,size){let s=new T.Sprite(glowMats[color]??=new T.SpriteMaterial({map:halo,color,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));s.position.set(x,y,z);s.scale.setScalar(size);g.add(s);return s}
const skyMat=new T.ShaderMaterial({uniforms:{uDay:{value:0}},side:T.BackSide,depthWrite:false,vertexShader:`varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`
uniform float uDay;
varying vec3 v;
void main(){
vec3 d=normalize(v);
float y=max(0.,d.y);
vec3 dusk=mix(vec3(1.,.52,.31),vec3(.74,.26,.48),smoothstep(.02,.37,y));
dusk=mix(dusk,vec3(.09,.08,.27),smoothstep(.24,.84,y));
float a=distance(d,normalize(vec3(.32,.29,-1.)));
dusk+=vec3(.39,.22,.04)*exp(-6.*a);
float mask=1.-smoothstep(.157,.159,a);
float bands=smoothstep(.0,.016,fract(y*46.))*(1.-smoothstep(.43+y*1.72,.46+y*1.72,fract(y*46.)));
dusk=mix(dusk,mix(vec3(1.,.46,.21),vec3(1.,.99,.72),smoothstep(.10,.41,y)),mask*mix(bands,1.,smoothstep(.26,.30,y)));
vec3 bright=mix(vec3(.88,.95,1.),vec3(.44,.75,.98),smoothstep(.0,.36,y));
bright=mix(bright,vec3(.19,.50,.90),smoothstep(.28,.92,y));
float sunD=distance(d,normalize(vec3(.34,.52,-1.)));
bright+=vec3(.55,.52,.38)*exp(-5.5*sunD)+vec3(.36,.34,.28)*smoothstep(.16,.0,sunD);
float cloud=smoothstep(.58,.82,sin(d.x*9.+d.z*5.)*.5+cos(d.z*8.-d.x*4.)*.5);
bright=mix(bright,vec3(.98,.99,1.),cloud*.18*smoothstep(.05,.38,y)*(1.-smoothstep(.55,.85,y)));
vec3 col=mix(dusk,bright,uDay);
col+=(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5)/230.;
gl_FragColor=vec4(col,1.);}`})
const sky=mesh(scene,new T.SphereGeometry(230,48,32),skyMat,0,0,0)
const cyan=0x52fff6,orange=0xff5428,ink=0x121528,steel=0x353951,white=0xbac4da,city=group(scene),arena=group(scene)
// Lit office windows share a single atlas and draw call.
const atlas=texture(512,c=>{
c.fillStyle='#101328';c.fillRect(0,0,512,512)
for(let j=0;j<48;j++)for(let i=0;i<24;i++){
c.fillStyle=rand()<.75?'#191931':rand()<.55?'#493e5a':rand()<.6?'#866273':'#376081'
c.fillRect(i*21.33,j*10.67,16,5)
}})
atlas.anisotropy=8
const facade=new T.MeshBasicMaterial({map:atlas})
for(let i=0;i<175;i++){
let a=i*2.4,d=36+rand()*74,x=Math.sin(a)*d,z=Math.cos(a)*d,w=3+rand()*7,h=rand()**2*37+1
if(z<0&&Math.abs(x/-z-.32)<.31)h*=.25
box(city,ink,x,h/2-13,z,w,h+26,w).material=facade
box(city,steel,x,h+.7,z,w*.67,1.4,w*.67)
box(city,ink,x,h+3,z,.16,6,.16)
box(city,orange,x,h+6,z,.29,.3,.29,false)
let col=[cyan,0xff72b0,0xffbd76][i%3]
for(let j=0;j<8;j++){
let yy=h-j*2.36-.7
if(rand()<.5)box(city,col,x,yy,z-Math.sign(z)*w*.501,w*.76,.12,.04,false)
else box(city,col,x-Math.sign(x)*w*.501,yy,z,.04,.14,w*.71,false)
}
if(i%3===0)box(city,col,x+w*.48,h-4,z,w*.06,8,w*1.01,false)
}
bake(city)
const ft=texture(512,c=>{
c.fillStyle='#353954';c.fillRect(0,0,512,512)
for(let i=0;i<45000;i++){c.fillStyle=rand()<.5?'#ffffff10':'#00000018';c.fillRect(rand()*512,rand()*512,3,2)}
c.strokeStyle='#141728';c.lineWidth=6;c.strokeRect(0,0,512,512);c.lineWidth=2;c.strokeRect(10,10,492,492)
for(let x of [24,488])for(let y of [24,488]){c.fillStyle='#17182b';c.fillRect(x-4,y-4,8,8)}
c.fillStyle='#8192a6';for(let x=38;x<120;x+=12)c.fillRect(x,20,7,3)
})
ft.wrapS=ft.wrapT=T.RepeatWrapping;ft.repeat.set(12,12);ft.anisotropy=8
const floorMat=new T.MeshStandardMaterial({map:ft,metalness:.24,roughness:.53})
const floor=mesh(scene,new T.PlaneGeometry(42,42),floorMat,0,0,0);floor.rotation.x=-pi/2
const blocks=[],arenaShadows=group(scene)
const plane=new T.PlaneGeometry(1,1),shadeMat=new T.MeshBasicMaterial({map:halo,color:0x030419,transparent:true,opacity:.94,depthWrite:false})
function shadow(parent,x,z,w){let s=mesh(parent,plane,shadeMat,x,.014,z);s.scale.setScalar(w);s.rotation.x=-pi/2;return s}
const barrierTex=texture(256,(c,n)=>{
 c.clearRect(0,0,n,n)
 const g=c.createLinearGradient(0,0,0,n)
 g.addColorStop(0,'rgba(90,250,255,.32)');g.addColorStop(.12,'rgba(55,220,245,.10)');g.addColorStop(.5,'rgba(40,185,235,.06)');g.addColorStop(.88,'rgba(55,220,245,.12)');g.addColorStop(1,'rgba(255,155,75,.34)')
 c.fillStyle=g;c.fillRect(0,0,n,n)
 c.strokeStyle='rgba(120,255,248,.22)';c.lineWidth=2
 for(let y=16;y<n;y+=32){c.beginPath();c.moveTo(0,y);c.lineTo(n,y);c.stroke()}
 for(let x=0;x<n;x+=64){c.beginPath();c.moveTo(x,0);c.lineTo(x,n);c.stroke()}
 c.strokeStyle='rgba(140,255,250,.55)';c.lineWidth=4
 c.beginPath();c.moveTo(0,3);c.lineTo(n,3);c.moveTo(0,n-3);c.lineTo(n,n-3);c.stroke()
})
barrierTex.wrapS=barrierTex.wrapT=T.RepeatWrapping;barrierTex.repeat.set(14,1)
const barrierMat=new T.MeshBasicMaterial({map:barrierTex,transparent:true,depthWrite:false,side:T.DoubleSide})
for(let i=0;i<4;i++){
let wall=group(scene);wall.rotation.y=i*pi/2
box(wall,ink,0,.4,-20.7,42,.8,.6)
// Sci-fi tech perimeter upper & mid rails
box(wall,steel,0,3.58,-20.7,42,.18,.34)
box(wall,cyan,0,3.47,-20.52,41.6,.045,.05,false)
box(wall,ink,0,2.04,-20.7,42,.10,.26)
for(let x=-20;x<=20;x+=4){
box(wall,steel,x,1.82,-20.7,.36,3.55,.46)
box(wall,cyan,x,2.75,-20.46,.07,1.4,.05,false)
box(wall,cyan,x,3.58,-20.7,.38,.09,.48,false)
box(wall,orange,x,.6,-20.38,2.7,.07,.04,false)
box(wall,white,x,.01,-19.5,3,.012,.09)
}
for(let x of [-14,14]){
box(wall,ink,x,4,-20.8,1.4,8,1.5)
box(wall,steel,x,6,-20.8,1.75,3.4,1.72)
box(wall,cyan,x,6,-19.91,.3,2.9,.09,false)
for(let j=0;j<5;j++)box(wall,orange,x,3-j*.24,-20.035,.98,.12,.03,false)
}
for(let x of [-4,4])box(wall,0xff9752,x,.008,-10,.08,.01,12)
for(let j=-3;j<=3;j++) box(wall,white,j*.43,.01,-4,.21,.01,.75).rotation.y=.47
bake(wall);for(let m of wall.children)m.castShadow=m.receiveShadow=true
// Translucent holographic energy shield glass panel spanning the outer perimeter
mesh(wall,new T.PlaneGeometry(41.6,2.72),barrierMat,0,2.16,-20.44)
}
let currentMap=0
function buildArena(mapId){
 currentMap=maps[mapId]?mapId:0
 const def=maps[currentMap]
 blocks.length=0;arena.clear();arenaShadows.clear()
 const prevDetail=detail;detail=false
 for(let [x,z,w,h,d] of def.blocks){
  blocks.push(new T.Box3(V(x-w/2,0,z-d/2),V(x+w/2,h,z+d/2)))
  shadow(arenaShadows,x,z,w+d+3)
  box(arena,def.day?0x50607a:steel,x,h/2,z,w,h,d)
  box(arena,ink,x,h+.004,z,w-.31,.01,d-.31)
  for(let j=-d/2+.31;j<d/2-.22;j+=.165)box(arena,def.day?0x667892:steel,x,h+.013,z+j,w-.46,.019,.114)
  for(let side of [-1,1]){
   box(arena,white,x,h+.01,z+side*(d/2-.083),w-.8,.016,.023)
   box(arena,white,x+side*(w/2-.083),h+.01,z,.023,.016,d-.8)
   for(let j=-2;j<=2;j++){
    box(arena,0xffba46,x+j*.13,h-.006,z+side*(d/2-.01),.069,.044,.096,false).rotation.y=.4
    box(arena,0xffba46,x+side*(w/2-.01),h-.006,z+j*.13,.096,.044,.069,false).rotation.y=.4
   }
  }
  for(let s of [-1,1]){
   for(let t of [-1,1])box(arena,ink,x+s*(w/2-.16),h/2,z+t*(d/2-.16),.39,h+.08,.39)
   box(arena,ink,x,h*.5,z+s*d/2,w-.7,h*.7,.08)
   box(arena,ink,x+s*w/2,h*.5,z,.08,h*.7,d-.7)
   for(let j=0;j<4;j++){
    box(arena,def.day?0x667892:steel,x,h*.29+j*h*.13,z+s*(d/2+.016),w-.99,h*.08,.032)
    box(arena,def.day?0x667892:steel,x+s*(w/2+.016),h*.29+j*h*.13,z,.032,h*.08,d-.99)
   }
   box(arena,cyan,x,h-.14,z+s*(d/2+.02),w*.6,.05,.06,false)
   box(arena,def.day?0xffc65c:orange,x+s*(w/2+.02),h-.14,z,.06,.08,d*.65,false)
  }
 }
 bake(arena);detail=prevDetail
 for(let m of arena.children)m.castShadow=m.receiveShadow=true
 skyMat.uniforms.uDay.value=def.day?1:0
 scene.fog.color.setHex(def.day?0xb2daf6:0xb2618d)
 scene.fog.density=def.day?.0065:.012
 hemi.color.setHex(def.day?0xffffff:0xffe7ff)
 hemi.groundColor.setHex(def.day?0x89aec9:0x6969c0)
 hemi.intensity=def.day?2.15:1.65
 sun.color.setHex(def.day?0xfff3de:0xff975e)
 sun.intensity=def.day?3.35:3
 rim.color.setHex(def.day?0x9be5ff:0x76dfff)
 rim.intensity=def.day?1.7:1.5
 floorMat.color.setHex(def.day?0xdce7f5:0xffffff)
 shadeMat.opacity=def.day?.68:.94
 sun.shadow.needsUpdate=true
 const tag=$('mapTag')
 if(tag)tag.textContent='/// \u00A0 '+def.name.toUpperCase()+' \u00A0 • \u00A0 SINH TỒN'
}
buildArena(0)
// Cache sunlight for the fixed architecture. Hovering units have moving contact shadows.
sun.position.set(28,24,-36)
sun.castShadow=true
Object.assign(sun.shadow.camera,{left:-31,right:31,top:31,bottom:-31,near:1,far:100})
sun.shadow.camera.updateProjectionMatrix()
sun.shadow.normalBias=.025;sun.shadow.bias=-.00018
sun.shadow.mapSize.set(2048,2048)
sun.shadow.autoUpdate=false;sun.shadow.needsUpdate=true
r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap
floor.receiveShadow=true
for(let m of arena.children)m.castShadow=m.receiveShadow=true

const dust=new T.BufferGeometry();dust.setAttribute('position',new T.Float32BufferAttribute(Array.from({length:1800},()=>rand()*60-30),3));scene.add(new T.Points(dust,new T.PointsMaterial({color:0xffdc96,size:.055})))

detail=true
function drone(type){
let g=new T.Group(),heavy=type===2,c=heavy?0xff8822:type?0xa278ff:0xf54430
tube(g,ink,0,0,0,.59,.43,.84,8)
tube(g,steel,0,0,.38,.47,.55,.29,8)
tube(g,ink,0,0,.54,.36,.4,.08,32)
for(let i=0;i<16;i++){
let a=i*pi/8
box(g,i%4?steel:white,Math.cos(a)*.395,Math.sin(a)*.395,.547,.063,.108,.061).rotation.z=a
}
for(let k of [-1,1]){
tube(g,steel,k*.79,-.39,.708,.157,.157,.092,16)
tube(g,ink,k*.79,-.39,.766,.126,.126,.034,16)
tube(g,c,k*.79,-.39,.787,.081,.081,.012,16,false)
for(let j=0;j<4;j++)box(g,steel,k*(.69+j*.055),0,.16,.027,.21,.05)
}
tube(g,c,0,0,.596,.26,.31,.022,18,false)
tube(g,0xfff6cc,0,0,.604,.135,.135,.012,16,false)
for(let s of [-1,1]){
box(g,white,0,s*.436,.15,.62,.17,.68)
box(g,c,0,s*.525,.24,.19,.02,.44,false)
box(g,ink,s*.75,0,0,.72,.19,.31)
box(g,white,s*.965,.04,0,.32,.88,.73).rotation.z=-s*.33
box(g,ink,s*1.025,.05,.33,.29,.62,.15).rotation.z=-s*.33
for(let i=-1;i<=1;i++)box(g,c,s*(1.025+i*.05),.05+i*.15,.414,.18,.065,.02,false)
tube(g,ink,s*.79,-.39,.29,.145,.18,.86,8)
tube(g,c,s*.79,-.39,.73,.1,.1,.04,8,false)
box(g,steel,s*1.21,.45,-.13,.12,.63,.45).rotation.z=-s*.58
if(heavy)for(let k of [-1,1])box(g,c,s*1.26,k*.6,-.24,.22,.91,.38).rotation.z=-s*k*.94
}
bake(g);glow(g,c,0,0,.68,1.22)
return g
}
const models=[0,1,2].map(drone),hero=models[0].clone()
scene.add(hero)
const overlay=new T.Scene(),viewCam=cam.clone(),hands=group(viewCam),guns=[]
overlay.add(viewCam,sun.clone(),rim.clone(),new T.HemisphereLight(0xffeeff,0x8888df,1.95))
overlay.children[1].castShadow=false
const keyLight=new T.DirectionalLight(0xc7e7ff,1.6)
keyLight.position.set(-3,5,1);overlay.add(keyLight)
r.autoClear=false
// VANTA / original hard-surface kit. Local -Z is forward.
const suits=['Chiến binh Nam','Chiến binh Nữ','Giáp Vệ binh 07','Giáp Bóng đêm','Giáp Bão cát'],skins=[['AK-47','M4A1 Hồng','Hoàng kim'],['Barret','Tinh vân','Dung nham']]
skins.push(['Cổ điển','Hồng phấn','Sa mạc'],['Bạc hà','Huyết nguyệt','Hắc kim'],['Hải lưu','Dung nham','Sa mạc'],['Siêu thanh','Tinh vân','Hỏa ngục'])
const gearCache=new Map()
function variantGun(i,k){
 const glb=getWeaponGLB(i,k)
 if(glb)return glb
 if(!k)return prototypes[i]
 let key=i*10+k
 if(!gearCache.has(key)){
  if(i>=2){gearCache.set(key,utilityModel(i,k));return gearCache.get(key)}
  let g=gunModel(i,k)
  let orig=finishes[i].map.image
  let t=texture(768,(c,n)=>{
   c.filter=k===1?(i?'hue-rotate(252deg)':'hue-rotate(95deg)'):(i?'saturate(1.7) hue-rotate(22deg)':'sepia(1) saturate(2.5)')
   c.drawImage(orig,0,0,n,n);c.filter='none'
   c.strokeStyle=k===1?'#85faff':'#ffedaa';c.lineWidth=5
   for(let j=0;j<4;j++){c.beginPath();c.moveTo(520+j*45,750);c.lineTo(716+j*45,541);c.stroke()}
  })
  t.anisotropy=8
  let m=finishes[i].clone();m.map=t
  g.children.forEach(o=>{if(o.material===finishes[i])o.material=m})
  gearCache.set(key,g)
 }
 return gearCache.get(key)
}
function suitFrom(load){
 let b=sentinel(load[0],prototypes,load[6]||0)
 for(let i=0;i<5;i++){
  let g=b.grip.children[i]
  mountWeapon(g,variantGun(i,load[i+1]),i)
  if(i<2&&b.backRack?.children[i]){
   let s=b.backRack.children[i]
   s.clear();s.add(variantGun(i,load[i+1]).clone())
  }
 }
 if(load[0]===0||load[0]===1){
  const fbx=load[0]===0?createMaleFBX():createFemaleFBX()
  if(fbx){
   for(const node of [b.helm,b.torso,b.armL,b.armR,b.forearmL,b.forearmR,...b.legs,...b.knees]){
    if(node)for(const c of node.children)if(c.isMesh)c.visible=false
   }
   b.root.add(fbx.wrap)
   b.fbx=fbx
  }
 }
 return b
}
const gunVfx=[
 [
  {muzzle:0x38f6ff,light:0x2ee8ff,tracer:0x76fcff,tracerTip:0x1ee2ff}, // Chớp - AK-47
  {muzzle:0xff72c8,light:0xff66be,tracer:0xffb8e4,tracerTip:0xff4ca8}, // Chớp - M4A1 Hồng
  {muzzle:0xffd54f,light:0xffbe38,tracer:0xffe478,tracerTip:0xff9c24}  // Chớp - Hoàng kim
 ],
 [
  {muzzle:0xff641c,light:0xff5a18,tracer:0xffaa3b,tracerTip:0xff4410}, // Búa - Hỏa diệm
  {muzzle:0xe056ff,light:0xc448ff,tracer:0xff78c8,tracerTip:0x9e3dff}, // Búa - Tinh vân
  {muzzle:0xff4818,light:0xff6a14,tracer:0xffcc33,tracerTip:0xff3010}  // Búa - Dung nham
 ],
 [
  {muzzle:0x5ce2ff,light:0x66e8ff,tracer:0xb8f4ff,tracerTip:0x36c8ff}, // Ưng - Cổ điển
  {muzzle:0xff78c8,light:0xff6eb8,tracer:0xffb8e2,tracerTip:0xff4fa8}, // Ưng - Hồng phấn
  {muzzle:0xffd85e,light:0xffcc42,tracer:0xfff0a8,tracerTip:0xffae28}  // Ưng - Sa mạc
 ]
]
const weaponVfx=(w,skin=0)=>(gunVfx[w]||gunVfx[0])[skin]||gunVfx[0][0]
const suitVfx=[
 {muzzle:0xff7c24,light:0xff842c,tracer:0xffc468,tracerTip:0xff7a22,frag:0xff6422,blast:0xff9630,sparkA:0xff581a,sparkB:0xffd464}, // 0: Chiến binh Nam
 {muzzle:0xff6ea8,light:0xff78b2,tracer:0xffb8d4,tracerTip:0xff5e9e,frag:0xff5e98,blast:0xff88b8,sparkA:0xff4c88,sparkB:0xffd0e4}, // 1: Chiến binh Nữ
 {muzzle:0xff6e1a,light:0xff7b24,tracer:0xffb852,tracerTip:0xff6818,frag:0xff5a18,blast:0xff8c24,sparkA:0xff4e14,sparkB:0xffd058}, // 2: Giáp Vệ binh 07
 {muzzle:0x00e8ff,light:0x1ee6ff,tracer:0x5cf8ff,tracerTip:0xa44dff,frag:0xa84dff,blast:0x26ecff,sparkA:0x9b3dff,sparkB:0x3cf4ff}, // 3: Giáp Bóng đêm
 {muzzle:0x1ef06c,light:0x38ff80,tracer:0x6bff9c,tracerTip:0xffd23a,frag:0x28f274,blast:0x4dff8c,sparkA:0xffcc2e,sparkB:0x22e86a}  // 4: Giáp Bão cát
]
const vfxFor=suit=>suitVfx[suit]||suitVfx[0]
let arms=[],fpFbx=null,fpFbxSuit=-1
function rebuildFirstPersonFBX(suitId=0){
 if(fpFbx){overlay.remove(fpFbx.wrap);fpFbx=null;fpFbxSuit=-1}
 if(suitId===0||suitId===1){
  const inst=createFirstPersonFBX(suitId===1)
  if(inst){fpFbx=inst;fpFbxSuit=suitId;overlay.add(fpFbx.wrap)}
 }
}
function rebuildClimbArms(variant=0){
 for(const a of arms)scene.remove(a.glove,a.sleeve)
 arms=makeClimbArms(scene,variant)
}
function equip(){
 for(const el of [...slots,...lootSlots]){el.dataset.key="";el.slotId=null}
 for(let i=0;i<5;i++){
  guns[i].clear();let m=variantGun(i,cfg.load[i+1]).clone();m.scale.set(.78,.84,.92);guns[i].add(m)
 }
 glow(guns[4],vfxFor(cfg.load[0]).frag,0,.04,.02,.42)
 const old=hands.getObjectByName('Sleeves')
 if(old)hands.remove(old)
 let glove=gloves(cfg.load[0]);glove.name='Sleeves'
 rebuildCompactHands(cfg.load[0])
 rebuildClimbArms(cfg.load[0])
 rebuildFirstPersonFBX(cfg.load[0])
 save()
}


function enamel(i){
 const tex=texture(1024,(c,N)=>{
 let grad=c.createLinearGradient(0,0,N,N)
 grad.addColorStop(0,i?'#451427':'#063754');grad.addColorStop(.56,i?'#db3d1c':'#099896');grad.addColorStop(1,i?'#7f1521':'#121f39')
 c.fillStyle=grad;c.fillRect(0,0,N,N)
 c.lineWidth=5
 for(let y=-1;y<14;y++)for(let x=-1;x<8;x++){
 c.strokeStyle=i?'#ffad5459':'#95fff959'
 for(let j=1;j<6;j++){c.beginPath();c.arc(x*160+y%2*80,1000-y*80,j*16,pi,2*pi);c.stroke()}
 }
 c.fillStyle='#ffc067';c.beginPath();c.arc(735,286,164,0,7);c.fill()
 for(let k=0;k<5;k++){
 c.fillStyle=['#10192b','#f7da99',i?'#af201d':'#009895','#fff3cf','#111929'][k]
 c.beginPath();c.moveTo(0,760+k*46);c.bezierCurveTo(388,950+k*46,412,12+k*40,643,114+k*35)
 c.bezierCurveTo(475,95+k*44,519,1054+k*20,1024,400+k*66);c.lineTo(1024,1024);c.lineTo(0,1024);c.fill()
 }
 if(i){
 c.fillStyle=grad;c.fillRect(0,0,N,N)
 for(let j=0;j<7;j++){
 c.fillStyle=['#391427','#ff8433','#fbd580','#ff6326','#b72f17','#571326','#170f21'][j]
 let x=j*39
 c.beginPath();c.moveTo(0,1050);c.lineTo(55+x,262+x)
 c.quadraticCurveTo(317+x,565,404+x,76+x*.3)
 c.quadraticCurveTo(453+x,451,229+x,710+x*.5)
 c.quadraticCurveTo(510+x,375,703+x,288+x)
 c.quadraticCurveTo(524+x,481,588+x,605+x)
 c.lineTo(1030,106);c.lineTo(1030,1030);c.fill()
 }
 for(let k=0;k<45;k++){let x=k*317%1024,y=k*47%1024;c.fillStyle='#ffdd80';c.beginPath();c.moveTo(x,y);c.lineTo(x+18,y-49);c.lineTo(x+12,y+2);c.fill()}
 }
 c.fillStyle='#fff5d4';c.font='900 italic 182px Arial';c.fillText(i?'02':'01',34,200)
 c.font='bold 73px Arial';c.fillText(i?'EMBER  //  VS':'TIDE  //  VS',36,965)
 for(let j=0;j<95;j++){let x=(j*473)%1024,y=(j*37)%1024;c.fillStyle='#ffffff62';c.fillRect(x,y,2+j%5,3)}
 })
 tex.anisotropy=8
 return new T.MeshStandardMaterial({map:tex,roughness:.35,metalness:.23,side:T.DoubleSide})
}
const finishes=[enamel(0),enamel(1)]
function badge(g,i,x,y,z,w,h,rot=0){
 let o=mesh(g,new T.PlaneGeometry(w,h),finishes[i],x,y,z);o.rotation.y=rot;return o
}
function gunModel(i,variant=0){
 let g=new T.Group(),c=i?0xff6226:0x57fff6,paint=i?red:teal,trim=i?brass:pearl
 g.name=i?'02 Ember':'01 Tide'
 plate(g,obs,0,0,.005,.177,.174,.67,.026)
 plate(g,metal,0,.069,-.079,.18,.078,.57,.017)
 plate(g,paint,0,.014,-.365,.197,.156,.372,.029)
 for(let side of [-1,1]){
  let X=side*.095
  plate(g,trim,X,-.017,.009,.024,.134,.515,.011)
  plate(g,obs,X,-.019,.019,.028,.119,.38)
  badge(g,i,side*.110,-.018,.018,.355,.104,side*pi/2)
  plate(g,brass,X,.053,.012,.027,.008,.442)
  plate(g,paint,X,.071,.036,.021,.025,.422)
  for(let k=0;k<5;k++){
   let z=-.486+k*.052
   plate(g,obs,X,.024,z,.022,.078,.025).rotation.x=-.36
   plate(g,c,side*.107,.024,z,.003,.048,.009,.001,luminous).rotation.x=-.36
  }
  for(let z of [-.216,.234]){
   beam(g,obs,[X,0,z],[side*.112,0,z],.019,.019,armor,8)
   beam(g,brass,[X,0,z],[side*.114,0,z],.011,.011,armor,6)
  }
 }
 // Barrel, compensator, and vented shroud
 for(let x of i?[-.051,.051]:[0]){
  let a=i?.049:.059
  beam(g,metal,[x,0,-.46],[x,0,-.828],a,a)
  for(let j=0;j<4;j++)beam(g,j===2?brass:obs,[x,0,-.57-j*.036],[x,0,-.591-j*.036],a+.007)
  beam(g,obs,[x,0,-.76],[x,0,-.89],a+.012)
  beam(g,metal,[x,0,-.889],[x,0,-.899],a+.008)
  beam(g,0x060910,[x,0,-.898],[x,0,-.901],a*.78)
 }
 plate(g,obs,0,.11,-.084,.129,.038,.62)
 for(let k=0;k<14;k++)plate(g,k===4?brass:metal,0,.132,-.398+k*.035,.137,.012,.02,.004)
 // Receiver, custom lacquer back plate and luminous iron sights
 plate(g,paint,0,.035,.258,.187,.158,.168,.023)
 plate(g,trim,0,.087,.213,.185,.058,.15,.014)
 plate(g,obs,0,.083,.22,.151,.078,.128)
 for(let j=0;j<4;j++)plate(g,metal,0,.123,.16+j*.032,.127,.008,.017,.003)
 badge(g,i,0,.033,.343,.139,.117)
 for(let side of [-1,1]){
  plate(g,brass,side*.074,.03,.343,.005,.101,.005)
  plate(g,trim,side*.069,.192,.044,.024,.134,.095).rotation.z=side*.11
  plate(g,obs,side*.069,.192,.091,.023,.116,.016).rotation.z=side*.11
  for(let j=0;j<3;j++)plate(g,c,side*(.071-j*.002),.17+j*.016,.101,.011,.008,.004,.001,luminous)
  plate(g,paint,side*.083,.14,.056,.028,.05,.089)
  beam(g,brass,[side*.077,.141,.09],[side*.077,.141,.11],.009,.009,armor,8)
 }
 for(let side of [-1,1]){
 for(let j=0;j<4;j++)plate(g,obs,side*.081,.172+j*.014,.041,.009,.006,.05).rotation.x=-.23
 for(let j of [-.04,.04])beam(g,brass,[side*.092,.231,.047+j*.69],[side*.077,.231,.047+j*.69],.007,.007,armor,6)
 }
 plate(g,obs,0,.256,.049,.146,.026,.102)
 plate(g,paint,0,.263,.056,.138,.019,.099)
 plate(g,brass,0,.257,.107,.068,.006,.004)
 plate(g,obs,0,.151,-.495,.021,.103,.032)
 plate(g,c,0,.204,-.476,.009,.008,.007,.002,luminous)
 // Magazine, grip and extending stock
 if(i){
 beam(g,metal,[0,-.089,-.782],[0,-.089,-.169],.049)
 plate(g,obs,0,-.086,-.478,.211,.11,.306,.027)
 for(let j=0;j<8;j++)plate(g,j===0||j===7?brass:rubber,0,-.086,-.598+j*.035,.219,.118,.022)
 plate(g,red,0,-.081,.411,.134,.139,.233,.025)
 for(let j=0;j<4;j++){
 let z=.324+j*.053
 for(let x of [-.071,.071]){
 beam(g,obs,[x,-.107,z],[x,-.003,z],.021)
 beam(g,brass,[x,-.015,z],[x,.002,z],.022)
 }}
 for(let x of [-.064,.064]){
 beam(g,red,[x,-.111,-.163],[x,-.111,.024],.027)
 beam(g,brass,[x,-.111,.009],[x,-.111,.032],.029)
 }
 }else{
 const magStart=g.children.length
 plate(g,obs,0,-.184,-.177,.112,.241,.133,.016).rotation.x=.14
 for(let k=0;k<4;k++)plate(g,metal,0,-.224+k*.037,-.192+k*.005,.118,.012,.121)
 plate(g,paint,0,-.293,-.195,.123,.042,.139)
 const pieces=g.children.slice(magStart),mag=group(g)
 mag.name='Magazine';mag.add(...pieces);forge(mag,variant)
 }
 plate(g,obs,0,-.178,.107,.086,.199,.106,.018).rotation.x=-.24
 plate(g,metal,0,-.148,-.006,.047,.018,.148);plate(g,metal,0,-.112,-.078,.047,.082,.017)
 plate(g,brass,0,-.11,.022,.014,.065,.014).rotation.x=-.25
 for(let x of [-.052,.052])beam(g,metal,[x,-.045,.3],[x,-.045,.54],.018)
 plate(g,obs,0,-.075,.489,.124,.126,.167,.02)
 plate(g,paint,0,-.022,.492,.128,.04,.157)
 plate(g,rubber,0,-.087,.571,.132,.197,.038)
 return forge(g,variant)
}
function utilityModel(i,k=0){
 const g=new T.Group(),paint=[teal,red,0xb88b46][k],trim=[pearl,brass,obs][k],lit=[0x72fff1,0xff9354,0xffdf84][k]
 g.name=['Arc 12','Fang','Pulse'][i-2]
 if(i===2){
  plate(g,obs,0,-.038,-.114,.112,.106,.436,.018)
  plate(g,paint,0,.044,-.112,.124,.103,.448,.015)
  plate(g,metal,0,-.157,.032,.103,.255,.132,.019).rotation.x=-.21
  for(let n=0;n<8;n++)plate(g,rubber,0,-.088-n*.023,.018+n*.005,.111,.012,.135,.005)
  plate(g,trim,0,-.29,.059,.114,.034,.157,.012)
  beam(g,obs,[0,.04,-.342],[0,.04,-.38],.043)
  beam(g,brass,[0,.04,-.377],[0,.04,-.385],.033)
  beam(g,rubber,[0,.04,-.384],[0,.04,-.388],.024)
  plate(g,metal,0,-.139,-.086,.05,.016,.143)
  plate(g,metal,0,-.1,-.155,.05,.086,.019).rotation.x=-.21
  plate(g,brass,0,-.098,-.064,.025,.061,.021).rotation.x=.29
  for(const s of [-1,1]){
   for(let j=0;j<6;j++)plate(g,obs,.062*s,.042,.076-j*.019,.01,.074,.009).rotation.x=.19
   plate(g,trim,.062*s,.008,-.191,.008,.017,.239)
   plate(g,obs,s*.041,.112,.069,.033,.042,.057)
   plate(g,lit,s*.041,.118,.099,.014,.014,.004,.001,luminous)
  }
  plate(g,obs,0,.11,-.288,.025,.037,.038)
  plate(g,lit,0,.119,-.267,.012,.022,.005,.002,luminous)
 }else if(i===3){
  // Dragon Blade (Quam Rong / Kukri Beast) matching reference Image 1
  const silver=[0xdce4ee,0x585f6e,0x343844][k],steel=[0x4c5666,0x2b2e38,0x1d2028][k]
  const chrome=[0xf4f8ff,0xd94436,0xf2c45a][k],accent=[0x8c99ad,0xb52424,0xd6a13c][k]
  const eyeCol=[0xff1e2d,0xff5522,0xffe169][k]
  // Long spiral ribbed dragon hilt (+Z back to dragon guard)
  beam(g,steel,[0,0,.36],[0,0,-.15],.033,.038)
  for(let j=0;j<10;j++){
   const z=.30-j*.044
   beam(g,j%2?silver:steel,[0,0,z+.014],[0,0,z-.014],.044,.041)
   plate(g,accent,0,0,z,.092,.024,.022,.006).rotation.z=.48+(j%2?.25:-.25)
  }
  // Spiked dragon-tail pommel
  plate(g,silver,0,0,.38,.076,.084,.078,.018)
  plate(g,steel,0,.01,.43,.052,.056,.075,.012)
  for(let s of [-1,1]){
   plate(g,chrome,s*.032,-.02,.46,.018,.032,.11,.006).rotation.set(-.22,s*.18,0)
  }
  // Ornate sculpted Dragon-Head Crossguard clamping the blade base
  plate(g,silver,0,.018,-.18,.112,.146,.165,.024)
  plate(g,steel,0,.008,-.23,.098,.122,.152,.02)
  plate(g,chrome,0,.076,-.24,.072,.064,.175,.018).rotation.x=.22 // upper dragon snout/crest
  plate(g,silver,0,-.068,-.21,.076,.058,.148,.016).rotation.x=-.26 // lower jaw
  for(let s of [-1,1]){
   // Sculpted dragon cheek armor & swept-back horns/fangs
   plate(g,silver,s*.054,.032,-.19,.036,.098,.138,.012).rotation.set(.18,s*.22,s*.16)
   plate(g,chrome,s*.046,.095,-.11,.024,.052,.175,.008).rotation.set(.46,s*.28,s*.24)
   plate(g,silver,s*.052,-.078,-.10,.022,.044,.165,.008).rotation.set(-.52,s*.24,-s*.22)
   plate(g,chrome,s*.036,-.125,-.05,.016,.032,.145,.006).rotation.set(-.68,s*.18,-s*.12)
   // Glowing crimson ruby dragon eyes
   plate(g,eyeCol,s*.060,.032,-.205,.012,.024,.034,.003,luminous).rotation.set(.12,s*.18,0)
  }
  // Sweeping curved Dragon Broadsword / Kukri Blade (shape X -> -Z forward, shape Y -> +Y spine)
  const shape=new T.Shape()
  shape.moveTo(-.22,-.072)
  shape.quadraticCurveTo(-.48,-.042,-.74,-.092)
  shape.lineTo(-.82,-.135) // lethal hooked belly barb (Image 1)
  shape.quadraticCurveTo(-.96,-.085,-1.10,.048) // razor curved tip
  shape.quadraticCurveTo(-.92,.145,-.66,.132) // sweeping upper curve
  shape.lineTo(-.60,.162) // mid-spine reverse barb (Image 1)
  shape.lineTo(-.54,.108)
  shape.quadraticCurveTo(-.38,.092,-.22,.084)
  shape.closePath()
  const bladeGeo=new T.ExtrudeGeometry(shape,{depth:.020,bevelEnabled:true,bevelSegments:2,bevelSize:.008,bevelThickness:.007})
  const blade=piece(g,bladeGeo,silver,.010,0,0,armor);blade.rotation.y=-pi/2
  // Bright razor edge highlight along outer belly
  const edgeShape=new T.Shape()
  edgeShape.moveTo(-.24,-.074);edgeShape.quadraticCurveTo(-.48,-.046,-.74,-.095);edgeShape.lineTo(-.82,-.140);edgeShape.quadraticCurveTo(-.96,-.088,-1.11,.048);edgeShape.quadraticCurveTo(-.98,-.048,-.81,-.102);edgeShape.quadraticCurveTo(-.50,-.022,-.24,-.052);edgeShape.closePath()
  const edgeGeo=new T.ExtrudeGeometry(edgeShape,{depth:.010,bevelEnabled:false})
  const razor=piece(g,edgeGeo,chrome,.005,0,0,armor);razor.rotation.y=-pi/2
  // Dark recessed fuller & sculpted dragon-scale ridges along both sides of the blade
  for(let s of [-1,1]){
   plate(g,steel,s*.017,.022,-.52,.009,.052,.48,.003).rotation.x=.06
   plate(g,steel,s*.017,.015,-.76,.008,.044,.28,.003).rotation.x=-.14
   for(let j=0;j<8;j++){
    const z=-.33-j*.068,y=.018+(j>4?(j-4)*-.010:j*.006)
    plate(g,chrome,s*.021,y,z,.007,.026,.024,.002).rotation.x=.32
   }
  }
  // Jagged dorsal spine spikes
  for(let j=0;j<5;j++){
   const z=-.34-j*.115,y=.098+Math.sin(j*.65)*.024
   plate(g,chrome,0,y,z,.012,.038,.026,.003).rotation.x=.42
  }
 }else{
  shell(g,obs,0,0,0,[[-.156,.076,.076],[-.12,.116,.116],[.07,.116,.116],[.133,.081,.081]])
  for(let j=0;j<10;j++)for(let l=0;l<4;l++){
   let a=j*pi/5,r=l===3?.104:.118
   plate(g,l===2?paint:metal,Math.sin(a)*r,l*.059-.11,Math.cos(a)*r,.069,.052,.026,.008).rotation.y=a
  }
  for(let y of [-.156,.128])beam(g,brass,[0,y,0],[0,y+.017,0],.087)
  plate(g,obs,0,.166,0,.092,.081,.126)
  plate(g,trim,0,.207,.039,.075,.021,.218)
  plate(g,trim,0,.076,.149,.075,.268,.021).rotation.x=-.06
  mesh(g,new T.TorusGeometry(.058,.008,8,24),mat(brass),-.082,.166,-.072)
  plate(g,lit,0,.099,.16,.049,.021,.009,.003,luminous)
 }
 return forge(g)
}

const prototypes=[gunModel(0),gunModel(1),utilityModel(2),utilityModel(3),utilityModel(4)]
let compactHand=group(hands),leftFist=group(hands)
function fpJoint(g,col,x,y,z,rx,ry=rx,rz=rx){
 const geo=new T.SphereGeometry(1,14,10);geo.scale(rx,ry,rz)
 return piece(g,geo,col,x,y,z,weave)
}
function rebuildCompactHands(variant=0){
 hands.remove(compactHand,leftFist)
 compactHand=group(hands)
 const human=variant<2,sk=variant===1?0xf9e1d2:0xf4d5be,nail=variant===1?0xf3cfc0:0xe8bfa9
 if(human){
  const r=variant===1?.054:.064
  // Full forearm + smooth elbow + upper arm extending off-screen so wide swings NEVER show a cut-off stump!
  beam(compactHand,sk,[.52,-.92,1.18],[.21,-.42,.44],r*1.26,r*1.12,weave,16)
  fpJoint(compactHand,sk,.21,-.42,.44,r*1.14,r*1.12,r*1.14) // elbow
  beam(compactHand,sk,[.21,-.42,.44],[.052,-.174,.082],r*1.12,r*.84,weave,16)
  fpJoint(compactHand,sk,.052,-.174,.082,r*.88,r*.84,r*.92) // smooth wrist
  plate(compactHand,sk,.046,-.134,.044,r*1.22,r*1.38,r*1.58,.032,weave) // sculpted palm
  // Natural anatomical thumb wrapping over grip
  fpJoint(compactHand,sk,.014,-.112,.032,.024,.022,.028)
  beam(compactHand,sk,[.014,-.112,.032],[-.020,-.084,-.010],.017,.014,weave,12)
  fpJoint(compactHand,sk,-.020,-.084,-.010,.014,.014,.014)
  beam(compactHand,sk,[-.020,-.084,-.010],[-.036,-.088,-.046],.014,.012,weave,12)
  fpJoint(compactHand,nail,-.036,-.088,-.046,.012,.011,.013)
  // 4 sculpted 2-segment fingers with rounded knuckles & fingertips
  for(let j=0;j<4;j++){
   const y=-.096-j*.024,rF=j===3?.011:.013
   fpJoint(compactHand,sk,.046,y,-.036,rF*1.15,rF*1.05,rF*1.15)
   beam(compactHand,sk,[.046,y,-.036],[.004,y-.004,-.062],rF,rF*.92,weave,10)
   fpJoint(compactHand,sk,.004,y-.004,-.062,rF*.92,rF*.92,rF*.92)
   beam(compactHand,sk,[.004,y-.004,-.062],[-.032,y-.008,-.044],rF*.9,rF*.82,weave,10)
   fpJoint(compactHand,nail,-.032,y-.008,-.044,rF*.82,rF*.8,rF*.85)
  }
  forge(compactHand,0)
 }else{
  const v=variant-2
  beam(compactHand,rubber,[.52,-.92,1.18],[.20,-.41,.42],.104,.092,weave)
  beam(compactHand,obs,[.20,-.41,.42],[.052,-.176,.081],.092,.066,weave)
  plate(compactHand,rubber,.047,-.139,.052,.106,.126,.132,.038,weave)
  for(let j=0;j<4;j++)beam(compactHand,metal,[-.044,-.093-j*.030,-.048],[.054,-.093-j*.030,-.052],.018)
  plate(compactHand,pearl,.088,-.155,.068,.028,.066,.076)
  forge(compactHand,v)
 }
 compactHand.visible=false
 leftFist=compactHand.clone();leftFist.scale.x=-1;hands.add(leftFist);leftFist.visible=false
}
function gloves(variant=0){
 let g=group(hands)
 if(variant<2){
  const sk=variant===1?0xf9e1d2:0xf4d5be,nail=variant===1?0xf3cfc0:0xe8bfa9,r=variant===1?.052:.060
  // Left support full arm (upper arm -> elbow -> forearm -> wrist) tucked snugly under foregrip
  beam(g,sk,[-.86,-.96,.92],[-.42,-.47,.26],r*1.28,r*1.16,weave,16)
  fpJoint(g,sk,-.42,-.47,.26,r*1.16,r*1.16,r*1.16)
  beam(g,sk,[-.42,-.47,.26],[-.108,-.126,-.308],r*1.16,r*.80,weave,16)
  fpJoint(g,sk,-.108,-.126,-.308,r*.82,r*.78,r*.88) // smooth wrist
  // Sculpted palm cupping closely under the lower-left foregrip
  plate(g,sk,-.082,-.108,-.364,r*1.18,r*1.12,r*2.05,.030,weave)
  fpJoint(g,sk,-.092,-.096,-.336,.024,.022,.032) // thenar pad
  // Natural thumb pressed flat & forward along the left side of the handguard (NO sticking up!)
  beam(g,sk,[-.096,-.092,-.336],[-.086,-.082,-.398],.014,.012,weave,12)
  fpJoint(g,sk,-.086,-.082,-.398,.012,.012,.012) // thumb IP joint
  beam(g,sk,[-.086,-.082,-.398],[-.074,-.076,-.446],.012,.010,weave,12)
  fpJoint(g,nail,-.074,-.076,-.446,.010,.009,.012) // rounded thumb tip hugging rail
  // 4 smooth articulated fingers wrapping snugly underneath the foregrip
  for(let j=0;j<4;j++){
   const z=-.428+j*.032,rF=j===3?.010:.012
   fpJoint(g,sk,-.084,-.122,z,rF*1.1,rF*1.05,rF*1.1) // knuckle
   beam(g,sk,[-.084,-.122,z],[-.014,-.128,z],rF,rF*.92,weave,10) // proximal
   fpJoint(g,sk,-.014,-.128,z,rF*.92,rF*.92,rF*.92) // mid joint
   beam(g,sk,[-.014,-.128,z],[.034,-.112,z],rF*.9,rF*.82,weave,10) // curled tip
   fpJoint(g,nail,.034,-.112,z,rF*.82,rF*.82,rF*.82)
  }
  // Right trigger full arm (wrist -> forearm -> elbow -> upper arm off-screen)
  fpJoint(g,sk,.086,-.156,.116,r*.82,r*.80,r*.88)
  plate(g,sk,.052,-.154,.098,r*1.28,r*1.16,r*1.54,.032,weave)
  beam(g,sk,[.096,-.156,.124],[.265,-.40,.46],r*.82,r*1.16,weave,16)
  fpJoint(g,sk,.265,-.40,.46,r*1.16,r*1.16,r*1.16)
  beam(g,sk,[.265,-.40,.46],[.58,-.90,1.12],r*1.16,r*1.28,weave,16)
  return forge(g,0)
 }
 const v=variant-2
 beam(g,rubber,[-.47,-.49,.26],[-.139,-.14,-.348],.096,.066,weave)
 beam(g,obs,[-.26,-.27,-.129],[-.147,-.154,-.323],.090,.070)
 beam(g,brass,[-.218,-.219,-.194],[-.208,-.21,-.21],.091,.088)
 plate(g,rubber,-.112,-.116,-.356,.110,.120,.185,.046,weave)
 for(let j=0;j<4;j++){
  let z=-.447+j*.046
  beam(g,obs,[-.12,-.124,z],[.058,-.11,z],.021)
  beam(g,metal,[-.126,-.116,z],[-.148,-.072,z],.020)
 }
 beam(g,rubber,[-.151,-.072,-.308],[-.127,.011,-.42],.030,.024,weave)
 plate(g,pearl,-.158,-.074,-.345,.020,.054,.070).rotation.x=-.5
 for(let j=0;j<3;j++){
  beam(g,metal,[-.294-j*.024,-.301-j*.025,-.069+j*.042],[-.308-j*.024,-.316-j*.025,-.045+j*.042],.092,.093)
 }
 plate(g,obs,.053,-.16,.105,.120,.104,.138,.042,weave)
 beam(g,rubber,[.106,-.157,.128],[.267,-.399,.46],.068,.108,weave)
 return forge(g,v)
}
for(let model of prototypes){let g=model.clone();hands.add(g);guns.push(g)}


detail=false
const fpSlash=(()=>{
 const tex=texture(512,(c,n)=>{
  c.clearRect(0,0,n,n)
  // Blazing yellow-white-to-fiery-orange crescent slash ribbon (Image 6)
  const g=c.createLinearGradient(0,n*.15,0,n*.85)
  g.addColorStop(0,'rgba(255,255,255,0)')
  g.addColorStop(.18,'rgba(255,255,230,1)')
  g.addColorStop(.38,'rgba(255,232,52,.98)')
  g.addColorStop(.62,'rgba(255,118,16,.92)')
  g.addColorStop(.84,'rgba(235,38,0,.48)')
  g.addColorStop(1,'rgba(180,10,0,0)')
  c.fillStyle=g;c.fillRect(0,0,n,n)
  c.globalCompositeOperation='destination-in'
  const mask=c.createLinearGradient(0,0,n,0)
  mask.addColorStop(0,'rgba(0,0,0,0)')
  mask.addColorStop(.12,'rgba(0,0,0,.9)')
  mask.addColorStop(.5,'rgba(0,0,0,1)')
  mask.addColorStop(.88,'rgba(0,0,0,.9)')
  mask.addColorStop(1,'rgba(0,0,0,0)')
  c.fillStyle=mask;c.fillRect(0,0,n,n)
 })
 const geo=new T.CylinderGeometry(.92,.82,.26,36,1,true,pi*.56,pi*.88)
 const matS=new T.MeshBasicMaterial({map:tex,transparent:true,blending:T.AdditiveBlending,depthWrite:false,depthTest:false,side:T.DoubleSide})
 const m=new T.Mesh(geo,matS);m.visible=false;m.renderOrder=10;viewCam.add(m)
 m.userData.tex=tex;m.userData.segs=36
 return m
})()
function makeWorldSlash(parent){
 const geo=new T.CylinderGeometry(1.12,.96,.34,36,1,true,pi*.54,pi*.92)
 const matS=new T.MeshBasicMaterial({map:fpSlash.userData.tex,transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide})
 const m=new T.Mesh(geo,matS);m.position.set(0,.42,-.18);m.visible=false;m.userData.segs=36;parent.add(m)
 return m
}
const sweepWindow=[null,[.46,.82],[.40,.78],[.22,.64],[.35,.64]]
function updateSlashArc(m,w,act,age,isOverlay){
 if(!m)return
 if(w!==3||act<1||act>4||age<=0||age>=durations[act]){m.visible=false;return}
 const t=clamp(age/durations[act],0,1)
 // Exact active cleave window synced with each Mixamo swing's blade sweep
 const win=sweepWindow[act]
 if(t<win[0]||t>win[1]){m.visible=false;return}
 const u=(t-win[0])/(win[1]-win[0])
 // Progressive trail reveal: in CylinderGeometry(0.54π..1.46π), seg 0 = +X (RIGHT), seg max = -X (LEFT)
 const segs=m.userData.segs||36
 const head=clamp(1-(1-clamp(u*1.45,0,1))**2.4,0,1)
 const tail=clamp((u-.26)/.74,0,head)
 // Hit 1 & Hit 4 sweep TOP-RIGHT -> LOW-LEFT (seg 0 -> segs); Hit 2 & Hit 3 sweep LOW-LEFT -> HIGH-RIGHT (segs -> 0)
 const rToL=act===1||act===4
 const s0=Math.floor((rToL?tail:1-head)*segs)
 const s1=Math.ceil((rToL?head:1-tail)*segs)
 if(s1<=s0){m.visible=false;return}
 m.geometry.setDrawRange(s0*6,(s1-s0)*6)
 m.visible=true
 // Pure golden-amber slash VFX across all hits (Hit 3 & 4 wider & brighter)
 const heavyVfx=act>=3
 m.material.color.setHex(0xffffff)
 m.material.opacity=Math.min(1,Math.sin(u*pi)*1.25)*(heavyVfx?1:.9)
 // Plane tilt (+Z raises +X right side & lowers -X left side) matched to exact 3D blade sweep of each hit
 const tiltZ=act===1?.62:act===2?.36:act===3?.76:.68
 const pitchX=act===1?.16:act===2?-.10:act===3?-.22:.18
 if(isOverlay){
  m.position.set(0,act===3?.08:act===4?.02:-.02,-.72)
  m.rotation.set(pitchX,0,tiltZ)
  m.scale.set(heavyVfx?1.32:1.14,heavyVfx?1.46:1.06,1)
 }else{
  m.position.set(act===4?.04:0,act===3?.68:act===2?.36:.46,act===4?-.24:-.18)
  m.rotation.set(pitchX,act===4?.08:0,tiltZ)
  m.scale.setScalar(heavyVfx?1.18:1.02)
 }
}
const flash=glow(hands,0xffbe66,0,.01,-.94,.76)
const cfg={camera:1,map:0,load:[0,0,0,0,0,0],primary:0,level:2,sens:90,vol:40,quality:1,fps:false,records:[0,0,0,0,0,0],schema:2,practiceBest:0}
try{
let old=JSON.parse(localStorage.vanta1||'{}')
if(!old.schema&&old.records){old.level++;old.records=[0,...old.records,0,0]}
Object.assign(cfg,old)
if(!old.hybrid)cfg.camera=1
}catch{}
function save(){try{localStorage.vanta1=JSON.stringify(cfg)}catch{}}
const touch=navigator.maxTouchPoints>0&&(matchMedia('(pointer:coarse)').matches||/Android|iPhone|iPad/i.test(navigator.userAgent)||!$('view').requestPointerLock)
const pad=$('pad'),stick=$('stick'),fingers=new Map()
let axisX=0,axisZ=0,autoRun=false,freeBody=false,bodyZoom=1
const base=$('base')
let lookX=0,lookY=0
function held(act){for(let f of fingers.values())if(f.act===act)return true;return false}
function toggleAutoRun(){
 if(mode!=='play'||!hp||climb||trace||(lan&&winner))return
 autoRun=!autoRun
 if(autoRun&&stance===2)stance=0
 $('autoRun')?.classList.toggle('active',autoRun)
}
function toggleFreeBody(){
 if(mode!=='play'||!hp||trace||(lan&&winner))return
 freeBody=!freeBody
 if(!freeBody)bodyZoom=1
 $('freeBody')?.classList.toggle('active',freeBody)
 announce(freeBody?'KHÓA HƯỚNG THÂN: BẬT [Y] • CUỘN ĐỂ ZOOM':'KHÓA HƯỚNG THÂN: TẮT [Y]',1.3)
}
function centerStick(){
 axisX=axisZ=0;stick.style.transform=base.style.transform=''
}
function resetPad(){
 centerStick();autoRun=false;lookX=lookY=0;fingers.clear()
 $('ads').classList.remove('active')
 $('autoRun')?.classList.remove('active')
 for(let el of pad.querySelectorAll('.pressed'))el.classList.remove('pressed')
}
function stickMove(e,f){
 const x=e.clientX-f.x,z=e.clientY-f.y,d=Math.hypot(x,z),r=f.radius
 const speed=Math.pow(clamp((d/r-.08)/.92,0,1),1.18)/Math.max(d,.01)
 axisX=x*speed;axisZ=z*speed
 if(axisZ>.35&&autoRun){autoRun=false;$('autoRun')?.classList.remove('active')}
 stick.style.transform='translate3d('+axisX*base.offsetWidth*.31+'px,'+axisZ*base.offsetWidth*.31+'px,0)'
}
function touchLook(dt){
 const k=1-Math.exp(-dt*92)
 yaw-=lookX*k;pitch=clamp(pitch-lookY*k,-1.36,1.36)
 lookX*=1-k;lookY*=1-k
 if(Math.abs(lookX)<1e-5)lookX=0
 if(Math.abs(lookY)<1e-5)lookY=0
}
function heldRightFire(){for(let f of fingers.values())if(f.act==='fire'&&f.el.id!=='leftFire')return true;return false}
function canRotateCamera(f){
 if(f.act==='fire'&&f.el.id!=='leftFire')return true
 if(heldRightFire())return false
 if(f.act==='look')return true
 return f.act==='ads'&&!held('look')
}
if(touch){
document.body.classList.add('mobile')
$('sens').parentElement.firstChild.nodeValue='Độ nhạy cảm ứng'
$('network').querySelector('p').textContent='Cùng Wi-Fi với máy chủ. Xoay ngang điện thoại, nhập tên và vào phòng. Ai hạ 10 đối thủ trước sẽ thắng.'
$('full').hidden=!document.documentElement.requestFullscreen
for(const ev of ['touchstart','touchmove'])pad.addEventListener(ev,e=>{if(mode==='play'&&!pad.classList.contains('editing'))e.preventDefault()},{passive:false})
pad.onpointerdown=e=>{
if(mode!=='play')return
e.preventDefault()
let el=e.target.closest('[data-act]')||pad,act=el.dataset.act||'look'
if(act==='pause'){end('pause');return}
if(act==='look'&&!trace&&e.clientX<W*.36&&e.clientY>H*.38&&!held('move')){el=base;act='move'}
if(held(act)&&act!=='fire')return
try{pad.setPointerCapture(e.pointerId)}catch{}
let f={el,act,x:e.clientX,y:e.clientY,canLook:act==='look'||(act==='fire'&&el.id!=='leftFire')||act==='ads'}
fingers.set(e.pointerId,f)
el.classList.add('pressed')
if(act==='move'){
 const b=base.getBoundingClientRect()
 f.radius=b.width*.31
 if(e.target!==base||Math.hypot(f.x-b.left-b.width/2,f.y-b.top-b.height/2)<b.width*.32){
  base.style.transform='translate3d('+(f.x-b.left-b.width/2)+'px,'+(f.y-b.top-b.height/2)+'px,0)'
 }else{f.x=b.left+b.width/2;f.y=b.top+b.height/2}
 stickMove(e,f)
}
if(act==='fire'&&(weapon<0||weapon>=3))queueStrike();else if(act==='fire'){shoot=true;tap=cool<=.065&&reload<=0&&sw<=0}
if(act==='ads'&&weapon===4)change(lastGun);else if(act==='ads'&&(weapon===3||weapon<0))queueStrike(true);else if(act==='ads'&&weapon>=0){aim=!aim;el.classList.toggle('active',aim)}
if(act==='reload')loadGun()
if(act==='swap')cycle()
if(act==='drop')dropWeapon()
if(act==='jump')requestJump()
if(act==='dash')requestSlide()
if(act==='autorun')toggleAutoRun()
if(act==='freebody')toggleFreeBody()
if(act==='crouch'||act==='prone')setStance(act==='crouch'?1:2)
if(act==='rank')keys.Tab=true
if(act==='Q'||act==='E')onkeydown({code:'Key'+act})
}
addEventListener('pointermove',e=>{
let f=fingers.get(e.pointerId)
if(!f||mode!=='play')return
const samples=e.getCoalescedEvents?.()
const list=samples&&samples.length?samples:[e]
if(f.act==='move')stickMove(list.at(-1),f)
if(f.canLook){
 const active=canRotateCamera(f)
 const k=cfg.sens/90*3.25/Math.max(W,H)*aimSpeed()
 for(const ev of list){
  const dx=ev.clientX-f.x,dy=ev.clientY-f.y
  f.x=ev.clientX;f.y=ev.clientY
  if(active){lookX+=dx*k;lookY+=dy*k*.89;sway=clamp(sway-dx*.00024,-.028,.028)}
 }
}
})
const endTouchPointer=e=>{
let f=fingers.get(e.pointerId);if(!f)return
fingers.delete(e.pointerId)
if(!Array.from(fingers.values()).some(o=>o.el===f.el))f.el.classList.remove('pressed')
if(f.act==='move')centerStick()
if(f.act==='fire')shoot=held('fire')
if(f.act==='rank')keys.Tab=false
}
addEventListener('pointerup',endTouchPointer)
addEventListener('pointercancel',endTouchPointer)
addEventListener('blur',()=>{if(mode==='play'){resetPad();shoot=aim=tap=keys.Tab=false}})
}

// Store centers as viewport fractions so the layout survives fullscreen changes.
const glyphs={
 fire:'M6 5L16 9 27 20 21 26 10 15ZM22 28L29 21 32 24 25 31ZM32 18L35 6 37 19 44 14 38 26 45 32 34 32 32 41 23 36 13 41 14 34 5 33 16 28 24 34 35 24Z',
 ads:'M22 1h4v17h-4zM22 30h4v17h-4zM1 22h17v4H1zM30 22h17v4H30zM21 24a3 3 0 1 0 6 0 3 3 0 1 0-6 0 M6 24a18 18 0 1 0 36 0 18 18 0 1 0-36 0 M9 24a15 15 0 1 1 30 0 15 15 0 1 1-30 0',
 crouch:'M25 8a5 5 0 1 0 10 0 5 5 0 1 0-10 0M22 13l7 1 4 8 8 1-1 4-11-1-3-5-5 7 12 1 4 12-6 1-4-9-8 1-3 4 10 1v4H7l5-12 1-7-4 3-2-4Z',
 prone:'M29 20a5 5 0 1 0 10 0 5 5 0 1 0-10 0M3 21l15 4 8-4 6 5 11-2 2 4-13 4-14-1-15-5ZM2 35h44v2H2Z',
 jump:'M25 8a5 5 0 1 0 10 0 5 5 0 1 0-10 0M20 13l7 1 7 6 8-5 2 3-10 8-7-4-3 4 9 2 2 10-5 1-3-7-9-1-6 10-9-3 1-4 6 1 5-12 2-5-6 1-4-8 4-2 3 5Z',
 dash:'M24 8a5 5 0 1 0 10 0 5 5 0 1 0-10 0M19 13l8 2 6 7 10-2 1 4-13 4-6-6-4 7 17 6-1 5-23-6-9 6-2-4 10-9 5-9-9 3-1-4ZM3 43h41v2H3Z',
 autorun:'M25 6a4.5 4.5 0 1 0 9 0 4.5 4.5 0 1 0-9 0M17 15l9-2 6 5 8-3 2 4-11 4-5-4-3 6 10 5 2 11-5 1-2-8-9-4-6 11-5-2 7-13 2-7-6 2-2-4Z',
 freebody:'M16 21v-5a8 8 0 1 1 16 0v5h4a2 2 0 0 1 2 2v16a3 3 0 0 1-3 3H13a3 3 0 0 1-3-3V23a2 2 0 0 1 2-2Zm4 0h8v-5a4 4 0 1 0-8 0Zm4 7a3.5 3.5 0 0 0-2 6.4V38h4v-3.6A3.5 3.5 0 0 0 24 28Z',
 reload:'M5 21A19 19 0 0 1 39 12L44 8V23H29L35 17A13 13 0 0 0 11 21ZM43 27A19 19 0 0 1 9 36L4 40V25H19L13 31A13 13 0 0 0 37 27Z',
 swap:'M4 13h26V5l14 11-14 11v-8H4ZM44 29H18v-8L4 32l14 11v-8h26Z',
 drop:'M21 6h6v18h8L24 36 13 24h8ZM8 38h32v4H8Z',
 pause:'M12 9H20V39H12ZM28 9H36V39H28Z',rank:'M6 21h9v19H6ZM20 8h9v32h-9ZM34 15h9v25h-9Z',
 blade:'M7 37l9-9 5 5-9 9zM10 25l4-4 13 13-4 4zM18 22L36 5l8-2-3 10-16 16z',
 fist:'M11 22c0-4 2-6 5-6v-3a3 3 0 0 1 6 0v-1a3 3 0 0 1 6 0v1a3 3 0 0 1 6 0v2a3 3 0 0 1 5 2v9c0 8-6 14-14 14h-4c-6 0-10-4-10-10Zm7-4v7h3v-7Zm6-1v8h3v-8Zm6 1v7h3v-7Z',
 heavy:'M3 33l13-12 4 4L7 37ZM12 17l5-4 15 15-4 5ZM22 16l20-12-11 20ZM31 2l-7 9-6-7ZM37 18l10-5-3 11Z',
 frag:'M16 11h15v6H16ZM14 19h19l5 9-3 12-9 5-12-4-5-11ZM21 5h17v4H21ZM35 6l9 17-4 2-8-17Z'
}
function glyph(el,name,label){
 if(el.dataset.icon===name)return
 el.dataset.icon=name;el.setAttribute('aria-label',label);el.title=label
 el.innerHTML='<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="'+glyphs[name]+'"/></svg>'
}
for(const el of pad.querySelectorAll('button[data-act]')){
 const key=el.dataset.act
 if(glyphs[key])glyph(el,key,el.getAttribute('aria-label')||el.textContent)
}
const barretIcon='M1 14h9v2h27v-3h8v-3h-5V4h8v2h12V4h6v6h-5v3h14l4 3h17v12h-5l-14-6h-9l-5 10h-6l3-10h-6v8H43v-9h-6l-6 12h-3l4-13H10v2H1ZM49 10v3h8v-3Z'
const weaponIcon=id=>isBarret(id,cfg.load)?barretIcon:silhouettes[id]
const weaponName=id=>isBarret(id,cfg.load)?'BARRET':names26[id]
const weaponType=id=>isBarret(id,cfg.load)?'SNIPER':types26[id]
const silhouettes=[
 'M2 14h16V9h4v4h16V9h25v3h6V7h19v3h-6v4h13v17h-6l-9-8H69l-3 10h-7l1-10h-7l-3 11-11-4 4-10H20v-3H2Z',
 'M2 13h47V9h20v5h8l19-4v19l-21-9h-9l-6 11h-7l4-11h-8v-2H2ZM14 20h28v5H14Z',
 'M19 7h49v3h6v8H59l5 16H49l-4-14h-9v-4H19ZM37 20h4v4h6v3H37Z',
 'M2 15C16 7 34 6 48 11l6-5 4 7c6 0 11-3 15-6l3 6 19-1v7l-19-1-4 6c-4-3-9-5-14-4-11 7-26 9-40 3l-6 5C7 23 3 19 2 15Z',
 'M39 10h19l4 8-2 11-8 6H42l-7-9 1-10ZM41 5h11v5H41ZM46 2h14l8 14-4 1-6-12H46Z',
 'M26 5h22l5 14 25 4c5 1 8 4 8 8v3H20v-7l4-18Zm-18 11 13 3-9 4 10 3-14 4 4-6-6-2 6-3Z',
 'M10 13h16l6-4h28l8 3h18v14H68l-8 3H32l-6-4H10Zm32-9h12v5H42ZM28 29h36v5H28Z'
]
const fistSilhouette='M33 17c0-4 2-6 5-6V8a3 3 0 0 1 6 0V7a3 3 0 0 1 6 0v1a3 3 0 0 1 6 0v2a3 3 0 0 1 5 2v9c0 8-6 13-14 13h-4c-6 0-10-4-10-10Z'
const rack=$('rack'),slots=[],fragBtn=$('fragBtn')
fragBtn.querySelector('path').setAttribute('d',silhouettes[4])
const actFrag=()=>{if(mode==='play')change(4)}
if(touch)fragBtn.onpointerdown=e=>{e.preventDefault();e.stopPropagation();actFrag()}
else fragBtn.onclick=actFrag
for(let i=0;i<4;i++){
 const btn=document.createElement('button')
 btn.innerHTML=(i?'<em></em><b></b>':'<em></em><div class="count"><strong></strong><small></small></div><i></i>')+'<svg viewBox="0 0 98 38"><path/></svg>'
 const actSlot=()=>{if(mode==='play'){if(!i){if(btn.slotId>=0&&btn.slotId<3)loadGun()}else if(btn.slotId===-1||owned[btn.slotId])change(btn.slotId)}}
 if(touch)btn.onpointerdown=e=>{e.preventDefault();e.stopPropagation();actSlot()}
 else btn.onclick=actSlot
 rack.append(btn);slots.push(btn)
}
function drawRack(weapon,ammo){
 const active=weapon===-1?-1:(weapon>=0&&owned[weapon]?weapon:-1)
 const meleeId=owned[3]?3:-1
 const sub=[0,1,2,meleeId].filter(id=>id!==active).slice(0,3)
 const order=[active,...sub]
 slots.forEach((el,i)=>{
  el.hidden=false
  const id=order[i]
  if(i===0){
   if(id<0){
    el.slotId=-1;el.querySelector('path').setAttribute('d',fistSilhouette)
    if(el.dataset.key!=='top_fist_'+touch){
     el.dataset.key='top_fist_'+touch;el.classList.remove('empty')
     el.querySelector('em').textContent=touch?'':'[4] ĐẤM'
     el.querySelector('strong').innerHTML='∞'
     el.querySelector('small').textContent='NẮM ĐẤM'
    }
    el.querySelector('i').style.transform='scaleX(1)'
    return
   }
   const count=id===3?'∞':ammo[id]
   if(el.slotId!==id){
    el.slotId=id;el.querySelector('path').setAttribute('d',weaponIcon(id))
    el.title=(id+1)+' • '+weaponType(id);el.setAttribute('aria-label',el.title)
   }
   const key='top_'+id+'_'+count+'_'+(reload>0)+'_'+touch
   if(el.dataset.key!==key){
    el.dataset.key=key
    el.classList.toggle('empty',id===4&&!count)
    el.querySelector('em').textContent=touch?'':('['+(id+1)+']  [G] VỨT')
    el.querySelector('strong').innerHTML=count+(id===3?'':'<span> / '+capacity[id]+'</span>')
    el.querySelector('small').textContent=reload>0?'ĐANG NẠP':weaponName(id)
   }
   el.querySelector('i').style.transform='scaleX('+(reload>0?1-reload/refill[id]:id===3?1:ammo[id]/capacity[id])+')'
   return
  }
  const has=id===-1||owned[id],keyNum=id<0?4:id+1
  el.slotId=id
  el.classList.toggle('empty',!has)
  el.classList.remove('picked')
  const count=id<0||id===3?'∞':has?ammo[id]:''
  const key='sub_'+id+'_'+has+'_'+count+'_'+touch
  if(el.dataset.key!==key){
   el.dataset.key=key
   el.querySelector('path').setAttribute('d',id<0?fistSilhouette:has?weaponIcon(id):'')
   el.querySelector('em').textContent=touch?'':String(keyNum)
   el.querySelector('b').textContent=count
   el.title=id<0?'4 • NẮM ĐẤM':(keyNum+' • '+weaponType(id))
   el.setAttribute('aria-label',el.title)
  }
 })
 fragBtn.hidden=rack.hidden
 if(!fragBtn.hidden){
  const n=owned[4]?(ammo[4]||0):0
  fragBtn.classList.toggle('empty',!n)
  fragBtn.classList.toggle('active',active===4)
  fragBtn.querySelector('b').textContent=n
  fragBtn.querySelector('em').textContent=touch?'':'5'
 }
}

const loot=$('loot'),lootSlots=[]
for(let i=0;i<4;i++){
 const btn=document.createElement('button')
 btn.innerHTML='<em></em><b></b><svg viewBox="0 0 98 38"><path/></svg><span></span>'
 btn.onpointerdown=e=>{if(mode==='play'&&btn.pickupId){e.preventDefault();e.stopPropagation();requestPickup(btn.pickupId)}}
 loot.append(btn);lootSlots.push(btn)
}
function positionLoot(){
 if(loot.hidden||rack.hidden)return
 const b=rack.getBoundingClientRect()
 if(!b.width)return
 loot.style.left=b.left+'px'
 loot.style.top=(b.bottom+6)+'px'
 loot.style.width=b.width+'px'
 loot.style.right='auto'
}
function drawLoot(){
 const show=mode==='play'&&!climb&&hp>0&&!(lan&&winner)&&nearbyGuns.length>0
 loot.hidden=!show
 if(!show)return
 positionLoot()
 lootSlots.forEach((el,i)=>{
  const g=nearbyGuns[i]
  if(!g){el.hidden=true;el.pickupId=0;return}
  el.hidden=false;el.pickupId=g.alreadyOwned?0:g.id
  el.classList.toggle('owned',!!g.alreadyOwned)
  const isFirstTakeable=!g.alreadyOwned&&nearbyGun&&nearbyGun.id===g.id
  const key=g.id+'_'+g.w+'_'+g.ammo+'_'+i+'_'+touch+'_'+(g.alreadyOwned?1:0)+'_'+(isFirstTakeable?1:0)
  if(el.dataset.key!==key){
   el.dataset.key=key
   el.querySelector('path').setAttribute('d',weaponIcon(g.w))
   el.querySelector('span').textContent=weaponName(g.w)
   el.querySelector('em').textContent=g.alreadyOwned?'✓':(!touch&&isFirstTakeable?'F':'')
   el.querySelector('b').textContent=g.alreadyOwned?'ĐÃ CÓ':g.w===6?'2×':g.w===5?'⚡':g.w===3?'∞':g.ammo
   el.title=(g.alreadyOwned?'Đã có ':'Nhặt ')+weaponName(g.w)+' • '+weaponType(g.w)
  }
 })
}
let hudLayout={}
function getHud(key){return hudLayout[key]||null}
function applyRackLayout(){
 const item=getHud('hudRack')
 if(!item){
  rack.style.transform='';rack.style.opacity=''
  for(const prop of ['top','left','bottom','right'])rack.style.removeProperty(prop)
  positionLoot()
  return
 }
 const sc=clamp(item.size||100,60,180)/100
 rack.style.opacity=1-clamp(item.fade||0,0,90)/100
 rack.style.transform='scale('+sc+')';rack.style.transformOrigin='center'
 if(item.x!=null&&item.y!=null&&rack.offsetWidth){
  const rx=rack.offsetWidth*sc/2+4,ry=rack.offsetHeight*sc/2+4
  const cx=clamp(item.x*innerWidth,rx,innerWidth-rx)
  const cy=clamp(item.y*innerHeight,ry,innerHeight-ry)
  rack.style.left=cx-rack.offsetWidth/2+'px';rack.style.top=cy-rack.offsetHeight/2+'px'
  rack.style.right=rack.style.bottom='auto'
 }
 positionLoot()
}
function installLayoutEditor(){
 const list=$('controlList'),bar=$('layoutBar'),size=$('btnSize'),fade=$('btnFade')
 const names={hudRack:'Bảng vũ khí',hudMap:'Bản đồ nhỏ',hudVitals:'Thanh máu',hudKills:'Số mạng hạ',move:'Di chuyển',leftFire:'Bắn trái',fire:'Bắn phải',ads:'Ngắm',reload:'Nạp đạn',swap:'Đổi súng',drop:'Vứt súng',jump:'Nhảy',dash:'Trượt',autorun:'Tự chạy',freebody:'Khóa hướng thân',crouch:'Ngồi',prone:'Nằm',rank:'Điểm',pause:'Tạm dừng',Q:'Tốc độ',E:'Hồi máu'}
 const controls=new Map(),slot='vanta.pad.v1'
 let saved={},draft=null,selected,drag,restore
 for(const el of pad.querySelectorAll('[data-act]')){
  const key=el.id==='leftFire'?'leftFire':el.dataset.act
  const isHud=el.classList.contains('hudBox')
  if(!touch&&!isHud)continue
  if(touch&&isHud&&key!=='hudRack')continue
  controls.set(key,el);list.add(new Option(names[key]||key,key))
 }
 try{saved=JSON.parse(localStorage.getItem(slot))||{}}catch{}
 hudLayout=saved
 function paint(){
  hudLayout=draft||saved
  applyRackLayout()
  if(pad.hidden)return
  for(const [key,el] of controls){
   const item=(draft||saved)[key]
   const style=el.style
   style.setProperty('--size',clamp(item?.size||100,60,180)/100)
   style.setProperty('--alpha',1-clamp(item?.fade||0,0,90)/100)
   for(const prop of ['top','left','bottom','right'])style.removeProperty(prop)
   if(!item||!el.offsetWidth)continue
   const rect=el.getBoundingClientRect(),x=rect.width/2+4,y=rect.height/2+4
   const cx=clamp((item.x??((rect.left+rect.width/2)/innerWidth))*innerWidth,x,innerWidth-x)
   const cy=clamp((item.y??((rect.top+rect.height/2)/innerHeight))*innerHeight,y,innerHeight-y)
   style.left=cx-el.offsetWidth/2+'px';style.top=cy-el.offsetHeight/2+'px'
   style.bottom=style.right='auto'
  }
 }
 function select(key){
  if(!controls.has(key))key=controls.keys().next().value
  selected?.classList.remove('selected')
  list.value=key;selected=controls.get(key);selected.classList.add('selected')
  const item=draft[key]||{}
  size.value=item.size||100;fade.value=item.fade||0
  $('sizeRead').textContent=size.value+'%';$('fadeRead').textContent=fade.value+'%'
 }
 function atControl(e){return e.target.closest('[data-act]')}
 pad.addEventListener('pointerdown',e=>{
  if(!draft||drag)return
  const el=atControl(e);if(!el)return
  const key=el.id==='leftFire'?'leftFire':el.dataset.act
  if(!controls.has(key))return
  e.preventDefault()
  select(key)
  const b=el.getBoundingClientRect()
  drag={id:e.pointerId,dx:b.left+b.width/2-e.clientX,dy:b.top+b.height/2-e.clientY}
  try{el.setPointerCapture(e.pointerId)}catch{}
 })
 pad.addEventListener('pointermove',e=>{
  if(!draft||drag?.id!==e.pointerId)return
  const b=selected.getBoundingClientRect(),rx=b.width/2+4,ry=b.height/2+4
  const item=draft[list.value]??={}
  item.x=clamp(e.clientX+drag.dx,rx,innerWidth-rx)/innerWidth
  item.y=clamp(e.clientY+drag.dy,ry,innerHeight-ry)/innerHeight
  selected.style.left=item.x*innerWidth-selected.offsetWidth/2+'px'
  selected.style.top=item.y*innerHeight-selected.offsetHeight/2+'px'
  selected.style.bottom=selected.style.right='auto'
  hudLayout=draft;applyRackLayout()
 })
 for(const type of ['pointerup','pointercancel','lostpointercapture'])pad.addEventListener(type,e=>{if(drag?.id===e.pointerId)drag=null})
 size.oninput=fade.oninput=()=>{
  const key=list.value
  draft[key]={...draft[key],size:+size.value,fade:+fade.value}
  select(key);paint()
 }
 list.onchange=()=>select(list.value)
 $('flipBar').onclick=()=>bar.classList.toggle('low')
 $('resetLayout').onclick=()=>{draft={};select(list.value);paint()}
 $('editLayout').onclick=()=>{
  draft=JSON.parse(JSON.stringify(saved))
  restore=[$('rank').hidden,$('choices').hidden,pad.classList.contains('tracking')]
  $('panel').hidden=true;$('roomQR').hidden=$('invite').hidden=true
  resetPad();pad.classList.remove('tracking');pad.classList.add('editing');rack.hidden=false
  const rb=rack.getBoundingClientRect(),hb=$('hudRackBox')
  if(rb.width&&hb&&!draft.hudRack){
   hb.style.left=rb.left+'px';hb.style.top=rb.top+'px';hb.style.width=rb.width+'px';hb.style.height=rb.height+'px';hb.style.right='auto'
  }
  pad.hidden=bar.hidden=false
  if(touch)$('rank').hidden=$('choices').hidden=false
  bar.classList.remove('low');select(touch?'fire':'hudRack');paint()
 }
 function close(){
  selected?.classList.remove('selected');drag=draft=null
  pad.classList.remove('editing');pad.classList.toggle('tracking',restore[2])
  $('rank').hidden=restore[0];$('choices').hidden=restore[1]
  bar.hidden=pad.hidden=rack.hidden=true;$('panel').hidden=false
  hudLayout=saved;applyRackLayout()
  updateInvite()
 }
 $('cancelLayout').onclick=close
 function saveLayout(){
  if(!draft)return
  try{localStorage.setItem(slot,JSON.stringify(draft))}
  catch{$('layoutHelp').textContent='Không lưu được. Hãy cho phép trình duyệt lưu dữ liệu.';return}
  saved=draft;close()
 }
 const saveButton=$('applyLayout')
 saveButton.onclick=saveLayout
 saveButton.addEventListener('pointerup',event=>{
  if(event.pointerType!=='touch')return
  const bounds=saveButton.getBoundingClientRect()
  if(event.clientX<bounds.left||event.clientX>bounds.right||event.clientY<bounds.top||event.clientY>bounds.bottom)return
  event.preventDefault()
  saveLayout()
 })
 addEventListener('resize',()=>requestAnimationFrame(paint))
 new MutationObserver(paint).observe(pad,{subtree:true,attributes:true,attributeFilter:['hidden']})
 new MutationObserver(applyRackLayout).observe(rack,{attributes:true,attributeFilter:['hidden']})
}
installLayoutEditor()


function engage(){
if(!touch)return $('view').requestPointerLock()
$('nickname').blur()
start()
}


cfg.hybrid=true
cfg.load=Array.from({length:7},(_,i)=>(i===0?[0,1,2,3,4]:[0,1,2]).includes(cfg.load?.[i])?cfg.load[i]:0)
cfg.primary=slotOf(cfg.primary)
equip()
initWeaponGLBs((w,k)=>{
 equip()
 if(avatar){
  if(avatar.grip?.children[w]){mountWeapon(avatar.grip.children[w],variantGun(w,cfg.load[w+1]),w)}
  if(w<2&&avatar.backRack?.children[w]){avatar.backRack.children[w].clear();avatar.backRack.children[w].add(variantGun(w,cfg.load[w+1]).clone())}
 }
 for(const b of peers.values()){
  const sk=b.load?.[w+1]||0
  if((sk===k||w===4)&&b.grip?.children[w]){mountWeapon(b.grip.children[w],variantGun(w,sk),w)}
  if(w<2&&sk===k&&b.backRack?.children[w]){b.backRack.children[w].clear();b.backRack.children[w].add(variantGun(w,sk).clone())}
 }
 for(const g of [...groundGuns.values()]){
  if(g.w===w&&((g.skin||0)===k||w===4)){
   const {id,x,z,rot,skin,ammo:ga,lockUntil}=g
   removeGroundGun(id);createGroundGun(id,w,x,z,rot,skin,ga,lockUntil)
  }
 }
 if(showing)redrawKit()
})
function refreshPeersForSuit(suitId){
 for(const [id,b] of peers){
  if((b.suit??0)!==suitId)continue
  const pos=b.body.position.clone(),rotY=b.body.rotation.y,vis=b.body.visible,load=b.load
  scene.remove(b.body,b.shade)
  const next=soldier({id,load,x:pos.x,y:pos.y,z:pos.z,yaw:rotY})
  next.body.visible=next.shade.visible=vis
  peers.set(id,next)
 }
}
initMaleFBX(()=>{
 for(const k of [...wardrobe.keys()])if(k.startsWith('0_'))wardrobe.delete(k)
 if(avatar&&cfg.load[0]===0)avatar.kit=''
 if(cfg.load[0]===0)rebuildFirstPersonFBX(0)
 refreshPeersForSuit(0)
 if(showing&&cfg.load[0]===0)redrawKit()
})
initFemaleFBX(()=>{
 for(const k of [...wardrobe.keys()])if(k.startsWith('1_'))wardrobe.delete(k)
 if(avatar&&cfg.load[0]===1)avatar.kit=''
 if(cfg.load[0]===1)rebuildFirstPersonFBX(1)
 refreshPeersForSuit(1)
 if(showing&&cfg.load[0]===1)redrawKit()
})
let W,H,U,D
function resize(){
W=innerWidth;H=innerHeight;U=Math.min(W/1120,H/680)
cam.aspect=W/H;cam.updateProjectionMatrix()
r.setPixelRatio(touch?[.85,1.15,1.5][cfg.quality]:[.78,clamp(devicePixelRatio,1,1.4),clamp(devicePixelRatio,1.35,2)][cfg.quality]);r.setSize(W,H)
D=Math.min(2,devicePixelRatio)
$('hud').width=W*D;$('hud').height=H*D
$('hud').style.width=W+'px';$('hud').style.height=H+'px'
ctx.setTransform(D,0,0,D,0,0)
}
onresize=()=>{resize();positionLoot()};resize()
addEventListener('orientationchange',()=>setTimeout(()=>{resize();positionLoot()},120))
let audio,out,noise
// Each cue shares a spatial bus. Use listener-local coordinates (forward is -Z).
const acousticRay=new T.Ray(),acousticPoint=V()
function remoteSound(source,event,level=1){
 if(!audio||audio.state!=='running'||mode!=='play')return
 const delta=source.clone().sub(p),distance=delta.length()
 const gun=['rifle','pistol','shotgun','explosion'].includes(event)
 if(distance>(gun?66:event==='step'?23:32))return
 const covered=distance>.1&&blocks.some(box=>acousticRay.set(p,delta.clone().normalize()).intersectBox(box,acousticPoint)&&acousticPoint.distanceTo(p)<distance-.05)
 const pan=audio.createPanner(),filter=audio.createBiquadFilter()
 pan.panningModel='HRTF';pan.distanceModel='inverse';pan.refDistance=gun?3.8:2.1;pan.rolloffFactor=gun?.85:1.12
 const local=delta.applyQuaternion(cam.quaternion.clone().invert())
 pan.setPosition(local.x,local.y,local.z)
 filter.type='lowpass';filter.frequency.value=covered?960:Math.max(2000,14500-distance*255)
 filter.connect(pan);pan.connect(out)
 const n=audio.currentTime
 function layer(freq,to,duration,gain,delay=0,kind='noise'){
  const start=n+delay,v=audio.createGain()
  const src=kind==='noise'?audio.createBufferSource():audio.createOscillator()
  if(kind==='noise'){
   src.buffer=noise
   const band=audio.createBiquadFilter();band.type='bandpass';band.Q.value=.86
   band.frequency.setValueAtTime(freq,start);band.frequency.exponentialRampToValueAtTime(to,start+duration)
   src.connect(band);band.connect(v)
  }else{
   src.type=kind;src.frequency.setValueAtTime(freq,start);src.frequency.exponentialRampToValueAtTime(to,start+duration)
   src.connect(v)
  }
  v.gain.setValueAtTime(.0001,start);v.gain.linearRampToValueAtTime(gain*level*(covered?.52:1),start+.004)
  v.gain.exponentialRampToValueAtTime(.0001,start+duration)
  v.connect(filter);src.start(start);src.stop(start+duration)
 }
 if(event==='explosion'){layer(110,24,.76,.95,0,'sine');layer(2300,110,.65,.98)}
 else if(event==='slash')layer(1370,140,.25,.46)
 else if(event==='pistol'){layer(3800,330,.18,.61);layer(245,81,.13,.5,0,'sine')}
 else if(gun){
  const heavy=event==='shotgun'
  layer(heavy?2300:5100,410,heavy?.33:.17,.95)
  layer(heavy?146:208,42,heavy?.38:.21,.5,0,'sine')
  layer(910,135,heavy?.49:.31,.28,.032)
  layer(3400,1700,.06,.2,.068)
 }else if(event==='rack'||event==='reload'){
  layer(2320,610,.12,.48)
  layer(480,140,.08,.15,.022,'triangle')
  layer(event==='rack'?3700:1450,870,.085,.36,event==='rack'?.064:.14)
 }else if(event==='slide'){
  layer(760,135,.71,.64);layer(2300,490,.48,.35,.06)
 }else{
  const land=event==='land'
  layer(land?151:115,45,land?.25:.13,land?.46:.27,0,'sine')
  layer(land?950:1250+rand()*500,280,land?.28:.14,land?.6:.34)
  layer(3150,840,.09,.16,.036)
 }
 // The transient graph is released when its scheduled sources finish on the audio clock.
}
function motionSound(b,a){
 const pos=b.body.position
 if(b.life===a.life){
  if(a.reload>0&&a.reload>b.remaining+.12)remoteSound(pos,'reload')
  if(a.reload>0&&a.reload<=.38&&b.remaining>.38)remoteSound(pos,'rack')
  if(a.sw>0&&a.sw>(b.swap||0)+.06)remoteSound(pos,'rack',.55)
  if(a.slide>.22&&b.slide<=.22)remoteSound(pos,'slide')
  if(!a.air&&b.air&&!a.climbing)remoteSound(pos,'land')
  if(!a.air&&a.slide<.1&&a.stride>.15&&Math.floor(a.phase/3.52)>Math.floor(b.phase/3.52)){
   remoteSound(pos,'step',1-.48*a.crouch-.7*a.prone)
  }
 }
}

function sound(f,end,d,v=.2,kind='sine'){
if(!audio)return
let n=audio.currentTime,a=audio.createGain(),o
if(kind==='noise'){o=audio.createBufferSource();o.buffer=noise;let filter=audio.createBiquadFilter();filter.frequency.value=f;o.connect(filter);filter.connect(a)}
else{o=audio.createOscillator();o.type=kind;o.frequency.setValueAtTime(f,n);o.frequency.exponentialRampToValueAtTime(end,n+d);o.connect(a)}
a.gain.setValueAtTime(v,n);a.gain.exponentialRampToValueAtTime(.0001,n+d);a.connect(out);o.start();o.stop(n+d)
}
function enableAudio(){
if(!audio){audio=new AudioContext();out=audio.createGain();out.connect(audio.destination);noise=audio.createBuffer(1,audio.sampleRate,audio.sampleRate);let a=noise.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=2*rand()-1}
audio.resume();out.gain.value=cfg.vol/100
}
let tap=false,bloom=0,recoil=0,sway=0,bob=0,critical=false,mod=0,chosen=false;let mode='menu',keys={},shoot=false,aim=false,yaw=0,pitch=0,vy=0,hp,score,kills,wave,queue,spawn,delay,weapon,ammo,cool,reload,kick,dash,boost,hurt,hit,streak,chain,ads,firePose=0,walk,notice,ttl,elapsed,beat,step,lastHit,sw,pickup=0
const p=cam.position,bots=[],shots=[],fx=[],drops=[],groundGuns=new Map(),capacity=mags,dashDir=V(),ray=new T.Ray(),point=V(),sphere=new T.Sphere()
let owned=startOwned(),groundSerial=0,nearbyGun=null,nearbyGuns=[]
const groundColors=[cyan,0xff9442,0x7ad8ff,0xff5e84,0xb6ff5e,0x55f6ff,0xff6852]
let scopePickupModel=null
function makeScopePickup(){
 if(scopePickupModel)return scopePickupModel
 const g=new T.Group()
 const tube=mesh(g,new T.CylinderGeometry(.044,.044,.32,14),mat(0x181d26),0,.085,0);tube.rotation.z=pi/2
 const bell=mesh(g,new T.CylinderGeometry(.064,.046,.11,14),mat(0x222936),-.18,.085,0);bell.rotation.z=pi/2
 const eyeP=mesh(g,new T.CylinderGeometry(.048,.054,.08,14),mat(0x202632),.17,.085,0);eyeP.rotation.z=pi/2
 const lens=mesh(g,new T.CylinderGeometry(.054,.054,.012,14),mat(0xff4230,false),-.235,.085,0);lens.rotation.z=pi/2
 const turret=mesh(g,new T.CylinderGeometry(.024,.024,.042,10),mat(0x3a4454),0,.138,0)
 box(g,0x10141c,0,.028,0,.16,.038,.062)
 box(g,0xff5a42,0,.085,.046,.12,.014,.008,false)
 return scopePickupModel=g
}
const bootsPickupCache=new Map()
function makeBootsPickup(skin=0,withFlame=false){
 const key=skin*2+(withFlame?1:0)
 if(bootsPickupCache.has(key))return bootsPickupCache.get(key)
 const pal=bootVfx[skin]||bootVfx[0]
 const g=new T.Group(),flames=[]
 for(const s of [-1,1]){
  const boot=group(g,s*.14,0,s*.03);boot.rotation.y=s*.22
  box(boot,pal.body,0,.045,0,.115,.07,.27)
  box(boot,pal.accent,0,.145,.055,.11,.15,.13)
  box(boot,0x0e1420,0,.01,0,.122,.026,.282)
  box(boot,pal.strip,0,.155,.055,.116,.024,.11,false)
  box(boot,pal.accent,0,.085,-.115,.095,.045,.055)
  const pod=group(boot,0,.085,.135)
  box(pod,pal.body,0,0,0,.10,.085,.095)
  box(pod,pal.strip,0,.025,.01,.106,.022,.06,false)
  for(const nx of [-.028,.028]){
   const nz=mesh(pod,new T.CylinderGeometry(.016,.024,.06,8),mat(pal.accent),nx,-.01,.058)
   nz.rotation.x=pi/2
   mesh(pod,new T.CylinderGeometry(.011,.011,.015,8),mat(pal.nozzle,false),nx,-.01,.086).rotation.x=pi/2
  }
  if(withFlame){
   const fl=group(pod,0,-.012,.092);fl.rotation.x=-pi/2
   const outer=new T.Mesh(new T.ConeGeometry(.044,.28,12,1,true),new T.MeshBasicMaterial({color:pal.flameOuter,transparent:true,opacity:.85,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}))
   outer.position.y=-.14;outer.rotation.x=pi
   const core=new T.Mesh(new T.ConeGeometry(.022,.19,10,1,true),new T.MeshBasicMaterial({color:pal.flameInner,transparent:true,opacity:.95,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}))
   core.position.y=-.095;core.rotation.x=pi
   fl.add(outer,core);flames.push(fl)
  }
 }
 g.userData.flames=flames
 bootsPickupCache.set(key,g)
 return g
}
function createGroundGun(id,w,x,z,rot,skin=cfg.load[w+1]||0,itemAmmo=capacity[w],lockUntil=0){
 if(w===1)skin=cfg.load[2]
 const o=new T.Group();o.position.set(x,0,z)
 const holder=group(o,0,w===6?.05:w===5?.05:w===4?.14:.085,0);holder.rotation.y=rot
 const model=w===6?makeScopePickup().clone():w===5?makeBootsPickup(skin,false).clone():variantGun(w,skin).clone()
 if(w===6){model.scale.setScalar(1.35)}
 else if(w===5){model.scale.setScalar(1.08)}
 else if(w===4){model.rotation.x=.22;model.scale.setScalar(.72)}
 else{model.rotation.z=pi/2;model.scale.set(w===3?.82:w===2?.84:.74,w===3?.86:w===2?.88:.80,w===3?.92:w===2?.94:.88)}
 holder.add(model)
 const color=w===5?(bootVfx[skin]||bootVfx[0]).strip:(groundColors[w]||cyan)
 const pool=mesh(o,plane,new T.MeshBasicMaterial({map:halo,color,transparent:true,opacity:.32,blending:T.AdditiveBlending,depthWrite:false}),0,.022,0)
 pool.rotation.x=-pi/2;pool.scale.setScalar(w<2?1.48:1.18)
 const aura=new T.Sprite(new T.SpriteMaterial({map:halo,color,transparent:true,opacity:.24,blending:T.AdditiveBlending,depthWrite:false}))
 aura.position.set(0,.22,0);aura.scale.setScalar(w<2?.84:.68);o.add(aura)
 scene.add(o)
 groundGuns.set(id,{id,w,x,z,rot,skin,ammo:itemAmmo,lockUntil,o,pool,aura})
}
function removeGroundGun(id){
 const g=groundGuns.get(id);if(!g)return
 scene.remove(g.o);groundGuns.delete(id)
}
function clearGroundGuns(){
 for(const id of [...groundGuns.keys()])removeGroundGun(id)
}
function spawnGroundGuns(){
 clearGroundGuns();groundSerial=0
 maps[currentMap].groundSpawns.forEach(([w,x,z,rot])=>createGroundGun(++groundSerial,w,x,z,rot))
}
function syncGroundGuns(list){
 for(const id of [...groundGuns.keys()])if(!list.some(v=>v[0]===id))removeGroundGun(id)
 for(const [id,w,x,z,rot,skin,itemAmmo] of list)if(!groundGuns.has(id))createGroundGun(id,w,x,z,rot,skin??cfg.load[w+1],itemAmmo??capacity[w])
}
function pickupWeapon(w,pickedAmmo=capacity[w],autoSwitch=true){
 if(w===6){
  hasScope=true;pickup=pickupDuration
  sound(520,1080,.14,.18,'triangle');sound(780,1460,.18,.12)
  announce('ỐNG NGẮM 2X   •   SÚNG TRƯỜNG & SÚNG LỤC',2.2)
  return
 }
 if(w===5){
  hasBoots=true;airJumps=1;airDashes=1;pickup=pickupDuration
  sound(520,1080,.14,.18,'triangle');sound(780,1460,.18,.12)
  announce('GIÀY PHẢN LỰC   •   NHẢY 2 LẦN & LƯỚT KHÔNG',2.2)
  return
 }
 owned[w]=true
 if(w===4)ammo[4]=Math.min(capacity[4],(ammo[4]||0)+1)
 else ammo[w]=clamp(pickedAmmo,0,capacity[w])
 pickup=pickupDuration
 sound(520,1080,.14,.18,'triangle');sound(780,1460,.18,.12)
 announce('NHẶT '+weaponName(w)+'   •   '+weaponType(w),1.5)
 if(autoSwitch&&!climb&&(weapon<0||weapon>=2&&w<2)){
  clearActions();aim=shoot=tap=false;ads=0;$('ads').classList.remove('active')
  if(weapon>=0&&weapon<3&&owned[weapon])lastGun=weapon
  weapon=w;reload=0;sw=0;kick=0
 }
}
function dropWeapon(){
 if(mode!=='play'||!hp||climb||(training&&trace)||weapon<0||!owned[weapon])return
 if(weapon===4&&!ammo[4])return
 const dw=weapon,dropAmmo=dw===4?1:ammo[dw]
 const droppedScope=dw===0&&hasScope
 if(lan){
  transmit('drop',{dropW:dw,dropAmmo})
  if(droppedScope)hasScope=false
 }else{
  let dx=p.x-Math.sin(yaw)*1.3,dz=p.z-Math.cos(yaw)*1.3
  dx=clamp(dx,-19.2,19.2);dz=clamp(dz,-19.2,19.2)
  if(blocks.some(b=>dx>b.min.x-.4&&dx<b.max.x+.4&&dz>b.min.z-.4&&dz<b.max.z+.4)){dx=p.x;dz=p.z}
  createGroundGun(++groundSerial,dw,dx,dz,yaw+pi*.5,cfg.load[dw+1]||0,dropAmmo,elapsed+.25)
  if(droppedScope){
   hasScope=false
   createGroundGun(++groundSerial,6,clamp(dx+.38,-19.2,19.2),dz,yaw,0,1,elapsed+.25)
  }
 }
 sound(340,120,.14,.18,'triangle')
 announce('ĐÃ VỨT '+weaponName(dw)+(droppedScope?' & ỐNG NGẮM 2X':''),1.1)
 if(dw===4){
  ammo[4]=Math.max(0,ammo[4]-1)
  if(!ammo[4])owned[4]=false
 }else owned[dw]=false
 if(!owned[dw]){
  clearActions();aim=shoot=tap=false;ads=0;$('ads').classList.remove('active')
  reload=0;kick=0
  const next=[0,1,2,3,4].find(i=>owned[i]&&(i!==4||ammo[4]>0))
  weapon=next??-1;sw=weapon>=0?.42:0
  if(weapon>=0&&weapon<3)lastGun=weapon
 }
}
function requestPickup(targetId=0){
 if(mode!=='play'||!hp||climb||(training&&trace))return
 const g=targetId?nearbyGuns.find(item=>item.id===targetId&&!item.alreadyOwned):nearbyGun
 if(!g||g.alreadyOwned)return
 if(lan){transmit('pickup',targetId?{pickupId:targetId}:{});return}
 pickupWeapon(g.w,g.ammo)
 removeGroundGun(g.id)
 nearbyGuns=nearbyGuns.filter(item=>item.id!==g.id)
 nearbyGun=nearbyGuns[0]||null
 drawLoot()
}
function tickGroundGuns(dt){
 const found=[]
 for(const [id,g] of [...groundGuns]){
  const pulse=.5+.5*Math.sin(elapsed*3.1+g.id*1.7)
  g.pool.material.opacity=.22+.16*pulse
  g.pool.scale.setScalar((g.w<2?1.4:1.12)+.16*pulse)
  g.aura.material.opacity=.16+.14*pulse
  g.aura.scale.setScalar((g.w<2?.76:.62)+.14*pulse)
  if(!(training&&trace)&&mode==='play'&&hp>0&&p.y<2.35&&elapsed>=(g.lockUntil||0)){
   const canTake=g.w===6?!hasScope:g.w===5?!hasBoots:(g.w===4?(!owned[4]||ammo[4]<capacity[4]):!owned[g.w])
   const d=Math.hypot(p.x-g.x,p.z-g.z)
   if(d<2.25){
    g.alreadyOwned=!canTake
    found.push({g,d,canTake})
   }
  }
 }
 found.sort((a,b)=>Number(b.canTake)-Number(a.canTake)||a.d-b.d)
 nearbyGuns=found.slice(0,4).map(x=>x.g)
 nearbyGun=found.find(x=>x.canTake)?.g||null
 drawLoot()
}
function wallDist(o,d){
ray.set(o,d);let a=70
for(let b of blocks)if(ray.intersectBox(b,point))a=Math.min(a,point.distanceTo(o))
return a
}
function legal(v,r){
return Math.abs(v.x)<20-r&&Math.abs(v.z)<20-r&&!blocks.some(b=>(v!==p||p.y<eye+b.max.y-.001)&&v.x>b.min.x-r&&v.x<b.max.x+r&&v.z>b.min.z-r&&v.z<b.max.z+r)
}
function actorBlocked(v,r,ox,oz){
 if(v===p){
  const pFoot=p.y-eye,pHead=p.y+.18
  for(const b of peers.values()){
   if(!b.body.visible)continue
   const bx=b.body.position.x,by=b.body.position.y,bz=b.body.position.z
   const bTop=by+.18,bBase=by-(eye-lowerBy(b.crouch||0,b.prone||0)-(b.slide||0)*slideDrop)
   if(pFoot>=bTop-.14||pHead<=bBase+.05)continue
   const minD=r+.40,nd=Math.hypot(v.x-bx,v.z-bz),od=Math.hypot(ox-bx,oz-bz)
   if(nd<minD&&nd<=od)return true
  }
  for(const b of bots){
   const bx=b.v.x,by=b.v.y,bz=b.v.z
   const bTop=b.isBot?by+.18*b.size:by+.65*b.size
   const bBase=b.isBot?by-1.65*b.size:by-.65*b.size
   const bRad=b.isBot?.44*b.size:.65*b.size
   if(pFoot>=bTop-.14||pHead<=bBase+.05)continue
   const minD=r+bRad,nd=Math.hypot(v.x-bx,v.z-bz),od=Math.hypot(ox-bx,oz-bz)
   if(nd<minD&&nd<=od)return true
  }
  return false
 }
 // Bot / Drone collision against player and other bots
 const pFoot=p.y-(eye-lowerBy(crouch,prone)-slidePose*slideDrop),pHead=p.y+.18
 if(v.y-1.45<pHead-.10&&v.y+.35>pFoot+.05){
  const nd=Math.hypot(v.x-p.x,v.z-p.z),od=Math.hypot(ox-p.x,oz-p.z)
  if(nd<r+.44&&nd<=od)return true
 }
 for(const o of bots){
  if(o.v===v)continue
  const oRad=o.isBot?.44*o.size:.65*o.size
  if(Math.abs(v.y-o.v.y)>1.6)continue
  const nd=Math.hypot(v.x-o.v.x,v.z-o.v.z),od=Math.hypot(ox-o.v.x,oz-o.v.z)
  if(nd<r+oRad&&nd<=od)return true
 }
 return false
}
function move(v,delta,r){
 const ox=v.x,oz=v.z
 v.x+=delta.x;if(!legal(v,r)||actorBlocked(v,r,ox,oz))v.x=ox
 const cx=v.x
 v.z+=delta.z;if(!legal(v,r)||actorBlocked(v,r,cx,oz))v.z=oz
}
const routes=[]
function buildRoutes(){
 routes.length=0
 for(let x=-18;x<=18;x+=2)for(let z=-18;z<=18;z+=2)if(legal(V(x,0,z),1))routes.push(V(x,1.6,z))
}
buildRoutes()
let pathTime=0
function paths(){
let todo=[],start=routes.reduce((a,b)=>a.distanceToSquared(p)<b.distanceToSquared(p)?a:b)
for(let a of routes){a.cost=Infinity;a.next=null;a.links??=routes.filter(b=>b!==a&&a.distanceTo(b)<2.1)}
start.cost=0;todo.push(start)
for(let a of todo)for(let b of a.links)if(b.cost===Infinity){b.cost=a.cost+1;b.next=a;todo.push(b)}
}
const maxHP=300
let enemyType='drone'
function addBot(t){
 let spots=routes.filter(v=>v.distanceTo(p)>14&&Math.max(Math.abs(v.x),Math.abs(v.z))>=16)
 const spot=spots[Math.floor(rand()*spots.length)]||V(0,1.65,-16)
 if(!training&&enemyType==='bot'){
  // Random armored Sentinel suit ONLY (2=Guard07, 3=Shadow, 4=Sandstorm — never 0/1 Male/Female)
  const suitId=2+Math.floor(rand()*3),sk=Math.floor(rand()*3),w=t===1?1:0
  const rig=suitFrom([suitId,sk,sk,sk,0,0]),o=rig.root
  const size=t===2?1.65:1.0,life=t===2?1000:maxHP
  const armorParts=[]
  for(const node of [rig.helm,rig.torso,rig.armL,rig.armR,rig.forearmL,rig.forearmR,...rig.legs,...rig.knees]){
   if(node)for(const c of node.children)if(c.isMesh)armorParts.push(c)
  }
  o.scale.setScalar(size)
  o.position.set(spot.x,1.65*size+support(spot),spot.z)
  scene.add(o)
  bots.push({o,rig,armorParts,isBot:true,w,t,size,life,max:life,v:o.position,cd:1.5,velocity:V(),seed:rand()*9,shade:shadow(scene,o.position.x,o.position.z,2.5*size),flash:0,phase:rand()*6,blast:0})
  return
 }
 let o=models[t].clone()
 o.position.copy(spot)
 let size=[.85,.67,1.65][t],life=t===2?1000:maxHP
 o.scale.setScalar(size);scene.add(o)
 bots.push({o,isBot:false,t,size,life,max:life,v:o.position,cd:1.5,velocity:V(),seed:rand()*9,shade:shadow(scene,o.position.x,o.position.z,4*size),flash:0})
}
function fxObj(o,v,time){scene.add(o);fx.push({o,v,time,max:time});return o}
function sparks(pos,col,count){
for(let j=0;j<count;j++){let o=box(scene,col,...pos.toArray(),.065,.065,.17,false),v=V(rand()-.5,rand()-.3,rand()-.5).multiplyScalar(11);o.lookAt(pos.clone().add(v));fxObj(o,v,.18+rand()*.32)}
}
function announce(s,d=1.6){notice=s;ttl=d}
function loadGun(){if(training&&trace||weapon<0||weapon>2)return;if(!climb&&reload<=0&&ammo[weapon]<capacity[weapon]&&sw<=0){reload=refill[weapon];sound(420,60,.2,.25,'triangle')}}
const probe=new T.Raycaster(),eyeMaterial=mat(0xfff6cc,false)
function weaponDamage(w,zone,act=0){
 if(w<0)return act===8?(zone==='head'?65:zone==='torso'?50:35):(zone==='head'?28:zone==='torso'?20:14)
 if(w===3)return act>=3?(zone==='head'?120:zone==='torso'?100:75):(zone==='head'?65:zone==='torso'?50:35)
 if(w===2)return zone==='head'?300:zone==='torso'?55:32
 if(w===1)return zone==='head'?24:zone==='torso'?16:10
 return zone==='head'?72:zone==='torso'?36:22
}
function impact(d,origin=p,melee=false){
let dist=wallDist(origin,d),target,armor=false,zone='torso'
for(let b of mapWalls.slice(blocks.length))if(ray.intersectBox(b,point))dist=Math.min(dist,point.distanceTo(origin))
probe.set(origin,d)
for(let b of bots){
if(ray.distanceSqToPoint(b.v)>4*b.size*b.size)continue
if(b.isBot){
 b.o.updateMatrixWorld(true)
 probe.far=dist
 const contact=probe.intersectObjects(b.armorParts,false)[0]
 if(!contact||contact.distance>=dist)continue
 dist=contact.distance
 zone=contact.object.parent===b.rig.helm?'head':contact.object.parent===b.rig.torso?'torso':'limb'
 armor=zone!=='head'
 target=!melee&&armor&&(!easy||training)?null:b
 continue
}
// Test the front disk analytically. Triangle fans can miss a ray at the exact hub.
const normal=V(0,0,1).applyQuaternion(b.o.quaternion)
const center=b.v.clone().addScaledVector(normal,.604*b.size)
const cosine=d.dot(normal)
if(cosine<-.001){
 const depth=center.clone().sub(origin).dot(normal)/cosine
 if(depth>0&&depth<dist&&origin.clone().addScaledVector(d,depth).distanceToSquared(center)<=(.135*b.size)**2){
  target=b;armor=false;zone='head';dist=depth;continue
 }
}
b.o.updateMatrixWorld(true)
probe.far=dist
let contact=probe.intersectObjects(b.o.children.filter(c=>c.isMesh),false)[0]
if(!contact||contact.distance>=dist)continue
dist=contact.distance
armor=contact.object.material!==eyeMaterial
zone=armor?'torso':'head'
target=!melee&&armor&&(!easy||training)?null:b
}
return {dist,target,armor,zone}
}
let easy=false,healTime=0,healFrom=0,healGain=0
const markGeo=new T.PlaneGeometry(1,1)
const scorch=texture(128,c=>{
 const g=c.createRadialGradient(64,64,1,64,64,59)
 for(let [u,color] of [[0,'#03030aff'],[.27,'#060615ff'],[.34,'#f0e8d8ff'],[.43,'#4a4c62e8'],[.63,'#080b16ae'],[1,'#08071600']])g.addColorStop(u,color)
 c.fillStyle=g;c.fillRect(0,0,128,128)
 for(let i=0;i<23;i++){
  c.save();c.translate(64,64);c.rotate(rand()*pi*2);c.fillStyle=i%3?'#080819bb':'#ffe2b97a'
  c.fillRect(20,0,6+rand()*27,1+rand()*2);c.restore()
 }
})
const marks=[]
let mapWalls=[],lensBounds=[],fragBounds=[]
function rebuildBounds(){
 mapWalls=[...blocks,new T.Box3(V(-21,-.1,-21),V(21,0,21))]
 for(let s of [-1,1]){
  mapWalls.push(new T.Box3(V(-21,0,s*20.7-.3),V(21,3.6,s*20.7+.3)),new T.Box3(V(s*20.7-.3,0,-21),V(s*20.7+.3,3.6,21)))
  for(let px of [-14,14]){
   mapWalls.push(
    new T.Box3(V(px-.7,0,s*20.8-.75),V(px+.7,8,s*20.8+.75)),
    new T.Box3(V(s*20.8-.75,0,px-.7),V(s*20.8+.75,8,px+.7))
   )
  }
 }
 lensBounds=mapWalls.map(box=>box.clone().expandByScalar(.105))
 fragBounds=mapWalls.map(b=>b.clone().expandByScalar(.085))
 buildRoutes()
}
rebuildBounds()
function applyMap(id){
 buildArena(id);rebuildBounds()
}
const follow=new T.PerspectiveCamera(72,1,.035,300)
const sight=new T.Raycaster(),sightPoint=V()
let activeCamera=cam,avatar=null,followDistance=0,bodyYaw=0
function updateCamera(dt){
 activeCamera=cam
 if(avatar)avatar.root.visible=false
 if(mode!=='play'||!hp||winner&&lan){followDistance=0;return}
 const camAds=freeBody?0:ads
 if(cfg.camera===1&&camAds<1&&!dotSight()&&!(camAds>=.46&&hasOptic())){
  const zScale=freeBody?bodyZoom:1
  const offset=V((.58+.13*prone)*zScale,(.22+.4*prone)*zScale,(2.82+.65*prone)*zScale).multiplyScalar(1-ease(camAds)).applyQuaternion(cam.quaternion)
  let range=offset.length()
  offset.normalize()
  sight.set(p,offset)
  for(const box of lensBounds){
   if(box.containsPoint(p)){range=0;break}
   if(sight.ray.intersectBox(box,sightPoint))range=Math.min(range,p.distanceTo(sightPoint))
  }
  followDistance=Math.min(range,followDistance+(range-followDistance)*(1-Math.exp(-14*dt)))
  if(followDistance>(freeBody?.42:.64+.74*prone)){
   follow.position.copy(p).addScaledVector(offset,followDistance)
   follow.quaternion.copy(cam.quaternion)
   follow.aspect=cam.aspect;follow.fov=cam.fov;follow.updateProjectionMatrix()
   activeCamera=follow
  }
 }else followDistance=0
 if(activeCamera===follow||weapon>=0&&!climb){
   if(!avatar||avatar.kit!==cfg.load.join()){
    if(avatar)scene.remove(avatar.root)
    avatar=suitFrom(cfg.load);avatar.kit=cfg.load.join()
    avatar.mag=avatar.grip.getObjectByName('Magazine')
    avatar.slashArc=makeWorldSlash(avatar.torso)
    scene.add(avatar.root)
   }
   let climbLip=null,climbRight=null,climbHandYaw=0
   if(climb){
    const n=climb.normal
    climbLip=climb.lip.clone().addScaledVector(n,.041).sub(p).applyAxisAngle(V(0,1,0),-yaw)
    climbRight=V(-n.z,0,n.x).applyAxisAngle(V(0,1,0),-yaw)
    climbHandYaw=Math.atan2(-n.x,-n.z)-yaw
   }
   const lockBarrel=!freeBody&&weapon>=0&&weapon<3&&!climb&&reload<=0&&sw<=0&&pickup<=0&&(ads>.02||shoot||kick>0)
   const aimTarget=lockBarrel?aimPoint(p,cam.quaternion,activeCamera.position.clone().sub(p),3.5):null
   Object.assign(avatar,{pitch:cam.rotation.x,action,actionAge,weapon,owned,phase:walk,stride:bob,air:!grounded,sprint:autoRun&&bob>.1&&!aim&&!shoot&&!crouch&&!prone,slide:slidePose,
    boots:hasBoots,airDash:clamp(airDashTime/.38,0,1),doubleJump:clamp(airJumpFx/.32,0,1),firePose,
    crouch,prone,climbing:!!climb,climbU:climb?clamp(climb.time/climb.duration,0,1):0,climbLip,climbRight,climbHandYaw,remaining:Math.max(0,reload),swap:Math.max(0,sw),pickup:Math.max(0,pickup),ads,blast:kick*.05,aimTarget})
   avatar.root.visible=activeCamera===follow;avatar.root.position.copy(p);avatar.root.rotation.y=bodyYaw
   battlePose(avatar)
   if(avatar.fbx){
    const moving=bob>.06
    const walking=!!(keys.AltLeft||keys.AltRight)||aim||crouch>.3||(touch&&Math.hypot(axisX,axisZ)<.62)
    const {moveFwd,moveSide}=motionAxes()
    avatar.fbx.update(dt,{walls:mapWalls,moving,running:moving&&!walking,sprinting:!!avatar.sprint,air:!grounded,jumpTrig:jumpAnimTrigger,crouch,prone,slide:slidePose,weapon,grip:avatar.grip,backRack:avatar.backRack,root:avatar.root,thrusters:avatar.thrusters,boots:hasBoots,climbing:!!climb,climbU:climb?clamp(climb.time/climb.duration,0,1):0,moveFwd,moveSide,aiming:aim||ads>.1||shoot||firePose>.2,firing:shoot||kick>.05,reloading:reload>0,swapping:sw>0,pickup,action,actionAge})
    jumpAnimTrigger=false
   }
   updateSlashArc(avatar.slashArc,weapon,action,actionAge,false)
 }
 if(lan)previousView={eye:p.clone(),rotation:cam.quaternion.clone(),shift:activeCamera.position.clone().sub(p),life,
  pose:{x:p.x,y:p.y,z:p.z,yaw,pitch:cam.rotation.x,crouch,prone,phase:walk,stride:bob,air:!grounded,slide:slidePose}}
}
// Converge the player's eye ray on the visible reticle, then test cover again from the eye.
function aimPoint(eye,rotation,shift,minDist=0){
 const d=V(0,0,-1).applyQuaternion(rotation)
 const origin=eye.clone().add(shift)
 sight.set(origin,d)
 let dist=70
 for(const box of mapWalls)if(sight.ray.intersectBox(box,sightPoint))dist=Math.min(dist,origin.distanceTo(sightPoint))
 if(lan){
  ray.set(origin,d)
  for(const b of peers.values()){
   if(!b.root.visible||ray.distanceSqToPoint(b.body.position)>5)continue
   sight.far=dist
   const hit=sight.intersectObjects(b.armorParts,false)[0]
   if(hit)dist=hit.distance
  }
 }else dist=impact(d,origin).dist
 return origin.addScaledVector(d,Math.max(minDist,dist))
}
function aimFrom(eye,rotation,shift){
 const d=V(0,0,-1).applyQuaternion(rotation)
 if(shift.lengthSq()<.001)return d
 const to=aimPoint(eye,rotation,shift).sub(eye)
 return to.dot(d)>.04?to.normalize():d
}
// A single condition drives the optic, dot, camera and shot spread.
function hasOptic(w=weapon){
 return isBarret(w,cfg.load)||(hasScope&&w===0)
}
function dotSight(){
 return !freeBody&&ads>=.46&&(weapon===0||weapon===2)&&!hasOptic()
}
function firingRotation(){
 if(dotSight()||(!freeBody&&ads>=.46&&hasOptic()))return cam.quaternion
 if(activeCamera!==follow)return cam.quaternion
 const d=aimFrom(p,cam.quaternion,follow.position.clone().sub(p))
 return new T.Quaternion().setFromEuler(new T.Euler(Math.asin(d.y),Math.atan2(-d.x,-d.z),0,'YXZ'))
}
function muzzle(){
 if(avatar&&avatar.weapon===weapon){
  if(activeCamera===cam&&!climb){
   if(!freeBody&&ads>=.46&&hasOptic()){
    // Inside 2X / Barret optic scope: emerge right below center reticle so the shot streaks cleanly into the crosshair
    const fwd=V(0,0,-1).applyQuaternion(cam.quaternion),down=V(0,-1,0).applyQuaternion(cam.quaternion)
    return p.clone().addScaledVector(fwd,.95).addScaledVector(down,.07)
   }
   // Sync avatar root to current frame position & orientation before projecting armCamera muzzle -> zero 1-frame lag!
   avatar.root.position.copy(p);avatar.root.rotation.y=bodyYaw
   avatar.root.updateMatrixWorld(true)
   const tip=avatar.grip.localToWorld(V(...(avatar.grip.children[weapon]?.userData.muzzle||[0,.02,weapon===2?-.28:-.64])))
   frameWeapon(avatar)
   const depth=clamp(tip.distanceTo(armCamera.position),.45,1.35)
   const ndc=tip.clone().project(armCamera)
   cam.updateMatrixWorld(true)
   const rayDir=V(ndc.x,ndc.y,.5).unproject(cam).sub(p).normalize()
   return p.clone().addScaledVector(rayDir,depth)
  }
  avatar.root.updateMatrixWorld(true)
  return avatar.grip.localToWorld(V(...(avatar.grip.children[weapon]?.userData.muzzle||[0,.02,weapon===2?-.28:-.64])))
 }
 return flash.getWorldPosition(V()).applyQuaternion(cam.quaternion).add(p)
}

const names26=['SÚNG TRƯỜNG','SHOTGUN','SÚNG LỤC','DAO','LỰU ĐẠN','GIÀY PHẢN LỰC','ỐNG NGẮM 2X'],types26=['SÚNG TRƯỜNG','SHOTGUN','SÚNG LỤC','DAO','LỰU ĐẠN','TRANG BỊ','PHỤ KIỆN']
const grenades=new Map()
let fragSerial=0,action=0,actionAge=0,combo=0,chainTimer=0,buffer=[],lastGun=0,focusX=0,focusY=0,pendingPunch=null,alignHold=0,pendingTurnStrike=null
const arcDots=new T.InstancedMesh(new T.SphereGeometry(.026,8,6),mat(0xffdd8c,false),34)
arcDots.frustumCulled=false;arcDots.visible=false;scene.add(arcDots)
const dotTransform=new T.Matrix4()
function arcPreview(){
 arcDots.visible=mode==='play'&&weapon===4&&ammo[4]>0&&!climb&&!action&&hp>0&&(!lan||!winner)
 if(!arcDots.visible)return
 const f=throwFrag(p,V(0,0,-1).applyQuaternion(firingRotation()))
 let count=0
 for(let i=0;i<33;i++){
  advanceFrag(f,.05,fragBounds)
  const size=i===32?4:1
  dotTransform.makeScale(size,size,size).setPosition(f.pos)
  arcDots.setMatrixAt(count++,dotTransform)
 }
 arcDots.count=count;arcDots.instanceMatrix.needsUpdate=true
}

function clearActions(){
 buffer=[];action=combo=actionAge=chainTimer=0;focusX=focusY=0;pendingPunch=null;pendingTurnStrike=null
}
function queueStrike(heavy=false){
 if(mode==='play'&&hp&&!climb&&weapon===3&&!heavy&&sw<=0&&(action>0||cool>0)){
  // Retain one click for each remaining hit, never loop into another combo.
  if(action!==4&&combo>0&&buffer.length<3-combo)buffer.push(false)
  return
 }
 if(!hp||climb||mode!=='play'||(weapon>=0&&weapon<3)||action>0||cool>0||sw>0)return
 if(cfg.camera===1&&!freeBody){
  const turnErr=Math.abs(Math.atan2(Math.sin(yaw-bodyYaw),Math.cos(yaw-bodyYaw)))
  if(turnErr>.65){alignHold=.45;pendingTurnStrike={heavy,ttl:.5};return}
 }
 strike(heavy)
}
function resolvePunchHit(heavy){
 if(!hp||climb||mode!=='play'||(weapon>=0&&weapon!==3))return
 if(weapon===3&&(action===3||action===4)){
  const fDir=V(0,0,-1).applyQuaternion(firingRotation())
  sparks(p.clone().addScaledVector(fDir,1.35),0xff9a24,12)
  sound(920,140,.28,.42,'noise')
 }
 if(lan){transmit('fire');return}
 const d=V(0,0,-1).applyQuaternion(firingRotation())
 const {target,dist,armor,zone}=impact(d)
 if(training)attempts++
 const maxDist=weapon===3?reach:1.95
 if(dist>maxDist)return
 if(target){
  if(training)accurate++
  const dmg=weaponDamage(weapon,zone,action)
  wound(target,zone==='head',dmg,p.clone().addScaledVector(d,dist))
 }else sound(weapon===3?530:320,weapon===3?92:75,.12,.2,'triangle')
}
function checkPunchContact(act,t){
 if(!hp||climb||mode!=='play'||weapon>=0)return false
 const win=act===8?[.42,.78]:[.24,.68]
 if(t<win[0]||t>win[1])return false
 const u=(t-win[0])/(win[1]-win[0])
 // Instantaneous fist hook/cross arc: right punches (7,8) sweep +0.26 -> -0.08, left punch (6) sweeps -0.26 -> +0.08
 const yawOff=(act===6?-1:1)*(.26-u*.34)
 const baseRot=firingRotation()
 const sweepRot=new T.Quaternion().setFromAxisAngle(V(0,1,0),yawOff).premultiply(baseRot)
 const dirs=[V(0,0,-1).applyQuaternion(sweepRot),V(0,0,-1).applyQuaternion(baseRot)]
 const origins=[p,p.clone().add(V(0,-.32,0))]
 if(lan){
  for(const orig of origins)for(const d of dirs){
   sight.set(orig,d);sight.far=1.95;ray.set(orig,d)
   for(const b of peers.values()){
    if(!b.root.visible||ray.distanceSqToPoint(b.body.position)>6)continue
    const hitP=sight.intersectObjects(b.armorParts,false)[0]
    if(hitP&&hitP.distance<=1.95){
     sparks(hitP.point,act===8?0xffb85c:0xffffff,act===8?7:4)
     sound(act===8?140:210,55,.12,.24,'triangle')
     transmit('fire',{aim:hitP.point.clone().sub(p).normalize().toArray()})
     return true
    }
   }
  }
  return false
 }
 for(const orig of origins)for(const d of dirs){
  const {target,dist,zone}=impact(d,orig,true)
  if(target&&dist<=1.95){
   if(training){attempts++;accurate++}
   const hitPos=orig.clone().addScaledVector(d,dist)
   sparks(hitPos,act===8?0xffb85c:0xffffff,act===8?7:4)
   sound(act===8?140:210,55,.12,.24,'triangle')
   wound(target,zone==='head',weaponDamage(-1,zone,act),hitPos)
   return true
  }
 }
 return false
}
function checkBladeContact(act,t){
 if(!hp||climb||mode!=='play'||weapon!==3)return false
 const win=sweepWindow[act]
 if(t<win[0]||t>win[1])return false
 const u=(t-win[0])/(win[1]-win[0])
 // Instantaneous sweeping blade angle: R->L for acts 1,3,4 and L->R for act 2
 const yawOff=(act===2?-1:1)*(.58-u*1.16)
 const baseRot=firingRotation()
 const sweepRot=new T.Quaternion().setFromAxisAngle(V(0,1,0),yawOff).premultiply(baseRot)
 const dirs=[V(0,0,-1).applyQuaternion(sweepRot),V(0,0,-1).applyQuaternion(baseRot)]
 const origins=[p,p.clone().add(V(0,-.35,0)),p.clone().add(V(0,-.65,0))]
 const bladeReach=Math.max(reach,2.65)
 if(lan){
  for(const orig of origins)for(const d of dirs){
   sight.set(orig,d);sight.far=bladeReach;ray.set(orig,d)
   for(const b of peers.values()){
    if(!b.root.visible||ray.distanceSqToPoint(b.body.position)>9)continue
    const hitP=sight.intersectObjects(b.armorParts,false)[0]
    if(hitP&&hitP.distance<=bladeReach){
     if(act>=3){sparks(hitP.point,0xff9a24,12);sound(920,140,.28,.42,'noise')}
     else sparks(hitP.point,0xd8ecff,5)
     transmit('fire',{aim:hitP.point.clone().sub(p).normalize().toArray()})
     return true
    }
   }
  }
  return false
 }
 for(const orig of origins)for(const d of dirs){
  const {target,dist,zone}=impact(d,orig,true)
  if(target&&dist<=bladeReach){
   if(training){attempts++;accurate++}
   const hitPos=orig.clone().addScaledVector(d,dist)
   if(act>=3){sparks(hitPos,0xff9a24,12);sound(920,140,.28,.42,'noise')}
   else sparks(hitPos,0xd8ecff,5)
   wound(target,zone==='head',weaponDamage(3,zone,act),hitPos)
   return true
  }
 }
 return false
}
function strike(heavy){
 if(weapon<0){
  if(heavy){
   combo=0;chainTimer=0;action=8
  }else{
   combo=chainTimer>0?(combo===1?2:1):1;chainTimer=.95
   action=combo===1?7:6 // Right hand first (7), then Left hand (6)
  }
  actionAge=0;cool=durations[action]+(heavy?.10:.08)
  pendingPunch={blade:false,punch:true,heavy,action,hit:false}
  if(lan)transmit('swing')
  sound(heavy?380:610,80,heavy?.28:.14,heavy?.45:.32,'noise');sound(heavy?105:155,42,heavy?.22:.11,heavy?.32:.22)
  return
 }
 if(weapon===4&&!ammo[4]){change(lastGun);return}
 if(weapon===3&&!heavy){combo=chainTimer>0?combo%3+1:1;chainTimer=1.55}
 else combo=chainTimer=0
 action=weapon===4?5:heavy?4:combo;actionAge=0;cool=durations[action]+(action===5?0:.09)
 const d=V(0,0,-1).applyQuaternion(firingRotation())
 if(action===5){
  if(lan){transmit('fire');ammo[4]--;sound(2200,490,.18,.28,'triangle')}
  else{
   sound(920,1420,.08,.12,'triangle')
   pendingPunch={frag:true,action:5,released:false}
  }
  return
 }
 pendingPunch={blade:true,heavy:heavy||action===3,action,hit:false,fxPlayed:false}
 if(lan)transmit('swing')
 const heavySwing=heavy||action===3
 sound(heavySwing?980:860+combo*190,95,heavySwing?.38:.20,heavySwing?.48:.38,'noise')
 if(heavySwing)sound(165,48,.34,.32,'triangle')
}
const blastLight=new T.PointLight(0xff8c24,0,16);scene.add(blastLight)
let blastLightAge=1
const impacts=[],incoming=[]
let flareAge=1,flareW=0,shotId=0
const jetMaps=[
 // 0: Rifle (CHỚP) — sharp 4-point tactical cross + focused spikes
 texture(256,c=>{
  c.translate(128,128)
  const h=c.createRadialGradient(0,0,0,0,0,118)
  h.addColorStop(0,'#fff');h.addColorStop(.14,'#ffffffdd');h.addColorStop(.38,'#ffffff55');h.addColorStop(1,'#ffffff00')
  c.fillStyle=h;c.fillRect(-128,-128,256,256)
  c.globalCompositeOperation='lighter'
  for(let j=0;j<4;j++){
   c.rotate(pi/2)
   const g=c.createLinearGradient(0,0,0,-124)
   g.addColorStop(0,'#fff');g.addColorStop(.35,'#ffffffcc');g.addColorStop(1,'#ffffff00')
   c.fillStyle=g;c.beginPath();c.moveTo(-10,0);c.lineTo(0,-124);c.lineTo(10,0);c.fill()
  }
  c.rotate(pi/4)
  for(let j=0;j<4;j++){
   c.rotate(pi/2)
   const g=c.createLinearGradient(0,0,0,-72)
   g.addColorStop(0,'#fff');g.addColorStop(.5,'#ffffff99');g.addColorStop(1,'#ffffff00')
   c.fillStyle=g;c.beginPath();c.moveTo(-5,0);c.lineTo(0,-72);c.lineTo(5,0);c.fill()
  }
 }),
 // 1: Shotgun (BÚA) — wide explosive blast + shockwave ring + jagged rays
 texture(256,c=>{
  c.translate(128,128)
  const h=c.createRadialGradient(0,0,0,0,0,126)
  h.addColorStop(0,'#fff');h.addColorStop(.24,'#ffffffee');h.addColorStop(.55,'#ffffff77');h.addColorStop(.78,'#ffffff26');h.addColorStop(1,'#ffffff00')
  c.fillStyle=h;c.fillRect(-128,-128,256,256)
  c.globalCompositeOperation='lighter'
  c.strokeStyle='#ffffffaa';c.lineWidth=7;c.beginPath();c.arc(0,0,74,0,pi*2);c.stroke()
  for(let j=0;j<16;j++){
   c.rotate(pi/8)
   const len=j%2?122:86,wide=j%2?13:8
   const g=c.createLinearGradient(0,0,0,-len)
   g.addColorStop(0,'#fff');g.addColorStop(.45,'#ffffffcc');g.addColorStop(1,'#ffffff00')
   c.fillStyle=g;c.beginPath();c.moveTo(-wide,0);c.lineTo(0,-len);c.lineTo(wide,0);c.fill()
  }
 }),
 // 2: Pistol (ƯNG) — compact crisp circular snap + tight 6-point star
 texture(256,c=>{
  c.translate(128,128)
  const h=c.createRadialGradient(0,0,0,0,0,92)
  h.addColorStop(0,'#fff');h.addColorStop(.22,'#ffffffdd');h.addColorStop(.5,'#ffffff44');h.addColorStop(1,'#ffffff00')
  c.fillStyle=h;c.fillRect(-128,-128,256,256)
  c.globalCompositeOperation='lighter'
  for(let j=0;j<6;j++){
   c.rotate(pi/3)
   const g=c.createLinearGradient(0,0,0,-82)
   g.addColorStop(0,'#fff');g.addColorStop(.4,'#ffffffbb');g.addColorStop(1,'#ffffff00')
   c.fillStyle=g;c.beginPath();c.moveTo(-5,0);c.lineTo(0,-82);c.lineTo(5,0);c.fill()
  }
 })
]
function makeJet(parent){
 const jet=new T.Sprite(new T.SpriteMaterial({map:jetMaps[0],color:0xffffff,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
 jet.visible=false;parent.add(jet);return jet
}
const fpJet=makeJet(hands),tpJet=makeJet(scene),muzzleLight=new T.PointLight(0xff8430,0,2.35)
scene.add(muzzleLight)
function ignite(){
 flareAge=0;flareW=weapon;shotId++
 fpJet.material.rotation=tpJet.material.rotation=shotId*2.4
}
function lightWeapon(){
 tpJet.visible=fpJet.visible=false;muzzleLight.intensity=0
}
function impactTag(pos,n,head,kill,key){
 if(!n||!pos||mode!=='play')return
 let old=impacts.find(f=>f.key===key&&f.shot===shotId&&f.age<.04)
 if(old){old.n+=n;old.kill||=kill;old.head||=head;return}
 if(impacts.length>=12)impacts.shift()
 impacts.push({pos:pos.clone(),n,head,kill,key,age:0,shot:shotId,side:(impacts.length%3-1)*18})
}
function incomingFrom(v){
 if(v.lengthSq()<.00001)return
 if(incoming.length>=4)incoming.shift()
 incoming.push({bearing:Math.atan2(v.x,-v.z),age:0})
}
function tickFeedback(dt){
 flareAge+=dt
 blastLightAge+=dt
 blastLight.intensity=blastLightAge<.26?Math.max(0,1-blastLightAge/.26)**1.6*14:0
 for(const list of [impacts,incoming]){
  for(let i=list.length-1;i>=0;i--)if((list[i].age+=dt)>.66)list.splice(i,1)
 }
}
function drawFeedback(c,x,y){
 activeCamera.updateMatrixWorld()
 for(const arrow of incoming){
  const progress=arrow.age/.66
  c.save();c.translate(x,y);c.rotate(arrow.bearing+cam.rotation.y)
  c.globalAlpha=Math.min(1,(1-progress)*1.7)
  const grad=c.createLinearGradient(0,-119,0,-76)
  grad.addColorStop(0,'#ff153adc');grad.addColorStop(1,'#ff162000')
  c.fillStyle=grad;c.beginPath();c.moveTo(-68,-91);c.quadraticCurveTo(0,-144,68,-91);c.lineTo(0,-69);c.fill()
  c.strokeStyle='#ff243b';c.shadowColor='#ff1330';c.shadowBlur=10;c.lineWidth=4
  c.beginPath();c.moveTo(-68,-91);c.quadraticCurveTo(0,-144,68,-91);c.stroke()
  c.fillStyle='#ff3742';c.beginPath();c.moveTo(-8,-116);c.lineTo(0,-107);c.lineTo(8,-116);c.fill()
  c.restore()
 }
 for(const f of impacts){
  const pos=f.pos.clone().project(activeCamera)
  if(pos.z<0||pos.z>1||Math.abs(pos.x)>1||Math.abs(pos.y)>1)continue
  const t=f.age/.66
  c.save();c.translate(x*(1+pos.x),y*(1-pos.y))
  if(t<.31){
   c.save();c.globalAlpha=1-t/.31;c.lineWidth=2.5;c.strokeStyle=f.head?'#ffda91':'#aaffff'
   c.shadowColor=f.head?'#ff5368':'#44eaff';c.shadowBlur=7
   for(let i=0;i<9;i++){
    c.rotate(2.4);const r=9+((i%4)*21+42)*t
    c.beginPath();c.moveTo(0,r);c.lineTo(0,r+(i%3+1)*5);c.stroke()
   }
   c.restore()
  }
  c.translate(f.side,-34-43*(1-(1-t)**3));c.globalAlpha=Math.min(1,(1-t)*3)
  const k=1+.27*Math.sin(Math.min(1,t*4)*pi)
  c.scale(k,k);c.textAlign='center';c.lineJoin='round'
  c.font='italic 900 '+(f.head||f.kill?34:27)+'px Arial'
  c.strokeStyle='#100b1cd9';c.lineWidth=4;c.strokeText(f.n,0,0)
  c.fillStyle=f.head?'#ff4756':f.kill?'#ffcd74':'white';c.fillText(f.n,0,0)
  c.restore()
 }
}

function wound(b,core,amount,end){
 impactTag(end,Math.min(b.life,amount),core,amount>=b.life,b)
 hit=.13;b.flash=.09;critical=core;b.life=Math.max(0,b.life-amount)
 if(!training){lastCore=Math.min(3,Math.ceil((1-b.life/b.max)*3));coreTime=.75}
 sound(core?1560:960,core?870:420,.095,.13)
 sparks(end,0xffc879,3)
 if(b.life>0)return
 bots.splice(bots.indexOf(b),1);scene.remove(b.o,b.shade);kills++;streak=chain>0?Math.min(5,streak+1):1;chain=3
 score+=(b.t===2?1500:100)*streak;hit=.21;lastHit=elapsed
 sound(80,25,.52,.7);sound(1400,1,.4,.38,'noise');sparks(b.v,orange,22)
 if(!training&&kills%4===0)makeDrop(b.v)
}
function addFrag(id,f){
 const suit=f.suit??cfg.load[0],pal=vfxFor(suit)
 f.suit=suit
 f.o=variantGun(4,f.skin??cfg.load[5]).clone();scene.add(f.o);f.o.scale.setScalar(.68);f.o.position.copy(f.pos)
 f.light=glow(f.o,pal.frag,0,.03,0,.9)
 grenades.set(id,f)
}
function removeFrag(id){
 const f=grenades.get(id);if(f)scene.remove(f.o)
 grenades.delete(id)
}
function explode(pos,suit=cfg.load[0]){
 const pal=vfxFor(suit)
 blastLight.color.setHex(pal.blast);blastLight.position.copy(pos).add(V(0,.4,0));blastLightAge=0
 const burst=glow(scene,pal.blast,...pos.toArray(),7)
 fxObj(burst,V(0,.2,0),.13)
 for(let i=0;i<9;i++)fxObj(glow(scene,i%2?pal.sparkA:pal.sparkB,...pos.toArray(),1.55),V(rand()-.5,rand(),rand()-.5).multiplyScalar(5),.17+rand()*.13)
 if(lan){remoteSound(pos,'explosion');return}
 sound(115,23,.72,.75);sound(1900,90,.6,.72,'noise')
 let landed=false
 for(const b of [...bots]){
  const core=b.isBot?b.v.clone().add(V(0,-.35*b.size,0)):b.v.clone().addScaledVector(V(0,0,1).applyQuaternion(b.o.quaternion),.632*b.size)
  const damage=blastPower(pos,(easy&&!training)?b.v:core,blocks)
  if(damage){landed=true;wound(b,false,Math.round(damage),b.v)}
 }
 if(training){attempts++;if(landed)accurate++}
}
function tickFrags(dt){
 for(const [id,f] of grenades){
  const done=advanceFrag(f,dt,fragBounds)
  f.o.position.copy(f.pos);f.o.rotation.x+=dt*7;f.o.rotation.y+=dt*3
  f.light.visible=f.fuse%.24<.12||f.fuse<.3
  if(done&&!lan){removeFrag(id);explode(f.pos,f.suit)}
 }
}
function syncFrags(list){
 for(const id of grenades.keys())if(!list.some(v=>v[0]===id))removeFrag(id)
 for(const [id,x,y,z,vx,vy,vz,fuse,skin,suit] of list){
  let f=grenades.get(id)
  if(!f)addFrag(id,{pos:V(x,y,z),v:V(vx,vy,vz),fuse,skin,suit:suit??0})
  else{f.pos.set(x,y,z);f.v.set(vx,vy,vz);f.fuse=fuse}
 }
}
function cycle(step=1){
 const list=[0,1,2].filter(i=>owned[i])
 list.push(owned[3]?3:-1)
 const idx=list.indexOf(weapon)
 const next=list[(idx<0?0:(idx+step+list.length)%list.length)]
 if(next!==weapon)change(next)
}
function viewWeapon(){
 guns.forEach((gun,i)=>gun.visible=i===weapon)
 if(touch){
  const adsBtn=$('ads'),label=weapon<0?'ĐẤM MẠNH':weapon===3?'MẠNH':weapon===4?'CẤT':'NGẮM'
  glyph(adsBtn,weapon<0||weapon===3?'heavy':weapon===4?'swap':'ads',label)
  for(const el of pad.querySelectorAll('[data-act=fire]')){
   const text=weapon<0?'ĐẤM':weapon===3?'CHÉM':weapon===4?'NÉM':'BẮN'
   glyph(el,weapon<0?'fist':weapon===3?'blade':weapon===4?'frag':'fire',text+(el.id==='leftFire'?' trái':' phải'))
  }
 }
 if(weapon<0){
  hands.getObjectByName('Sleeves').visible=false
  compactHand.visible=leftFist.visible=true
  let lPunch=0,rPunch=0,rWind=0
  if(action===6||action===7){
   const sw=Math.sin(clamp(actionAge/durations[action],0,1)*pi)
   if(action===6)lPunch=sw;else rPunch=sw
  }else if(action===8){
   const t=clamp(actionAge/durations[8],0,1)
   rWind=t<.38?Math.sin(t/.38*pi*.5):Math.max(0,1-(t-.38)/.14)
   rPunch=t<.38?0:Math.sin(clamp((t-.38)/.62,0,1)*pi)*1.25
  }
  // Wide hook/cross 1st-person punch amplitude (Images 1 & 2)
  compactHand.position.set(.08+rWind*.18-rPunch*.34, .03-rWind*.05+rPunch*.11, -.04+rWind*.20-rPunch*.56+lPunch*.08)
  compactHand.rotation.set(.28+rWind*.42-rPunch*.62, rPunch*.58-rWind*.22, .32+rWind*.38-rPunch*.74)
  leftFist.position.set(-.56+lPunch*.34, .03+lPunch*.11, -.04-lPunch*.54+rPunch*.08)
  leftFist.rotation.set(.28-lPunch*.58, -lPunch*.58, -.32+lPunch*.72)
  return
 }
 leftFist.visible=false
 const small=weapon>=2
 hands.getObjectByName('Sleeves').visible=!small
 compactHand.visible=small
 compactHand.rotation.set(weapon===3?-1.07:0,0,0)
 compactHand.position.set(0,weapon===3?.042:0,weapon===3?-.085:0)
 if(small){
  hands.position.z+=.20*(1-ads)+.09*ads
  hands.position.y+=.048*(1-ads)+.0714*ads
 }
 if(weapon===3){
  // Dragon Blade upright straight-up idle hold, framed comfortably away from camera
  compactHand.rotation.set(-1.42,0,0)
  compactHand.position.set(.01,.045,-.055)
  hands.rotation.x+=1.48;hands.rotation.y-=.06;hands.rotation.z-=.14
  hands.position.x+=.06;hands.position.y-=.26;hands.position.z-=.34
  if(action>=1&&action<=4){
   const t=clamp(actionAge/durations[action],0,1)
   if(action===1){
    // 1-handed decisive wide whip RIGHT -> LEFT (synced with 3rd-person)
    const w=t<.22?Math.sin(t/.22*pi*.5):Math.max(0,1-(t-.22)/.10)
    const u=t<.22?0:clamp((t-.22)/.52,0,1),whip=1-(1-u)**3,ret=t>.74?(t-.74)/.26:0,c=whip*(1-ret)
    hands.rotation.set(.12*w+.10*c,-1.05*w+2.12*c,-1.52*Math.max(w,c))
    hands.position.set(.34*w-.54*c,-.22+.06*c,-.76-.22*c)
   }else if(action===2){
    // Image 4: Decisive wide horizontal reverse whip LEFT -> RIGHT
    const w=t<.22?Math.sin(t/.22*pi*.5):Math.max(0,1-(t-.22)/.10)
    const u=t<.22?0:clamp((t-.22)/.52,0,1),whip=1-(1-u)**3,ret=t>.74?(t-.74)/.26:0,c=whip*(1-ret)
    hands.rotation.set(.10*w+.08*c,1.12*w-2.16*c,-1.54*Math.max(w,c))
    hands.position.set(-.32*w+.56*c,-.20+.06*c,-.76-.22*c)
   }else{
    // Action 3 (3rd left-click) & Action 4 (right-click): identical decisive horizontal execution cleave (Images 2 & 5 -> 6)
    const wEnd=action===4?.36:.32
    const w=t<wEnd?Math.sin(t/wEnd*pi*.5):Math.max(0,1-(t-wEnd)/.10)
    const u=t<wEnd?0:clamp((t-wEnd)/.44,0,1),whip=1-(1-u)**3,ret=t>(wEnd+.44)?(t-(wEnd+.44))/(1-(wEnd+.44)):0,c=whip*(1-ret)
    hands.rotation.set(.08*w+.06*c,-1.12*w+2.24*c,-1.56*Math.max(w,c))
    hands.position.set(.34*w-.56*c,-.20+.06*c,-.74-.26*c)
   }
  }
  updateSlashArc(fpSlash,weapon,action,actionAge,true)
  return
 }
 if(weapon>=0&&weapon<3&&!freeBody&&!climb&&reload<=0&&sw<=0&&pickup<=0&&!(autoRun&&!aim&&!shoot)){
  // Converge 1st-person hip-fire gun barrel cleanly; keep ADS iron sight 100% dead-center at all pitch angles
  const hipC=1-(freeBody?0:ads)
  if(hipC>.01){
   const d=clamp(aimPoint(p,cam.quaternion,V()).distanceTo(p),4,70)
   hands.rotation.y+=Math.atan2(hands.position.x,d)*hipC
   hands.rotation.x-=Math.atan2(hands.position.y,d)*hipC
  }
 }
 updateSlashArc(fpSlash,weapon,0,0,true)
 if(weapon===4)hands.position.y+=.035
 if(action){
  let [x,y,z,push]=gesture(action,actionAge)
  hands.rotation.x+=x;hands.rotation.y+=y;hands.rotation.z+=z
  hands.position.x+=y*.22;hands.position.z-=push;hands.position.y+=x*.09
  if(action===5&&actionAge>durations[5]*.50)guns[4].visible=false
 }
}
function updateFocus(dt){
 const target=!(training&&trace)&&weapon>=0&&weapon<3&&aim&&reload<=0&&sw<=0&&pickup<=0&&!climb
 if(target&&ads<.001&&activeCamera===follow){
  const d=aimFrom(p,cam.quaternion,follow.position.clone().sub(p))
  const delta=Math.atan2(-d.x,-d.z)-yaw
  focusY=clamp(Math.atan2(Math.sin(delta),Math.cos(delta)),-.45,.45)
  focusX=clamp(Math.asin(d.y)-cam.rotation.x,-.4,.4)
 }
 ads=clamp(ads+(target?1:-1)*dt*5.7,0,1)
 if(ads===0)focusX=focusY=0
}

function markShot(pos,small){
 let best=.14,n=null
 for(let b of mapWalls){
  if(b.distanceToPoint(pos)>.04)continue
  for(let axis of ['x','y','z'])for(let k of [-1,1]){
   let diff=Math.abs(pos[axis]-(k===1?b.max:b.min)[axis])
   if(diff<best){n=V();n[axis]=k;best=diff}
  }
 }
 if(!n)return
 let o=marks.length<96?mesh(scene,markGeo,new T.MeshBasicMaterial({map:scorch,transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}),0,0,0):marks.shift()
 marks.push(o);o.visible=true;o.position.copy(pos).addScaledVector(n,n.y===1&&pos.y>.1?.042:n.y===0?.058:.012)
 o.lookAt(o.position.clone().add(n));o.rotateZ(rand()*6.28)
 o.scale.setScalar((small?.125:.22)*(.8+rand()*.45))
 o.userData.left=17;o.material.opacity=1
}
const bulletCoreGeo=new T.CylinderGeometry(.009,.009,.16,6);bulletCoreGeo.rotateX(pi/2)
const bulletTailGeo=new T.CylinderGeometry(.009,.001,1,6,1,true);bulletTailGeo.rotateX(pi/2);bulletTailGeo.translate(0,0,-.5)
function makeBulletMesh(pal,sniper,w){
 const g=new T.Group()
 const r=sniper?1.45:w===1?1.15:w===2?.78:1.0
 const tailLen=sniper?1.15:w===1?.62:w===2?.55:.78
 const core=new T.Mesh(bulletCoreGeo,new T.MeshBasicMaterial({color:0xfff6dc}))
 core.scale.set(r,r,sniper?1.35:1)
 const tail=new T.Mesh(bulletTailGeo,new T.MeshBasicMaterial({color:pal.tracer,transparent:true,opacity:.82,blending:T.AdditiveBlending,depthWrite:false}))
 tail.scale.set(r,r,tailLen)
 tail.position.z=-.06
 g.add(core,tail)
 scene.add(g)
 return g
}
const bullets=[]
function tickBullets(dt){
 for(let i=bullets.length-1;i>=0;i--){
  const b=bullets[i]
  const step=Math.min(b.speed*dt,b.maxDist-b.traveled)
  if(!lan&&!training&&shots.length){
   let intercepted=false
   for(let k=shots.length-1;k>=0;k--){
    const s=shots[k],sp=s.o.position
    const proj=clamp(sp.clone().sub(b.pos).dot(b.dir),0,step)
    const hitPt=b.pos.clone().addScaledVector(b.dir,proj)
    if(hitPt.distanceToSquared(sp)<=.36*.36){
     sparks(sp,0x72fff1,8);sparks(sp,0xffb84d,6)
     sound(1480,420,.11,.16,'triangle');hit=.10
     scene.remove(s.o);shots.splice(k,1)
     scene.remove(b.o);bullets.splice(i,1)
     intercepted=true;break
    }
   }
   if(intercepted)continue
  }
  const res=impact(b.dir,b.pos)
  if(res.dist<=step){
   const hitPos=b.pos.clone().addScaledVector(b.dir,res.dist)
   scene.remove(b.o);bullets.splice(i,1)
   if(res.target){
    const prevSid=shotId;shotId=b.sid
    wound(res.target,res.zone==='head',b.sniper?barretDamage(res.zone):weaponDamage(b.w,res.zone,0),hitPos)
    shotId=prevSid
    if(training&&!b.shot.hit){b.shot.hit=true;accurate++}
   }else{
    const onBarrier=Math.abs(hitPos.x)>20.1||Math.abs(hitPos.z)>20.1
    sparks(hitPos,onBarrier?0x72fff1:res.armor?0xffad61:b.pal.tracer,onBarrier?5:2)
    if(onBarrier){
     if(b.first)sound(1240,620,.085,.13,'sine')
     markShot(hitPos,b.w===1)
    }else{
     if(!res.armor)markShot(hitPos,b.w===1)
     if(res.armor&&b.first){sound(410,170,.07,.075,'triangle');if(!lan&&ttl<=0)announce('TRÚNG GIÁP   /   0 SÁT THƯƠNG',.62)}
    }
   }
   continue
  }
  b.pos.addScaledVector(b.dir,step);b.traveled+=step
  if(b.traveled>=b.maxDist){scene.remove(b.o);bullets.splice(i,1);continue}
  const u=clamp(b.traveled/b.visDist,0,1)
  b.o.position.copy(b.visStart).lerp(b.visEnd,u)
  b.o.lookAt(b.visEnd)
 }
}
function tickEffects(dt){
 tickFeedback(dt)
 tickBullets(dt)
 tickFrags(dt)
 tickGroundGuns(dt)
 healTime=Math.max(0,healTime-dt)
 for(let m of marks)if(m.visible){
 m.userData.left-=dt;m.visible=m.userData.left>0;m.material.opacity=clamp(m.userData.left*.5,0,1)
 }
}
function heal(amount){
 healFrom=hp;hp=Math.min(maxHP,hp+amount);healGain=hp-healFrom;healTime=1.35
 sound(380,860,.28,.15);sound(680,1440,.48,.12)
}


let lastCore=0,coreTime=0
let training=false,attempts=0,accurate=0,stage=-1
const accuracy=()=>attempts?Math.round(100*accurate/attempts):0
// Guided tracking: each node must be hit, in order, once the core reaches it.
let trace=false,route=0,node=0,transit=0,routePause=0,traceDone=false
const course=[
 [[-3,1.65],[-1.65,2.65],[0,1.65],[1.65,.94],[3,1.96]],
 [[3,2.1],[1.8,1.1],[.55,2.74],[-.55,1.15],[-1.88,2.47],[-3,1.52]],
 [[-2.85,1],[-2.2,2.65],[-.72,2.54],[.03,1.23],[1.1,1.13],[2.2,2.6],[2.92,1.6]]
].map((row,i)=>new T.CatmullRomCurve3(row.map(([x,y])=>V(x,y,3.65)),false,'centripetal').getSpacedPoints([34,46,54][i]))
const goal=course.reduce((sum,line)=>sum+line.length,0)
const routeNames=['SÓNG NGANG','ĐẢO HƯỚNG','TĂNG TỐC']
function beginTrack(){
 route=node=transit=routePause=0;traceDone=false
 resetRoute();weapon=0;ammo=capacity.slice();yaw=0;pitch=0
 addBot(0)
 const b=bots[0];b.life=1;b.size=1.12;b.o.scale.setScalar(b.size)
 positionTarget()
}
let positionOnLine=0,direction=1,covered=[],visited=[],passes=0,remaining=0
function resetRoute(){
 const n=course[route].length
 covered=new Uint8Array(n);visited=new Uint8Array(n);remaining=n
 node=passes=positionOnLine=0;direction=1
}
function positionTarget(){
 const b=bots[0],line=course[route],i=Math.floor(positionOnLine)
 b.v.copy(line[i]).lerp(line[Math.min(i+1,line.length-1)],positionOnLine-i)
 b.o.lookAt(activeCamera.position);b.shade.position.set(b.v.x,.014,b.v.z)
}
function tracking(dt){
 if(routePause>0){
  routePause-=dt
  if(routePause>0)return
  if(route===course.length-1){
   traceDone=true
   if(!cfg.bestTrace||elapsed<cfg.bestTrace)cfg.bestTrace=elapsed
   end('won');return
  }
  route++;resetRoute()
 }
 const last=course[route].length-1
 positionOnLine+=direction*dt*[4.1,4.8,5.5][route]
 if(positionOnLine>=last||positionOnLine<=0){
  positionOnLine=positionOnLine>=last?2*last-positionOnLine:-positionOnLine
  direction*=-1;passes++;sound(325,540,.12,.08)
 }
 node=clamp(Math.round(positionOnLine),0,last);visited[node]=1
 positionTarget()
}
function trainingShot(){
 if(routePause>0||traceDone)return
 ignite();cool=.073;kick=.12;attempts++
 let d=V(0,0,-1).applyQuaternion(firingRotation())
 let {target,dist}=impact(d)
 sound(170,65,.11,.16,'triangle')
 if(!target){if(dist<65){let pos=p.clone().addScaledVector(d,dist);sparks(pos,weaponVfx(weapon,cfg.load[weapon+1]||0).tracer,2);markShot(pos,false)}return}
 hit=.075;critical=true;accurate++
 if(covered[node])return
 covered[node]=1;remaining--;kills++
 sound(590+node*7,870+node*7,.09,.11)
 if(!remaining){routePause=.75;sound(420,1520,.4,.21)}
}


function drawTrack(c,w,h,txt,rect,a,dark){
 const x=w/2,y=h/2,line=course[route],last=line.length-1
 activeCamera.updateMatrixWorld()
 const coords=line.map(v=>v.clone().project(activeCamera)).map(v=>[x*(1+v.x),y*(1-v.y),v.z<1&&v.z>0])
 function path(to,color,width){
  c.beginPath()
  for(let j=1;j<=to;j++){
   let u=coords[j-1],v=coords[j]
   if(!u[2]||!v[2])continue
   c.moveTo(u[0],u[1]);c.lineTo(v[0],v[1])
  }
  c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.stroke()
 }
 c.save()
 path(last,'#041626bd',10)
 for(let i=0;i<=last;i++){
  let [u,v,visible]=coords[i];if(!visible)continue
  const color=covered[i]?a:visited[i]?'#ff854b':'#eef3ff'
  c.strokeStyle=color;c.lineWidth=5;c.beginPath()
  for(let j of [i-1,i+1])if(coords[j]?.[2]){c.moveTo(u,v);c.lineTo((u+coords[j][0])/2,(v+coords[j][1])/2)}
  c.stroke();c.fillStyle=color;c.beginPath();c.arc(u,v,visited[i]&&!covered[i]?5:3,0,pi*2);c.fill()
 }
 let b=bots[0],corePos=b.v.clone().addScaledVector(V(0,0,1).applyQuaternion(b.o.quaternion),.608*b.size),v=corePos.clone().project(activeCamera),u=x*(1+v.x),z=y*(1-v.y)
 const radius=clamp(1.12*.135*y/(Math.tan(activeCamera.fov*pi/360)*activeCamera.position.distanceTo(corePos)),6,26)
 if(v.z>0&&v.z<1&&u>20&&u<w-20&&z>20&&z<h-20){
  c.beginPath();c.arc(u,z,radius+6,0,2*pi);c.lineWidth=2;c.strokeStyle='#ffdf81';c.stroke()
  if(node===0&&!passes)txt('BẮT ĐẦU',u,z-radius-19,15,'#ffe184','center')
 }else{
  const rel=b.v.clone().applyMatrix4(activeCamera.matrixWorldInverse)
  let angle=Math.atan2(-rel.y,rel.x)
  c.translate(x,y);c.rotate(angle);txt('▶',104,6,22,'#ffd381','center')
 }
 c.restore()
 let end=coords[last]
 if(end[2]&&!passes&&node<last-3)txt('ĐÍCH',end[0],end[1]-18,14,'white','center')
 rect(x-210,22,420,64,dark);txt('0'+(route+1)+' / 03    '+routeNames[route],x-190,49,17,a)
 txt(kills+' / '+goal,x+189,49,16,'white','right')
 rect(x-190,65,380,5,'#394965');rect(x-190,65,380*kills/goal,5,a)
 if(passes&&routePause<=0)txt('BẮN BÙ  •  CÒN '+remaining+' ĐIỂM',x,108,16,'#ffb277','center')
 if(routePause>0)txt('HOÀN THÀNH ĐƯỜNG '+(route+1),x,127,21,a,'center')
 rect(20,h-72,195,49,dark);txt(accuracy()+'% TRÚNG    •    '+Math.floor(elapsed)+'s',34,h-41,15,'white')
 if(!touch||h>700)txt('GIỮ BẮN VÀ RÊ THEO LÕI TRẮNG',x,h-35,15,'white','center')
 c.save();c.translate(x,y)
 for(let i=0;i<4;i++){c.rotate(pi/2);rect(-1,6,2,7,hit>0?a:'white')}
 rect(-1.5,-1.5,3,3,'#ff7943');c.restore()
}


function drill(dt){
if(trace){tracking(dt);return}
if(elapsed>=120){cfg.practiceBest=Math.max(cfg.practiceBest,kills);end('won');return}
let phase=Math.min(2,Math.floor(elapsed/40))
if(stage!==phase){
stage=phase
announce(['01   /   NGẮM VÀO LÕI TRẮNG','02   /   BÁM MỤC TIÊU','03   /   ĐỔI TẦM NGẮM'][stage],2.5)
}
if(!bots.length&&(spawn-=dt)<=0){
addBot(0);let b=bots[0];b.life=b.max=1;b.slot=[0,-1,1,-1,0,1][kills%6];spawn=.32
}
for(let b of bots){
let t=elapsed*[.6,.8,1,1.2,1.45,1.7][cfg.level]
b.v.set(b.slot*2.55+(stage?1.35*Math.sin(t*1.8):0),1.65+(stage===2?.83*Math.sin(t*2.3)+.54:0),stage===2?-3+2*Math.cos(t):stage===1?0:2)
b.o.lookAt(p);b.shade.position.set(b.v.x,.014,b.v.z)
}
}
function fire(){
if(training&&trace){trainingShot();return}
let landed=false
let w=weapon
const sniper=isBarret(w,cfg.load)
if(w<0)return
if(w>=3){queueStrike();return}
if(!ammo[w]){loadGun();return}
ignite();if(lan)transmit('fire');ammo[w]--;cool=Math.min(0,Math.max(-.012,cool))+(sniper?1.45:w===2?.245:w?.68:.098)*(lan?1:1-.09*mod);kick=w===1?1.5:1
sound(w===2?218:w?86:112,32,w===1?.39:.19,.42)
sound(w?730:1260,220,.065,.09,'triangle')
sound(w?130:196,32,w?.42:.2,.58,'triangle');sound(w?3400:6200,1,w?.45:.19,.52,'noise')
const shotRotation=lan?null:firingRotation()
const shotPal=weaponVfx(w,cfg.load[w+1]||0)
if(!lan){
 const shotToken={hit:false}
 if(training)attempts++
 const visSrc=muzzle()
 const speed=sniper?140:w===0?95:w===2?85:78
 for(let j=0;j<projectileCount(w,cfg.load[2]);j++){
  let moving=axisX||axisZ||keys.KeyW||keys.KeyS||keys.KeyA||keys.KeyD
  let radius=w===2?0:w?Math.sqrt(j/9)*(.083-.035*ads):Math.sqrt(rand())*(.0005+bloom*.008+(moving?.004:0))*(1-.85*ads)
  if(dotSight())radius=0
  else if(!grounded&&!sniper)radius+=rand()*.014
  let theta=w?j*2.4+elapsed:rand()*2*pi
  let d=V(Math.cos(theta)*radius,Math.sin(theta)*radius,-1).normalize().applyQuaternion(shotRotation)
  // Exact straight-line physical bullet flight from muzzle tip -> impact point
  const hitDist=clamp(impact(d,p).dist,1.2,70)
  const visEnd=p.clone().addScaledVector(d,hitDist)
  const visDist=Math.max(.5,visSrc.distanceTo(visEnd))
  const o=makeBulletMesh(shotPal,sniper,w)
  o.position.copy(visSrc)
  o.lookAt(visEnd)
  bullets.push({o,sniper,pos:p.clone(),visStart:visSrc.clone(),visEnd,visDist,dir:d,speed,w,pal:shotPal,traveled:0,maxDist:70,shot:shotToken,first:j===0,sid:shotId})
 }
}
recoil+=w===2?.024:w?.042:.009*(1-.45*ads)
bloom=Math.min(1,bloom+.22)
}


const ball=new T.SphereGeometry(.138,8,6)
function update(dt){
elapsed+=dt;beat-=dt
if(beat<=0){beat=.36;sound([55,55,82,65,55,110,98,73][Math.floor(elapsed/.36)%8],40,.35,.12,'triangle')}
for(let a of [shots,fx])for(let i=a.length-1;i>=0;i--){
let b=a[i],o=b.o;b.time-=dt
if(a===shots){
if(wallDist(o.position,b.v.clone().normalize())<b.v.length()*dt)b.time=0
o.position.addScaledVector(b.v,dt)
if(b.time>0&&o.position.distanceTo(p)<.59){
if(hurt<.12){incomingFrom(b.v.clone().negate());hp=Math.max(0,hp-[3,6,10,15,20,26][cfg.level]);hurt=.46;sound(260,38,.29,.48,'sawtooth')}
b.time=0
}
}else{if(b.v.lengthSq()>0)b.v.y-=dt*12;o.position.addScaledVector(b.v,dt);o.scale.y*=Math.exp(-4*dt)}
if(b.time<=0){scene.remove(o);a.splice(i,1)}
}
if(training){drill(dt);return}
if(!hp){resetMotion();end('lost');return}
for(let o of [...drops]){
o.rotation.y+=dt*2;o.position.y=.78+.14*Math.sin(3*elapsed)
if(hp<maxHP&&p.distanceTo(o.position)<2){heal(96);scene.remove(o);drops.splice(drops.indexOf(o),1)}
}
if(delay>0){
delay-=dt
if(delay<=0){
wave++;queue=[0,5,7,9,11,6][wave];spawn=0;announce(wave===5?(enemyType==='bot'?'CẢNH BÁO  /  TRÙM CUỐI SENTINEL':'CẢNH BÁO  /  TRÙM CUỐI'):'ĐỢT  0'+wave,1.8);sound(230,680,.44)
}}
if(queue>0&&(spawn-=dt)<=0&&bots.length<6){
addBot(wave===5&&queue===6?2:wave>1&&queue%3===0?1:0);queue--;spawn=wave===5?2.6:1.35-wave*.1
}
if(!queue&&!bots.length&&delay<=0){
if(wave===5){end('won');return}
delay=6;chosen=false;hp=Math.min(maxHP,hp+75);score+=300;announce('ĐÃ QUÉT SẠCH   +300',2.7);sound(370,1110,.48)
}
if((pathTime-=dt)<=0){paths();pathTime=.24}
for(let b of bots){
let {o,v,t,size}=b,dir=p.clone().sub(v),dist=dir.length();dir.normalize()
let clear=wallDist(v,dir)>dist
let pressure=(1+.045*(wave-1))*[.53,.72,.9,1,1.12,1.22][cfg.level]
let strafe=Math.sin(elapsed*(t===1?2.1:1.39)+b.seed)*[1.65,2.35,1.5][t]
let shift=V(-dir.z,0,dir.x).multiplyScalar(strafe)
if(clear){
let range=[9,5,12][t]
shift.addScaledVector(dir,clamp((dist-range)*1.2,-3.6,3))
if(b.cd<.44)shift.multiplyScalar(.31)
}
else{
let n=routes.reduce((a,c)=>a.distanceToSquared(v)<c.distanceToSquared(v)?a:c)
shift=(n.next||n).clone().sub(v).normalize().multiplyScalar(3.5)
}
for(let other of bots)if(other!==b&&other.v.distanceTo(v)<2.35)shift.addScaledVector(v.clone().sub(other.v).normalize(),2.5)
b.velocity.lerp(shift,1-Math.exp(-dt*8))
move(v,b.velocity.clone().multiplyScalar(dt*pressure*[1,1.32,.88][t]),t===2?.94:.63)
if(b.isBot){
 v.y=1.65*b.size+support(v)
 b.o.rotation.y=Math.atan2(-(p.x-v.x),-(p.z-v.z))
 const spd=clamp(b.velocity.length()/3.2,0,1)
 b.phase=(b.phase||0)+dt*9*spd
 b.blast=Math.max(0,(b.blast||0)-dt)
 Object.assign(b.rig,{phase:b.phase,stride:spd,pitch:clamp(Math.asin(clamp(dir.y,-1,1)),-.45,.45),weapon:b.w,ads:clear?.45:0,blast:b.blast,crouch:0,prone:0,slide:0,air:false,sprint:false,climbing:false,remaining:0,swap:0,pickup:0,action:0,actionAge:0,aimTarget:null})
 battlePose(b.rig)
 b.shade.position.set(v.x,support(v)+.014,v.z)
 b.flash-=dt
}else{
 b.lift=(b.lift||0)+(Math.min(3,support(p))-(b.lift||0))*Math.min(1,dt*2);v.y=(t===2?3:1.65)+Math.sin(elapsed*2.3+b.seed)*.32+b.lift*.79
 o.lookAt(p);o.rotateZ(.068*Math.sin(elapsed*2+b.seed)-.064*b.velocity.dot(V(-dir.z,0,dir.x)));b.shade.position.set(v.x,.014,v.z)
 b.flash-=dt;o.children.at(-1).scale.setScalar(b.flash>0?3:clear&&b.cd<.5?1.6+2.3*(1-b.cd*2):1.22)
}
b.cd=Math.max(clear?0:.52,b.cd-dt)
if(clear&&b.cd<=0){
b.cd=([2.55,1.85,1.1][t]-.096*wave+rand()*.6)*[2,1.5,1.2,1,.87,.74][cfg.level]
if(b.isBot)b.blast=.075
sound(520,70,.19,.085,'triangle')
const muzzlePos=b.isBot?v.clone().add(V(0,-.26*b.size,0)):v
for(let i=t===2?-1:0;i<=(t===2?1:0);i++){
let s=mesh(scene,ball,mat(0xffedaf,false),...muzzlePos.toArray());glow(s,0xff3612,0,0,0,1.55)
shots.push({o:s,v:dir.clone().applyAxisAngle(V(0,1,0),i*(t===2&&b.life<b.max/2?.24:.17)).multiplyScalar((6+wave*.64)*[.63,.8,.94,1.06,1.16,1.25][cfg.level]),time:6})
}
}
}
}
// All heights are measured at eye level. Only the player can step on cover.
let grabWindow=0,grabHint=false,climb=null,jumpQueue=0,canGrab=false,grounded=true,grace=0,landing=0,climbLock=0
let hasBoots=false,hasScope=false,airJumps=0,airDashes=0,airDashTime=0,airJumpFx=0,rocketEmit=0,jumpAnimTrigger=false
const jumpHeight=1.65,gravity=18,jumpSpeed=Math.sqrt(2*gravity*jumpHeight)
const eye=1.65
function resetMotion(){
 stance=crouch=prone=0;crouchLock=false
 slidePose=slideSpeed=slideLean=carry=slideQueue=boost=dash=0
 airDashTime=airJumpFx=rocketEmit=0;airJumps=hasBoots?1:0;airDashes=hasBoots?1:0
 climb=null;grabWindow=0;grabHint=false;canGrab=false;grounded=true;grace=jumpQueue=landing=climbLock=0
 for(let a of arms)a.glove.visible=a.sleeve.visible=false
}
function jetBurst(pos,count=8){
 const pal=bootVfx[cfg.load[6]||0]||bootVfx[0]
 sparks(pos,pal.sparkA,count)
 sparks(pos,pal.sparkB,Math.max(3,Math.ceil(count/2)))
 sound(240,680,.16,.18,'sawtooth');sound(920,170,.22,.22,'noise')
}
function support(v){
 let h=0
 for(let b of blocks)if(v.x>b.min.x-.44&&v.x<b.max.x+.44&&v.z>b.min.z-.44&&v.z<b.max.z+.44)h=Math.max(h,b.max.y)
 if(v===p){
  const feet=p.y-eye
  for(const b of peers.values()){
   if(!b.body.visible)continue
   const topY=b.body.position.y+.18
   if(Math.hypot(p.x-b.body.position.x,p.z-b.body.position.z)<.84&&topY<=feet+.44)h=Math.max(h,topY)
  }
  for(const b of bots){
   const topY=b.isBot?b.v.y+.18*b.size:b.v.y+.65*b.size
   const rad=b.isBot?.44*b.size:.65*b.size
   if(Math.hypot(p.x-b.v.x,p.z-b.v.z)<rad+.40&&topY<=feet+.44)h=Math.max(h,topY)
  }
 }
 return h
}
const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)}
// Air presses request a ledge, or trigger Jet Boots double-jump when equipped.
function requestJump(){
 if(mode!=='play'||!hp||climb||(lan&&winner))return
 if(grounded){stance=0;jumpQueue=.18;return}
 grabWindow=.22
 // Evaluate at input time before the next gravity step, including the last airborne frame.
 if(reachableLedge(V(),true)){latch(V());return}
 if(grace>0){jumpQueue=grace;return}
 if(hasBoots&&airJumps>0){
  airJumps--;airDashTime=0;vy=jumpSpeed*.96;airJumpFx=.32;canGrab=true;jumpAnimTrigger=true
  jetBurst(p.clone().add(V(0,-1.42,0)),8)
 }
}
function reachableLedge(v,manual){
 if(!manual&&(climbLock>0||vy< -3.5))return null
 const gaze=V(-Math.sin(yaw),0,-Math.cos(yaw))
 let best=null,rank=Infinity
 for(let b of blocks){
  const top=b.max.y
  // A late catch can pull up to the highest crate while the feet are still off the ground.
  const late=manual&&!grounded&&vy<0
  if(top>p.y+(late?1.36:.42)||top<p.y-eye+(manual?.01:.16))continue
  for(let axis of ['x','z'])for(let sign of [-1,1]){
   const side=axis==='x'?'z':'x',edge=(sign>0?b.min:b.max)[axis],gap=(edge-p[axis])*sign
   if(gap<.44||gap>(manual?1.04:.82)||p[side]<b.min[side]-.08||p[side]>b.max[side]+.08)continue
   const facing=gaze[axis]*sign
   if(facing<(manual?.47:.56)||(!manual&&v[axis]*sign<-.08))continue
   const normal=V();normal[axis]=sign
   const lip=p.clone();lip[axis]=edge;lip.y=top;lip[side]=clamp(lip[side],b.min[side]+.37,b.max[side]-.37)
   const reach=Math.hypot(gap,lip[side]-p[side])
   if(reach>1.1)continue
   const end=lip.clone().addScaledVector(normal,.69);end.y+=eye
   const cost=reach+.36*(1-facing)
   if(cost>=rank||support(end)!==top)continue
   best={lip,normal,end,start:p.clone(),time:0,duration:.64+Math.max(0,top+eye-p.y)*.095}
   rank=cost
  }
 }
 return best
}
function latch(v){
 const edge=reachableLedge(v,true)
 grabHint=!!edge
 climb=grabWindow>0?edge:canGrab?reachableLedge(v,false):null
 if(!climb)return false
 clearActions();stance=crouch=prone=0;grabHint=false;grabWindow=jumpQueue=slideQueue=carry=slidePose=airDashTime=0
 vy=boost=reload=kick=ads=0;canGrab=grounded=aim=tap=false
 $('ads').classList.remove('active')
 sound(690,70,.14,.3,'noise');sound(125,60,.14,.25)
 return true
}
function pullUp(dt){
 let a=climb,u=Math.min(1,(a.time+=dt)/a.duration),n=a.normal
 let pull=ease((u-.17)/.47),over=ease((u-.64)/.36)
 p.copy(a.start).lerp(a.lip.clone().addScaledVector(n,-.488),ease(u/.21))
 p.y=a.start.y+(Math.max(a.lip.y+.22,a.start.y)-a.start.y)*ease(u/.24)
 p.y+=(a.end.y-p.y)*pull
 p.lerp(a.end,over)
 let right=V(-n.z,0,n.x)
 const useFbxClimb=!!(fpFbx&&fpFbxSuit===cfg.load[0])
 for(let {glove,sleeve,s} of arms){
 let reach=ease((u-(s>0?.043:0))/.17)*(1-ease((u-.59)/.18))
 glove.visible=sleeve.visible=!useFbxClimb&&reach>.01&&activeCamera===cam
 let shoulder=p.clone().addScaledVector(right,s*.48).addScaledVector(n,-.36);shoulder.y-=.66
 glove.position.copy(shoulder).lerp(a.lip.clone().addScaledVector(right,s*.239).addScaledVector(n,.041),reach)
 glove.rotation.y=Math.atan2(-n.x,-n.z)
 let dir=glove.position.clone().sub(shoulder)
 sleeve.position.copy(shoulder);sleeve.scale.y=dir.length()
 sleeve.quaternion.setFromUnitVectors(V(0,1,0),dir.normalize())
 }
 if(u>=1){p.copy(a.end);resetMotion();landing=.21;climbLock=.08;sw=.18;sound(132,43,.19,.23)}
}
let stance=0,crouch=0,prone=0,crouchLock=false
function setStance(next){
 if(mode!=='play'||!grounded||!hp||climb||boost>0||trace||lan&&winner)return
 stance=stance===next?0:next
 if(stance!==1)crouchLock=false
 if(stance===2&&autoRun){autoRun=false;$('autoRun')?.classList.remove('active')}
 slideQueue=0
}
let slidePose=0,slideSpeed=0,slideLean=0,carry=0,slideQueue=0
const slideTime=.79,slideDrop=.68,slideCooldown=2.25
let friction=null
function stopSlideSound(){
 if(!friction)return
 try{friction.stop()}catch{}
 friction=null
}
function slideAudio(){
 if(!audio||!noise)return
 stopSlideSound()
 let src=audio.createBufferSource(),filter=audio.createBiquadFilter(),volume=audio.createGain(),t=audio.currentTime
 src.buffer=noise;filter.type='lowpass'
 filter.frequency.setValueAtTime(2300,t);filter.frequency.exponentialRampToValueAtTime(250,t+.77)
 volume.gain.setValueAtTime(.001,t);volume.gain.linearRampToValueAtTime(.22,t+.048);volume.gain.exponentialRampToValueAtTime(.006,t+.78)
 src.connect(filter);filter.connect(volume);volume.connect(out);src.start();src.stop(t+.79);friction=src
}
function currentMoveDir(){
 const m=V()
 const fwd=V(-Math.sin(yaw),0,-Math.cos(yaw)),right=V(Math.cos(yaw),0,-Math.sin(yaw))
 if(touch&&Math.hypot(axisX,axisZ)>.08){
  m.addScaledVector(right,axisX).addScaledVector(fwd,-axisZ)
 }else{
  if(keys.KeyW)m.add(fwd);if(keys.KeyS)m.sub(fwd)
  if(keys.KeyD)m.add(right);if(keys.KeyA)m.sub(right)
  if(!m.lengthSq()&&autoRun){
   const rYaw=freeBody?bodyYaw:yaw
   m.set(-Math.sin(rYaw),0,-Math.cos(rYaw))
  }
 }
 return m.lengthSq()>.01?m.normalize():null
}
function requestSlide(){
 if(mode!=='play'||climb||!hp||trace||lan&&winner)return
 if(boost>0){boost=0;slideQueue=0;return}
 if(!grounded){
  if(hasBoots&&airDashes>0&&airDashTime<=0){
   airDashes--;airDashTime=.38;stance=0;slideQueue=0;boost=0;carry=0
   const mv=currentMoveDir(),slideYaw=cfg.camera===1?bodyYaw:yaw
   if(mv)dashDir.copy(mv)
   else dashDir.set(-Math.sin(slideYaw),0,-Math.cos(slideYaw)).normalize()
   if(!freeBody)bodyYaw=Math.atan2(-dashDir.x,-dashDir.z)
   slideLean=clamp(.33+dashDir.dot(V(Math.cos(yaw),0,-Math.sin(yaw))),-1,1)
   vy=Math.max(.35,vy*.12)
   jetBurst(p.clone().add(V(0,-1.35,0)).addScaledVector(dashDir,-.32),10)
   slideAudio()
  }
  return
 }
 if(dash<.14){stance=0;slideQueue=.16}
}
function travel(dt,v){
 if(slideQueue>0&&grounded&&dash<=0&&!climb){
  slideQueue=0;boost=slideTime;dash=slideCooldown
  const slideYaw=cfg.camera===1?bodyYaw:yaw
  if(v.lengthSq()>.05)dashDir.copy(v).normalize()
  else dashDir.set(-Math.sin(slideYaw),0,-Math.cos(slideYaw)).normalize()
  if(!freeBody)bodyYaw=Math.atan2(-dashDir.x,-dashDir.z)
  slideLean=clamp(.33+dashDir.dot(V(Math.cos(yaw),0,-Math.sin(yaw))),-1,1)
  sound(120,44,.23,.21);slideAudio()
 }
 slideQueue-=dt
 const delta=V()
 if(airDashTime>0){
  if(v.lengthSq()>.05){
   const steering=v.clone().normalize()
   dashDir.lerp(steering,1-Math.exp(-dt*2.4)).normalize()
  }
  delta.copy(dashDir).multiplyScalar(dt*15.5)
  if((rocketEmit-=dt)<=0){
   rocketEmit=.032
   const pal=bootVfx[cfg.load[6]||0]||bootVfx[0]
   const trail=p.clone().add(V(0,-1.32,0)).addScaledVector(dashDir,-.34)
   sparks(trail,pal.sparkA,3);sparks(trail,pal.sparkB,2)
  }
 }else if(boost>0){
  let age=1-boost/slideTime
  slideSpeed=4.1+10.8*(1-age)**1.55
  if(v.lengthSq()>.05){
   const steering=v.clone().normalize(),alignment=steering.dot(dashDir)
   if(alignment<-.62&&age>.12)boost=0
   else dashDir.lerp(steering,1-Math.exp(-dt*2.55)).normalize()
  }
  if(boost>0)delta.copy(dashDir).multiplyScalar(dt*slideSpeed)
 }else if(!grounded&&carry>0){
  delta.copy(dashDir).multiplyScalar(carry*dt).addScaledVector(v,dt*2.25)
  carry*=Math.exp(-dt*1.33)
 }else delta.copy(v).multiplyScalar(dt*(aim?3.6:(keys.AltLeft||keys.AltRight)?3.4:6.5)*(1-.44*crouch-.78*prone))
 const old=p.clone()
 move(p,delta,.46)
 if(airDashTime>0){
  let actual=p.clone().sub(old)
  if(actual.lengthSq()<delta.lengthSq()*.15){airDashTime=0;sound(84,34,.12,.09)}
 }else if(boost>0){
  let actual=p.clone().sub(old)
  if(actual.lengthSq()<delta.lengthSq()*.12){boost=0;sound(84,34,.12,.09)}
  else if(actual.lengthSq()<delta.lengthSq()*.995){
   dashDir.copy(actual.normalize());boost*=.82
  }
 }
}
function locomotion(dt,v){
 landing=Math.max(0,landing-dt);climbLock-=dt;airJumpFx=Math.max(0,airJumpFx-dt)
 if(climb){pullUp(dt);return}
 // Integrate vertical physics at standing eye height, then apply the crouched posture.
 p.y+=slidePose*slideDrop+lowerBy(crouch,prone)
 if(!grounded&&grabWindow>0&&latch(v))return
 if(grounded)grace=.09;else grace-=dt
 if(jumpQueue>0&&grace>0&&climbLock<=0){
  if(boost>0){carry=Math.min(10.5,slideSpeed*.84);boost=0}
  canGrab=support(p)===0;vy=jumpSpeed;grounded=false;grace=grabWindow=jumpQueue=slideQueue=0;jumpAnimTrigger=true;sound(140,250,.14,.09)
 }
 jumpQueue-=dt
 travel(dt,v)
 if(!grounded&&grabWindow>0&&latch(v))return
 if(airDashTime>0){
  airDashTime=Math.max(0,airDashTime-dt)
  vy=0
  if(airDashTime<=0)carry=8.2
 }else{
  p.y+=(vy-.5*gravity*dt)*dt;vy-=gravity*dt
 }
 let floor=eye+support(p)
 if(p.y<=floor&&vy<=0){
  if(!grounded&&vy< -3){landing=.18;sound(116,41,.15,.19)}
  vy=0;p.y=floor;grounded=true;canGrab=grabHint=false;grabWindow=carry=airDashTime=0
  airJumps=hasBoots?1:0;airDashes=hasBoots?1:0
 }else{
  grounded=false
  if(boost>0){boost=0;carry=slideSpeed*.8}
  latch(v)
 }
 grabWindow=Math.max(0,grabWindow-dt)
 if(climb){slidePose=carry=0;return}
 const target=boost>0?ease(Math.min((slideTime-boost+dt)/.135,boost/.22)):0
 slidePose+=(target-slidePose)*(1-Math.exp(-dt*(target>slidePose?31:18)))
 if(slidePose<.001)slidePose=0
 if(!grounded||boost>0)stance=0
 const blend=1-Math.exp(-dt*(stance===2?10:16))
 crouch+=(Number(stance===1)-crouch)*blend
 prone+=(Number(stance===2)-prone)*blend
 if(crouch<.001)crouch=0
 if(prone<.001)prone=0
 p.y-=slidePose*slideDrop+lowerBy(crouch,prone)
}

function player(dt){
if(touch)touchLook(dt)
bloom=Math.max(0,bloom-dt*1.37);recoil*=Math.exp(-dt*9)
coreTime-=dt;cool-=dt;sw-=dt;pickup=Math.max(0,pickup-dt);dash-=dt;boost-=dt;hurt-=dt;hit-=dt;chain-=dt;ttl-=dt;kick=Math.max(0,kick-dt*7)
const firingNow=(shoot||kick>.04)&&weapon>=0&&weapon<3&&!climb&&reload<=0&&sw<=0&&pickup<=0
firePose+=((firingNow?1:0)-firePose)*(1-Math.exp(-dt*(firingNow?28:4.8)))
if(firePose<.002)firePose=0
if(reload>.38&&reload-dt<=.38)sound(930,160,.091,.16,"triangle")
if(reload>0&&(reload-=dt)<=0){ammo[weapon]=capacity[weapon];cool=0;sound(190,760,.1,.14,'square')}
let v=V((+!!keys.KeyD)-(+!!keys.KeyA),0,(+!!keys.KeyS)-(+!!keys.KeyW)).normalize().applyAxisAngle(V(0,1,0),yaw)
if(touch&&Math.hypot(axisX,axisZ)>.08)v=V(axisX,0,axisZ).applyAxisAngle(V(0,1,0),yaw)
else if(autoRun&&!v.lengthSq())v=V(0,0,-1).applyAxisAngle(V(0,1,0),freeBody?bodyYaw:yaw)
if(touch){const hide=lan||training||delay<=0||chosen;if($('choices').hidden!==hide)$('choices').hidden=hide}
if(training&&trace){
 v.set(0,0,0);yaw=clamp(yaw,-.86,.86);pitch=clamp(pitch,-.39,.46)
 jumpQueue=slideQueue=0
}else locomotion(dt,v)
if(boost<=0&&airDashTime<=0)stopSlideSound()
alignHold=Math.max(0,alignHold-dt)
if(!freeBody&&(aim||shoot||tap||action>0||pendingTurnStrike))alignHold=Math.max(alignHold,.36)
const alignAim=cfg.camera!==1||!!climb||(!freeBody&&(prone>.05||aim||ads>.05||shoot||tap||kick>0||action>0||alignHold>0||!!pendingTurnStrike))
if(climb)bodyYaw=yaw
else if(alignAim||v.lengthSq()>.02){
 const targetBodyYaw=alignAim?yaw:Math.atan2(-v.x,-v.z)
 const yawDiff=Math.atan2(Math.sin(targetBodyYaw-bodyYaw),Math.cos(targetBodyYaw-bodyYaw))
 const absDiff=Math.abs(yawDiff)
 // Realistic angular-velocity-capped pivot: smooth weighty turn for big angles, crisp tracking for small angles
 const maxRate=alignAim?(absDiff>.35?6.8:10.5):8.5
 const step=Math.min(absDiff,maxRate*dt,absDiff*(1-Math.exp(-dt*(alignAim?9.5:9))))
 bodyYaw+=Math.sign(yawDiff)*step
}
const turnErr=Math.abs(Math.atan2(Math.sin(yaw-bodyYaw),Math.cos(yaw-bodyYaw)))
if(pendingTurnStrike){
 pendingTurnStrike.ttl-=dt
 if(pendingTurnStrike.ttl<=0||climb||!hp)pendingTurnStrike=null
 else if((freeBody||turnErr<=.65)&&action===0&&cool<=0&&sw<=0){
  const h=pendingTurnStrike.heavy;pendingTurnStrike=null;strike(h)
 }
}
if(v.length()&&grounded&&boost<=0){walk+=dt*11;if((step-=dt)<0){step=.32;sound(95,41,.105,.13)}}
updateFocus(dt)
pitch=clamp(pitch,-1.36,1.36)
let arc=climb?Math.sin(pi*climb.time/climb.duration):0
let pkDip=pickup>0&&crouch<=.35&&prone<=.35?Math.sin(pi*clamp(1-pickup/pickupDuration,0,1)):0
const viewAds=freeBody?0:ads
cam.rotation.set(pitch+recoil-arc*.47-pkDip*.06-.036*Math.sin(landing*15)+focusX*ease(viewAds),yaw+focusY*ease(viewAds),arc*.032-slidePose*slideLean*.062*(1-viewAds*.84),'YXZ');cam.fov=cameraFov(cfg.camera===1?68:74,viewAds)+slidePose*(3+.43*slideSpeed)*(1-viewAds);cam.updateProjectionMatrix()
bob+=(Number(v.length()>0&&grounded&&boost<=0)-bob)*(1-Math.exp(-dt*12))
sway*=Math.exp(-dt*11)
let breath=Math.sin(elapsed*2.3)*.0026
hands.position.set((.247+sway+.011*Math.sin(walk)*bob)*(1-viewAds),-.275+(breath-.009*Math.cos(walk*2)*bob)*(1-viewAds)+viewAds*.1036,-.669+kick*.052)
let bank=slidePose*(1-viewAds)
hands.position.y-=bank*.032;hands.position.x-=bank*.056
hands.rotation.set(kick*.053*(1-.65*viewAds)-bank*.031,-sway*.42,-sway*.8+bank*.24)
if(autoRun&&weapon>=0&&weapon<3&&!aim&&!shoot&&!climb&&!crouch&&!prone&&reload<=0&&sw<=0&&bob>.1){
 const sr=bob
 hands.rotation.x+=.74*sr;hands.rotation.y-=.18*sr;hands.rotation.z-=.14*sr
 hands.position.x+=.07*sr;hands.position.y+=.06*sr
}
if(pickup>0&&crouch<=.35&&prone<=.35){
 hands.position.y-=pkDip*.26;hands.position.z-=pkDip*.12
 hands.rotation.x-=pkDip*.48;hands.rotation.z+=pkDip*.32
}else if(reload>0||sw>0){
let phase=reload>0?1-reload/(refill[weapon]||1):1-sw/.42
if(reload>0){
 let k=Math.pow(Math.max(0,Math.sin(pi*phase)),.7)
 hands.rotation.z=k*(weapon?.73:1.03)
 hands.rotation.x+=k*(.17+.09*Math.sin(phase*9))
 hands.position.y-=k*.155;hands.position.x-=k*.106;hands.position.z+=k*.076
}else{
 // Over-shoulder draw from top-right into forward ready stance
 let k=1-phase,e=k*k*(3-2*k)
 hands.position.x+=e*.24;hands.position.y+=e*.28;hands.position.z+=e*.22
 hands.rotation.x+=e*.92;hands.rotation.z-=e*.52
}
}
chainTimer-=dt
if(action){
 actionAge+=dt
 if(pendingPunch&&action===pendingPunch.action){
  const t=clamp(actionAge/durations[action],0,1)
  if(pendingPunch.blade){
   if(!pendingPunch.hit&&checkBladeContact(action,t))pendingPunch.hit=true
   if(!pendingPunch.fxPlayed&&action>=3&&t>=(action===4?.47:.35)){
    pendingPunch.fxPlayed=true
    if(!pendingPunch.hit){
     const fDir=V(0,0,-1).applyQuaternion(firingRotation())
     sparks(p.clone().addScaledVector(fDir,1.35),0xff9a24,10)
    }
   }
  }else if(pendingPunch.frag){
   if(!pendingPunch.released&&t>=.48){
    pendingPunch.released=true
    if(ammo[4]>0){
     ammo[4]--;sound(2200,490,.18,.28,'triangle')
     addFrag(++fragSerial,throwFrag(p,V(0,0,-1).applyQuaternion(firingRotation())))
    }
   }
  }else if(pendingPunch.punch){
   if(!pendingPunch.hit&&checkPunchContact(action,t))pendingPunch.hit=true
  }
 }
 if(actionAge>=durations[action]){
  const thrown=action===5,missedMelee=(pendingPunch?.blade||pendingPunch?.punch)&&!pendingPunch.hit
  if(missedMelee&&training)attempts++
  // A queued left click continues directly into the next section of the same clip.
  if(weapon===3&&action<3&&buffer.length)cool=0
  action=0;pendingPunch=null
  if(thrown&&training&&ammo[4]<=0){ammo[4]=capacity[4];owned[4]=true}
  if(thrown)change(lastGun)
 }
}
if(!climb&&(weapon<0||weapon>=3)&&buffer.length&&cool<=0&&sw<=0)strike(buffer.shift())
viewWeapon()
hands.visible=!climb;if(weapon>=0&&weapon<3&&!climb&&(shoot||tap)&&cool<=0&&reload<=0&&sw<=0&&pickup<=0&&(cfg.camera!==1||freeBody||turnErr<=.55)){tap=false;fire()}
if(weapon>=0&&weapon<3&&!climb&&!ammo[weapon]&&reload<=0&&sw<=0&&pickup<=0&&!(training&&trace))loadGun()
flash.position.z=weapon===2?-.39:-.94;flash.visible=false
}
let lan=false,socket=null,me=0,life=0,roster=[],peers=new Map(),winner='',resetIn=0,respawn=0,netTime=0,online=false
import {Peer} from 'peerjs'
import {createMatch} from './match.js'
const webRoom=location.protocol==='https:'
let peer=null,roomCode='',hosting=false,roomTimer,stopRoom=null
function inviteURL(){
 return location.href.split('#')[0]+'#room='+roomCode
}
function shutdown(){
 clearTimeout(roomTimer)
 let p=peer;peer=null;p?.destroy()
 stopRoom?.();stopRoom=null
}
const _enc=new TextEncoder(),_dec=new TextDecoder()
function _mqttStr(s){const b=_enc.encode(s);return [b.length>>8,b.length&255,...b]}
function _mqttLen(n){const o=[];do{let d=n&127;n>>=7;if(n>0)d|=128;o.push(d)}while(n>0);return o}
function _mqttPkt(type,body){return new Uint8Array([type,..._mqttLen(body.length),...body])}
function openWssRelay(onMsg,onReady,onFail){
 const brokers=['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt']
 let idx=0,ws=null,ping=0,wait=0,closed=false,ready=false,pid=1
 const ctrl={
  get bufferedAmount(){return ws?.bufferedAmount||0},
  sub:topic=>{if(ws?.readyState===1)ws.send(_mqttPkt(0x82,[(pid>>8)&255,pid++&255,..._mqttStr(topic),0]))},
  pub:(topic,msg)=>{if(ws?.readyState===1)ws.send(_mqttPkt(0x30,[..._mqttStr(topic),..._enc.encode(msg)]))},
  close:()=>{closed=true;clearInterval(ping);clearTimeout(wait);try{ws?.close()}catch{}}
 }
 function connectNext(){
  if(closed)return
  if(idx>=brokers.length){onFail();return}
  const url=brokers[idx++]
  let buf=new Uint8Array(0)
  try{ws=new WebSocket(url,['mqtt'])}catch{connectNext();return}
  ws.binaryType='arraybuffer'
  clearTimeout(wait)
  wait=setTimeout(()=>{if(!ready&&!closed){try{ws.close()}catch{};connectNext()}},6500)
  ws.onopen=()=>{
   const cid='vs7_'+Math.random().toString(36).slice(2,10)
   ws.send(_mqttPkt(0x10,[..._mqttStr('MQTT'),4,2,0,30,..._mqttStr(cid)]))
  }
  ws.onmessage=e=>{
   const chunk=new Uint8Array(e.data)
   const merged=new Uint8Array(buf.length+chunk.length)
   merged.set(buf);merged.set(chunk,buf.length);buf=merged
   let off=0
   while(off+2<=buf.length){
    const type=buf[off]>>4
    let mul=1,len=0,p=off+1,ok=false
    while(p<buf.length){const b=buf[p++];len+=(b&127)*mul;mul*=128;if(!(b&128)){ok=true;break}}
    if(!ok||p+len>buf.length)break
    const end=p+len
    if(type===2&&!ready){
     ready=true;clearTimeout(wait)
     ping=setInterval(()=>{if(ws?.readyState===1)ws.send(new Uint8Array([0xC0,0]))},15000)
     onReady()
    }else if(type===3){
     const tl=(buf[p]<<8)|buf[p+1]
     const topic=_dec.decode(buf.subarray(p+2,p+2+tl))
     const payload=_dec.decode(buf.subarray(p+2+tl,end))
     onMsg(topic,payload)
    }
    off=end
   }
   if(off>0)buf=buf.subarray(off)
  }
  ws.onerror=()=>{if(!ready&&!closed){clearTimeout(wait);try{ws.close()}catch{};connectNext()}}
  ws.onclose=()=>{
   clearInterval(ping);clearTimeout(wait)
   if(closed)return
   if(!ready)connectNext()
   else onFail()
  }
 }
 connectNext()
 return ctrl
}
function webSocketBridge(){
 let relay=null,reaper=0,retryJoin=0
 const guests=new Map()
 const cid=Math.random().toString(36).slice(2,10)
 const prefix='vs7/'+roomCode
 const closeAll=()=>{
  clearInterval(reaper);clearInterval(retryJoin);clearTimeout(roomTimer)
  if(relay){
   if(hosting)for(const gcid of guests.keys())relay.pub(prefix+'/s/'+gcid,'__closed__')
   else relay.pub(prefix+'/c/'+cid,'__bye__')
   relay.close();relay=null
  }
  for(const g of guests.values())g.remote.close()
  guests.clear()
  shutdown()
 }
 const ws={get bufferedAmount(){return hosting?0:relay?.bufferedAmount||0},readyState:0,close:closeAll,send:null}
 const fail=reason=>{if(socket===ws){leave(reason);networkMenu();$('tip').textContent=reason}}
 roomTimer=setTimeout(()=>fail('Không kết nối được. Kiểm tra mã phòng hoặc thử mạng khác.'),22000)
 function connectLocal(push){
  ws.readyState=1;ws.send=push
  ws.onopen()
 }
 function listen(handler,send,close,remote=false){
  const events={}
  const channel={readyState:1,get bufferedAmount(){return remote?relay?.bufferedAmount||0:0},on:(k,f)=>events[k]=f,send,close}
  handler(channel)
  return {input:s=>{if(typeof s==='string'&&s.length<4096)events.message?.(s)},close:()=>{channel.readyState=3;events.close?.()}}
 }
 let accept=null
 relay=openWssRelay((topic,payload)=>{
  if(socket!==ws)return
  if(hosting){
   const gcid=topic.slice(prefix.length+3)
   if(!gcid||gcid===cid)return
   if(payload==='__bye__'){
    const g=guests.get(gcid)
    if(g){g.remote.close();guests.delete(gcid)}
    return
   }
   let g=guests.get(gcid)
   if(!g){
    const remote=listen(accept,s=>relay?.pub(prefix+'/s/'+gcid,s),()=>{relay?.pub(prefix+'/s/'+gcid,'__full__');guests.delete(gcid)},true)
    g={remote,lastSeen:Date.now()}
    guests.set(gcid,g)
   }
   g.lastSeen=Date.now()
   g.remote.input(payload)
  }else{
   if(payload==='__full__')return fail('Phòng đã đủ 8 người.')
   if(payload==='__closed__')return fail('Chủ phòng đã đóng phòng.')
   clearTimeout(roomTimer);clearInterval(retryJoin)
   try{ws.onmessage({data:payload})}catch{}
  }
 },()=>{
  if(socket!==ws)return
  if(hosting){
   clearTimeout(roomTimer)
   stopRoom=createMatch({on:(k,handler)=>accept=handler},cfg.map)
   const self=listen(accept,s=>queueMicrotask(()=>{if(socket===ws)ws.onmessage({data:s})}),()=>fail('Phòng đã đóng.'))
   relay.sub(prefix+'/c/#')
   reaper=setInterval(()=>{
    const cut=Date.now()-12000
    for(const [gcid,g] of guests)if(g.lastSeen<cut){g.remote.close();guests.delete(gcid)}
   },4000)
   connectLocal(self.input)
  }else{
   relay.sub(prefix+'/s/'+cid)
   let lastJoin=''
   const sendToHost=s=>{if(s.includes('"type":"join"'))lastJoin=s;relay?.pub(prefix+'/c/'+cid,s)}
   setTimeout(()=>{
    if(socket!==ws)return
    connectLocal(sendToHost)
    retryJoin=setInterval(()=>{if(socket===ws&&!online&&lastJoin)relay?.pub(prefix+'/c/'+cid,lastJoin)},1800)
   },180)
  }
 },()=>fail('Mất kết nối máy chủ phòng trực tuyến. Hãy thử lại.'))
 return ws
}
import qr from 'qrcode-generator'
import jsQR from 'jsqr'
let lastCount=0,lastOnline=false
const qrCard=$('roomQR')
function showRoomQR(){
 if(pad.classList.contains('editing')){qrCard.hidden=true;return}
 qrCard.hidden=!(webRoom&&lan&&online&&mode==='pause')
 if(qrCard.hidden)return
 qrCard.classList.remove('waiting')
 const parent=innerWidth<=780?$('shareRoom'):document.body
 if(qrCard.parentNode!==parent)parent===document.body?parent.append(qrCard):parent.prepend(qrCard)
 const quickURL=inviteURL()+'&qr=1'
 if(qrCard.dataset.url===quickURL)return sizeQR()
 const code=qr(0,'M')
 code.addData(quickURL);code.make()
 const img=qrCard.querySelector('img')
 img.dataset.modules=code.getModuleCount()+8
 img.src=code.createDataURL(8,32)
 qrCard.querySelector('strong').textContent=roomCode
 qrCard.dataset.url=quickURL
 sizeQR()
}
addEventListener('resize',showRoomQR)
function sizeQR(){
 const img=qrCard.querySelector('img'),n=+img.dataset.modules
 const target=touch&&qrCard.classList.contains('waiting')?Math.min(innerHeight*.36,innerWidth*.20):Math.min(248,innerHeight*.48,innerWidth*.53)
 const size=n*Math.max(3,Math.floor(target*devicePixelRatio/n))/devicePixelRatio+'px'
 if(img.style.width!==size)img.style.width=size
}
function updateInvite(){
 showRoomQR()
 $('shareRoom').hidden=!(lan&&webRoom&&mode==='pause')
 if(!$('shareRoom').hidden){
  $('shareCode').textContent='MÃ PHÒNG  •  '+roomCode
  $('sharedURL').value=inviteURL()
  $('copyLink').textContent='SAO CHÉP LINK'
 }
}
$('copyLink').onclick=async()=>{
 try{await navigator.clipboard.writeText(inviteURL());$('copyLink').textContent='ĐÃ SAO CHÉP'}
 catch{$('sharedURL').select();document.execCommand('copy')}
}
$('createRoom').onclick=()=>{hosting=true;roomCode=Array.from(crypto.getRandomValues(new Uint8Array(7)),b=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b%32]).join('');joinMatch()}
$('join').onclick=()=>{
 hosting=false
 if(webRoom){
  roomCode=$('roomCode').value.trim().toUpperCase()
  if(!/^[A-Z0-9]{7}$/.test(roomCode)){$('tip').textContent='Nhập mã phòng 7 ký tự hoặc chọn Tạo phòng.';return}
 }
 joinMatch()
}
let qrStream=null,qrRaf=0
const qrDialog=$('qrScanner'),qrVideo=$('qrVideo'),qrStatus=$('qrStatus'),qrCanvas=document.createElement('canvas'),qrCtx=qrCanvas.getContext('2d',{willReadFrequently:true})
function stopQRScanner(){
 cancelAnimationFrame(qrRaf);qrRaf=0
 if(qrStream){for(const t of qrStream.getTracks())t.stop();qrStream=null}
 qrVideo.srcObject=null
 if(qrDialog.open)qrDialog.close()
}
function handleQRText(raw){
 const text=String(raw||'').trim()
 const match=text.match(/room=([A-Z0-9]{7})/i)||text.match(/^([A-Z0-9]{7})$/i)
 if(match&&webRoom){
  const code=match[1].toUpperCase()
  stopQRScanner()
  $('roomCode').value=code;roomCode=code;hosting=false
  joinMatch(true)
  return true
 }
 if(/^https?:\/\//i.test(text)){
  if(match){
   stopQRScanner()
   location.href=text
   return true
  }
  try{
   const u=new URL(text)
   if(u.port||u.hostname!==location.hostname){
    stopQRScanner()
    location.href=text
    return true
   }
  }catch{}
 }
 qrStatus.textContent='Mã QR không phải phòng Vanta Strike. Hãy thử lại.'
 return false
}
function scanQRFrame(){
 if(!qrDialog.open||!qrStream)return
 if(qrVideo.readyState>=2&&qrVideo.videoWidth>0){
  const w=Math.min(640,qrVideo.videoWidth),h=Math.round(w*qrVideo.videoHeight/qrVideo.videoWidth)
  if(qrCanvas.width!==w||qrCanvas.height!==h){qrCanvas.width=w;qrCanvas.height=h}
  qrCtx.drawImage(qrVideo,0,0,w,h)
  const img=qrCtx.getImageData(0,0,w,h)
  const hit=jsQR(img.data,w,h,{inversionAttempts:'dontInvert'})
  if(hit?.data&&handleQRText(hit.data))return
 }
 qrRaf=requestAnimationFrame(scanQRFrame)
}
async function openQRScanner(){
 const box=$('qrBox'),camBtn=$('qrCamBtn')
 box.hidden=false;camBtn.hidden=true
 qrStatus.textContent='Đang mở camera…'
 qrDialog.showModal()
 if(!navigator.mediaDevices?.getUserMedia){
  box.hidden=true;camBtn.hidden=!touch
  qrStatus.textContent=touch?'Kết nối LAN (HTTP) cần chụp qua camera máy. Nhấn "Chụp ảnh QR" hoặc chọn ảnh có sẵn.':'Trình duyệt không hỗ trợ camera trực tiếp trên HTTP. Hãy chọn ảnh QR bên dưới.'
  return
 }
 try{
  qrStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false})
  if(!qrDialog.open){stopQRScanner();return}
  qrVideo.srcObject=qrStream
  await qrVideo.play().catch(()=>{})
  qrStatus.textContent='Đưa mã QR phòng vào khung hình…'
  qrRaf=requestAnimationFrame(scanQRFrame)
 }catch{
  box.hidden=true;camBtn.hidden=!touch
  qrStatus.textContent=touch?'Không mở được camera trực tiếp. Nhấn "Chụp ảnh QR" để chụp mã QR hoặc chọn ảnh.':'Không mở được camera. Hãy cấp quyền camera hoặc chọn ảnh QR.'
 }
}
$('scanQR').onclick=openQRScanner
$('qrClose').onclick=stopQRScanner
qrDialog.addEventListener('cancel',stopQRScanner)
$('qrCamBtn').onclick=()=>$('qrCam').click()
$('qrFileBtn').onclick=()=>$('qrFile').click()
function decodeQRFile(e){
 const file=e.target.files?.[0];e.target.value=''
 if(!file)return
 const img=new Image(),url=URL.createObjectURL(file)
 img.onload=()=>{
  const scale=Math.min(1,1024/Math.max(img.width,img.height))
  const w=Math.max(1,Math.round(img.width*scale)),h=Math.max(1,Math.round(img.height*scale))
  qrCanvas.width=w;qrCanvas.height=h
  qrCtx.drawImage(img,0,0,w,h)
  URL.revokeObjectURL(url)
  const data=qrCtx.getImageData(0,0,w,h)
  const hit=jsQR(data.data,w,h,{inversionAttempts:'attemptBoth'})
  if(!hit?.data)qrStatus.textContent='Không tìm thấy mã QR trong ảnh này.'
  else handleQRText(hit.data)
 }
 img.onerror=()=>{URL.revokeObjectURL(url);qrStatus.textContent='Không đọc được ảnh.'}
 img.src=url
}
$('qrCam').onchange=$('qrFile').onchange=decodeQRFile
if(webRoom){
 $('multi').textContent='NHIỀU NGƯỜI　 /　 ONLINE'
 $('network').querySelector('h2').textContent='Phòng trực tuyến'
 $('network').querySelector('p').textContent='Chủ phòng giữ tab mở. Quét QR khi chờ hoặc nhấn Esc / Ⅱ để mời thêm bạn. Kết nối WSS mã hóa xuyên tường lửa Wi-Fi & 4G.'
 $('roomCode').value=new URLSearchParams(location.hash.slice(1)).get('room')||''
 $('roomCode').hidden=$('createRoom').hidden=$('scanQR').hidden=false
}


function networkMenu(){
$('home').hidden=true;$('network').hidden=false;$('invite').hidden=true;$('tip').textContent=''
let hosted=location.protocol==='http:'&&!document.querySelector('meta[name=vanta-local]')
$('join').hidden=$('nickname').hidden=!(hosted||webRoom)
$('address').textContent=webRoom?'Tạo phòng mới hoặc nhập mã của bạn bè.':hosted?'Phòng  •  '+location.host:'Mở Vanta Strike LAN trên Desktop để tạo hoặc vào phòng chơi cùng mạng Wi-Fi.'
}
$('multi').onclick=networkMenu
$('cancel').onclick=()=>{if(lan)leave();else menu()}
$('leave').onclick=()=>leave()
async function joinMatch(fromQR=false){
if(lan)return
if(!touch||navigator.userActivation?.isActive)enableAudio()
frames.length=0;displayed=null;previousView=null;clockSync=playout();inputSeq=netTime=0;wire=1;training=trace=false;lan=true;life=me=0;online=false;roster=[];winner='';resetIn=respawn=0
let ws=socket=webRoom?webSocketBridge():new WebSocket('ws://'+location.host)
ws.onopen=()=>ws.send(JSON.stringify({type:'join',wire:2,name:$('nickname').value,load:cfg.load,primary:cfg.primary,map:cfg.map}))
ws.onmessage=e=>{if(ws!==socket)return
let m
try{m=decodeState(JSON.parse(e.data))}catch{return}
if(m)receive(m)}
ws.onclose=e=>{if(ws===socket)leave(e.code===4001?'Phòng đã đủ 8 người.':'Đã ngắt kết nối với phòng LAN.')}
try{await engage()}catch{}
if(mode!=='play')start()
}
function leave(msg=''){
let ws=socket;socket=null;lan=online=lastOnline=false;ws?.close()
for(let b of peers.values())scene.remove(b.body,b.shade)
peers.clear();mode='menu';if(document.pointerLockElement)document.exitPointerLock?.();goHome();$('tip').textContent=msg
}
const frames=[]
let displayed=null,previousView=null,clockSync=playout(),wire=1,inputSeq=0
function queueFrame(m){
 const last=frames.at(-1)
 if(last&&(last.seq>=m.seq||m.at<last.at))return false
 clockSync.push(m.at,performance.now())
 frames.push(m)
 if(frames.length>24)frames.shift()
 return true
}
function presentFrame(dt=.016){
 const last=frames.at(-1)
 if(!last)return
 const time=clockSync.time(performance.now(),last.at,webRoom)
 let i=frames.findIndex(f=>f.at>=time)
 if(i<0)i=frames.length-1
 const hi=frames[i],lo=frames[Math.max(0,i-1)]
 const t=hi.at===lo.at?1:clamp((time-lo.at)/(hi.at-lo.at),0,1)
 displayed=[lo.seq,hi.seq,t]
 const stepDt=clamp(dt,.001,.05)
 for(const [id,b] of peers){
  const end=hi.list.find(a=>a.id===id)
  if(!end){b.body.visible=b.shade.visible=false;continue}
  showPeer(b,samplePose(lo.list.find(a=>a.id===id),end,t),stepDt)
 }
}
function showPeer(b,a,dt=.016){
 const pos=b.body.position
 const snap=!b._placed||b.life!==a.life||pos.distanceToSquared(V(a.x,a.y,a.z))>20
 if(snap){
  pos.set(a.x,a.y,a.z)
  b.body.rotation.y=a.yaw
  b._placed=true
 }else{
  const kPos=1-Math.exp(-dt*(webRoom?16:24))
  const kRot=1-Math.exp(-dt*(webRoom?15:22))
  pos.x+=(a.x-pos.x)*kPos;pos.y+=(a.y-pos.y)*kPos;pos.z+=(a.z-pos.z)*kPos
  const dy=Math.atan2(Math.sin(a.yaw-b.body.rotation.y),Math.cos(a.yaw-b.body.rotation.y))
  b.body.rotation.y+=dy*kRot
 }
 b.shade.position.set(pos.x,support(pos)+.014,pos.z)
 b.body.visible=b.shade.visible=!!a.hp
 if(a.hp)motionSound(b,a)
 let climbLip=null,climbRight=null,climbHandYaw=0
 if(a.climbing&&Array.isArray(a.climbLip)&&Array.isArray(a.climbN)){
  const [nx,nz]=a.climbN
  climbLip=V(...a.climbLip).addScaledVector(V(nx,0,nz),.041).sub(pos).applyAxisAngle(V(0,1,0),-a.yaw)
  climbRight=V(-nz,0,nx).applyAxisAngle(V(0,1,0),-a.yaw)
  climbHandYaw=Math.atan2(-nx,-nz)-a.yaw
 }
 Object.assign(b,{life:a.life,weapon:a.w,owned:a.owned,action:a.action,actionAge:a.actionAge,phase:a.phase||0,stride:a.stride||0,air:a.air,sprint:!!a.sprint,
  boots:!!a.boots,airDash:a.airDash||0,doubleJump:a.doubleJump||0,
  slide:a.slide||0,prone:a.prone||0,crouch:a.crouch||0,climbing:a.climbing,climbU:a.climbU||0,climbLip,climbRight,climbHandYaw,
  remaining:a.reload||0,swap:a.sw||0,pickup:a.pk||0,ads:a.ads||0,pitch:a.pitch,blast:a.blast||0})
 battlePose(b)
 if(b.fbx){
  const moving=(a.stride||0)>.06
  const running=moving&&!a.ads&&!(a.crouch>.3)&&(a.stride||0)>.45
  b.fbx.update(dt,{walls:mapWalls,moveSide:a.moveSide||0,moveFwd:a.moveFwd??1,moving,running,sprinting:!!a.sprint,air:!!a.air,jumpTrig:!!a.air&&!b._wasAir,crouch:a.crouch||0,prone:a.prone||0,slide:a.slide||0,weapon:a.w,grip:b.grip,backRack:b.backRack,root:b.root,thrusters:b.thrusters,boots:!!a.boots,climbing:!!a.climbing,climbU:a.climbU||0,aiming:(a.ads||0)>.1||(a.blast||0)>0,firing:(a.blast||0)>.01,reloading:(a.reload||0)>0,swapping:(a.sw||0)>0,pickup:a.pk||0,action:a.action||0,actionAge:a.actionAge||0})
  b._wasAir=!!a.air
 }
 updateSlashArc(b.slashArc,a.w,a.action,a.actionAge,false)
 if(b.flareJet)b.flareJet.visible=false
}
function shotView(){
 const aim=V(0,0,-1).applyQuaternion(firingRotation())
 return {view:displayed||null,aim:aim.toArray(),x:p.x,y:p.y,z:p.z,yaw:freeBody?bodyYaw:yaw,pitch:cam.rotation.x,crouch,prone,phase:walk,stride:bob,air:!grounded,slide:slidePose}
}

function motionAxes(){
    const inX=touch&&Math.hypot(axisX,axisZ)>.08?axisX:(+!!keys.KeyD)-(+!!keys.KeyA)
    const inZ=touch&&Math.hypot(axisX,axisZ)>.08?axisZ:(+!!keys.KeyS)-(+!!keys.KeyW)
    const mv=V(inX,0,inZ).applyAxisAngle(V(0,1,0),yaw)
    if(!mv.lengthSq()&&autoRun)mv.set(-Math.sin(freeBody?bodyYaw:yaw),0,-Math.cos(freeBody?bodyYaw:yaw))
    else if(mv.lengthSq())mv.normalize()
    const moveFwd=mv.x*-Math.sin(bodyYaw)+mv.z*-Math.cos(bodyYaw)
    const moveSide=mv.x*Math.cos(bodyYaw)+mv.z*-Math.sin(bodyYaw)
    return {moveFwd,moveSide}
}
function transmit(type,extra={}){
if(!online||socket?.readyState!==1||!hp||winner)return
if(type==='move'&&socket.bufferedAmount>8192)return
const packet={type,inputSeq:++inputSeq,...motionAxes(),action,life,x:p.x,y:p.y,z:p.z,yaw:(type==='fire'&&!freeBody)?yaw:bodyYaw,freeBody,sprint:autoRun&&bob>.1&&!aim&&!shoot&&!crouch&&!prone,boots:hasBoots,airDash:Math.round(clamp(airDashTime/.38,0,1)*100)/100,doubleJump:Math.round(clamp(airJumpFx/.32,0,1)*100)/100,pitch:cam.rotation.x,w:weapon,crouch,prone,phase:walk,stride:bob,air:!grounded,slide:slidePose,climbing:!!climb,climbU:climb?Math.round(clamp(climb.time/climb.duration,0,1)*100)/100:0,climbLip:climb?[Math.round(climb.lip.x*100)/100,Math.round(climb.lip.y*100)/100,Math.round(climb.lip.z*100)/100]:null,climbN:climb?[climb.normal.x,climb.normal.z]:null,ads:Math.round(ads*100)/100,sw:Math.max(0,Math.round(sw*1000)/1000),pk:Math.max(0,Math.round(pickup*1000)/1000),reload:Math.max(0,reload),...(type==='fire'?shotView():{}),...extra}
socket.send(JSON.stringify(wire===2&&type==='move'?encodeMove(packet):packet))
}
function soldier(a){
let suitId=a.load?.[0]||0,suit=suitFrom(a.load||[0,0,0]),g=suit.root
g.traverse(c=>{if(c.isMesh){c.castShadow=false;c.receiveShadow=false}})
scene.add(g)
const flare=group(suit.grip,0,.02,-.64)
const flareJet=makeJet(suit.grip);flareJet.position.set(0,.02,-.64);flareJet.material.color.setHex(vfxFor(suitId).muzzle)
const armorParts=bodyHitParts(suit)
flare.visible=false;g.position.set(a.x,a.y,a.z)
return {...suit,suit:suitId,load:a.load||[0,0,0,0,0,0],flareJet,slashArc:makeWorldSlash(suit.torso),armorParts,mag:suit.grip.getObjectByName('Magazine'),body:g,flare,shade:shadow(scene,a.x,a.z,2.5),phase:0,blast:0}
}
// The host resolves each pellet only once. Both views fly the exact same AAA 3D bullet from muzzle to contact.
function showShot(m){
 if(mode!=='play')return
 const own=m.id===me,b=peers.get(m.id),skin=m.skin??(own?cfg.load[m.w+1]:b?.load?.[m.w+1])??0
 const sniper=isBarret(m.w,own?cfg.load:b?.load)
 const count=projectileCount(m.w,skin),w=count>1
 if(!own){
  if(!b)return
  b.blast=.075
  remoteSound(b.body.position,w?'shotgun':m.w===2?'pistol':'rifle')
 }
 if(!Array.isArray(m.paths)||m.paths.length!==count)return
 const tip=b?.grip.children[m.w]?.userData.muzzle
 const src=own?muzzle():tip?b.grip.localToWorld(V(...tip)):b.flare.getWorldPosition(V())
 const pal=weaponVfx(m.w,skin)
 const speed=sniper?140:m.w===0?95:m.w===2?85:78
 for(const path of m.paths){
  if(!Array.isArray(path)||path.length!==4||!path.every(Number.isFinite))continue
  const end=V(...path),kind=path[3],distance=src.distanceTo(end)
  if(distance>125)continue
  if(distance<.2){
   if(kind===1){markShot(end,w);sparks(end,pal.tracer,2)}
   continue
  }
  const o=makeBulletMesh(pal,sniper,m.w)
  o.position.copy(src)
  o.lookAt(end)
  const duration=Math.max(.02,distance/speed)
  fxObj(o,V(),duration)
  const f=fx[fx.length-1]
  f.tracer={src:src.clone(),end,kind,w,pal}
  advanceTracer(f)
 }
}
function advanceTracer(f){
 const {src,end}=f.tracer
 const u=clamp(1-f.time/f.max,0,1)
 f.o.position.lerpVectors(src,end,u)
 f.o.lookAt(end)
}
function receive(m){
if(m.type==='welcome'){wire=m.wire===2?2:1;me=m.id;return}
if(m.type==='pickup'){pickupWeapon(m.w,m.ammo);return}
if(m.type==='swing'){
 const b=peers.get(m.id)
 if(b&&mode==='play')remoteSound(b.body.position,m.action===5?'reload':'slash')
 return
}
if(m.type==='burst'){removeFrag(m.id);if(mode==='play')explode(V(...m.pos),m.suit??0);return}
if(m.type==='shot')return showShot(m)
if(m.type==='hit'){
if(m.from===me){
const victim=peers.get(m.to)
if(m.damage&&victim)impactTag(victim.body.position.clone().add(V(0,.13,0)),m.damage,m.head,m.kill,m.to)
hit=.16;critical=!!m.head;sound(920,570,.1);if(m.kill){lastHit=elapsed;streak=1;announce('HẠ  •  '+m.victim)}}
if(m.to===me){if(m.origin)incomingFrom(V(...m.origin).sub(p));hurt=.46;sound(250,47,.28,.36,'triangle');if(m.kill)announce(m.name+' đã hạ bạn',2.5)}
return
}
if(m.type!=='state'||mode==='menu')return
if(m.seq&&!queueFrame(m))return
if(Number.isInteger(m.map)&&m.map!==currentMap)applyMap(m.map)
if(m.bombs)syncFrags(m.bombs)
if(m.pickups)syncGroundGuns(m.pickups)
winner=m.winner;resetIn=Math.ceil(m.reset/1000)
roster=m.list.sort((a,b)=>b.kills-a.kills||a.deaths-b.deaths)
for(let [id,b] of peers)if(!roster.some(a=>a.id===id)){
scene.remove(b.body,b.shade);peers.delete(id)
}
for(let a of roster){
if(a.id===me){
if(life!==a.life){
life=a.life;hasBoots=false;hasScope=false;firePose=0;resetMotion();clearActions();owned=startOwned();weapon=startWeapon(cfg.primary);lastGun=2;p.set(a.x,a.y,a.z);yaw=bodyYaw=a.yaw;pitch=vy=reload=kick=dash=boost=sw=pickup=cool=ads=recoil=bloom=0
ammo=[capacity[0],capacity[1],capacity[2],1,0];shoot=tap=aim=autoRun=false;ttl=0;if(touch)resetPad()
}
if(typeof a.boots==='boolean')hasBoots=a.boots
if(typeof a.scope==='boolean')hasScope=a.scope
if(Number.isInteger(a.owned)){
 for(let i=0;i<5;i++)owned[i]=!!(a.owned&(1<<i))
 if(weapon>=0&&!owned[weapon])weapon=a.w
}
if(Number.isInteger(a.grenades))ammo[4]=a.grenades
if(!a.hp||winner){previousView=null;stopSlideSound();resetMotion()};hp=a.hp;kills=a.kills;respawn=Math.ceil(a.dead/1000);online=true
continue
}
if(!peers.has(a.id))peers.set(a.id,soldier(a))
if(!m.seq)showPeer(peers.get(a.id),a)
}
if(webRoom&&(roster.length!==lastCount||online!==lastOnline)){lastCount=roster.length;lastOnline=online;showRoomQR()}
}
function multiplayer(dt){
elapsed+=dt
if(hp&&online&&!winner)player(dt)
else{hurt-=dt;ttl-=dt;hit-=dt;shoot=tap=false}
hands.visible=!!hp&&online&&!winner&&!climb
if((netTime-=dt)<=0){netTime=Math.max(0,netTime+(webRoom?.04:.024));transmit('move')}
for(let i=fx.length-1;i>=0;i--){
 let f=fx[i]
 if((f.time-=dt)<=0){
  if(f.tracer){
   const {end,kind,w,pal}=f.tracer
   if(kind===1){
    const onBarrier=Math.abs(end.x)>20.1||Math.abs(end.z)>20.1
    sparks(end,onBarrier?0x72fff1:pal.tracer,onBarrier?5:2)
    markShot(end,w)
   }else if(kind===2)sparks(end,0xffc879,3)
  }
  scene.remove(f.o);fx.splice(i,1)
 }else if(f.tracer)advanceTracer(f)
 else f.o.position.addScaledVector(f.v,dt)
}
}
function standings(txt,rect,x,y,a,dark){
let status=!online?'ĐANG KẾT NỐI…':winner?winner+' thắng  •  Ván mới sau '+resetIn+'s':!hp?'HỒI SINH SAU '+respawn+'s':roster.length<2?'ĐỢI ĐỐI THỦ  •  '+(webRoom?roomCode:location.host):''
if(status){rect(x-235,148,470,45,dark);txt(status,x,177,17,a,'center')}
if(keys.Tab||winner||!hp){
rect(x-202,208,404,62+roster.length*32,dark)
txt('BẢNG ĐIỂM',x-178,238,16,a);txt('HẠ     BỊ HẠ',x+174,238,14,a,'right')
roster.forEach((b,i)=>{
let c=b.id===me?a:'white',yy=273+32*i
txt((i+1)+'   '+b.name,x-177,yy,16,c);txt(b.kills,x+103,yy,16,c);txt(b.deaths,x+162,yy,16,c)
})
}
}

// One local solo checkpoint. Save plain data, never rendering objects.
const slot='vanta.solo.2'
let checkpoint=null,requested='',untilSave=0,saveFailed=false
const fields='yaw pitch vy hp score kills wave queue spawn delay weapon cool reload kick dash boost hurt hit streak chain ads walk ttl elapsed beat step lastHit sw bloom recoil sway bob mod grace landing climbLock slidePose slideSpeed slideLean carry'.split(' ')
const vec=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite)
function valid(d){
 return d?.version===2&&fields.every(k=>Number.isFinite(d[k]))&&d.hp>0&&d.hp<=maxHP&&d.wave>=0&&d.wave<=5&&[-1,0,1,2,3,4].includes(d.weapon)&&[0,1,2,3,4,5].includes(d.level)&&vec(d.pos)&&vec(d.dir)&&Array.isArray(d.ammo)&&[2,5,6].includes(d.ammo.length)&&d.ammo.every(Number.isFinite)&&Array.isArray(d.bots)&&d.bots.length<=6&&d.bots.every(b=>[0,1,2].includes(b.t)&&vec(b.pos)&&vec(b.vel)&&[b.life,b.cd,b.seed,b.lift].every(Number.isFinite))&&Array.isArray(d.shots)&&d.shots.every(q=>vec(q.pos)&&vec(q.vel)&&Number.isFinite(q.time))&&Array.isArray(d.drops)&&d.drops.every(vec)&&(!d.climb||['start','end','lip','normal'].every(k=>vec(d.climb[k]))&&Number.isFinite(d.climb.time)&&d.climb.duration>0)
}
try{let d=JSON.parse(localStorage.getItem(slot));if(valid(d))checkpoint=d}catch{}
function snapshot(){
 if(lan||training||!hp||!['play','pause'].includes(mode))return
 const d={version:2,map:currentMap,stance,crouch,prone,easy,enemyType,hasBoots,hasScope,damageRule:300,level:cfg.level,when:Date.now(),pos:p.toArray(),dir:dashDir.toArray(),ammo:ammo.slice(),owned:owned.slice(),ground:[...groundGuns.values()].map(g=>[g.id,g.w,g.x,g.z,g.rot,g.skin,g.ammo]),frags:[...grenades.values()].map(f=>[...f.pos.toArray(),...f.v.toArray(),f.fuse]),notice,critical,chosen,grounded,canGrab,
 yaw,pitch,vy,hp,score,kills,wave,queue,spawn,delay,weapon,cool,reload,kick,dash,boost,hurt,hit,streak,chain,ads,walk,ttl,elapsed,beat,step,lastHit,sw,bloom,recoil,sway,bob,mod,grace,landing,climbLock,slidePose,slideSpeed,slideLean,carry,
 climb:climb&&{time:climb.time,duration:climb.duration,start:climb.start.toArray(),end:climb.end.toArray(),normal:climb.normal.toArray(),lip:climb.lip.toArray()},
 bots:bots.map(b=>({t:b.t,pos:b.v.toArray(),vel:b.velocity.toArray(),life:b.life,cd:b.cd,seed:b.seed,lift:b.lift||0,flash:b.flash})),
 shots:shots.map(b=>({pos:b.o.position.toArray(),vel:b.v.toArray(),time:b.time})),drops:drops.map(o=>o.position.toArray())}
 if(!valid(d)){saveFailed=true;return}
 checkpoint=d;untilSave=2
 try{localStorage.setItem(slot,JSON.stringify(d));saveFailed=false}catch{saveFailed=true}
}
function resumeSolo(d){
 easy=d.easy===true;enemyType=d.enemyType==='bot'?'bot':'drone';hasBoots=d.hasBoots===true;hasScope=d.hasScope===true;airJumps=hasBoots?1:0;airDashes=hasBoots?1:0;airDashTime=airJumpFx=0;stance=d.stance||0;crouch=d.crouch||0;prone=d.prone||0
 if(Number.isInteger(d.map)&&maps[d.map])applyMap(d.map)
 cfg.level=d.level;$('level').selectedIndex=d.level
 ;({yaw,pitch,vy,hp,score,kills,wave,queue,spawn,delay,weapon,cool,reload,kick,dash,boost,hurt,hit,streak,chain,ads,walk,ttl,elapsed,beat,step,lastHit,sw,bloom,recoil,sway,bob,mod,grace,landing,climbLock,slidePose,slideSpeed,slideLean,carry,chosen,critical,notice,grounded,canGrab}=d)
 ammo=capacity.slice(0,5).map((n,i)=>d.ammo[i]??n);owned=Array.isArray(d.owned)&&d.owned.length===5?d.owned.map(Boolean):d.weapon<2?[true,true,true,true,true]:startOwned();lastGun=weapon>=0&&weapon<3&&owned[weapon]?weapon:2
 clearGroundGuns();groundSerial=0
 if(Array.isArray(d.ground))for(const g of d.ground)if(Array.isArray(g)&&g.length>=5&&g.every(Number.isFinite)){groundSerial=Math.max(groundSerial,g[0]);createGroundGun(...g)}
 else if(!owned[0]||!owned[1])spawnGroundGuns()
 if(Array.isArray(d.frags))for(let q of d.frags)if(Array.isArray(q)&&q.length===7&&q.every(Number.isFinite))addFrag(++fragSerial,{pos:V(...q.slice(0,3)),v:V(...q.slice(3,6)),fuse:q[6]})
 if(weapon===4&&!ammo[4])weapon=lastGun
 if(!touch&&stance===1)stance=0
 ads=0;p.fromArray(d.pos);dashDir.fromArray(d.dir)
 if(d.climb){climb={...d.climb};for(let k of ['start','end','lip','normal'])climb[k]=V(...d.climb[k])}
 for(let a of d.bots){
  addBot(a.t);let b=bots.at(-1)
  b.v.fromArray(a.pos);b.velocity.fromArray(a.vel)
  for(let key of ['life','cd','seed','lift','flash'])b[key]=a[key]
  b.o.lookAt(p);b.shade.position.set(b.v.x,.014,b.v.z)
 }
 for(let b of bots)b.life=d.damageRule===300?clamp(b.life,1,b.max):b.max
 for(let a of d.shots){
  let o=mesh(scene,ball,mat(0xffedaf,false),...a.pos);glow(o,0xff3612,0,0,0,1.55)
  shots.push({o,v:V(...a.vel),time:a.time})
 }
 for(let a of d.drops)makeDrop(V(...a))
 pathTime=0;untilSave=2
}
function makeDrop(pos){
 let o=group(scene);box(o,ink,0,0,0,.68,.68,.68)
 for(let k=0;k<2;k++)box(o,cyan,0,0,0,k?.18:.52,k?.52:.18,.71,false)
 glow(o,cyan,0,0,0,1.7);o.position.copy(pos);drops.push(o)
}
function clearWorld(){
 impacts.length=incoming.length=0;flareAge=1
 clearActions();for(const id of grenades.keys())removeFrag(id);clearGroundGuns()
 healTime=0;for(let m of marks)m.visible=false
 stopSlideSound()
 for(let a of [bots,fx,shots,bullets,drops]){for(let b of a){scene.remove(b.o||b);if(b.shade)scene.remove(b.shade)}a.length=0}
 resetMotion();keys={};shoot=aim=tap=false
}
function goHome(){
 if(lan){leave();return}
 if(mode==='pause'&&!training)snapshot()
 clearWorld();mode='menu';training=trace=false;requested='';menu()
}
function newSolo(){ $('soloPick').showModal() }
let selectedEasy=false,selectedEnemy='drone'
function chooseSolo(value){
 selectedEasy=value;$('soloPick').close()
 $('enemyPick').showModal()
}
function chooseEnemy(type){
 selectedEnemy=type;$('enemyPick').close()
 if(checkpoint){$('replace').showModal();return}
 requested='new';enter(false)
}
$('easy').onclick=()=>chooseSolo(true);$('hard').onclick=()=>chooseSolo(false);$('soloBack').onclick=()=>$('soloPick').close()
$('enemyDrone').onclick=()=>chooseEnemy('drone');$('enemyBot').onclick=()=>chooseEnemy('bot');$('enemyBack').onclick=()=>{$('enemyPick').close();$('soloPick').showModal()}
$('accept').onclick=()=>{$('replace').close();requested='new';enter(false)}
$('keep').onclick=()=>$('replace').close()
$('homeBtn').onclick=goHome
$('newGame').onclick=newSolo
addEventListener('pagehide',()=>{if(mode==='play')snapshot()})
addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='play'&&performance.now()>=snipHold)end('pause')})


function menu(){
document.body.classList.toggle('playing',mode==='play')
updateInvite()
$('inspect').hidden=mode==='pause'
$('invite').hidden=true
rack.hidden=mode!=='play'||training&&trace;loot.hidden=true;fragBtn.hidden=rack.hidden;pad.hidden=!touch||mode!=='play';$('rank').hidden=!lan
resetPad()

$('train').hidden=mode==='pause'
$('train').textContent=training?'CHỌN BÀI LUYỆN':'HUẤN LUYỆN　 /　 2 BÀI'
$('network').hidden=true;$('multi').hidden=mode==='pause';$('leave').hidden=!lan

$('panel').hidden=mode==='play';$('settings').hidden=true;$('home').hidden=false;$('tip').textContent=''
$('level').disabled=$('map').disabled=mode==='pause'
$('title').innerHTML=({menu:'VANTA<br><em>STRIKE</em>',pause:'TẠM<br><em>DỪNG</em>',lost:'THẤT<br><em>BẠI</em>',won:'CHIẾN<br><em>THẮNG</em>'})[mode]||''
$('desc').textContent=mode==='menu'?'Giữ đỉnh tháp qua 5 đợt tấn công và tiêu diệt drone chỉ huy. Chọn bắn toàn thân hoặc chỉ bắn lõi trắng khi bắt đầu trận.':mode==='pause'?'Đợt '+wave+' / 5　 •　 '+score+' điểm':kills+' mục tiêu　 /　 '+score+' điểm　 /　 '+Math.floor(elapsed)+' giây'
$('record').textContent=$('level').selectedOptions[0].text.toUpperCase()+'　 /　 KỶ LỤC   '+cfg.records[cfg.level]
$('go').innerHTML=(mode==='menu'?'CHƠI ĐƠN  •  ĐẤU MÁY':mode==='pause'?'TIẾP TỤC':'CHƠI LẠI')+'<span>→</span>'
if(training){
$('title').innerHTML=mode==='pause'?'TẠM<br><em>DỪNG</em>':'KẾT<br><em>QUẢ</em>'
$('desc').textContent=kills+' mục tiêu  •  '+accurate+'/'+attempts+' phát trúng lõi  •  '+accuracy()+'% chính xác'
$('record').textContent='KỶ LỤC HUẤN LUYỆN   /   '+cfg.practiceBest+' MỤC TIÊU'
if(mode!=='pause')$('go').innerHTML='CHƠI ĐƠN  •  ĐẤU MÁY<span>→</span>'
}
pad.classList.toggle('tracking',training&&trace)
if(training&&trace){
 $('title').innerHTML=traceDone?'HOÀN<br><em>THÀNH</em>':'TẠM<br><em>DỪNG</em>'
 $('desc').textContent=kills+' / '+goal+' điểm bám  •  '+accuracy()+'% chính xác  •  '+elapsed.toFixed(1)+' giây'
 $('record').textContent=cfg.bestTrace?'NHANH NHẤT   /   '+cfg.bestTrace.toFixed(1)+' GIÂY':'BẮN THEO LÕI TRẮNG TỚI HẾT 3 ĐƯỜNG'
}
const paused=mode==='pause',canLoad=mode==='menu'&&!!checkpoint
$('newGame').hidden=!(canLoad||paused&&!training&&!lan)
$('homeBtn').hidden=mode==='menu'||lan
$('leave').textContent='RỜI PHÒNG  /  MÀN HÌNH CHÍNH'

$('go').innerHTML=(paused||canLoad?'CHƠI TIẾP':'CHƠI MỚI')+'<span>→</span>'
if(canLoad){
 const d=checkpoint
 $('desc').textContent=(d.easy?'Dễ':'Khó')+'   •   '+$('level').options[d.level].text+'   •   Đợt '+Math.max(1,d.wave)+'/5   •   '+d.hp+' HP   •   '+d.score+' điểm'
 $('record').textContent='LẦN LƯU CUỐI   /   '+new Date(d.when).toLocaleString('vi-VN')
}
if(paused&&!lan&&!training)$('record').textContent='ĐÃ LƯU   /   '+hp+' HP    •    '+kills+' MỤC TIÊU'
if(saveFailed&&!lan&&!training)$('record').textContent='Chưa lưu được trên thiết bị. Hãy giữ tab này mở.'
if(lan){$('title').innerHTML=webRoom?'ĐẤU<br><em>MẠNG</em>':'ĐẤU<br><em>LAN</em>';$('desc').textContent='Trận đấu vẫn tiếp tục khi bạn mở menu.';$('record').textContent=''}
}
function end(state){
if(state!=='pause')sound(state==='won'?290:240,state==='won'?1170:32,.9,.36,'triangle')
releaseCrouch();buffer=[];mode=state;keys={};tap=shoot=aim=false
if(!lan&&!training){
 if(state==='pause')snapshot()
 else{checkpoint=null;saveFailed=false;try{localStorage.removeItem(slot)}catch{}}
}
grabWindow=jumpQueue=slideQueue=0;stopSlideSound();if(!lan&&!training)cfg.records[cfg.level]=Math.max(cfg.records[cfg.level],score);save();if(document.pointerLockElement)document.exitPointerLock?.();menu()
}
function start(){
let resume=requested==='resume'&&checkpoint&&!lan&&!training
let fresh=mode!=='pause'||requested==='new'
if(requested==='new'){easy=selectedEasy;enemyType=selectedEnemy}
requested=''
if(fresh){
clearWorld()
if(!lan&&!resume)applyMap(training?0:cfg.map)
p.set(0,1.65,9);hp=maxHP;ammo=training?capacity.slice(0,5):[capacity[0],capacity[1],capacity[2],1,0];lastHit=-5
score=kills=wave=queue=spawn=weapon=cool=reload=kick=dash=boost=hurt=hit=streak=chain=ads=firePose=walk=elapsed=beat=step=sw=pickup=vy=yaw=bodyYaw=pitch=pathTime=0
coreTime=0;hasBoots=training;hasScope=training;freeBody=false;bodyZoom=1;$('freeBody')?.classList.remove('active');resetMotion();owned=training?[true,true,true,true,true]:startOwned();weapon=training?(trace?0:cfg.primary):startWeapon(cfg.primary);lastGun=weapon>=0&&weapon<3&&owned[weapon]?weapon:2;bloom=recoil=sway=bob=mod=0;chosen=true;delay=lan?0:2;if(training){attempts=accurate=delay=0;stage=-1;ttl=0;clearGroundGuns();groundSerial=0;if(trace)beginTrack();else{spawnGroundGuns();drill(0)}}
else if(!lan){if(!resume)spawnGroundGuns();announce(maps[currentMap].name.toUpperCase(),1.9)}else ttl=0
}
if(resume)resumeSolo(checkpoint)
mode='play';if(fresh&&!resume)snapshot();menu();hero.visible=false;hands.visible=!climb
}
for(let id of ['map','level','fps','quality','vol','sens','camera']){
let el=$(id),key=id==='fps'?'checked':el.tagName==='SELECT'?'selectedIndex':'value'
el[key]=cfg[id];el.oninput=()=>{cfg[id]=id==='fps'?el.checked:+el[key];save();if(id==='quality')resize();if(id==='map')applyMap(cfg.map);if(out)out.gain.value=cfg.vol/100}
}
applyMap(cfg.map)
$('cfg').onclick=()=>{$('settings').hidden=false;$('home').hidden=true}
$('guideBtn').onclick=()=>$('guide').showModal()
$('guideClose').onclick=()=>$('guide').close()
$('back').onclick=menu
const screenBtn=$('screenBtn'),rootScreen=document.documentElement
function updateFull(){
 const full=!!(document.fullscreenElement||document.webkitFullscreenElement)
 const available=!!(rootScreen.requestFullscreen||rootScreen.webkitRequestFullscreen)&&document.fullscreenEnabled!==false
 screenBtn.hidden=full||!available
 $('full').hidden=!available
 $('full').textContent=full?'THOÁT TOÀN MÀN HÌNH':'TOÀN MÀN HÌNH'
}
async function goFull(){
 try{
  if(document.fullscreenElement||document.webkitFullscreenElement)await (document.exitFullscreen||document.webkitExitFullscreen).call(document)
  else await (rootScreen.requestFullscreen||rootScreen.webkitRequestFullscreen).call(rootScreen)
 }catch{if(mode==='play')announce('KHÔNG THỂ MỞ TOÀN MÀN HÌNH');else $('tip').textContent='Trình duyệt chưa cho phép mở toàn màn hình.'}
 updateFull()
}
screenBtn.onclick=$('full').onclick=goFull
for(const type of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(type,updateFull)
updateFull()
$('train').onclick=()=>$('lessons').showModal()
$('classic').onclick=()=>{$('lessons').close();enter(true,false)}
$('tracking').onclick=()=>{$('lessons').close();enter(true,true)}
$('lessonBack').onclick=()=>$('lessons').close()
$('go').onclick=()=>{
 if(mode==='pause'){requested='';enter(training)}
 else if(mode==='menu'&&checkpoint){requested='resume';enter(false)}
 else newSolo()
}
async function enter(practice,follow=mode==='pause'&&trace){
training=practice;trace=practice&&follow
try{enableAudio();await engage()}catch{start()}}
let snipHold=0
document.onpointerlockchange=()=>{if(document.pointerLockElement){snipHold=0;if(mode!=='play')start()}else if(mode==='play'&&performance.now()>=snipHold)end('pause')}
onblur=()=>{if(mode==='play'){if(performance.now()<snipHold){keys={};shoot=tap=false;return}end('pause')}}
oncontextmenu=e=>e.preventDefault()
onmousemove=e=>{if(!touch&&mode==='play'){let k=.000024*cfg.sens*aimSpeed();sway=clamp(sway-e.movementX*.00032,-.032,.032);yaw-=e.movementX*k;pitch-=e.movementY*k}}
onmousedown=e=>{if(!touch&&mode==='play'){if(weapon<0){if(e.button===0||e.button===2)queueStrike(e.button===2);return}if(weapon>=3){if(weapon===4&&e.button===2)change(lastGun);else if(e.button===0||e.button===2)queueStrike(e.button===2);return}if(e.button===0){shoot=true;tap=cool<=.065&&reload<=0&&sw<=0};if(e.button===2)aim=true}}
onmouseup=e=>{if(touch)return;if(!e.button)shoot=false;if(e.button===2)aim=false}
function change(n){
 if(training&&trace||climb||mode!=='play'||weapon===n)return
 if(n===-1){
  if(weapon>=0&&weapon<3&&owned[weapon])lastGun=weapon
  clearActions();aim=shoot=tap=false;ads=0;$('ads').classList.remove('active')
  weapon=-1;reload=0;sw=.22;kick=0;sound(360,160,.1,.12,'triangle')
  return
 }
 if(!owned[n]){announce('CHƯA NHẶT '+weaponName(n),.8);return}
 if(n===4&&!ammo[4]){announce('ĐÃ HẾT LỰU ĐẠN',.8);return}
 if(weapon>=0&&weapon<3&&owned[weapon])lastGun=weapon
 clearActions();aim=shoot=tap=false;ads=0;$('ads').classList.remove('active')
 weapon=n;reload=0;sw=.42;kick=0;sound(440,120,.15,.15,'triangle')
}
onwheel=e=>{if(mode!=='play')return;if(freeBody&&cfg.camera===1){bodyZoom=clamp(bodyZoom+Math.sign(e.deltaY)*.12,.42,1.85);return}cycle(e.deltaY<0?-1:1)}
onkeydown=e=>{if(mode!=='play')return;if(e.code==='PrintScreen'||((e.metaKey||keys.MetaLeft||keys.MetaRight)&&(e.shiftKey||e.code==='ShiftLeft'||e.code==='ShiftRight'||e.code==='KeyS'))){snipHold=performance.now()+8000;keys[e.code]=true;return}if(e.code==='Tab'||(e.ctrlKey&&['KeyW','KeyA','KeyS','KeyD','KeyE','KeyR','KeyY','KeyF','KeyG','KeyC','KeyZ','KeyT','KeyV','Digit1','Digit2','Digit3','Digit4','Digit5'].includes(e.code)))e.preventDefault();keys[e.code]=true;if(['ControlLeft','ShiftLeft','KeyC','KeyZ'].includes(e.code)){
 e.preventDefault()
 if(!e.repeat){
  if(e.code==='ShiftLeft'){if(!e.metaKey&&!keys.MetaLeft&&!keys.MetaRight)requestSlide()}
  else if(e.code==='ControlLeft'){if(touch||stance!==1){crouchLock=false;setStance(1)}}
  else if(e.code==='KeyC'){setStance(1);crouchLock=stance===1}
  else setStance(2)
 }
}if(e.code==='Space'&&!e.repeat){e.preventDefault();requestJump()}
if(delay>0&&!chosen&&['KeyQ','KeyE'].includes(e.code)){
chosen=true
if(e.code==='KeyQ'){mod++;announce('TĂNG TỐC ĐỘ BẮN')}
else{hp=maxHP;announce('ĐÃ HỒI ĐẦY MÁU')}
sound(400,900,.25)
}
if(e.code==='KeyS'&&autoRun){autoRun=false;$('autoRun')?.classList.remove('active')}
if(e.code==='KeyT'&&!e.repeat&&!document.fullscreenElement)goFull()
if(e.code==='KeyF'&&!e.repeat)requestPickup()
if(e.code==='KeyR'&&!e.repeat)toggleAutoRun()
if(e.code==='KeyY'&&!e.repeat)toggleFreeBody()
if(e.code==='KeyE'&&!e.repeat&&!(delay>0&&!chosen))loadGun()
if(e.code==='KeyG'&&!e.repeat)dropWeapon()
if(/^Digit[1-5]$/.test(e.code)){
 const slot=+e.code.at(-1)-1
 change(slot===3?(owned[3]?3:-1):slot)
}
if(e.code==='Escape'||e.code==='KeyP')end('pause')
}
function releaseCrouch(){if(!touch&&stance===1&&!crouchLock)stance=0}
onkeyup=e=>{keys[e.code]=false;if(e.code==='ControlLeft')releaseCrouch()}
addEventListener('blur',()=>{releaseCrouch();keys={};aim=shoot=tap=false;buffer=[]})
menu()


if(webRoom&&/^[A-Z0-9]{7}$/.test($('roomCode').value)){
 $('network').classList.add('joining')
 networkMenu()
 $('address').textContent='Đã nhận lời mời • Nhấn Vào phòng để chơi.'
 if(touch&&new URLSearchParams(location.hash.slice(1)).get('qr')==='1'){
  addEventListener('pointerdown',enableAudio,{once:true})
  $('join').click()
 }else $('join').focus({preventScroll:true})
}
$('cancel').addEventListener('click',()=>$('network').classList.remove('joining'))
if(location.protocol==='http:'&&!document.querySelector('meta[name=vanta-local]')&&(touch||location.hash==='#lan'))networkMenu()
let fps=60
function drawInstruments(c,w,h,txt,rect,a,dark,red){
 const x=w/2,y=h/2,edge=Math.max(.01*w,10),top=12
 const mapCfg=getHud('hudMap'),mapScale=clamp(mapCfg?.size||100,60,180)/100
 const mapAlpha=1-clamp(mapCfg?.fade||0,0,90)/100
 const s=Math.min(.17*w,h*.29)*mapScale
 const mapX=mapCfg?.x!=null?mapCfg.x*w-s/2:edge,mapY=mapCfg?.y!=null?mapCfg.y*h-s/2:top
 // North-up bearings and a player-centered rotating tactical map.
 c.save()
 c.globalAlpha=mapAlpha
 c.translate(mapX+s/2,mapY+s/2)
 c.beginPath();c.roundRect(-s/2,-s/2,s,s,7);c.fillStyle='#081626d4';c.fill()
 c.strokeStyle='#d6eeff8c';c.lineWidth=2;c.stroke();c.clip()
 const scale=s/43
 c.rotate(yaw)
 c.scale(scale,scale);c.translate(-p.x,-p.z)
 rect(-20,-20,40,40,'#273c50')
 for(let j=-20;j<=20;j+=5){rect(j,-20,.13,40,'#9fc4dc35');rect(-20,j,40,.13,'#9fc4dc35')}
 for(const b of blocks){
  let dx=b.max.x-b.min.x,dz=b.max.z-b.min.z
  rect(b.min.x+.35,b.min.z+.45,dx,dz,'#060e17')
  rect(b.min.x,b.min.z,dx,dz,'#92acba')
  rect(b.min.x,b.min.z,dx,.29,'#d5e6ed')
 }
 c.translate(p.x,p.z);c.rotate(-yaw)
 c.beginPath();c.moveTo(0,0);c.lineTo(-13,-20);c.lineTo(13,-20);c.closePath();c.fillStyle='#8cfff033';c.fill()
 c.rotate(yaw)
 function blip(v,color){
  let dx=v.x-p.x,dz=v.z-p.z,k=Math.min(1,19/Math.max(.1,Math.hypot(dx,dz)))
  c.save();c.translate(k*dx,k*dz);c.rotate(pi/4-yaw);rect(-1.05,-1.05,2.1,2.1,'#10212c');rect(-.81,-.81,1.62,1.62,color);c.restore()
 }
 for(let b of peers.values())if(b.body.visible)blip(b.body.position,red)
 for(let b of bots)blip(b.v,red)
 for(let o of drops)blip(o.position,'#87ffa8')
 for(let g of groundGuns.values())blip(V(g.x,0,g.z),g.w===0?'#6ef7ff':g.w===1?'#ffb05c':g.w===2?'#9be0ff':g.w===3?'#ff7da0':g.w===5?'#55f6ff':g.w===6?'#ff7660':'#c4ff7a')
 for(let f of grenades.values())blip(f.pos,'#ffd567')
 c.restore()
 c.save();c.globalAlpha=mapAlpha
 txt('▲',mapX+s/2,mapY+s/2+6,22,a,'center')
 const tag=lan?(webRoom?'NET':'LAN')+'   '+roster.length+'/8':training?'HUẤN LUYỆN':'ĐỢT  '+Math.max(1,wave||1)+'/5'
 const stat=lan?kills+'/10':training?Math.max(0,Math.ceil(120-elapsed))+'s':'CÒN '+((queue||0)+bots.length)
 rect(mapX,mapY+s-1,s,32,dark);rect(mapX,mapY+s-1,4,32,a)
 txt(tag,mapX+10,mapY+s+21,15,a)
 txt(stat,mapX+s-9,mapY+s+21,16,'white','right')
 const readout=lan?'ĐUA 10 ĐIỂM':training?kills+' BIA  •  '+accuracy()+'%':(easy?'DỄ':'KHÓ')+'   /   '+String(score||0).padStart(6,'0')
 txt(readout,mapX+3,mapY+s+51,15)
 if(cfg.fps)txt(Math.round(fps)+' FPS',mapX+s+12,mapY+s,14,a)
 if(!training&&chain>0)txt('×'+streak,mapX+s+27,mapY+s+47,20,'#ffd58a','center')
 c.restore()
 const killsCfg=getHud('hudKills'),kScale=clamp(killsCfg?.size||100,60,180)/100
 const rackReserve=touch?Math.max(182,95+64/U):Math.min(306,Math.max(220,W*.21))/U+28/U
 const kx=killsCfg?.x!=null?killsCfg.x*w-44*kScale:w-rackReserve-94
 const ky=killsCfg?.y!=null?killsCfg.y*h-17*kScale:top+3
 c.save();c.globalAlpha=1-clamp(killsCfg?.fade||0,0,90)/100;c.translate(kx,ky);c.scale(kScale,kScale)
 rect(0,0,89,34,'#260e1bcc')
 rect(86,0,3,34,red)
 txt('HẠ',10,23,15,'#ffb7ac');txt(String(kills||0).padStart(2,'0'),78,25,22,'white','right')
 c.restore()
 const heading=((-yaw*180/pi)%360+360)%360
 const dirs=['N','NE','E','SE','S','SW','W','NW']
 c.save();c.translate(x,top)
 const fade=c.createLinearGradient(-210,0,210,0)
 fade.addColorStop(0,'#08132400');fade.addColorStop(.25,'#08132496');fade.addColorStop(.75,'#08132496');fade.addColorStop(1,'#08132400')
 rect(-210,0,420,45,fade)
 for(let j=Math.floor(heading/5)-12;j<=Math.floor(heading/5)+12;j++){
  const deg=(j*5+360)%360,px=(j*5-heading)*3.5
  c.globalAlpha=clamp((208-Math.abs(px))/45,0,1)
  rect(px,4,1.8,deg%15===0?11:5,'#fff')
  if(deg%15===0)txt(deg%45===0?dirs[deg/45]:deg,px,35,deg%45===0?18:14,deg%45===0?a:'white','center')
 }
 c.restore()
 txt('▼',x,top+10,15,'#ffdd83','center')
 if(lan&&mode==='play')standings(txt,rect,x,y,a,dark)
 if(training&&!trace)txt(['BIA TĨNH','BIA DI ĐỘNG','ĐỔI CỰ LY'][stage]+'    •    '+accurate+' / '+attempts+' PHÁT',x,79,15,a,'center')
 if(!training&&!lan&&coreTime>0){
  for(let i=0;i<3;i++)rect(x-24+i*17,y+34,14,4,i<lastCore?a:'#48526a')
 }
 const boss=bots.find(b=>b.t===2)
 if(boss){rect(x-150,65,300,6,dark);rect(x-150,65,300*boss.life/boss.max,6,red);txt(boss.isBot?'TRÙM CUỐI SENTINEL':'DRONE CHỈ HUY',x,89,13,'white','center')}
 drawRack(weapon??cfg.primary,ammo??capacity)
}
function drawVitals(c,x,h,txt,rect,a,dark,red){
 const vCfg=getHud('hudVitals'),vScale=clamp(vCfg?.size||100,60,180)/100
 const shown=hp==null?maxHP:healTime>0?Math.min(hp,healFrom+healGain*ease((1.35-healTime)/.56)):hp
 const vx=vCfg?.x!=null?vCfg.x*(x*2):x,vy=vCfg?.y!=null?vCfg.y*h:h-53
 const left=-148,base=0
 c.save()
 c.globalAlpha=1-clamp(vCfg?.fade||0,0,90)/100
 c.translate(vx,vy);c.scale(vScale,vScale)
 const bg=c.createLinearGradient(left-92,0,left+375,0)
 bg.addColorStop(0,'#06132300');bg.addColorStop(.28,'#06132391');bg.addColorStop(.7,'#06132391');bg.addColorStop(1,'#06132300')
 rect(left-92,base-30,467,58,bg)
 txt('✚',left-20,base+11,25,healTime>0?'#7fffc7':'white','center')
 txt('HP   '+Math.ceil(shown)+' / '+maxHP,left,base-8,17)
 const gearTag=(hasBoots?'⚡ GIÀY':'')+(hasBoots&&hasScope?' • ':'')+(hasScope?'◎ 2X':'')
 const label=airDashTime>0?'LƯỚT KHÔNG':stance===2?'NẰM':stance===1?'NGỒI':boost>0?'TRƯỢT':autoRun?'TỰ CHẠY':dash>0?dash.toFixed(1)+' s':gearTag
 txt(label,left+296,base-8,15,airDashTime>0?'#ffad42':a,'right')
 rect(left-2,base-2,300,14,'#101926df')
 rect(left,base,296,10,'#873c4295')
 rect(left,base,296*shown/maxHP,10,hp<maxHP*.3?red:'#fff')
 if(healTime>0){
  c.shadowBlur=10;c.shadowColor='#69ffac'
  rect(left+healFrom*(296/maxHP),base,Math.max(0,(shown-healFrom)*(296/maxHP)),10,'#63ffb0')
  txt('+'+healGain+' HP',60,base-21-(1.35-healTime)*16,20,'#7dffba','center')
 }
 rect(left,base+15,296,4,'#1e304a');rect(left,base+15,296*clamp(1-(dash||0)/slideCooldown,0,1),4,a)
 c.restore()
}

// Draw once at HUD pixel density. Keep the actual aiming point at the camera centre.
let lensCache
function renderOptic(c,w,h){
 if(freeBody||!hasOptic()||ads<=.46||!hp)return
 const alpha=ease(clamp((ads-.46)/.54,0,1))
 const radius=Math.min(h*.477,w*.405),size=Math.min(2048,Math.ceil(radius*U*D*1.32)*2)
 if(!lensCache||lensCache.width!==size){
  lensCache=document.createElement('canvas')
  lensCache.width=lensCache.height=size
  const g=lensCache.getContext('2d'),scale=size/1320
  g.translate(size/2,size/2);g.scale(scale,scale)
  function disk(r,fill){
   g.beginPath();g.arc(0,0,r,0,2*pi);g.fillStyle=fill;g.fill()
  }
  function stops(gradient,colors){
   colors.forEach((color,i)=>gradient.addColorStop(i/(colors.length-1),color))
   return gradient
  }
  const steel=stops(g.createLinearGradient(-360,-500,380,510),['#080a0c','#65727a','#131a1e','#060709','#30383e','#08090b','#66737c','#16191e'])
  const dial=stops(g.createLinearGradient(0,-95,0,95),['#080b0d','#586169','#191e23','#060709','#0e1012','#000'])
  for(const s of [-1,1]){
   g.save();g.scale(s,1)
   g.fillStyle=dial;g.beginPath();g.roundRect(534,-99,108,198,23);g.fill()
   for(let x=585;x<=632;x+=6){
    g.fillStyle='#0007';g.fillRect(x,-91,3,182)
    g.fillStyle='#ffffff20';g.fillRect(x+3,-82,1,164)
   }
   g.restore()
  }
  for(let j=0;j<8;j++){
   g.rotate(pi/4)
   g.fillStyle=steel;g.beginPath();g.roundRect(-56,-585,112,55,14);g.fill()
  }
  disk(569,'#08090b');disk(565,steel);disk(555,'#030506');disk(546,steel)
  disk(538,'#13080a');disk(532,stops(g.createLinearGradient(-400,-380,370,500),['#4b1215','#ac3826','#300709','#5b1414','#a13425']))
  disk(523,'#180909');disk(516,steel);disk(513,'#030405')
  g.globalCompositeOperation='destination-out';disk(500,'black');g.globalCompositeOperation='source-over'
  const glass=g.createRadialGradient(0,0,245,0,0,501)
  for(const [at,color] of [[0,'#02080c00'],[.7,'#03071018'],[.94,'#02040768'],[1,'#010205e0']])glass.addColorStop(at,color)
  disk(501,glass)
  for(let j=0;j<4;j++){
   g.rotate(pi/2)
   g.fillStyle='#08090bc9';g.fillRect(-1.25,5,2.5,208)
   g.fillStyle='#030406f5';g.fillRect(-4.5,205,9,296)
  }
  g.shadowColor='#ff2515';g.shadowBlur=9*scale;disk(4.2,'#e41611');disk(1.4,'#ff9263')
 }
 c.save();c.translate(w/2,h/2);c.globalAlpha=alpha
 const r=radius*(1+.115*(1-alpha))
 c.beginPath();c.rect(-w/2,-h/2,w,h);c.arc(0,0,r*1.06,0,2*pi)
 c.fillStyle='rgba(3,6,11,.77)';c.fill('evenodd')
 const half=r*1.32
 c.drawImage(lensCache,-half,-half,2*half,2*half)
 c.restore()
}
function zoomPower(w=weapon,skin=cfg.load[w+1]){
 if(hasOptic(w))return 2
 if(w===1)return 1.45
 if(w===0)return 1.35
 return w===2?1.25:1
}
function aimSpeed(){return 1+(1/zoomPower()-1)*ease(freeBody?0:ads)}
function cameraFov(base,t){
 return 360/pi*Math.atan(Math.tan(base*pi/360)/(1+(zoomPower()-1)*ease(t)))
}
function display(preview=false){
const c=ctx,a='#67fff1',red='#ff664c',dark='#090d20cf',w=W/U,h=H/U,x=w/2,y=h/2
c.save();c.scale(U,U)
function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
function txt(s,x,y,n=15,col='white',align='left'){c.font='700 '+n+'px Segoe UI,Arial';c.textAlign=align;c.fillStyle='#050617cc';c.fillText(s,x+1,y+1);c.fillStyle=col;c.fillText(s,x,y)}
let grad=c.createRadialGradient(x,y,h*.28,x,y,w*.63);grad.addColorStop(0,'transparent');grad.addColorStop(1,hurt>0?'rgba(255,25,41,'+(.54*clamp(hurt/.32,0,1))+')':hp<maxHP*.3?'#a500165d':'#07071c85');rect(0,0,w,h,grad)
if(preview){
 drawInstruments(c,w,h,txt,rect,a,dark,red)
 drawVitals(c,x,h,txt,rect,a,dark,red)
 c.restore();return
}
if(training&&trace){drawTrack(c,w,h,txt,rect,a,dark);c.restore();return}
renderOptic(c,w,h)
drawInstruments(c,w,h,txt,rect,a,dark,red)
drawFeedback(c,x,y)
if(boost>0||airDashTime>0){
 let f=airDashTime>0?1:slidePose*slideSpeed/15
 c.save();c.globalAlpha=f*.43
 for(let side of [-1,1])for(let i=0;i<10;i++){
 let u=(elapsed*2.6+i*.618)%1,yy=(i*113)%h
 c.beginPath();c.moveTo(x+side*x*(.75+.27*u),y+(yy-y)*(.71+.34*u))
 c.lineTo(x+side*x*(.8+.28*u),y+(yy-y)*(.76+.34*u));c.strokeStyle=airDashTime>0?(bootVfx[cfg.load[6]||0]||bootVfx[0]).line:'#9ffff4';c.lineWidth=1.3;c.stroke()
 }
 c.restore()
}
if(grabHint&&!climb&&hp&&!(lan&&winner)){
 rect(x-111,y+31,222,30,dark)
 txt(touch?'NHẢY   •   BÁM MÉP':'SPACE   •   BÁM MÉP',x,y+51,14,a,'center')
}
if(climb){rect(x-77,y+56,154,4,dark);rect(x-77,y+56,154*climb.time/climb.duration,4,a);txt(climb.time<.23?'BÁM MÉP':'LEO LÊN',x,y+46,13,a,'center')}
if(ttl>0){rect(x-184,93,368,44,dark);txt(notice,x,122,19,a,'center')}
if(delay>0&&wave){
rect(x-228,150,456,64,dark)
txt('ĐỢT TIẾP THEO SAU  '+Math.ceil(delay)+'s',x,174,14,'white','center')
txt(chosen?'ĐÃ NHẬN TIẾP TẾ':'[Q]  TĂNG TỐC ĐỘ BẮN     /     [E]  HỒI ĐẦY MÁU',x,199,15,a,'center')
}
for(let b of bots){
let d=b.v.clone().sub(p),angle=Math.atan2(d.x,-d.z)+yaw
if(Math.cos(angle)<.52&&d.length()<13){
c.save();c.translate(x,y);c.rotate(angle);txt('▲',0,-155,16,red,'center');c.restore()
}}
drawVitals(c,x,h,txt,rect,a,dark,red)
if(touch){
 $('crouch').classList.toggle('active',stance===1);$('prone').classList.toggle('active',stance===2)
 $('autoRun').classList.toggle('active',autoRun)
 const btn=pad.querySelector('[data-act=dash]')
 btn.classList.toggle('cooling',grounded?dash>0&&boost<=0:!(hasBoots&&airDashes>0))
 btn.classList.toggle('active',boost>0||airDashTime>0)
 $('dropBtn').classList.toggle('cooling',weapon<0||(training&&trace))
 $('ads').classList.remove('cooling')
 pad.querySelector('[data-act=reload]').classList.toggle('cooling',weapon<0||weapon>=3||reload>0||ammo[weapon]>=capacity[weapon])
}
if(lan&&(keys.Tab||winner||!hp)){c.restore();return}
c.translate(x,y);let gap=(isBarret(weapon,cfg.load)?10:weapon===1?20:weapon===3?9:6)+kick*6+(weapon===0?bloom*6:0)
const isSnip=isBarret(weapon,cfg.load)
const dot=dotSight(),showCross=!isSnip&&!dot&&(freeBody?0:ads)<.55
if(isSnip&&(freeBody||ads<=.46)){
 const radius=Math.max(2.4/U,3.4)+(hit>0?.65:0)
 c.save()
 c.beginPath();c.arc(0,0,radius,0,2*pi)
 c.strokeStyle='#05182be6';c.lineWidth=1.3/U;c.stroke()
 c.fillStyle='#38c8ff';c.fill()
 c.restore()
}
if(dot){
 // A thin dark edge keeps the dot visible on bright surfaces and white cores.
 const radius=Math.max(2.1/U,3.1)+(hit>0?.65:0)
 c.save()
 c.beginPath();c.arc(0,0,radius,0,2*pi)
 c.strokeStyle='#250609e6';c.lineWidth=1.2/U;c.stroke()
 c.fillStyle='#ff3027';c.fill()
 c.restore()
}
if(showCross)rect(-2,-2,4,4,a)
for(let i=0;i<4;i++){c.rotate(pi/2);if(showCross)rect(-1,gap,2,8,'white');if(hit>0&&!dot){c.save();c.rotate(pi/4);rect(-1,10,2,10,elapsed-lastHit<.21?red:critical?'#ffcf62':'white');c.restore()}}
if(weapon>=0&&weapon<3&&(!lan||hp)&&reload>0){
 const dur=refill[weapon]||1,prog=clamp(1-reload/dur,0,1),rad=22
 c.save()
 c.beginPath();c.arc(0,0,rad,0,2*pi);c.strokeStyle='rgba(8,16,30,.65)';c.lineWidth=3.6;c.stroke()
 c.beginPath();c.arc(0,0,rad,-pi/2,-pi/2+2*pi*prog);c.strokeStyle=a;c.lineWidth=3.4;c.lineCap='round';c.stroke()
 const tipA=-pi/2+2*pi*prog
 c.beginPath();c.arc(Math.cos(tipA)*rad,Math.sin(tipA)*rad,2.4,0,2*pi);c.fillStyle='#ffffff';c.fill()
 c.restore()
 txt(reload.toFixed(1)+'s',0,rad+18,12,'white','center')
 txt('NẠP ĐẠN',0,rad+32,10,a,'center')
}else if(weapon>=0&&weapon<3&&(!lan||hp)&&!ammo[weapon])txt(touch?'NẠP ĐẠN':'[E] NẠP ĐẠN',0,67,14,'white','center')
if(weapon<0)txt(nearbyGuns.length?(touch?'CHẠM Ô VŨ KHÍ ĐỂ NHẶT':'[F] NHẶT VŨ KHÍ  •  TRÁI/PHẢI ĐẤM'):(touch?'ĐẤM  /  ĐẤM MẠNH':'CHUỘT TRÁI ĐẤM  •  CHUỘT PHẢI ĐẤM MẠNH'),0,68,14,a,'center')
if(weapon===3)txt(action===4?'CHÉM MẠNH':combo&&chainTimer>0?'× '+combo:touch?'CHÉM  /  CHÉM MẠNH':'CHUỘT PHẢI • CHÉM MẠNH',0,68,14,a,'center')
if(!lan&&!training&&elapsed-lastHit<.68)txt('HẠ MỤC TIÊU   ×'+streak,0,97,14,a,'center')
c.restore()
}
let prev=performance.now()
let showing=false,kitTab=0,item=0,spin=0,tilt=0,drag=null
const stage3=new T.Scene(),lens=new T.PerspectiveCamera(32,1,.01,30),pivot=group(stage3)

const backdrop=texture(512,(c,N)=>{let a=c.createRadialGradient(256,220,20,256,250,370);a.addColorStop(0,'#44566f');a.addColorStop(.6,'#1e2d45');a.addColorStop(1,'#0b1123');c.fillStyle=a;c.fillRect(0,0,N,N)})
stage3.background=backdrop
stage3.add(new T.HemisphereLight(0xffffff,0x98b1db,1.75))
for(let [x,y,z,color,power] of [[-4,5,4,0xffeedb,2.4],[3,1,-2,0x64e9ff,4],[-3,-1,-3,0xff7b38,2.5]]){
 let l=new T.DirectionalLight(color,power);l.position.set(x,y,z);stage3.add(l)
}

const studio=$('studio'),tabs=studio.querySelectorAll('nav button')
let sample,returnLAN=false,previewOnChar=false
const wardrobe=new Map()
function choose(i){
 kitTab=i;item=i===7?2:i;previewOnChar=false;spin=i?1.32:pi-.43;tilt=.1
 redrawKit()
}
function previewSkin(){
 if(kitTab===7)return 0
 if(kitTab===2)return cfg.load[2]||1
 return cfg.load[item]
}
function redrawKit(){
 const i=item,k=previewSkin(),choices=i?skins[i-1]:suits
 const indices=kitTab===7?[0]:kitTab===2?[1,2]:choices.map((_,j)=>j)
 const wardKey=cfg.load[0]+'_'+cfg.load[6]
 if(!wardrobe.has(wardKey))wardrobe.set(wardKey,suitFrom(cfg.load))
 sample=wardrobe.get(wardKey)
 for(let j=0;j<5;j++){
  let gun=sample.grip.children[j];mountWeapon(gun,variantGun(j,j+1===i?k:cfg.load[j+1]),j)
 }
 if(sample.thrusters)for(const t of sample.thrusters){t.pod.visible=true;t.flame.visible=false}
 if(sample.backRack)sample.backRack.visible=false
 const showChar=!i||(i>=1&&i<=5&&previewOnChar)
 const heldW=i>=1&&i<=5&&previewOnChar?i-1:-1
 sample.grip.visible=heldW>=0
 pivot.clear()
 let o=showChar?sample.root:i===6?makeBootsPickup(k,true).clone():variantGun(i-1,k).clone()
 pivot.add(o)
 if(showChar){o.position.set(0,.735,0);o.scale.setScalar(1)}
 else if(i>=1&&i<=3){
  // Keep the rotation pivot centred on the entire weapon, including its stock.
  pivot.rotation.set(0,0,0);pivot.position.set(0,0,0);pivot.updateMatrixWorld(true)
  const bounds=new T.Box3().setFromObject(o)
  const scale=Math.min(1.58,1.25/bounds.getSize(V()).z)
  o.scale.multiplyScalar(scale)
  o.position.sub(bounds.getCenter(V()).multiplyScalar(scale))
 }
 else if(i===6){o.position.set(0,-.14,0);o.scale.setScalar(2.45)}
 else{o.position.set(0,i===3?.132:i===5?-.055:.013,i===3?.12:i===4?.32:i===5?0:.15);o.scale.setScalar(i>2?(i===3?1.56:i===4?1.34:1.86):1)}
 tabs.forEach(el=>el.classList.toggle('selected',Number(el.dataset.kit)===kitTab))
 $('assetName').textContent=(kitTab===7?'SNIPER  /  ':i?names26[i-1]+'  /  ':'')+choices[k]
 $('variants').replaceChildren(...indices.map(j=>{
 const name=choices[j],selected=cfg.load[i]===j
 let el=document.createElement('button');el.textContent=(selected?'✓  ':'')+name;el.classList.toggle('picked',selected)
 el.onclick=()=>{cfg.load[i]=j;equip();redrawKit()}
 return el
 }))
 const eqBtn=$('primary')
 if(i>=1&&i<=5){
  eqBtn.hidden=false;eqBtn.disabled=false
  eqBtn.textContent=previewOnChar?'✓  XEM RIÊNG VŨ KHÍ':'TRANG BỊ CHO NHÂN VẬT'
 }else eqBtn.hidden=true
 $('kitInfo').textContent=i>=1&&i<=3?
  (cfg.load[i]===k?'ĐÃ CHỌN':'XEM TRƯỚC')+'  •  Ô '+i+'  /  NGẮM '+zoomPower(i-1,k).toLocaleString('vi-VN')+'×':
  'ĐÃ LƯU   /   '+suits[cfg.load[0]]+'   •   '+skins[5][cfg.load[6]]
}
$('primary').onclick=()=>{
 if(item>=1&&item<=5){
  if(cfg.load[item]!==previewSkin()){cfg.load[item]=previewSkin();equip()}
  previewOnChar=!previewOnChar
  spin=previewOnChar?pi-.43:1.32;tilt=.1
  redrawKit()
 }
}
tabs.forEach((b,i)=>{
 const index=b.dataset.kit?Number(b.dataset.kit):i>3?i-1:i
 b.dataset.kit=index
 b.onclick=()=>choose(index)
})
$('inspect').onclick=()=>{returnLAN=!$('network').hidden;showing=true;studio.hidden=false;$('panel').hidden=true;choose(0)}
$('lanKit').onclick=()=>$('inspect').click()
$('exitStudio').onclick=()=>{showing=false;studio.hidden=true;menu();if(returnLAN)networkMenu()}


addEventListener('keydown',e=>{if(showing&&e.code==='Escape')$('exitStudio').click()})
studio.onpointerdown=e=>{if(e.target.closest('button'))return;drag=[e.clientX,e.clientY];studio.setPointerCapture(e.pointerId)}
studio.onpointermove=e=>{if(!drag)return;spin+=(e.clientX-drag[0])*.01;tilt=clamp(tilt+(e.clientY-drag[1])*.008,-1,1);drag=[e.clientX,e.clientY]}
studio.onlostpointercapture=studio.onpointerup=()=>drag=null
function preview(now){
 const showChar=!item||(item>=1&&item<=5&&previewOnChar)
 const heldW=item>=1&&item<=5&&previewOnChar?item-1:-1
 lens.aspect=W/H;lens.position.z=showChar?Math.max(4.24,2.1/lens.aspect):Math.max(2.12,(item<=3?3.95:3.52)/lens.aspect);lens.updateProjectionMatrix()
 pivot.rotation.set(tilt,spin,0,'XYZ')
 pivot.position.x=W>=H?(!showChar&&item<=3?.145: .22)*Math.min(1.92,lens.aspect):0
pivot.position.y=W<H?.36:0
if(showChar){
 pose(sample,now*.0017,0,-.16,heldW)
 sample.grip.visible=heldW>=0
 if(sample?.fbx)sample.fbx.update(Math.min(.05,(now-prev)/1000||.016),{moving:false,weapon:heldW,grip:sample.grip,root:sample.root,thrusters:sample.thrusters,boots:true})
}
else if(item===6&&pivot.children[0]){
 const pulse=.88+.24*Math.sin(now*.018)
 pivot.children[0].traverse(c=>{if(c.isMesh&&c.geometry.type==='ConeGeometry')c.scale.set(1,pulse,1)})
}
 r.clear();r.render(stage3,lens)
}

// First person reuses the animated world rig, including the grip and all IK.
// Only the visible triangles and the view camera differ. Keep shared skin and morph buffers.
// Dark knit glove with a ribbed wrist cuff. Derive coverage from bind space,
 // independent of skinning pose. The shared body material stays unchanged.
const gloveMaterials=new WeakMap()
function gloveMaterial(source){
 if(gloveMaterials.has(source))return gloveMaterials.get(source)
 const material=source.clone()
 material.onBeforeCompile=shader=>{
  shader.vertexShader='attribute vec3 gripCoord; varying vec3 gloveP;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n gloveP=gripCoord;')
  shader.fragmentShader='varying vec3 gloveP;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   float cover=smoothstep(-0.19,-0.175,gloveP.y);
   float band=1.-smoothstep(-.09,-.08,gloveP.y);
   float thread=.5+.5*sin(180.*gloveP.x+65.*gloveP.z)*sin(145.*gloveP.y);
   float seam=1.-smoothstep(.002,.008,abs(gloveP.y+.108));
   vec3 weave=vec3(.019,.024,.027)*(0.79+.29*thread+band*.42+seam*.76);
   diffuseColor.rgb=mix(diffuseColor.rgb,weave,cover);
  `)
 }
 gloveMaterials.set(source,material)
 return material
}
function gloveCoords(mesh,allowed){
 const {skinIndex,skinWeight,position}=mesh.geometry.attributes
 const {bones,boneInverses}=mesh.skeleton
 const result=new T.BufferAttribute(new Float32Array(position.count*3),3)
 for(const side of ['Left','Right']){
  const wrist=bones.findIndex(b=>b.name==='mixamorig'+side+'Hand')
  const elbow=bones.findIndex(b=>b.name==='mixamorig'+side+'ForeArm')
  const space=boneInverses[elbow].clone().multiply(mesh.bindMatrix)
  const length=bones[wrist].position.length()
  const pt=V()
  for(let i=0;i<position.count;i++){
   if(!allowed[i])continue
   let weight=0
   for(let k=0;k<4;k++){
    const id=skinIndex.getComponent(i,k)
    if(id===elbow||id===wrist)weight+=skinWeight.getComponent(i,k)
   }
   if(weight<.5)continue
   pt.fromBufferAttribute(position,i).applyMatrix4(space).divideScalar(length)
   result.setXYZ(i,pt.x,Math.max(pt.y-1,weight>.98&&pt.y>.95?0:-1),pt.z)
  }
 }
 return result
}
const armGeometry=new WeakMap(),rightGeometry=new WeakMap(),armPass=new T.Scene(),armCamera=new T.PerspectiveCamera(71,1,.025,8)
armPass.add(fpJet,new T.HemisphereLight(0xffffff,0xaabbdf,1.8),sun.clone(),rim.clone())
for(const light of armPass.children)light.castShadow=false
// Rotate the cropped arm as a rigid unit about its wrist for this pass.
// Counter-rotate the hand to preserve its world-space grip and finger pose.
const bindTwist=new WeakMap()
function frameForearm(arm,fore,hand,side,skeleton){
 const wrist=hand.getWorldPosition(V())
 const toward=V(side*.19,side>0?-.94:-.8,.78).normalize().applyQuaternion(armCamera.quaternion)
 // The upper body can roll through 90 degrees during a slide. Use the
 // bind-pose relationship to the palm so that roll cannot twist the wrist.
 let rest=bindTwist.get(hand)
 if(!rest){
  const {bones,boneInverses}=skeleton
  const rel=boneInverses[bones.indexOf(hand)].clone().multiply(boneInverses[bones.indexOf(fore)].clone().invert())
  rest=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().extractRotation(rel))
  bindTwist.set(hand,rest)
 }
 const neutral=hand.getWorldQuaternion(new T.Quaternion()).multiply(rest)
 const from=hand.position.clone().normalize().negate().applyQuaternion(neutral)
 const turn=new T.Quaternion().setFromUnitVectors(from,toward).multiply(neutral).multiply(fore.getWorldQuaternion(new T.Quaternion()).invert())
 const local=arm.parent.getWorldQuaternion(new T.Quaternion())
 const origin=arm.getWorldPosition(V()).sub(wrist).applyQuaternion(turn).add(wrist)
 const palm=hand.getWorldQuaternion(new T.Quaternion())
 const state=[arm,arm.position.clone(),arm.quaternion.clone(),hand,hand.quaternion.clone()]
 arm.position.copy(arm.parent.worldToLocal(origin))
 arm.quaternion.premultiply(local.clone().invert().multiply(turn).multiply(local))
 hand.quaternion.copy(fore.getWorldQuaternion(local).invert().multiply(palm))
 return state
}
function armSurface(mesh,rightOnly){
 const cache=rightOnly?rightGeometry:armGeometry
 const source=mesh.geometry
 if(cache.has(source))return cache.get(source)
 const {skinIndex,skinWeight,position}=source.attributes
 const keep=mesh.skeleton.bones.map(b=>/(Left|Right)(ForeArm|Hand)/.test(b.name)&&(!rightOnly||b.name.includes("Right")))
 const allowed=new Uint8Array(position.count)
 for(let i=0;i<position.count;i++){
  let total=0
  for(let j=0;j<4;j++)if(keep[skinIndex.getComponent(i,j)])total+=skinWeight.getComponent(i,j)
  allowed[i]=total>.52
 }
 const src=source.index?.array,idx=[]
 for(let i=0;i<(src?.length??position.count);i+=3){
  const a=src?src[i]:i,b=src?src[i+1]:i+1,d=src?src[i+2]:i+2
  if(allowed[a]&&allowed[b]&&allowed[d])idx.push(a,b,d)
 }
 const g=new T.BufferGeometry()
 g.attributes={...source.attributes,gripCoord:gloveCoords(mesh,allowed)};g.morphAttributes=source.morphAttributes
 g.morphTargetsRelative=source.morphTargetsRelative;g.setIndex(idx)
 cache.set(source,g)
 return g
}
const eyeAnchor=V(),eyeDelta=V(),eyeShoulder=V()
// View camera profiles use the mounted weapon's local axes. Never scale the
// mesh or alter the world camera, ADS ray, damage or third-person pose.
const carryProfiles=[
 // vertical FOV, right, down, depth, pitch, yaw, roll (idle ALREADY aligned collinearly with firing direction!)
 [48,.052,.084,.325,.022,.018,0],
 [42,.048,.074,.342,.020,.016,0],
 [51,.044,.060,.332,.024,.014,0],
 [69,.185,.182,.423,0,0,0],
 [55,.142,.098,.463,.12,-.32,.07]
]
const aimProfiles=[
 // vertical FOV, right, down, depth, pitch, yaw, roll (tight shouldered firing / ADS, zero sideways swing!)
 [46,.016,.064,.305,.018,.010,0],
 [41,.014,.056,.322,.016,.008,0],
 [49,.012,.042,.312,.020,.008,0]
]
const framing=new T.Euler(),turnView=new T.Quaternion()
function frameWeapon(b){
 const {grip,root,weapon:w}=b
 const baseProf=w===1&&!grip.children[1].userData.muzzle?[54,.058,.105,.41,.024,.018,0]:carryProfiles[w]
 let [fov,x,y,z,tilt,yawOffset,bank]=baseProf
 const busy=b.remaining>0||(b.swap||0)>0||(b.pickup||0)>0
 const adsAmt=freeBody||busy?0:clamp(b.ads||0,0,1)
 const raiseRaw=w<3?adsAmt:0
 const raiseU=raiseRaw*raiseRaw*(3-2*raiseRaw)
 if(w<3&&raiseU>.001){
  const [afov,ax,ay,az,atilt,ayaw,abank]=w===1&&!grip.children[1].userData.muzzle?[52,.018,.082,.38,.018,.010,0]:aimProfiles[w]
  fov+=(afov-fov)*raiseU;x+=(0-x)*raiseU;y+=(ay-y)*raiseU;z+=(az-z)*raiseU
  tilt+=(atilt-tilt)*raiseU;yawOffset+=(0-yawOffset)*raiseU;bank+=(abank-bank)*raiseU
 }
 const run=(b.stride||0)*(1-Math.max(grip.userData.raise||0,raiseU)),phase=b.phase||0
 const sp=(b.sprint?1:0)*run*(1-raiseU),spMult=1+sp*.55
 const slide=b.slide||0,kick=grip.userData.recoil||0
 const reload=b.remaining>0?Math.sin(pi*clamp(b.remaining/refill[w],0,1)):0
 const draw=clamp((b.swap||0)/.32,0,1)
 const roll=bank-.09*slide*(1-raiseU*.8)+.028*Math.sin(phase)*run*spMult-.09*sp-.26*reload-.016*kick*Math.sin(elapsed*42)
 const rise=tilt+.068*kick*(1-.35*adsAmt)+.018*run*spMult*Math.sin(phase*2)-.035*sp+.13*reload
 const angle=yawOffset+.028*run*spMult*Math.cos(phase)+.10*sp+.021*slide*(1-raiseU*.8)
 const offset=eyeDelta.set(x+.013*run*spMult*Math.sin(phase)-.016*sp,-y-.011*run*spMult*Math.abs(Math.sin(phase))-.014*sp-.012*slide*(1-raiseU*.7)-.13*draw,-z+.007*run*spMult*Math.cos(phase)+.012*sp+.036*kick-.045*reload)
 if(w===3){
  root.getWorldQuaternion(armCamera.quaternion)
  const swing=b.action>=1&&b.action<=4?Math.sin(pi*clamp(b.actionAge/durations[b.action],0,1)):0
  armCamera.rotateX(-.19)
  if(b.fbx){
   b.fbx.bones.rHand.getWorldPosition(eyeAnchor).lerp(b.fbx.bones.lHand.getWorldPosition(eyeShoulder),.5)
  }else grip.getWorldPosition(eyeAnchor)
  if(b.fbx&&swing){
   const {lArm,rArm}=b.fbx.bones
   rArm.getWorldPosition(eyeShoulder).lerp(lArm.getWorldPosition(V()),.5)
   eyeShoulder.add(V(b.action===4?.08:.105,b.action===4?-.14:-.19,-.39).applyQuaternion(root.quaternion))
   eyeAnchor.lerp(eyeShoulder,(b.action===4?.34:.27)*swing)
   offset.x-=(b.action===4?.06:.08)*swing;offset.y-=(b.action===4?.04:.013)*swing;offset.z-=.015*swing
  }
 }else{
  grip.getWorldPosition(eyeAnchor)
  grip.getWorldQuaternion(armCamera.quaternion)
  turnView.setFromEuler(framing.set(rise,angle,roll,'YXZ'))
  armCamera.quaternion.multiply(turnView.invert())
 }
 armCamera.position.copy(eyeAnchor).sub(offset.applyQuaternion(armCamera.quaternion))
 armCamera.aspect=W/H
 armCamera.fov=360/pi*Math.atan(Math.tan(fov*pi/360)*Math.max(1,1.49/armCamera.aspect))
 armCamera.updateProjectionMatrix();armCamera.updateMatrixWorld(true)
}
function renderArms(b){
 const {root,fbx}=b
 const hidden=[],changed=[],poses=[]
 root.updateWorldMatrix(true,true)
 frameWeapon(b)
 if(fbx){
  const bones=fbx.bones
  fbx.model.traverse(o=>{
   if(!o.isSkinnedMesh)return
   changed.push([o,o.geometry,o.material])
   o.material=gloveMaterial(o.material)
   o.geometry=armSurface(o,b.weapon===4)
  })
  for(const side of [-1,1]){
   if(side<0&&b.weapon===4)continue
   const {rArm,rFore,rHand,lArm,lFore,lHand}=bones
   const [arm,fore,hand]=side>0?[rArm,rFore,rHand]:[lArm,lFore,lHand]
   const skeleton=changed.find(([mesh])=>mesh.skeleton.bones.includes(hand))?.[0].skeleton
   if(skeleton&&arm&&fore&&hand)poses.push(frameForearm(arm,fore,hand,side,skeleton))
  }
 }

 if(!fbx){
  for(const node of [b.armL,b.armR])for(const child of node.children)if(child.isMesh)hide(child)
  for(const side of [-1,1]){
   const fore=side<0?b.forearmL:b.forearmR
   if(side<0&&b.weapon===4){hide(fore);continue}
   const palm=fore.localToWorld(V(0,-.272,0))
   const aim=V(.29*side,-.88,.79).normalize().applyQuaternion(armCamera.quaternion)
   const rotation=fore.parent.getWorldQuaternion(new T.Quaternion()).invert()
   poses.push([fore,fore.position.clone(),fore.quaternion.clone(),fore,fore.quaternion.clone()])
   fore.position.copy(fore.parent.worldToLocal(palm.addScaledVector(aim,.272)))
   fore.quaternion.setFromUnitVectors(V(0,1,0),aim.applyQuaternion(rotation))
  }
 }
 function hide(o){if(o?.visible){hidden.push(o);o.visible=false}}
 hide(b.helm);hide(b.backRack)
 for(const node of [...b.legs,...b.knees])hide(node)
 for(const node of b.torso.children)if(node.isMesh&&node!==b.slashArc)hide(node)
 for(const t of b.thrusters)hide(t.pod)
 const parent=root.parent,visible=root.visible
 armPass.add(root);root.visible=true
 try{
  r.clearDepth();r.render(armPass,armCamera)
 }finally{
  root.visible=visible;parent.add(root)
  for(const o of hidden)o.visible=true
  for(const [mesh,geometry,material] of changed){mesh.geometry=geometry;mesh.material=material}
  for(const [arm,pos,q,hand,hq] of poses){
   arm.position.copy(pos);arm.quaternion.copy(q);hand.quaternion.copy(hq)
   arm.updateMatrixWorld(true)
  }
 }
}
function renderView(){
 if(activeCamera!==cam||mode!=='play'||!hp||(!freeBody&&ads>=.46&&hasOptic()))return
 if(!climb&&weapon>=0&&avatar){
  renderArms(avatar)
  return
 }
 const fbxOn=fpFbx&&fpFbxSuit===cfg.load[0]
 if(!hands.visible&&!(fbxOn&&climb))return
 if(fpFbx)fpFbx.wrap.visible=!!fbxOn
 if(fbxOn){
  const sl=hands.getObjectByName('Sleeves')
  if(sl)sl.visible=false
  compactHand.visible=false;leftFist.visible=false
  if(climb){
   cam.updateMatrixWorld(true)
   const lW=arms[0]?.glove.position.clone()||p.clone(),rW=arms[1]?.glove.position.clone()||p.clone()
   fpFbx.updateFP(-1,null,null,null,{lPos:cam.worldToLocal(lW),rPos:cam.worldToLocal(rW)})
  }else fpFbx.updateFP(-1,null,compactHand,leftFist)
 }
 r.clearDepth();viewCam.projectionMatrix.copy(cam.projectionMatrix);r.render(overlay,viewCam)
}

function frame(now){
if(showing){preview(now);prev=now;requestAnimationFrame(frame);return}
let raw=(now-prev)/1000,dt=Math.min(.08,raw);prev=now;fps+=.06*(1/Math.max(.001,raw)-fps)
ctx.clearRect(0,0,W,H)
if(mode==='menu'){
hands.visible=false;hero.visible=true;cam.fov=64;cam.updateProjectionMatrix();p.set(0,2.4,10)
cam.rotation.set(.055,0,0,'YXZ')
hero.position.set(1.07*cam.aspect,2.49+.09*Math.sin(now*.0017),6.1);hero.rotation.set(-.06,-.46+Math.sin(now*.0007)*.14,-.16+Math.sin(now*.0012)*.055);hero.scale.setScalar(1.07)
}else if(mode==='play'){
while(dt>0&&mode==='play'){let t=Math.min(.016,dt);tickEffects(t);if(lan)multiplayer(t);else{player(t);update(t)}dt-=t}
if(lan)presentFrame(raw)
updateCamera(Math.min(.08,raw))
if(mode==='play'&&!lan&&!training&&(untilSave-=Math.min(.08,raw))<=0)snapshot()
display()
}
if(mode==='menu')updateCamera(0)
if(pad.classList.contains('editing'))display(true)
lightWeapon();arcPreview();sky.position.copy(p);r.clear();r.render(scene,activeCamera);renderView();requestAnimationFrame(frame)
}
requestAnimationFrame(frame)




import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js'
async function saveModel(i){
 const actor=i?null:suitFrom(cfg.load),o=i===6?makeBootsPickup(cfg.load[6],false):i?variantGun(i-1,previewSkin()):actor.root
 const animations=[]
 if(actor){
  const tracks=[]
  for(let part of [...actor.legs,...actor.knees,actor.torso,actor.helm,actor.rig,actor.armL,actor.armR,actor.forearmL,actor.forearmR]){
   let t=[],v=[]
   for(let j=0;j<=32;j++){
    pose(actor,j*pi/16,1,-.09,cfg.primary)
    t.push(j/32*.68);v.push(...part.quaternion.toArray())
   }
   tracks.push(new T.QuaternionKeyframeTrack(part.name+'.quaternion',t,v))
  }
  pose(actor,0,0,-.09,cfg.primary)
  actor.grip.children.forEach((o,index)=>o.visible=index===cfg.primary)
  animations.push(new T.AnimationClip('Run',.68,tracks))
 }
 const buf=await new GLTFExporter().parseAsync(o,{binary:true,onlyVisible:true,animations})
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([buf],{type:'model/gltf-binary'}))
 a.download=kitTab===7?'Barret.glb':['Sentinel','Tide','Ember','Arc','Fang','Pulse','JetBoots'][i]+'-'+previewSkin()+'.glb'
 a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),9000)
}
$('saveKit').onclick=async e=>{
 const btn=e.currentTarget;btn.disabled=true;btn.textContent='ĐANG XUẤT…'
 try{await saveModel(item);btn.textContent='XUẤT GLB'}catch{btn.textContent='THỬ LẠI'}
 btn.disabled=false
}
