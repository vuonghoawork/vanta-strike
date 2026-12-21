import {mags,refill,durations,pickupDuration,slotOf,reach,throwFrag,advanceFrag,blastPower,gesture} from './arsenal.js'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
const V=(...a)=>new T.Vector3(...a),pi=Math.PI,clamp=T.MathUtils.clamp
function group(parent,x=0,y=0,z=0){let g=new T.Group();parent.add(g);g.position.set(x,y,z);return g}
function mesh(g,geo,m,x,y,z){let o=new T.Mesh(geo,m);o.position.set(x,y,z);g.add(o);return o}
const obs=0x101824,rubber=0x202b39,metal=0x46546a,pearl=0xe3decf,brass=0xf3b55f,red=0xc63321,teal=0x087984
const armor=new T.MeshStandardMaterial({vertexColors:true,roughness:.44,metalness:.32})
const weave=new T.MeshStandardMaterial({vertexColors:true,roughness:.87})
const luminous=new T.MeshBasicMaterial({vertexColors:true})
function piece(g,geo,col,x,y,z,m=armor){
 const obj=mesh(g,geo,m,x,y,z);obj.userData.paint=col;return obj
}
function plate(g,col,x,y,z,w,h,d,rad=.008,m=armor){
 return piece(g,new RoundedBoxGeometry(w,h,d,1,Math.min(rad,w*.46,h*.46,d*.46)),col,x,y,z,m)
}
function beam(g,col,from,to,r1,r2=r1,m=armor,n=12){
 let a=V(...from),b=V(...to),d=b.clone().sub(a)
 let o=piece(g,new T.CylinderGeometry(r2,r1,d.length(),n),col,...a.lerp(b,.5).toArray(),m)
 o.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());return o
}
function shell(g,col,x,y,z,rows,m=armor,n=12,smooth=false){
 let verts=[],idx=[]
 for(let [i,[h,w,d,off=0]] of rows.entries()){
  for(let j=0;j<n;j++){
   let t=(j+.5)*pi*2/n
   verts.push(Math.sin(t)*w,h,Math.cos(t)*d+off)
   if(i){let k=i*n+j,l=i*n+(j+1)%n;idx.push(k-n,l-n,k,k,l-n,l)}
  }
 }
 for(let j=1,k=(rows.length-1)*n;j<n-1;j++)idx.push(0,j+1,j,k,k+j,k+j+1)
 let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setIndex(idx)
 if(smooth){geo.computeVertexNormals();geo=geo.toNonIndexed()}
 else{geo=geo.toNonIndexed();geo.computeVertexNormals()}
 return piece(g,geo,col,x,y,z,m)
}
function joint(g,col,x,y,z,rx,ry=rx,rz=rx,m=weave){
 let geo=new T.SphereGeometry(1,14,10);geo.scale(rx,ry,rz)
 return piece(g,geo,col,x,y,z,m)
}
const colors=[
 null,
 new Map([[pearl,0x465577],[red,0x9638cb],[metal,0x273159],[teal,0x573597],[brass,0x6befff],[0xff5727,0x28ffff],[0xff6226,0xc274ff],[0xffdc86,0xebffff]]),
 new Map([[pearl,0xfab553],[red,0x79411c],[metal,0x70504e],[teal,0x98622a],[brass,0xffedb0],[0xff5727,0x65ff98],[0xffdc86,0xedffbb],[0x57fff6,0xffdf75]])
]
function changeArmor(id,helm,torso,armL,armR){
 for(let s of [-1,1]){
 const arm=s<0?armL:armR
 if(id===1){
  // swept sensor fins and a split collar
  plate(helm,metal,s*.132,.093,.045,.046,.211,.073,.009).rotation.set(.53,0,-s*.18)
  plate(helm,0xff5727,s*.148,.147,.055,.018,.085,.017,.004,luminous).rotation.x=.53
  plate(helm,red,s*.087,.062,-.132,.155,.042,.085).rotation.set(.1,-s*.45,s*.25)
  plate(torso,red,s*.165,.555,-.017,.064,.185,.278,.024).rotation.x=-.42
  for(let i=0;i<3;i++)plate(arm,metal,s*(.048+.016*i),.017-i*.044,.008,.176,.054,.261,.014).rotation.z=-s*.25
 }else if(id===2){
  plate(helm,pearl,0,.079,-.118,.312,.047,.202,.02).rotation.x=.12
  beam(helm,metal,[s*.062,-.094,-.137],[s*.134,-.094,-.168],.054,.046,armor,8)
  beam(helm,0xff5727,[s*.13,-.094,-.168],[s*.139,-.094,-.174],.024,.024,luminous)
  plate(arm,pearl,s*.049,-.032,-.004,.195,.202,.283,.035).rotation.z=s*.3
  for(let i=0;i<3;i++)plate(arm,obs,s*(.007+i*.041),-.013,-.149,.019,.088,.017).rotation.z=-.4
  plate(torso,red,s*.118,.24,-.168,.124,.136,.064)
  plate(torso,brass,s*.118,.247,-.205,.099,.013,.008)
  plate(torso,pearl,s*.145,.39,.221,.095,.32,.108,.02)
 }
 }
}
function forge(g,variant=0){
 let batches=new Map()
 for(let o of [...g.children]){
  if(o.userData.paint==null)continue
  o.updateMatrix()
  let geom=o.geometry.index?o.geometry.toNonIndexed():o.geometry
  geom.applyMatrix4(o.matrix);geom.deleteAttribute('uv')
  let rgb=new T.Color(colors[variant]?.get(o.userData.paint)??o.userData.paint),arr=new Float32Array(geom.attributes.position.count*3)
  for(let j=0;j<arr.length;j+=3)rgb.toArray(arr,j)
  geom.setAttribute('color',new T.BufferAttribute(arr,3))
  let list=batches.get(o.material)||[];list.push(geom);batches.set(o.material,list);g.remove(o)
 }
 for(let [m,a] of batches)mesh(g,mergeGeometries(a),m,0,0,0)
 return g
}
function makeClimbArms(parent,variant=0){
 const list=[],human=variant<2
 const sk=variant===1?0xf9e1d2:0xf4d5be
 for(let s of [-1,1]){
  let glove=new T.Group()
  if(human){
   plate(glove,sk,0,.032,-.01,.095,.052,.112,.024,weave)
   for(let j=0;j<4;j++){
    let x=(j-1.5)*.024,z=-.095+Math.abs(j-1.6)*.009
    beam(glove,sk,[x,.042,-.038],[x,.028,z],.013,.011,weave)
    beam(glove,sk,[x,.028,z],[x,.012,z-.032],.011,.01,weave)
   }
   beam(glove,sk,[-s*.036,.024,.016],[-s*.068,.018,-.046],.017,.013,weave)
   forge(glove,0);parent.add(glove)
   let sleeve=new T.Group()
   beam(sleeve,sk,[0,.52,0],[0,1.02,0],.044,.034,weave,14)
   forge(sleeve,0);parent.add(sleeve)
   glove.visible=sleeve.visible=false;list.push({glove,sleeve,s})
  }else{
   const v=variant-2
   plate(glove,rubber,0,.043,-.011,.112,.072,.124,.03,weave)
   plate(glove,metal,0,.074,-.011,.095,.024,.08,.008)
   plate(glove,brass,0,.09,.005,.054,.005,.01)
   for(let j=0;j<4;j++){
    let x=(j-1.5)*.028,z=-.106+Math.abs(j-1.6)*.01
    beam(glove,obs,[x,.054,-.04],[x,.034,z],.016,.014)
    beam(glove,rubber,[x,.034,z],[x,.015,z-.036],.014,.012,weave)
   }
   beam(glove,obs,[-s*.038,.03,.018],[-s*.076,.022,-.054],.022,.015)
   forge(glove,v);parent.add(glove)
   let sleeve=new T.Group()
   beam(sleeve,obs,[0,.52,0],[0,1.02,0],.056,.042,weave,14)
   beam(sleeve,metal,[0,.64,0],[0,.92,0],.058,.048)
   beam(sleeve,brass,[0,.84,0],[0,.88,0],.050)
   forge(sleeve,v);parent.add(sleeve)
   glove.visible=sleeve.visible=false;list.push({glove,sleeve,s})
  }
 }
 return list
}
export const bootVfx=[
 {body:0x1d2534,accent:0x2e3b52,strip:0x55f6ff,nozzle:0xff8c2b,flameOuter:0xff6a12,flameInner:0xe8ffff,sparkA:0xff7a1a,sparkB:0x66f8ff,line:'#ffb85c'}, // 0: Siêu thanh
 {body:0x1b152b,accent:0x32244d,strip:0xc855ff,nozzle:0x9b4dff,flameOuter:0xb438ff,flameInner:0x98f8ff,sparkA:0xc44dff,sparkB:0x5cf8ff,line:'#d58cff'}, // 1: Tinh vân
 {body:0x2b1514,accent:0x4a221c,strip:0xffb830,nozzle:0xff3c14,flameOuter:0xff2a08,flameInner:0xffe870,sparkA:0xff3814,sparkB:0xffd24c,line:'#ff7040'}  // 2: Hỏa ngục
]
function makeBootThruster(shin,bootSkin=0){
 const pal=bootVfx[bootSkin]||bootVfx[0]
 const pod=group(shin,0,-.345,.072)
 plate(pod,pal.body,0,0,0,.118,.078,.066,.016)
 plate(pod,pal.strip,0,.012,.034,.082,.016,.014,.003,luminous)
 for(const x of [-.030,.030]){
  beam(pod,pal.accent,[x,-.012,.018],[x,-.044,.062],.024,.030,armor,10)
  beam(pod,pal.body,[x,-.038,.054],[x,-.048,.068],.022,.024,armor,10)
 }
 forge(pod,0)
 // Blazing rocket flame cones matched to boot skin
 const flame=group(pod,0,-.046,.070)
 flame.rotation.x=-.95
 const outer=new T.Mesh(new T.ConeGeometry(.058,.44,12,1,true),new T.MeshBasicMaterial({color:pal.flameOuter,transparent:true,opacity:.88,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}))
 outer.position.y=-.22;outer.rotation.x=pi
 const core=new T.Mesh(new T.ConeGeometry(.032,.30,10,1,true),new T.MeshBasicMaterial({color:pal.flameInner,transparent:true,opacity:.95,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}))
 core.position.y=-.15;core.rotation.x=pi
 flame.add(outer,core);flame.visible=false
 pod.visible=false
 return {pod,flame}
}
const _maleDecalCache={}
function maleChestMat(){
 if(_maleDecalCache.chest)return _maleDecalCache.chest
 if(typeof document==='undefined')return new T.MeshStandardMaterial({color:0x22262e,roughness:.85})
 const cv=document.createElement('canvas');cv.width=256;cv.height=96
 const c=cv.getContext('2d');c.clearRect(0,0,256,96)
 c.fillStyle='#1d222a';c.font='900 36px Arial Black,Impact,sans-serif';c.textAlign='center';c.textBaseline='middle'
 c.fillText('FORCE 07',128,44)
 c.fillRect(36,68,184,4)
 const tx=new T.CanvasTexture(cv);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=4
 return _maleDecalCache.chest=new T.MeshStandardMaterial({map:tx,transparent:true,depthWrite:false,roughness:.88,polygonOffset:true,polygonOffsetFactor:-2})
}
function maleSkullMat(){
 if(_maleDecalCache.skull)return _maleDecalCache.skull
 if(typeof document==='undefined')return new T.MeshStandardMaterial({color:0xe8ecf0,roughness:.85})
 const cv=document.createElement('canvas');cv.width=256;cv.height=384
 const c=cv.getContext('2d');c.clearRect(0,0,256,384)
 // Distressed white urban skull graphic for left cargo knee/shin
 c.fillStyle='rgba(238,242,246,0.92)'
 c.beginPath();c.ellipse(128,136,68,78,0,0,Math.PI*2);c.fill()
 c.beginPath();c.roundRect(82,188,92,66,18);c.fill()
 // Jaw teeth cutouts & dark sockets
 c.globalCompositeOperation='destination-out'
 c.beginPath();c.ellipse(100,138,18,22,-.18,0,Math.PI*2);c.fill()
 c.beginPath();c.ellipse(156,138,18,22,.18,0,Math.PI*2);c.fill()
 c.beginPath();c.moveTo(128,154);c.lineTo(116,182);c.lineTo(140,182);c.closePath();c.fill()
 for(let i=0;i<5;i++)c.fillRect(92+i*16,214,6,34)
 // Gritty streetwear scratch cracks
 c.strokeStyle='rgba(0,0,0,0.85)';c.lineWidth=4
 for(let i=0;i<7;i++){c.beginPath();c.moveTo(58+i*24,72+(i%3)*26);c.lineTo(74+i*22,258-(i%2)*35);c.stroke()}
 c.globalCompositeOperation='source-over'
 // Outer grunge wing/drip strokes around skull
 c.strokeStyle='rgba(232,236,242,0.78)';c.lineWidth=6;c.lineCap='round'
 c.beginPath();c.arc(128,156,88,2.2,4.1);c.stroke()
 c.beginPath();c.arc(128,156,88,-0.9,0.9);c.stroke()
 for(let i=0;i<6;i++){c.fillStyle='rgba(235,240,245,0.75)';c.fillRect(78+i*19,256+(i%3)*8,6,22+(i%2)*18)}
 const tx=new T.CanvasTexture(cv);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=4
 return _maleDecalCache.skull=new T.MeshStandardMaterial({map:tx,transparent:true,depthWrite:false,roughness:.85,polygonOffset:true,polygonOffsetFactor:-2})
}
// Default Humanoid characters: 0 = Male (8-view Sleeveless Hoodie & Cargo Boots), 1 = Female
function humanAvatar(female,prototypes=[],bootSkin=0){
 let armL,armR,forearmL,forearmR
 let root=new T.Group(),torso=group(root,0,-.78,0),helm=group(torso,0,.78,0),rig=group(torso,0,.48,0),legs=[],knees=[],thrusters=[]
 root.name=female?'FighterF':'FighterM';torso.name='Spine';helm.name='Helmet';rig.name='Shoulder pivot'
 const sk=female?0xf9e1d2:0xeec4a8,skShade=female?0xebd0be:0xdfb092
 const hair=female?0x382419:0x4b3628,hairHi=female?0x503424:0x6a4d38,hairSide=0x37271d
 const topCol=female?0xe2e7ed:0xd6dce2,hoodShade=0xbec6cf,hoodTrim=0x242830
 const shortCol=female?0xc7ad82:0x2f2925,shortDark=female?0xb2966b:0x211c19,pantEdge=0x443a33
 const shoeCol=female?0x1e2430:0x1a191c,shoeTrim=female?0x343d4e:0x28262b,soleCol=female?0xf3f5f8:0x141315,weltCol=0x564231
 const shX=female?.160:.188,hipX=female?.084:.095
 // Sculpted realistic Head, Neck & Face (eye at y=0, smooth multi-ring cranial/jaw/chin silhouette)
 shell(helm,sk,0,0,0,[
  [-.225,.050,.050,.002],[-.155,.047,.049,.002],[-.112,.048,.052,0],
  [-.084,.064,.078,-.010],[-.052,.078,.091,-.008],[-.014,.086,.098,-.005],
  [.032,.090,.103,0],[.084,.088,.100,.002],[.128,.076,.088,.003],[.156,.046,.056,.002]
 ],weave,22,true)
 joint(helm,sk,0,-.195,0,.055,.052,.055,weave) // seamless neck-to-collarbone base
 joint(helm,sk,0,-.076,-.072,.028,.020,.024,weave) // sculpted chin
 if(!female){
  // Subtle masculine jaw stubble contour
  plate(helm,0xd8ae94,0,-.068,-.072,.074,.032,.054,.014,weave)
 }
 // Nose bridge & tip
 beam(helm,sk,[0,.010,-.094],[0,-.016,-.104],.008,.011,weave,10)
 joint(helm,sk,0,-.020,-.102,.011,.010,.011,weave)
 // Sculpted upper & lower lips
 plate(helm,female?0xc97670:0xbe8272,0,-.048,-.093,.032,.008,.010,.004,weave)
 plate(helm,female?0xd6857f:0xc88d7e,0,-.056,-.092,.028,.009,.010,.004,weave)
 // Detailed eyes (sclera, iris, pupil, upper lash, contoured brow) & sculpted ears
 for(let s of [-1,1]){
  joint(helm,sk,s*.086,-.008,.004,.014,.024,.016,weave) // outer ear
  joint(helm,skShade,s*.089,-.008,.001,.008,.015,.010,weave) // inner ear contour
  plate(helm,0xf7f7f8,s*.032,.010,-.092,.024,.011,.006,.003,weave) // sclera
  joint(helm,female?0x3a261c:0x2e211a,s*.032,.010,-.095,.007,.007,.004,weave) // iris
  joint(helm,0x0c0a0a,s*.032,.010,-.097,.0035,.0035,.003,weave) // pupil
  plate(helm,0x241914,s*.032,.016,-.094,.026,.004,.006,.002,weave).rotation.z=-s*.06 // lash line
  plate(helm,hair,s*.034,.028,-.094,.030,.006,.007,.003,weave).rotation.z=-s*.08 // brow
 }
 // Layered volumetric hair
 if(female){
  shell(helm,hair,0,0,0,[[.032,.096,.109,.008],[.092,.098,.112,.010],[.146,.082,.096,.012],[.174,.050,.060,.014]],weave,20,true)
  joint(helm,hairHi,0,.156,.060,.054,.048,.050,weave) // sculpted updo bun
  joint(helm,hair,0,.145,.052,.042,.022,.042,weave) // bun wrap
  plate(helm,hair,0,.022,.084,.144,.114,.046,.022,weave)
  for(let s of [-1,1])beam(helm,hairHi,[s*.076,.075,-.048],[s*.084,-.028,-.036],.018,.011,weave,10) // side-framing strands
 }else{
  // Sculpted undercut fade sides/back + voluminous swept-up brown quiff top
  shell(helm,hairSide,0,0,0,[[.024,.091,.103,.008],[.078,.094,.107,.005],[.124,.086,.098,0],[.162,.064,.076,-.008]],weave,20,true)
  plate(helm,hairSide,0,.028,.078,.134,.096,.042,.018,weave) // closely tapered nape
  for(let s of [-1,1])plate(helm,hairSide,s*.078,.048,-.008,.024,.068,.096,.010,weave) // faded sideburn temples
  plate(helm,hair,0,.142,-.014,.132,.054,.148,.022,weave).rotation.x=-.16 // thick quiff base
  plate(helm,hairHi,-.006,.168,-.038,.116,.044,.118,.018,weave).rotation.set(-.24,.08,-.06) // lifted front quiff wave
  for(let j=-2;j<=2;j++)plate(helm,j%2?hairHi:hair,j*.025,.162-Math.abs(j)*.007,-.046+Math.abs(j)*.008,.030,.034,.092,.012,weave).rotation.set(-.26,j*.07,j*.10) // textured swept locks
 }
 // Commercial-grade anatomical Torso, Shoulders, Waist & Hips
 if(female){
  shell(torso,shortCol,0,0,0,[[-.15,.118,.095],[-.05,.140,.108],[.088,.124,.094]],weave,20,true)
  joint(torso,shortCol,0,-.06,0,.134,.100,.104,weave)
  plate(torso,0x2a1f18,0,.068,0,.254,.034,.194,.01,weave) // leather belt
  plate(torso,brass,0,.068,-.099,.036,.028,.012,.004) // metallic buckle
  for(let s of [-1,1])plate(torso,shortDark,s*.072,.068,-.096,.014,.040,.014,.003,weave) // belt loops
  shell(torso,sk,0,0,0,[[.085,.110,.084],[.165,.100,.077],[.245,.118,.088]],weave,20,true) // bare midriff
  shell(torso,topCol,0,0,0,[[.235,.124,.094],[.34,.148,.112,-.012],[.44,.142,.096],[.492,.116,.080]],weave,20,true) // sports crop top
  shell(torso,sk,0,0,0,[[.475,.112,.078],[.535,.144,.086],[.618,.058,.056]],weave,20,true) // collarbone & trapezius
  joint(torso,sk,0,.595,0,.054,.052,.054,weave) // seamless neck base socket
  for(let s of [-1,1]){
   plate(torso,0x262c36,s*.098,.485,0,.024,.096,.138,.008,weave) // dark sports straps
   joint(torso,sk,s*.132,.485,0,.048,.046,.050,weave) // seamless shoulder bridge
  }
 }else{
  // Dark charcoal-brown cargo pants pelvis + black leather belt + silver buckle & left D-ring clip
  shell(torso,shortCol,0,0,0,[[-.15,.124,.097],[-.04,.144,.108],[.106,.138,.102]],weave,20,true)
  joint(torso,shortCol,0,-.06,0,.138,.104,.106,weave)
  for(let s of [-1,1])plate(torso,shortDark,s*.058,.012,.096,.092,.094,.018,.006,weave) // rear pockets
  plate(torso,0x191614,0,.096,0,.284,.032,.210,.008,weave) // leather belt
  plate(torso,0xcfd6de,0,.096,-.107,.034,.028,.012,.004) // silver front buckle
  plate(torso,0x2a2420,0,.096,-.109,.016,.016,.010,.002) // buckle inner cutout
  // Left-front silver double-ring tactical hip hardware (visible in Trước / Trước-Trái / Trái)
  plate(torso,0xd2dae2,-.084,.094,-.096,.042,.030,.014,.005)
  plate(torso,shortDark,-.084,.094,-.099,.022,.016,.012,.003)
  for(let x of [-.12,-.048,.048,.12])plate(torso,pantEdge,x,.096,-.103,.014,.038,.014,.003,weave) // belt loops
  // Heather grey-white sleeveless pullover hoodie with waist folds, dark armhole trim & back hood
  shell(torso,topCol,0,0,0,[
   [.112,.144,.106],[.152,.139,.103],[.205,.146,.108],[.285,.150,.110],[.415,.176,.118],[.518,.168,.106],[.555,.118,.088]
  ],weave,22,true)
  plate(torso,hoodShade,0,.124,0,.288,.024,.214,.010,weave) // ribbed waist hem
  plate(torso,hoodShade,0,.182,-.004,.282,.016,.208,.008,weave) // soft horizontal fabric crease
  // Dark charcoal armhole binding strips framing both bare muscular shoulders
  for(let s of [-1,1]){
   plate(torso,hoodTrim,s*.164,.448,0,.022,.165,.186,.010,weave)
   joint(torso,sk,s*.160,.488,0,.056,.052,.056,weave) // muscular deltoid-shoulder bridge
  }
  // Sculpted 3D hood draped over upper back & collar wrap (matching Sau / Trái / Phải views)
  shell(torso,topCol,0,0,0,[[.515,.088,.088,.012],[.562,.094,.096,.018],[.590,.076,.082,.010]],weave,18,true)
  plate(torso,topCol,0,.518,.098,.232,.128,.082,.034,weave).rotation.x=.32 // outer draped hood body
  plate(torso,hoodShade,0,.468,.126,.196,.084,.054,.024,weave).rotation.x=.52 // lower hood fold
  plate(torso,hoodTrim,0,.548,.076,.142,.054,.044,.016,weave).rotation.x=.22 // inner hood shadow opening
  // Twin dark hoodie drawstrings with silver aglets hanging on chest
  for(let s of [-1,1]){
   beam(torso,hoodTrim,[s*.032,.528,-.094],[s*.024,.382,-.116],.006,.005,weave,8)
   beam(torso,0xcfd6de,[s*.024,.382,-.116],[s*.024,.364,-.116],.006,.005,armor,8)
  }
  // Crisp dark stencil lettering on LEFT chest (x < 0, facing -Z front)
  const chestDecal=new T.Mesh(new T.PlaneGeometry(.092,.034),maleChestMat())
  chestDecal.position.set(-.058,.418,-.119);chestDecal.rotation.y=pi+.20;torso.add(chestDecal)
  // Upper neck & collarbone
  shell(torso,sk,0,0,0,[[.545,.074,.068],[.618,.062,.058]],weave,18,true)
  joint(torso,sk,0,.60,0,.056,.054,.056,weave)
 }
 // Slim articulated Arms (with 5-finger hands) & Legs (full cargo pants + combat boots for Male)
 for(let s of [-1,1]){
  let thigh=group(root,s*hipX,-.832,0),shin=group(thigh,0,-.398,0)
  thigh.name=s<0?'Thigh.L':'Thigh.R';shin.name=s<0?'Shin.L':'Shin.R'
  legs.push(thigh);knees.push(shin)
  if(female){
   joint(thigh,shortCol,0,.01,0,.080,.086,.084,weave) // hip ball
   shell(thigh,shortCol,0,0,0,[[-.15,.074,.076],[-.04,.082,.084],[.05,.075,.079]],weave,18,true)
   plate(thigh,shortDark,0,-.148,0,.148,.014,.152,.005,weave) // denim hem cuff
   shell(thigh,sk,0,0,0,[[-.41,.048,.050],[-.28,.059,.061],[-.14,.070,.072]],weave,18,true)
   joint(shin,sk,0,0,0,.051,.053,.053,weave) // smooth knee cap
   joint(shin,sk,0,-.012,-.038,.028,.030,.022,weave) // anatomical patella
   shell(shin,sk,0,0,0,[[-.35,.036,.038],[-.22,.044,.046,.004],[-.13,.050,.053,.007],[.02,.048,.050]],weave,18,true) // sculpted calf
   joint(shin,sk,0,-.34,0,.038,.038,.040,weave) // ankle
   // Detailed sneakers (upper body, toe cap, tongue, laces, heel counter, crisp white sole)
   const sw=.094,sl=.215
   plate(shin,shoeCol,0,-.342,-.038,sw,.092,sl,.026,weave)
   plate(shin,shoeTrim,0,-.332,.055,sw*.96,.074,.054,.016,weave)
   plate(shin,soleCol,0,-.358,-.126,sw*.90,.046,.052,.016,weave)
   plate(shin,shoeTrim,0,-.294,-.048,sw*.68,.034,.064,.012,weave).rotation.x=.32
   for(let k=0;k<3;k++)plate(shin,soleCol,0,-.306-k*.014,-.074-k*.022,sw*.58,.007,.010,.003,weave)
   plate(shin,soleCol,0,-.390,-.038,sw+.006,.036,sl+.010,.012,weave)
  }else{
   // Full-length weathered dark charcoal-brown cargo pants + side pockets + white skull graphic on Left knee/shin
   joint(thigh,shortCol,0,.01,0,.085,.089,.088,weave) // hip ball
   shell(thigh,shortCol,0,0,0,[[-.41,.064,.066],[-.28,.074,.076],[-.14,.084,.086],[.05,.082,.086]],weave,18,true)
   // Sculpted tactical cargo pocket on outer mid-thigh (visible in Trái, Phải, Sau)
   plate(thigh,shortDark,s*.076,-.185,.006,.030,.128,.098,.010,weave)
   plate(thigh,pantEdge,s*.080,-.128,.006,.032,.028,.102,.008,weave) // pocket top flap
   // Knee & tapered lower pant leg tucked into high combat boot
   joint(shin,shortCol,0,0,0,.064,.065,.066,weave)
   shell(shin,shortCol,0,0,0,[[-.20,.053,.056],[-.11,.062,.065,.004],[.02,.062,.064]],weave,18,true)
   plate(shin,shortDark,0,-.192,0,.114,.018,.118,.006,weave) // pant cuff tucked into boot collar
   // Distressed white skull graphic wrapping the front-outer LEFT knee/shin (s < 0, -Z to -X)
   if(s<0){
    const skullGeo=new T.CylinderGeometry(.065,.059,.175,16,1,true,pi*.86,pi*.64)
    const skullMesh=new T.Mesh(skullGeo,maleSkullMat())
    skullMesh.position.set(0,-.082,0)
    shin.add(skullMesh)
   }
   // Tall 8-eyelet black leather combat boot with laces, brown stitched welt & thick lugged outsole
   shell(shin,shoeCol,0,0,0,[[-.35,.049,.054],[-.26,.053,.058],[-.175,.058,.062]],weave,16,true) // tall boot shaft
   plate(shin,shoeTrim,0,-.182,0,.118,.018,.124,.006,weave) // padded boot collar
   plate(shin,shoeTrim,0,-.262,-.048,.058,.148,.026,.008,weave) // front tongue gusset
   for(let k=0;k<6;k++){
    const ly=-.204-k*.022,lz=-.058-(k>3?(k-3)*.014:0)
    plate(shin,0x0c0b0d,0,ly,lz,.054,.007,.012,.003,weave) // criss-cross laces
    for(const ex of [-.028,.028])plate(shin,0x7e8590,ex,ly,lz+.002,.007,.007,.007,.002) // metal eyelets
   }
   const sw=.108,sl=.244
   plate(shin,shoeCol,0,-.342,-.042,sw,.086,sl,.026,weave) // boot vamp
   plate(shin,shoeTrim,0,-.332,.056,sw*.96,.078,.056,.016,weave) // reinforced heel counter
   plate(shin,shoeTrim,0,-.354,-.132,sw*.92,.054,.062,.020,weave) // rounded combat toe cap
   plate(shin,weltCol,0,-.378,-.042,sw+.008,.016,sl+.012,.005,weave) // distinctive brown stitched midsole welt
   plate(shin,soleCol,0,-.396,-.042,sw+.010,.028,sl+.016,.006,weave) // thick lugged rubber outsole
  }
  forge(thigh,0);forge(shin,0)
  thrusters.push(makeBootThruster(shin,bootSkin))

  let arm=group(rig,s*shX,0,0),fore=group(arm,0,-.25,0)
  arm.name=s<0?'Arm.L':'Arm.R';fore.name=s<0?'Forearm.L':'Forearm.R'
  if(s<0){armL=arm;forearmL=fore}else{armR=arm;forearmR=fore}
  const rU=female?.047:.057,rE=female?.039:.048,rW=female?.031:.038
  joint(arm,sk,-s*.010,.004,0,rU*1.16,rU*1.12,rU*1.10,weave) // deltoid shoulder cap
  shell(arm,sk,0,0,0,[[-.25,rE,rE],[-.14,rU*.96,rU*1.04,-.003],[-.04,rU*1.04,rU*1.02],[0,rU,rU]],weave,16,true) // bicep/tricep taper
  joint(fore,sk,0,0,0,rE*1.06,rE*1.06,rE*1.06,weave) // elbow cap
  shell(fore,sk,0,0,0,[[-.245,rW,rW],[-.15,rE*.86,rE*.88],[-.06,rE*1.02,rE*1.00],[0,rE,rE]],weave,16,true) // tapered forearm
  joint(fore,sk,0,-.245,0,rW*1.04,rW*1.00,rW*1.06,weave) // wrist cap
  // Sculpted palm + 2-segment thumb + 4 x 2-segment articulated fingers
  plate(fore,sk,0,-.272,-.005,rW*1.95,.074,rW*2.35,.020,weave)
  beam(fore,sk,[-s*.018,-.258,-.030],[-s*.032,-.284,-.054],.011,.009,weave,8) // thumb proximal
  beam(fore,sk,[-s*.032,-.284,-.054],[-s*.022,-.304,-.062],.009,.008,weave,8) // thumb distal
  for(let j=0;j<4;j++){
   let off=(j-1.5)*.018,len=.026+(j===1||j===2?.005:0)
   joint(fore,sk,s*.012,-.304,off,.009,.009,.009,weave) // knuckle
   beam(fore,sk,[s*.012,-.304,off],[s*.004,-.304-len,off],.009,.008,weave,8) // proximal phalanx
   beam(fore,sk,[s*.004,-.304-len,off],[s*-.016,-.304-len-.018,off],.008,.007,weave,8) // distal curled phalanx
  }
  forge(fore,0);forge(arm,0)
 }
 forge(helm,0);forge(torso,0)
 let grip=group(rig,.132,-.055,-.335);grip.name='Weapon'
 let backRack=group(torso,0,.35,.185);backRack.name='BackRack'
 for(let [i,model] of prototypes.entries()){
  let gun=model.clone();gun.scale.set(.56,.62,.68);gun.visible=i===0;grip.add(gun)
  if(i<2){
   let slung=model.clone();slung.scale.set(.54,.60,.65);slung.visible=false
   slung.position.set(i?-.065:.055,i?-.02:.01,i?.02:0)
   slung.rotation.set(-pi/2+.12,0,i?-.18:.16)
   backRack.add(slung)
  }
 }
 let climbArms=makeClimbArms(root,female?1:0)
 return {root,torso,helm,rig,armL,armR,forearmL,forearmR,supportArm:forearmL,legs,knees,thrusters,grip,backRack,climbArms}
}
// Sentinel: articulated exosuit (id 0=Male, 1=Female, 2-4=Armored Sentinels), origin at eye height
function sentinel(id=0,prototypes=[],bootSkin=0){
 if(id===0)return humanAvatar(false,prototypes,bootSkin)
 if(id===1)return humanAvatar(true,prototypes,bootSkin)
 const v=id-2
 let armL,armR,forearmL,forearmR
 let root=new T.Group(),torso=group(root,0,-.78,0),helm=group(torso,0,.78,0),rig=group(torso,0,.48,0),legs=[],knees=[],thrusters=[]
 root.name='Sentinel';torso.name='Spine';helm.name='Helmet';rig.name='Shoulder pivot'
 let lit=0xff5727
 shell(torso,obs,0,0,0,[[-.12,.135,.098],[.02,.152,.108],[.21,.132,.110],[.43,.202,.130],[.54,.178,.098]],weave)
 shell(torso,metal,0,0,0,[[.22,.146,.120],[.414,.214,.162],[.513,.188,.134],[.58,.132,.100]])
 shell(torso,obs,0,0,0,[[.526,.120,.116],[.59,.142,.122],[.63,.108,.104]])
 for(let j=0;j<3;j++)plate(torso,j===2?metal:rubber,0,.112+.051*j,-.105,.218+.018*j,.062,.048,.016).rotation.x=-.21
 plate(torso,rubber,0,.017,0,.312,.086,.232,.036)
 plate(torso,brass,0,.021,-.126,.082,.054,.02)
 plate(torso,obs,0,.381,.150,.248,.318,.122,.036)
 for(let j=0;j<5;j++)plate(torso,metal,0,.286+j*.04,.215,.162,.016,.028)
 plate(torso,lit,0,.49,.214,.156,.014,.015,.004,luminous)
 shell(helm,obs,0,0,0,[[-.153,.082,.098,-.034],[-.066,.118,.126,-.022],[.045,.128,.146],[.124,.104,.114],[.154,.054,.070]],armor,16)
 shell(helm,pearl,0,0,0,[[.046,.136,.164],[.087,.130,.150],[.15,.090,.102],[.164,.048,.068]],armor,16)
 plate(helm,obs,0,.11,-.092,.046,.040,.126).rotation.x=.54
 plate(helm,red,0,.15,.020,.036,.034,.140)
 plate(helm,rubber,0,-.096,-.122,.104,.092,.074,.02).rotation.x=.28
 for(let j=0;j<3;j++)plate(helm,obs,0,-.07-j*.021,-.165+j*.005,.074-j*.008,.009,.014)
 plate(torso,obs,0,.424,-.164,.054,.092,.024)
 plate(torso,brass,0,.43,-.178,.034,.034,.008).rotation.z=pi/4
 plate(torso,lit,0,.43,-.184,.018,.018,.008,.003,luminous).rotation.z=pi/4
 for(let s of [-1,1]){
  let chest=plate(torso,pearl,s*.104,.407,-.120,.176,.142,.060,.020);chest.rotation.set(-.15,s*-.29,s*.19)
  plate(torso,lit,s*.084,.365,-.158,.134,.013,.020,.004,luminous).rotation.set(0,-s*.31,s*.19)
  plate(torso,red,s*.146,.478,-.104,.040,.150,.048).rotation.set(-.41,-s*.4,-s*.23)
  plate(torso,rubber,s*.130,.054,-.102,.076,.116,.070,.012).rotation.y=-s*.24
  plate(torso,brass,s*.130,.071,-.144,.028,.024,.012)
  beam(helm,metal,[s*.098,0,0],[s*.142,0,0],.068,.060)
  beam(helm,brass,[s*.141,0,0],[s*.150,0,0],.038,.038,armor,8)
  beam(helm,obs,[s*.148,0,0],[s*.155,0,0],.028)
  plate(helm,pearl,s*.088,-.083,-.096,.044,.122,.052,.014).rotation.set(.36,-s*.52,-s*.41)
  plate(helm,0x050918,s*.058,.004,-.134,.128,.068,.042,.016).rotation.set(0,-s*.42,s*.18)
  plate(helm,lit,s*.058,.002,-.158,.118,.021,.016,.004,luminous).rotation.set(0,-s*.42,s*.18)
  plate(helm,0xffdc86,s*.033,-.004,-.171,.062,.006,.008,.002,luminous).rotation.set(0,-s*.42,s*.18)
  let thigh=group(root,s*.098,-.832,0),shin=group(thigh,0,-.398,0)
  thigh.name=s<0?'Thigh.L':'Thigh.R';shin.name=s<0?'Shin.L':'Shin.R'
  legs.push(thigh);knees.push(shin)
  joint(thigh,rubber,0,.01,0,.088,.092,.090,weave)
  shell(thigh,rubber,0,0,0,[[-.43,.068,.068],[-.22,.086,.098],[-.036,.092,.090],[.05,.074,.080]],weave)
  plate(thigh,metal,s*.014,-.187,-.062,.124,.215,.064,.028).rotation.x=.08
  plate(thigh,pearl,s*.078,-.163,-.024,.046,.182,.108,.018).rotation.z=s*.08
  plate(thigh,obs,0,-.255,.004,.184,.038,.186,.015)
  plate(thigh,red,s*.088,-.199,-.044,.038,.032,.076)
  joint(shin,obs,0,0,0,.072,.074,.074,weave)
  shell(shin,obs,0,0,0,[[-.351,.058,.070],[-.174,.076,.086,.010],[-.027,.070,.080],[.044,.060,.060]])
  plate(shin,pearl,0,-.157,-.066,.110,.208,.056,.024).rotation.x=-.13
  plate(shin,metal,0,-.017,-.082,.138,.140,.076,.032)
  plate(shin,lit,0,-.008,-.122,.068,.011,.008,.003,luminous)
  plate(shin,obs,0,-.338,-.040,.138,.124,.240,.030,weave)
  plate(shin,metal,0,-.352,-.130,.136,.068,.104,.016)
  plate(shin,rubber,0,-.39,-.040,.150,.038,.258)
  let arm=group(rig,s*.200,0,0),fore=group(arm,0,-.25,0)
  arm.name=s<0?'Arm.L':'Arm.R';fore.name=s<0?'Forearm.L':'Forearm.R'
  if(s<0){armL=arm;forearmL=fore}else{armR=arm;forearmR=fore}
  joint(arm,rubber,-s*.012,.004,0,.078,.076,.076,weave)
  beam(arm,rubber,[0,0,0],[0,-.25,0],.072,.060,weave)
  plate(arm,s<0?red:pearl,s*.020,-.030,-.012,.132,.152,.176,.038).rotation.z=s*.27
  plate(arm,brass,s*.082,-.040,-.032,.024,.058,.086).rotation.z=s*.29
  joint(fore,obs,0,0,0,.066,.066,.066,weave)
  beam(fore,metal,[0,0,0],[0,-.245,0],.068,.050)
  beam(fore,pearl,[0,0,0],[0,-.165,0],.072,.062)
  beam(fore,red,[0,-.155,0],[0,-.205,0],.064,.060)
  beam(fore,obs,[0,-.185,0],[0,-.23,0],.063,.059)
  for(let k=0;k<3;k++)beam(fore,metal,[0,-.05-k*.028,0],[0,-.062-k*.028,0],.074-k*.002)
  plate(fore,obs,0,-.265,-.006,.082,.098,.100,.032,weave)
  for(let j=0;j<4;j++){
   let off=(j-1.5)*.019
   beam(fore,rubber,[s*.021,-.306,off],[s*-.019,-.328,off],.012)
   beam(fore,metal,[s*-.019,-.328,off],[s*-.028,-.302,off],.011)
  }
  forge(fore,v)
  plate(thigh,obs,s*.094,-.154,.010,.038,.142,.112)
  plate(thigh,metal,s*.114,-.139,.010,.013,.082,.088)
  for(let k=0;k<3;k++)plate(shin,rubber,0,-.287-k*.021,-.096,.116,.011,.025)
  for(let k=0;k<3;k++)plate(torso,metal,s*.134,.382+k*.018,-.156,.058,.008,.013).rotation.y=-s*.24
  forge(thigh,v);forge(shin,v)
  thrusters.push(makeBootThruster(shin,bootSkin))
 }
 changeArmor(v,helm,torso,armL,armR);forge(helm,v);forge(torso,v);forge(armL,v);forge(armR,v)
 let grip=group(rig,.136,-.055,-.335);grip.name='Weapon'
 let backRack=group(torso,0,.35,.225);backRack.name='BackRack'
 for(let [i,model] of prototypes.entries()){
  let gun=model.clone();gun.scale.set(.56,.62,.68);gun.visible=i===0;grip.add(gun)
  if(i<2){
   let slung=model.clone();slung.scale.set(.54,.60,.65);slung.visible=false
   slung.position.set(i?-.065:.055,i?-.02:.01,i?.02:0)
   slung.rotation.set(-pi/2+.12,0,i?-.18:.16)
   backRack.add(slung)
  }
 }
 let climbArms=makeClimbArms(root,id)
 return {root,torso,helm,rig,armL,armR,forearmL,forearmR,supportArm:forearmL,legs,knees,thrusters,grip,backRack,climbArms}
}
function pose(b,t,speed,pitch,gun,kick=0,jumping=false){
 b.grip.children.forEach((o,i)=>o.visible=gun===i)
 // Position gun forward enough (-0.415) so buttstock seats cleanly in shoulder pocket without clipping right arm (Image 3)
 if(gun===3){
  b.grip.position.set(.08,-.09,-.32)
  b.grip.rotation.set(1.44,-.10,-.08)
 }else{
  b.grip.position.set(.126,-.042,-.415+kick*.032)
  b.grip.rotation.set(0,0,0)
 }
 b.rig.rotation.set(clamp(pitch,-.6,.75)+kick*.067+.012*Math.sin(t),0,0)
 b.helm.rotation.set(pitch*.56,0,0)
 const run=clamp(speed,0,1)
 b.torso.rotation.y=.13*Math.sin(t)*run
 b.torso.rotation.z=.042*Math.sin(t)*run
 b.torso.position.y=-.78+Math.sin(t*2)*.022*run+.006*Math.sin(t*.7)*(1-run)
 for(let i=0;i<2;i++){
  let a=t+i*pi
  b.legs[i].rotation.x=jumping?(i?.14:.83):(.06-i*.09)*(1-run)+Math.sin(a)*.78*run
  b.legs[i].rotation.z=(i?1:-1)*(.125-.03*run)
  b.knees[i].rotation.x=jumping?-.81:(-.12+i*.04)*(1-run)-run*(.18+Math.max(0,Math.cos(a))*1.05)
 }
 if(b.armL&&b.armR){
 b.armL.rotation.set(0,0,0);b.armR.rotation.set(0,0,0)
 b.forearmL.rotation.set(0,0,0);b.forearmR.rotation.set(0,0,0)
 if(gun<0){
   // Natural relaxed A-stance arms (Image 1) & tight athletic sprint pump (Images 2-6)
   b.rig.rotation.x=clamp(pitch*.25,-.2,.25)
   b.armL.rotation.set(.04*(1-run)-Math.sin(t)*.92*run,.04+.24*run,-.12+.04*run)
   b.armR.rotation.set(.04*(1-run)+Math.sin(t)*.92*run,-.04-.24*run,.12-.04*run)
   b.forearmL.rotation.set(.20*(1-run)+(.78+Math.max(0,-Math.sin(t))*.68)*run,-.18*run,0)
   b.forearmR.rotation.set(.20*(1-run)+(.78+Math.max(0,Math.sin(t))*.68)*run,.18*run,0)
  }else if(gun<2){
   // Right-handed tactical rifle/shotgun grip: right hand on pistol grip & trigger, left hand on foregrip
   b.armR.rotation.set(.92+kick*.12,-.24,.10)
   b.forearmR.rotation.set(.86,-.18,-.08)
   b.armL.rotation.set(1.10+kick*.1,-.50,.14)
   b.forearmL.rotation.set(.74,-.40,.08)
  }else if(gun===2){
   // Right-handed pistol grip & trigger hold
   b.armR.rotation.set(1.12+kick*.18,-.22,.08)
   b.forearmR.rotation.set(.54,-.16,-.04)
   b.armL.rotation.set(.98+kick*.14,-.38,.10)
   b.forearmL.rotation.set(.62,-.34,.06)
  }else{
   // Knife / grenade: right hand ready, left arm swings naturally when running
   b.armR.rotation.set(.76,-.16,.14)
   b.forearmR.rotation.set(.68,-.14,-.08)
   b.armL.rotation.set(.12*(1-run)-Math.sin(t)*.74*run,.06,-.14+.04*run)
   b.forearmL.rotation.set(.32*(1-run)+(.42+Math.max(0,-Math.sin(t))*.64)*run,0,0)
  }
 }
}


export {obs,rubber,metal,pearl,brass,red,teal,armor,weave,luminous,piece,plate,beam,shell,forge,makeClimbArms,sentinel,pose}
const _v1=V(),_v2=V(),_v3=V(),_v4=V(),_down=V(0,-1,0),_qInv=new T.Quaternion(),_m4=new T.Matrix4(),_up=V(0,1,0)
function solveArmIK(arm,forearm,targetInRig,poleInRig){
 const sh=arm.position,uLen=.252,lLen=.265
 _v1.copy(targetInRig).sub(sh)
 const maxD=uLen+lLen-.008,d=clamp(_v1.length(),.08,maxD)
 _v1.normalize()
 const cosA=clamp((uLen*uLen+d*d-lLen*lLen)/(2*uLen*d),-1,1)
 const sinA=Math.sqrt(Math.max(0,1-cosA*cosA))
 // Bend plane defined by pole vector perpendicular to shoulder->target axis
 _v2.copy(poleInRig).sub(sh)
 _v2.addScaledVector(_v1,-_v2.dot(_v1))
 if(_v2.lengthSq()<1e-5)_v2.set(sh.x>0?1:-1,-.5,0)
 _v2.normalize()
 // Elbow position in rig space
 _v3.copy(sh).addScaledVector(_v1,uLen*cosA).addScaledVector(_v2,uLen*sinA)
 // Upper arm quaternion (local -Y points from shoulder to elbow)
 _v4.copy(_v3).sub(sh).normalize()
 arm.quaternion.setFromUnitVectors(_down,_v4)
 // Forearm quaternion in arm-local space (local -Y points from elbow to wrist/target)
 _qInv.copy(arm.quaternion).invert()
 _v4.copy(targetInRig).sub(_v3).normalize().applyQuaternion(_qInv)
 forearm.quaternion.setFromUnitVectors(_down,_v4)
}
export function lowerBy(crouch,prone){return .49*crouch+1.38*prone}
export function battlePose(b){
 const c=b.crouch||0,p=b.prone||0,s=b.slide||0,run=clamp(b.stride||0,0,1)
 const canAim=!b.climbing&&!(b.remaining>0)&&!(b.swap>0)&&!(b.pickup>0)&&b.weapon>=0&&b.weapon<3
 const aimAmt=canAim?clamp(b.ads||0,0,1):0
 const blastAmt=clamp((b.blast||0)/.075,0,1)
 const fireAim=canAim?Math.max(aimAmt,clamp(b.firePose||0,0,1),clamp(blastAmt*2.2,0,1)):0
 const kick=blastAmt*(1-.65*fireAim)
 const pronePitch=p>.01?Math.max(0,clamp(b.pitch||0,-.05,.45))*fireAim:b.pitch
 pose(b,b.phase||0,run*(1-.55*fireAim),pronePitch,b.weapon,kick,b.air||b.climbing)
 b.torso.rotation.z+=s*.16
 for(let i=0;i<2;i++){
  const leg=b.legs[i],knee=b.knees[i]
  leg.rotation.y=0
  leg.rotation.x+=s*(i?1.98:1.48)
  knee.rotation.x-=s*(i?1.5:.32)
  // 2. Military Kneeling stance: right knee on ground (mông gần gót), left thigh forward & shin vertical 90 deg
  leg.rotation.x+=c*(i?.36:1.46)
  knee.rotation.x-=c*(i?2.24:1.52)
  // 1. Military Prone stance: legs flat on ground, spread naturally, toes pointed outward
  leg.rotation.x=T.MathUtils.lerp(leg.rotation.x,-1.56+.08*Math.sin(b.phase+i*pi)*run,p)
  leg.rotation.z+=(i?1:-1)*(.10*c+.22*p)
  leg.rotation.y=(i?-.28:.28)*p
  knee.rotation.x=T.MathUtils.lerp(knee.rotation.x,-.06-.10*Math.max(0,Math.cos(b.phase+i*pi))*run,p)
 }
 const sprintLean=-.16*run*(1-fireAim)*(1-c)*(1-p)*(1-s)
 const crouchLean=(-.26+.08*fireAim-.12*(b.weapon<0?1:0))*c
 const lean=b.climbing?-.21:.23*s+crouchLean-1.54*p+sprintLean
 b.torso.rotation.x=lean
 b.torso.position.y+=.78*(1-Math.cos(lean))-.04*p
 b.torso.position.z=-.78*Math.sin(lean)
 b.rig.rotation.x-=lean
 b.helm.rotation.x-=lean
 // Lock thighs directly to torso pelvis socket so hips & legs never separate in any pose
 b.legs[0].position.y=b.legs[1].position.y=b.torso.position.y-.052
 b.legs[0].position.z=b.legs[1].position.z=b.torso.position.z

// Back weapon sling visibility (during Phase 1 of over-shoulder draw, gun stays on back until hand grabs it)
const swDrawing=b.swap>0&&!(b.remaining>0)&&!(b.pickup>0)&&!b.climbing&&b.weapon>=0
const swPhase=swDrawing?clamp(1-b.swap/.42,0,1):1
if(b.backRack){
 const has=i=>Array.isArray(b.owned)?!!b.owned[i]:Number.isInteger(b.owned)?!!(b.owned&(1<<i)):false
 b.backRack.children.forEach((gun,i)=>{gun.visible=has(i)&&(b.weapon!==i||(swDrawing&&swPhase<.35))})
 // Shift slung back weapons cleanly down along the lower back when prone so they NEVER clip into the head (Image 1)
 const baseZ=b.root.name==='Sentinel'?.225:.185
 b.backRack.position.set(0,.35-.18*p,baseZ+.065*p)
}

const progress=1-b.remaining/(refill[b.weapon]||1)
const ramp=(a,z)=>{const t=clamp((progress-a)/(z-a),0,1);return t*t*(3-2*t)}
const lift=ramp(0,.22)*(1-ramp(.78,1))
const reach=ramp(.08,.31)*(1-ramp(.71,.93))
const pull=ramp(.3,.49)*(1-ramp(.54,.71))
b.rig.rotation.z=.38*lift
b.rig.rotation.x+=.29*lift-.09*pull
b.rig.rotation.y=.17*lift
b.helm.rotation.x-=.19*lift
b.supportArm.rotation.x-=.38*reach+.46*pull
b.supportArm.rotation.y-=.34*reach
if(b.mag){b.mag.position.y=-.29*pull;b.mag.position.z=.095*pull}
b.grip.visible=!b.climbing&&b.weapon>=0
b.grip.rotation.set(b.weapon===3?1.44:0,b.weapon===3?-.12:0,b.weapon===3?-.08:0)
if(b.weapon>=3){
 b.rig.rotation.y-=.36;b.rig.rotation.x+=.12
}

// Two-handed sprint carry when auto-running with gun (Image 3)
const highSprint=(b.sprint?1:0)*run*(1-fireAim)*(1-c)*(1-p)*(1-s)*(canAim?1:0)
// Crouch-moving with gun holds weapon straight forward in aiming posture (Image 2)
const crouchMove=c*clamp(run*2.2,0,1)*(canAim?1:0)
// Shared diagonal carry for rifles, shotguns and pistols (disabled during crouch-move & high-sprint)
const lowReady=canAim&&b.weapon<3?(1-fireAim)*(1-p)*(1-crouchMove)*(1-highSprint):0
b.grip.userData.lowReady=lowReady
if(lowReady>0){
 b.grip.rotation.x-=.36*lowReady
 b.grip.rotation.y+=.36*lowReady
 b.grip.rotation.z-=.18*lowReady
 b.grip.position.y-=.09*lowReady
 b.grip.position.x-=.04*lowReady
 if(b.armR&&b.armL){
  b.armR.rotation.x-=.24*lowReady;b.forearmR.rotation.x-=.14*lowReady
  b.armL.rotation.x-=.18*lowReady;b.armL.rotation.y-=.12*lowReady
 }
}
// Keep both hands on the weapon, tucked across the chest during a sprint.
if(highSprint>0){
 b.grip.rotation.x+=.23*highSprint
 b.grip.rotation.y+=.52*highSprint
 b.grip.rotation.z-=.12*highSprint
 b.grip.position.z+=.085*highSprint
 b.grip.position.y-=.09*highSprint
}
// Rhythmic figure-8 weapon swing synced to FBX walk/run/sprint stride
const moveSway=b.weapon>=0&&b.weapon<3&&!b.climbing?run*(1-fireAim*.82)*(1-p)*(1-s):0
if(moveSway>.01){
 const ph=b.phase||0,spBoost=1+highSprint*1.45
 b.grip.rotation.y+=Math.sin(ph)*.115*moveSway*spBoost
 b.grip.rotation.x+=Math.sin(ph*2)*.055*moveSway*spBoost
 b.grip.rotation.z+=Math.cos(ph)*.075*moveSway*spBoost
}
b.grip.userData.raise=fireAim
b.grip.userData.sprint=highSprint
b.grip.userData.stride=moveSway
b.grip.userData.phase=b.phase||0
b.grip.userData.recoil=kick
b.grip.userData.aimTarget=b.aimTarget||null
// Stealth unarmed crouch stance & crouch-walk arm balance
if(c>.01&&b.weapon<0&&!b.climbing&&!(b.action===6||b.action===7)&&b.armL&&b.armR){
 const cw=Math.sin(b.phase||0)*run
 b.armL.rotation.set(T.MathUtils.lerp(b.armL.rotation.x,.62-cw*.45,c),.16*c,-.18*c)
 b.forearmL.rotation.set(T.MathUtils.lerp(b.forearmL.rotation.x,.42+.28*run,c),0,0)
 b.armR.rotation.set(T.MathUtils.lerp(b.armR.rotation.x,-.28+cw*.45,c),-.14*c,.22*c)
 b.forearmR.rotation.set(T.MathUtils.lerp(b.forearmR.rotation.x,.55+.24*run,c),0,0)
}
// Crouch aiming/firing OR crouch-moving with gun: extend weapon straight & level forward (Image 2)
const crouchFire=Math.max(c*fireAim,crouchMove)
if(crouchFire>0&&b.armL&&b.armR){
 b.armR.rotation.x+=.22*crouchFire;b.armL.rotation.x+=.26*crouchFire
 b.forearmL.rotation.x-=.18*crouchFire
 b.grip.position.z-=.06*crouchFire;b.grip.position.y+=.04*crouchFire
}

// Prone arm bracing: armed (Image 5) & unarmed crawling guard (Image 6)
if(p>.01&&!b.climbing&&b.armL&&b.armR){
 const crawl=Math.sin(b.phase||0)*run
 if(b.weapon<0){
  // Wide elbows planted on floor, forearms angled inward in front of chest (Image 6)
  b.rig.rotation.x=T.MathUtils.lerp(b.rig.rotation.x,.12,p)
  b.armL.rotation.set(T.MathUtils.lerp(b.armL.rotation.x,1.18+crawl*.36,p),T.MathUtils.lerp(b.armL.rotation.y,.28,p),T.MathUtils.lerp(b.armL.rotation.z,-.48,p))
  b.armR.rotation.set(T.MathUtils.lerp(b.armR.rotation.x,1.18-crawl*.36,p),T.MathUtils.lerp(b.armR.rotation.y,-.28,p),T.MathUtils.lerp(b.armR.rotation.z,.48,p))
  b.forearmL.rotation.set(T.MathUtils.lerp(b.forearmL.rotation.x,.96,p),T.MathUtils.lerp(b.forearmL.rotation.y,-.58,p),T.MathUtils.lerp(b.forearmL.rotation.z,.28,p))
  b.forearmR.rotation.set(T.MathUtils.lerp(b.forearmR.rotation.x,.96,p),T.MathUtils.lerp(b.forearmR.rotation.y,.58,p),T.MathUtils.lerp(b.forearmR.rotation.z,-.28,p))
  b.helm.rotation.x+=.28*p
 }else{
  // 1. Military Prone armed: gun centered along body centerline (Image 1), raised to eye-optic line (Image 4)
  b.grip.position.set(T.MathUtils.lerp(b.grip.position.x,.045,p),T.MathUtils.lerp(b.grip.position.y,.105+.04*fireAim,p),T.MathUtils.lerp(b.grip.position.z,-.365,p))
  b.grip.rotation.y+=.04*p*(1-fireAim)
  b.helm.rotation.order='YXZ'
  b.helm.rotation.x+=.04*p;b.helm.rotation.z-=.10*p*fireAim
 }
}

if(b.pickup>0&&!b.climbing&&c<=.35&&p<=.35){
 // One-knee tactical kneel & right hand reaching straight down to ground (reference Image 4)
 const pkPhase=clamp(1-b.pickup/pickupDuration,0,1),pkDip=Math.sin(pkPhase*pi)
 const bend=.58*pkDip*(1-p)
 b.torso.rotation.x-=bend
 b.torso.position.y+=.78*(1-Math.cos(bend))-.14*pkDip*(1-p)
 b.torso.position.z+=.78*Math.sin(bend)
 b.legs[0].position.y=b.legs[1].position.y=b.torso.position.y-.052
 b.legs[0].position.z=b.legs[1].position.z=b.torso.position.z
 b.legs[0].rotation.x+=.92*pkDip*(1-p);b.knees[0].rotation.x-=1.38*pkDip*(1-p)
 b.legs[1].rotation.x+=.38*pkDip*(1-p);b.knees[1].rotation.x-=1.55*pkDip*(1-p)
 b.helm.rotation.x-=.44*pkDip
 b.rig.rotation.x-=.42*pkDip
 if(b.armR&&b.armL){
  b.armR.rotation.set(.78*pkDip,-.12*pkDip,.08*pkDip)
  b.forearmR.rotation.set(.18*pkDip,0,0)
  b.armL.rotation.set(.92*pkDip,.18*pkDip,-.22*pkDip)
  b.forearmL.rotation.set(.26*pkDip,0,0)
 }
 b.grip.position.y-=.26*pkDip
 b.grip.position.z-=.12*pkDip
}
if(swDrawing){
 // 3-stage over-shoulder draw from back sling (reference Images 1-5):
 // 0.00..0.35: right hand reaches UP beside ear/behind right shoulder to grab gun from back
 // 0.35..0.68: lifts gun high OVER right shoulder, elbow flared out
 // 0.68..1.00: sweeps gun down across chest into ready while left hand catches foregrip
 const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)}
 const upOver=swPhase<.35?smooth(swPhase/.35):swPhase<.65?1:1-smooth((swPhase-.65)/.35)
 const pullDown=swPhase<.35?1:1-smooth((swPhase-.35)/.65)
 b.torso.rotation.y-=.24*upOver
 b.helm.rotation.y-=.14*upOver
 b.helm.rotation.x+=.06*upOver
 if(b.armR&&b.forearmR){
  b.armR.rotation.set(T.MathUtils.lerp(b.armR.rotation.x,2.68,upOver),T.MathUtils.lerp(b.armR.rotation.y,-.18,upOver),T.MathUtils.lerp(b.armR.rotation.z,.52,upOver))
  b.forearmR.rotation.set(T.MathUtils.lerp(b.forearmR.rotation.x,1.52,upOver),0,0)
 }
 if(b.armL&&b.forearmL){
  // Left arm stays relaxed/swinging while right hand reaches over shoulder, then rises to catch gun
  b.armL.rotation.x=T.MathUtils.lerp(b.armL.rotation.x,.12-Math.sin(b.phase||0)*.65*run,upOver)
  b.forearmL.rotation.x=T.MathUtils.lerp(b.forearmL.rotation.x,.35+.45*run,upOver)
 }
 if(swPhase<.35){
  b.grip.visible=false
 }else{
  b.grip.visible=true
  b.grip.position.x+=.18*pullDown
  b.grip.position.y+=.30*pullDown
  b.grip.position.z+=.22*pullDown
  b.grip.rotation.x+=1.35*pullDown
  b.grip.rotation.z-=.38*pullDown
 }
}
if(fireAim>0){
 const standAim=fireAim*(1-c)*(1-p)
 // Raise gun squarely into shoulder pocket so optic window (+0.126) aligns dead-level with right eye (+0.300) across Stand/Kneel/Prone!
 b.torso.rotation.y+=.52*standAim
 b.rig.rotation.y-=.52*standAim
 b.helm.rotation.order='YXZ'
 b.helm.rotation.y-=.52*standAim
 const aimY=p>.5?.075:.162
 b.grip.position.set(T.MathUtils.lerp(b.grip.position.x,.052,fireAim),T.MathUtils.lerp(b.grip.position.y,aimY,fireAim),T.MathUtils.lerp(b.grip.position.z,-.358,fireAim))
 // Natural cheek weld aligning right eye directly through optic window
 b.helm.rotation.z-=.12*fireAim
 b.helm.rotation.x-=.04*fireAim*(1-p)
}
if(b.action&&b.actionAge<durations[b.action]){
 if(b.action===6||b.action===7||b.action===8){
  // Wide athletic hook/cross boxing punches matching reference Images 1 & 2
  const t=clamp(b.actionAge/durations[b.action],0,1)
  const guard=Math.sin(t*pi)
  if(b.action===6){
   // Wide left hook/cross: torso twists strongly, elbow flares wide out (Image 2)
   b.torso.rotation.y-=.64*guard
   b.armL.rotation.set(1.58*guard,-.52*guard,-.84*guard)
   b.forearmL.rotation.set(.42+.32*(1-guard),.45*guard,0)
   b.armR.rotation.set(1.12*guard,-.18,.68*guard)
   b.forearmR.rotation.set(1.42*guard,0,0)
  }else if(b.action===7){
   // Wide right hook/cross: torso twists strongly, elbow flares wide out (Image 1 -> 2)
   b.torso.rotation.y+=.64*guard
   b.armR.rotation.set(1.58*guard,.52*guard,.84*guard)
   b.forearmR.rotation.set(.42+.32*(1-guard),-.45*guard,0)
   b.armL.rotation.set(1.12*guard,.18,-.68*guard)
   b.forearmL.rotation.set(1.42*guard,0,0)
  }else{
   // 2.5x heavy right hook/cross: deep coiled guard (Image 1) then explosive wide right strike (Image 2)
   const wind=t<.38?Math.sin(t/.38*pi*.5):Math.max(0,1-(t-.38)/.14)
   const strike=t<.38?0:Math.sin(clamp((t-.38)/.62,0,1)*pi)
   b.torso.rotation.y+=-.52*wind+.82*strike
   b.armR.rotation.set(.92*wind+1.72*strike,.38*wind-.48*strike,.92*wind+.88*strike)
   b.forearmR.rotation.set(1.58*wind+.36*strike,-.42*strike,0)
   b.armL.rotation.set(1.14*guard,-.26,-.72*guard)
   b.forearmL.rotation.set(1.42*guard,0,0)
  }
 }else if(b.action>=1&&b.action<=4&&b.weapon===3){
  // Dragon Blade decisive whip-cleave 3rd-person animations synced with 1st-person & Images 2-6
  const t=clamp(b.actionAge/durations[b.action],0,1)
  if(b.action===1){
   // Image 3: 1-handed decisive wide whip RIGHT -> LEFT (left arm swept back for balance)
   const w=t<.22?Math.sin(t/.22*pi*.5):Math.max(0,1-(t-.22)/.10)
   const u=t<.22?0:clamp((t-.22)/.52,0,1),whip=1-(1-u)**3,ret=t>.74?(t-.74)/.26:0,c=whip*(1-ret)
   b.torso.rotation.y+=-.48*w+.68*c
   b.rig.rotation.y+=-.68*w+1.38*c
   b.grip.rotation.set(.10,-.65*w+1.55*c,-1.48*Math.max(w,c))
   b.grip.position.set(.24*w-.28*c,-.05,-.34-.20*c)
   if(b.armL&&b.forearmL){b.armL.rotation.set(.18-.38*c,.22,-.34-.26*c);b.forearmL.rotation.set(.48,0,0)}
  }else if(b.action===2){
   // Image 4: 1-handed decisive wide reverse whip LEFT -> RIGHT
   const w=t<.22?Math.sin(t/.22*pi*.5):Math.max(0,1-(t-.22)/.10)
   const u=t<.22?0:clamp((t-.22)/.52,0,1),whip=1-(1-u)**3,ret=t>.74?(t-.74)/.26:0,c=whip*(1-ret)
   b.torso.rotation.y+=.52*w-.68*c
   b.rig.rotation.y+=.74*w-1.42*c
   b.grip.rotation.set(.08,.75*w-1.58*c,-1.52*Math.max(w,c))
   b.grip.position.set(-.22*w+.30*c,-.04,-.34-.20*c)
   if(b.armL&&b.forearmL){b.armL.rotation.set(.16-.32*c,.20,-.32-.24*c);b.forearmL.rotation.set(.46,0,0)}
  }else if(b.action===4){
   // Right-click Heavy Finisher: explosive DIAGONAL TOP-RIGHT -> BOTTOM-LEFT overhead cleave (synced 1st & 3rd person!)
   const wEnd=.35
   const w=t<wEnd?Math.sin(t/wEnd*pi*.5):Math.max(0,1-(t-wEnd)/.10)
   const u=t<wEnd?0:clamp((t-wEnd)/.42,0,1),whip=1-(1-u)**3,ret=t>(wEnd+.42)?(t-(wEnd+.42))/(1-(wEnd+.42)):0,c=whip*(1-ret)
   b.torso.rotation.y+=-.46*w+.64*c
   b.torso.rotation.x+=-.14*w+.20*c
   b.rig.rotation.y+=-.58*w+1.18*c
   b.grip.rotation.set(1.02*w-1.36*c,-.54*w+1.14*c,-.52*w-.92*c)
   b.grip.position.set(.28*w-.34*c,.34*w-.32*c,-.28-.26*c)
   if(b.armL&&b.forearmL){b.armL.rotation.set(.18-.44*c,.22,-.36-.26*c);b.forearmL.rotation.set(.44,0,0)}
  }else{
   // Action 3 (3rd left-click finisher): 1-handed explosive horizontal cleave
   const wEnd=.32
   const w=t<wEnd?Math.sin(t/wEnd*pi*.5):Math.max(0,1-(t-wEnd)/.10)
   const u=t<wEnd?0:clamp((t-wEnd)/.44,0,1),whip=1-(1-u)**3,ret=t>(wEnd+.44)?(t-(wEnd+.44))/(1-(wEnd+.44)):0,c=whip*(1-ret)
   b.torso.rotation.y+=-.58*w+.82*c
   b.rig.rotation.y+=-.78*w+1.55*c
   b.grip.rotation.set(.04,-.88*w+1.75*c,-1.55*Math.max(w,c))
   b.grip.position.set(.28*w-.32*c,-.03,-.34-.24*c)
   if(b.armL&&b.forearmL){b.armL.rotation.set(.14-.42*c,.24,-.38-.28*c);b.forearmL.rotation.set(.44,0,0)}
  }
 }else{
  const [x,y,z,push]=gesture(b.action,b.actionAge)
  b.rig.rotation.x+=x*.82;b.rig.rotation.y+=y*.82;b.rig.rotation.z+=z*.45
  b.grip.rotation.z=z*.64;b.grip.position.z-=push*.54
  if(b.action===5&&b.actionAge>durations[5]*.50)b.grip.visible=false
 }
}
if(b.weapon>=0&&!b.climbing&&!(b.pickup>0)&&!(swDrawing&&swPhase<.45)&&!(b.remaining>0)&&b.armL&&b.armR){
 if(b.aimTarget&&b.weapon<3&&highSprint<.5){
  // Align weapon barrel (-Z) collinearly with the exact 3D bullet trajectory to aimTarget
  b.root.updateMatrixWorld(true)
  _v1.copy(b.aimTarget)
  b.rig.worldToLocal(_v1)
  if(_v1.distanceToSquared(b.grip.position)>.25){
   _m4.lookAt(b.grip.position,_v1,_up)
   b.grip.quaternion.setFromRotationMatrix(_m4)
  }
 }
 b.grip.updateMatrix()
 // Exact right-hand pistol-grip / trigger target in grip-local space
 const blade3=b.weapon===3?b.grip.children[3]?.children[0]:null
 const sg3=blade3?.userData?.swordGrip
 const rLocal=b.weapon<2?V(0,-.118,.072):b.weapon===2?V(0,-.108,.022):b.weapon===3?(sg3?V(0,sg3[0]*.98,sg3[1]*1.14):V(0,0,.02)):V(0,0,0)
 const rTarget=rLocal.applyMatrix4(b.grip.matrix)
 // Rigid fallback suits also need a reachable support point, even without a GLB.
 const lTarget=b.weapon===0?V(0,-.062,-.213):b.weapon===1?V(0,-.086,-.244):b.weapon===3?(sg3?V(0,sg3[0]*.98,sg3[2]*1.14):V(0,0,.18)):V(-.03,-.115,.01)
 const support=b.grip.children[b.weapon]?.userData.support
 if(support&&b.weapon<2)lTarget.fromArray(support)
 lTarget.applyMatrix4(b.grip.matrix)
 if(b.weapon<=4&&!b.fbx){
  for(let i=0;i<3;i++){
   const supportHand=i%2&&b.weapon!==4,hand=supportHand?lTarget:rTarget,shoulder=supportHand?b.armL.position:b.armR.position
   _v1.subVectors(hand,shoulder)
   const distance=_v1.length()
   if(distance>.505){
    _v1.multiplyScalar(.505/distance-1)
    b.grip.position.add(_v1);rTarget.add(_v1);lTarget.add(_v1)
   }
  }
 }
 const rPole=p>.5?V(.52,.04,-.06):V(.38,-.34,.14)
 solveArmIK(b.armR,b.forearmR,rTarget,rPole)
 if(b.weapon<=3){
  // Military elbow bracing: Prone = wide elbows clear of ground; Kneel = tucked onto left knee; Stand ADS/Fire = tucked tight into ribcage
  const lPole=p>.5?V(-.52,.04,-.08):c>.5?V(-.14,-.48,-.20):fireAim>.3?V(-.12,-.48,.02):V(-.38,-.34,.06)
  solveArmIK(b.armL,b.forearmL,lTarget,lPole)
 }
}
b.rig.visible=true
if(b.climbArms)for(let a of b.climbArms)a.glove.visible=a.sleeve.visible=false
if(b.climbing){
 const u=clamp(b.climbU??.35,0,1)
 const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)}
 const pull=ease((u-.17)/.47),over=ease((u-.64)/.36)
 const cLean=-.28*ease(u/.22)*(1-over)
 b.torso.rotation.x=cLean
 b.torso.position.y=-.78+.78*(1-Math.cos(cLean))
 b.torso.position.z=-.78*Math.sin(cLean)
 b.legs[0].position.y=b.legs[1].position.y=b.torso.position.y-.052
 b.legs[0].position.z=b.legs[1].position.z=b.torso.position.z
 b.rig.rotation.set(-cLean,0,0)
 b.helm.rotation.set(.18*ease(u/.22)*(1-pull)-.1*over,0,0)
 b.legs[0].rotation.x=.92*ease(u/.22)-.48*over
 b.knees[0].rotation.x=-1.18*ease(u/.22)+.45*over
 b.legs[1].rotation.x=.32*ease(u/.22)+.72*pull*(1-over)
 b.knees[1].rotation.x=-.65*ease(u/.22)-.52*pull*(1-over)
 if(b.armL&&b.armR&&b.forearmL&&b.forearmR){
  // Use the character's REAL articulated 2-bone IK arms (zero shoulder/elbow/wrist detachment!)
  b.root.updateMatrixWorld(true)
  const right=b.climbRight||V(1,0,0),tLocal=V(),rest=V(),pole=V()
  for(const [arm,fore,s] of [[b.armL,b.forearmL,-1],[b.armR,b.forearmR,1]]){
   const reach=ease((u-(s>0?.04:0))/.17)*(1-ease((u-.68)/.22))
   if(b.climbLip){
    tLocal.copy(b.climbLip).addScaledVector(right,s*.21)
   }else{
    tLocal.set(s*.21,-.18-1.15*pull,-.46+.20*over)
   }
   b.root.localToWorld(tLocal)
   b.rig.worldToLocal(tLocal)
   rest.set(arm.position.x,-.44,-.10)
   tLocal.lerpVectors(rest,tLocal,reach)
   pole.set(s*.44,-.36,.22)
   solveArmIK(arm,fore,tLocal,pole)
  }
 }
}
// Keep neck base (0, -.19, 0) on helm locked inside torso collarbone (0, .59, 0) at ANY head angle (fixes prone neck gap)
const hx=b.helm.rotation.x
b.helm.position.set(0,.59+.19*Math.cos(hx),.19*Math.sin(hx))
// Jet Boots heel thrusters & blazing rocket exhaust flames during air-dash / double-jump
const ad=clamp(b.airDash||0,0,1),dj=clamp(b.doubleJump||0,0,1)
if(ad>.02&&!b.climbing){
 b.torso.rotation.x-=.36*ad
 b.legs[0].rotation.x=T.MathUtils.lerp(b.legs[0].rotation.x,-.68,ad)
 b.legs[1].rotation.x=T.MathUtils.lerp(b.legs[1].rotation.x,-.92,ad)
 b.knees[0].rotation.x=T.MathUtils.lerp(b.knees[0].rotation.x,-.45,ad)
 b.knees[1].rotation.x=T.MathUtils.lerp(b.knees[1].rotation.x,-.65,ad)
}
if(b.thrusters){
 const lit=!!b.boots&&(ad>.02||dj>.02)
 const pulse=.88+.28*Math.sin((b.phase||0)*37+ad*41+dj*29)
 for(const {pod,flame} of b.thrusters){
  pod.visible=!!b.boots
  flame.visible=lit
  if(lit)flame.scale.set(pulse,(1.15+ad*2.1+dj*1.35)*pulse,pulse)
 }
}
}

// Always raycast the same articulated collision meshes on the client and host.
// The optional skinned character and equipment are visual only.
export function bodyHitParts(b){
 const parts=[]
 for(const joint of [b.helm,b.torso,b.armL,b.armR,b.forearmL,b.forearmR,...b.legs,...b.knees]){
  if(!joint)continue
  for(const child of joint.children)if(child.isMesh){
   const g=child.geometry
   if(!g.boundingBox)g.computeBoundingBox()
   if(!g.boundingSphere)g.computeBoundingSphere()
   parts.push(child)
  }
 }
 return parts
}
