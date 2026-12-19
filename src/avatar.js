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
function shell(g,col,x,y,z,rows,m=armor,n=12){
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
 geo=geo.toNonIndexed();geo.computeVertexNormals()
 return piece(g,geo,col,x,y,z,m)
}
const colors=[
 null,
 new Map([[pearl,0x465577],[red,0x9638cb],[metal,0x273159],[teal,0x573597],[brass,0x6befff],[0xff5727,0x28ffff],[0xff6226,0xc274ff],[0xffdc86,0xebffff]]),
 new Map([[pearl,0xfab553],[red,0x79411c],[metal,0x70504e],[teal,0x98622a],[brass,0xffedb0],[0xff5727,0x65ff98],[0xffdc86,0xedffbb],[0x57fff6,0xffdf75]])
]
function changeArmor(id,helm,torso,rig){
 for(let s of [-1,1]){
 if(id===1){
  // swept sensor fins and a split collar
  plate(helm,metal,s*.132,.093,.045,.046,.211,.073,.009).rotation.set(.53,0,-s*.18)
  plate(helm,0xff5727,s*.148,.147,.055,.018,.085,.017,.004,luminous).rotation.x=.53
  plate(helm,red,s*.087,.062,-.132,.155,.042,.085).rotation.set(.1,-s*.45,s*.25)
  plate(torso,red,s*.165,.555,-.017,.064,.185,.278,.024).rotation.x=-.42
  for(let i=0;i<3;i++)plate(rig,metal,s*(.298+.016*i),.017-i*.044,.008,.176,.054,.261,.014).rotation.z=-s*.25
 }else if(id===2){
  plate(helm,pearl,0,.079,-.118,.312,.047,.202,.02).rotation.x=.12
  beam(helm,metal,[s*.062,-.094,-.137],[s*.134,-.094,-.168],.054,.046,armor,8)
  beam(helm,0xff5727,[s*.13,-.094,-.168],[s*.139,-.094,-.174],.024,.024,luminous)
  plate(rig,pearl,s*.299,-.032,-.004,.195,.202,.283,.035).rotation.z=s*.3
  for(let i=0;i<3;i++)plate(rig,obs,s*(.257+i*.041),-.013,-.149,.019,.088,.017).rotation.z=-.4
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
 const list=[]
 for(let s of [-1,1]){
  let glove=new T.Group()
  plate(glove,rubber,0,.043,-.011,.135,.084,.142,.036,weave)
  plate(glove,metal,0,.083,-.011,.113,.028,.091,.009)
  plate(glove,brass,0,.101,.006,.064,.006,.012)
  for(let j=0;j<4;j++){
   let x=(j-1.5)*.033,z=-.117+Math.abs(j-1.6)*.011
   beam(glove,obs,[x,.062,-.043],[x,.038,z],.019,.017)
   beam(glove,rubber,[x,.038,z],[x,.017,z-.041],.017,.015,weave)
  }
  beam(glove,obs,[-s*.044,.036,.02],[-s*.088,.027,-.061],.026,.018)
  forge(glove,variant);parent.add(glove)
  let sleeve=new T.Group()
  beam(sleeve,obs,[0,0,0],[0,1,0],.095,.061,weave)
  beam(sleeve,metal,[0,.4,0],[0,.88,0],.097,.077)
  beam(sleeve,brass,[0,.81,0],[0,.85,0],.081)
  forge(sleeve,variant);parent.add(sleeve)
  glove.visible=sleeve.visible=false;list.push({glove,sleeve,s})
 }
 return list
}
// Sentinel: articulated exosuit, origin at eye height
function sentinel(id=0,prototypes=[]){
 let supportArm
 let root=new T.Group(),torso=group(root,0,-.78,0),helm=group(torso,0,.78,0),rig=group(torso,0,.48,0),legs=[],knees=[]
 root.name='Sentinel';torso.name='Spine';helm.name='Helmet';rig.name='Shoulder pivot'
 let lit=0xff5727
 shell(torso,obs,0,0,0,[[-.12,.158,.113],[.02,.181,.125],[.21,.151,.127],[.43,.242,.15],[.54,.21,.11]],weave)
 shell(torso,metal,0,0,0,[[.22,.17,.139],[.414,.253,.189],[.513,.221,.154],[.58,.152,.115]])
 shell(torso,obs,0,0,0,[[.526,.139,.134],[.59,.165,.142],[.63,.124,.12]])
 for(let j=0;j<3;j++)plate(torso,j===2?metal:rubber,0,.112+.051*j,-.119,.259+.02*j,.067,.055,.018).rotation.x=-.21
 plate(torso,rubber,0,.017,0,.373,.095,.27,.04)
 plate(torso,brass,0,.021,-.145,.092,.06,.022)
 plate(torso,obs,0,.381,.172,.299,.345,.143,.04)
 for(let j=0;j<5;j++)plate(torso,metal,0,.286+j*.04,.25,.19,.018,.032)
 plate(torso,lit,0,.49,.249,.184,.015,.017,.004,luminous)
 shell(helm,obs,0,0,0,[[-.153,.092,.108,-.04],[-.066,.134,.14,-.026],[.045,.145,.164],[.124,.116,.126],[.154,.06,.078]],armor,16)
 shell(helm,pearl,0,0,0,[[.046,.154,.185],[.087,.147,.17],[.15,.101,.113],[.164,.054,.076]],armor,16)
 plate(helm,obs,0,.11,-.103,.051,.044,.141).rotation.x=.54
 plate(helm,red,0,.15,.022,.04,.038,.155)
 plate(helm,rubber,0,-.096,-.138,.119,.104,.084,.022).rotation.x=.28
 for(let j=0;j<3;j++)plate(helm,obs,0,-.07-j*.021,-.186+j*.006,.084-j*.009,.01,.016)
 plate(torso,obs,0,.424,-.19,.061,.101,.027)
 plate(torso,brass,0,.43,-.206,.038,.038,.009).rotation.z=pi/4
 plate(torso,lit,0,.43,-.213,.02,.02,.009,.003,luminous).rotation.z=pi/4
 for(let s of [-1,1]){
  let chest=plate(torso,pearl,s*.123,.407,-.138,.208,.156,.069,.023);chest.rotation.set(-.15,s*-.29,s*.19)
  plate(torso,lit,s*.098,.365,-.183,.157,.014,.024,.004,luminous).rotation.set(0,-s*.31,s*.19)
  plate(torso,red,s*.171,.478,-.12,.045,.166,.054).rotation.set(-.41,-s*.4,-s*.23)
  plate(torso,rubber,s*.153,.054,-.117,.087,.126,.079,.013).rotation.y=-s*.24
  plate(torso,brass,s*.153,.071,-.165,.031,.027,.013)
  beam(helm,metal,[s*.11,0,0],[s*.161,0,0],.077,.068)
  beam(helm,brass,[s*.16,0,0],[s*.17,0,0],.044,.044,armor,8)
  beam(helm,obs,[s*.168,0,0],[s*.175,0,0],.032)
  plate(helm,pearl,s*.1,-.083,-.109,.049,.135,.059,.016).rotation.set(.36,-s*.52,-s*.41)
  plate(helm,0x050918,s*.065,.004,-.151,.146,.077,.047,.018).rotation.set(0,-s*.42,s*.18)
  plate(helm,lit,s*.065,.002,-.178,.134,.024,.018,.005,luminous).rotation.set(0,-s*.42,s*.18)
  plate(helm,0xffdc86,s*.037,-.004,-.193,.071,.007,.009,.002,luminous).rotation.set(0,-s*.42,s*.18)
  let thigh=group(root,s*.116,-.842,0),shin=group(thigh,0,-.398,0)
  thigh.name=s<0?'Thigh.L':'Thigh.R';shin.name=s<0?'Shin.L':'Shin.R'
  legs.push(thigh);knees.push(shin)
  shell(thigh,rubber,0,0,0,[[-.43,.081,.081],[-.22,.103,.119],[-.036,.109,.107],[.043,.081,.088]],weave)
  plate(thigh,metal,s*.017,-.187,-.073,.148,.227,.075,.032).rotation.x=.08
  plate(thigh,pearl,s*.091,-.163,-.029,.054,.192,.126,.02).rotation.z=s*.08
  plate(thigh,obs,0,-.255,.004,.218,.041,.219,.017)
  plate(thigh,red,s*.103,-.199,-.051,.045,.036,.088)
  shell(shin,obs,0,0,0,[[-.351,.069,.083],[-.174,.09,.101,.012],[-.027,.082,.093],[.044,.07,.07]])
  plate(shin,pearl,0,-.157,-.078,.13,.219,.064,.029).rotation.x=-.13
  plate(shin,metal,0,-.017,-.097,.163,.151,.088,.037)
  plate(shin,lit,0,-.008,-.142,.079,.012,.009,.003,luminous)
  plate(shin,obs,0,-.338,-.045,.163,.138,.269,.034,weave)
  plate(shin,metal,0,-.352,-.145,.161,.077,.118,.018)
  plate(shin,rubber,0,-.39,-.046,.179,.043,.289)
  let elbow=[s*.29,-.228,s<0?-.19:.023],wrist=s<0?[.019,-.11,-.579]:[.146,-.15,-.247]
  beam(rig,rubber,[s*.25,0,0],elbow,.091,.075,weave)
  plate(rig,s<0?red:pearl,s*.274,-.033,-.015,.163,.177,.213,.047).rotation.z=s*.27
  plate(rig,brass,s*.349,-.044,-.039,.029,.068,.104).rotation.z=s*.29
  const armStart=rig.children.length
  beam(rig,metal,elbow,wrist,.089,.064)
  let mid=V(...elbow).lerp(V(...wrist),.67)
  beam(rig,pearl,elbow,mid.toArray(),.093,.078)
  beam(rig,red,mid.toArray(),mid.lerp(V(...wrist),.25).toArray(),.081,.077)
  plate(rig,obs,...wrist,.109,.111,.136,.042,weave)
 for(let j=0;j<4;j++){
 let off=j*.025
 if(s<0){
 beam(rig,rubber,[.018,-.122,-.624+off],[.146,-.117,-.624+off],.015)
 beam(rig,metal,[.146,-.117,-.624+off],[.169,-.083,-.624+off],.014)
 }else beam(rig,rubber,[.102,-.185+off,-.261],[.161,-.185+off,-.279],.014)
 }
 beam(rig,obs,mid.toArray(),mid.clone().lerp(V(...wrist),.4).toArray(),.082,.078)
 for(let k=0;k<3;k++){
 let u=V(...elbow).lerp(V(...wrist),.2+.09*k)
 beam(rig,metal,u.toArray(),u.lerp(V(...wrist),.027).toArray(),.094-k*.002)
 }
 if(s<0){
  const parts=rig.children.slice(armStart)
  supportArm=group(rig,...elbow)
  const lower=group(supportArm,...elbow.map(n=>-n))
  lower.add(...parts);forge(lower,id)
 }
 plate(thigh,obs,s*.11,-.154,.011,.045,.153,.13)
 plate(thigh,metal,s*.135,-.139,.011,.015,.089,.102)
 for(let k=0;k<3;k++)plate(shin,rubber,0,-.287-k*.021,-.113,.137,.012,.029)
 for(let k=0;k<3;k++)plate(torso,metal,s*.158,.382+k*.018,-.18,.068,.009,.015).rotation.y=-s*.24
  forge(thigh,id);forge(shin,id)
 }
 changeArmor(id,helm,torso,rig);forge(helm,id);forge(torso,id);forge(rig,id)
 let grip=group(rig,.118,-.038,-.32);grip.name='Weapon'
 for(let [i,model] of prototypes.entries()){
  let gun=model.clone();gun.scale.setScalar(.69);gun.visible=i===0;grip.add(gun)
 }
 let climbArms=makeClimbArms(root,id)
 return {root,torso,helm,rig,legs,knees,grip,supportArm,climbArms}
}
function pose(b,t,speed,pitch,gun,kick=0,jumping=false){
 b.grip.children.forEach((o,i)=>o.visible=gun===i)
 b.grip.position.set(.118,-.038,-.32+kick*.035)
 b.rig.rotation.x=clamp(pitch,-.6,.75)+kick*.067+.012*Math.sin(t)
 b.helm.rotation.set(pitch*.56,0,0)
 b.torso.rotation.y=0
 b.torso.rotation.z=.038*Math.sin(t)*speed
 b.torso.position.y=-.78+Math.sin(t*2)*.016*speed
 b.supportArm.rotation.set(0,0,0)
 for(let i=0;i<2;i++){
 let a=t+i*pi
 b.legs[i].rotation.x=jumping?(i?.14:.83):.085+Math.sin(a)*.58*speed
 b.legs[i].rotation.z=(i?1:-1)*.108
 b.knees[i].rotation.x=jumping?-.81:-.143-speed*Math.max(0,Math.cos(a))*.75
 }
}


export {obs,rubber,metal,pearl,brass,red,teal,armor,weave,luminous,piece,plate,beam,shell,forge,makeClimbArms,sentinel,pose}
// Shared by the render and match loops. The eye is the origin for every posture.
export function lowerBy(crouch,prone){return .49*crouch+1.20*prone}
export function battlePose(b){
 const c=b.crouch||0,p=b.prone||0,s=b.slide||0
 const aimAmt=!b.climbing&&!(b.remaining>0)&&!(b.swap>0)&&!(b.pickup>0)&&b.weapon>=0&&b.weapon<3?clamp(b.ads||0,0,1):0
 const kick=Math.max(0,b.blast||0)/.075*(1-.65*aimAmt)
 pose(b,b.phase||0,(b.stride||0)*(1-.55*aimAmt),b.pitch,b.weapon,kick,b.air||b.climbing)
 b.torso.rotation.z+=s*.16
 for(let i=0;i<2;i++){
  const leg=b.legs[i],knee=b.knees[i]
  leg.rotation.x+=s*(i?1.98:1.48)
  knee.rotation.x-=s*(i?1.5:.32)
  leg.rotation.x+=c*1.1
  knee.rotation.x-=c*2.03
  leg.rotation.x=T.MathUtils.lerp(leg.rotation.x,-1.46+.08*Math.sin(b.phase+i*pi)*b.stride,p)
  leg.rotation.z+=(i?1:-1)*(.09*c+.12*p)
  knee.rotation.x=T.MathUtils.lerp(knee.rotation.x,-.16,p)
  leg.position.z=.78*p
  leg.position.y=-.842+.70*p
 }
 const lean=b.climbing?-.21:.23*s-.15*c-1.46*p
 b.torso.rotation.x=lean
 b.torso.position.y+=.78*(1-Math.cos(lean))-.04*p
 b.torso.position.z=-.78*Math.sin(lean)
 b.rig.rotation.x-=lean
 b.helm.rotation.x-=lean

const progress=1-b.remaining/(refill[b.weapon]||1)
const ramp=(a,z)=>{const t=clamp((progress-a)/(z-a),0,1);return t*t*(3-2*t)}
const lift=ramp(0,.22)*(1-ramp(.78,1))
const reach=ramp(.08,.31)*(1-ramp(.71,.93))
const pull=ramp(.3,.49)*(1-ramp(.54,.71))
b.rig.rotation.z=.38*lift
b.rig.rotation.x+=.29*lift-.09*pull
b.rig.rotation.y=.17*lift
b.helm.rotation.x-=.19*lift
b.supportArm.rotation.x=-.38*reach-.46*pull
b.supportArm.rotation.y=-.34*reach
if(b.mag){b.mag.position.y=-.29*pull;b.mag.position.z=.095*pull}
b.grip.visible=!b.climbing&&b.weapon>=0
b.grip.rotation.set(b.weapon===3?.94:0,b.weapon===3?-.46:0,0)
if(b.weapon<0){b.rig.rotation.x-=.42;b.supportArm.rotation.x-=.55}
if(b.weapon>=2){
 const hip=b.weapon===2?1-aimAmt:1
 b.rig.rotation.y-=.36*hip;b.rig.rotation.x+=.12*hip
 b.supportArm.rotation.x-=.48*hip
}
if(b.pickup>0&&!b.climbing){
 const pkPhase=clamp(1-b.pickup/pickupDuration,0,1),pkDip=Math.sin(pkPhase*pi)
 const bend=.34*pkDip*(1-p)
 b.torso.rotation.x-=bend
 b.torso.position.y+=.78*(1-Math.cos(bend))
 b.torso.position.z+=.78*Math.sin(bend)
 for(let i=0;i<2;i++){
  b.legs[i].rotation.x+=.28*pkDip*(1-p)
  b.knees[i].rotation.x-=.52*pkDip*(1-p)
 }
 b.helm.rotation.x-=.28*pkDip
 b.rig.rotation.x-=.82*pkDip
 b.rig.rotation.y+=.18*pkDip
 b.supportArm.rotation.x-=.44*pkDip
 b.grip.position.y-=.14*pkDip
 b.grip.position.z-=.08*pkDip
}
if(b.swap>0&&!(b.remaining>0)&&!(b.pickup>0)&&!b.climbing&&b.weapon>=0){
 const swPhase=clamp(1-b.swap/.24,0,1),swK=1-swPhase
 b.rig.rotation.x-=.72*swK
 b.rig.rotation.z+=swK*(b.weapon?.42:.58)
 b.rig.rotation.y+=.26*swK
 b.grip.position.y-=.22*swK
 b.grip.position.x-=.08*swK
 b.grip.position.z+=.08*swK
 b.grip.rotation.z+=swK*(b.weapon?.72:1.02)
 b.grip.rotation.x+=swK*(.17+.09*Math.sin(swPhase*9))
 b.supportArm.rotation.x-=.45*swK
 b.supportArm.rotation.y-=.28*swK
}
if(aimAmt>0){
 b.grip.position.x=T.MathUtils.lerp(b.grip.position.x,.016,aimAmt)
 b.grip.position.y+=.088*aimAmt
 b.grip.position.z+=.06*aimAmt
 b.rig.rotation.x+=.07*aimAmt
 b.rig.rotation.y+=.16*aimAmt
 b.rig.rotation.z-=.05*aimAmt
 b.helm.rotation.z-=.15*aimAmt
 b.helm.rotation.x-=.06*aimAmt
 b.helm.rotation.y+=.05*aimAmt
 b.supportArm.rotation.y+=.16*aimAmt
 b.supportArm.rotation.x+=.1*aimAmt
}
if(b.action&&b.actionAge<durations[b.action]){
 const [x,y,z,push]=gesture(b.action,b.actionAge)
 b.rig.rotation.x+=x*.82;b.rig.rotation.y+=y*.82;b.rig.rotation.z+=z*.45
 b.grip.rotation.z=z*.64;b.grip.position.z-=push*.54
 if(b.action===5&&b.actionAge>.11)b.grip.visible=false
}
b.rig.visible=!b.climbing
if(b.climbArms)for(let a of b.climbArms)a.glove.visible=a.sleeve.visible=false
if(b.climbing){
 const u=clamp(b.climbU??.35,0,1)
 const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)}
 const pull=ease((u-.17)/.47),over=ease((u-.64)/.36)
 const cLean=-.28*ease(u/.22)*(1-over)
 b.torso.rotation.x=cLean
 b.torso.position.y=-.78+.78*(1-Math.cos(cLean))
 b.torso.position.z=-.78*Math.sin(cLean)
 b.helm.rotation.set(.18*ease(u/.22)*(1-pull)-.1*over,0,0)
 b.legs[0].rotation.x=.92*ease(u/.22)-.48*over
 b.knees[0].rotation.x=-1.18*ease(u/.22)+.45*over
 b.legs[1].rotation.x=.32*ease(u/.22)+.72*pull*(1-over)
 b.knees[1].rotation.x=-.65*ease(u/.22)-.52*pull*(1-over)
 if(b.climbArms){
  const shoulder=V(),target=V(),dir=V()
  for(let {glove,sleeve,s} of b.climbArms){
   const reach=ease((u-(s>0?.043:0))/.17)*(1-ease((u-.59)/.18))
   glove.visible=sleeve.visible=reach>.01
   if(!glove.visible)continue
   shoulder.set(s*.29,-.32,0)
   if(b.climbLip){
    target.set(b.climbLip.x+s*.239,b.climbLip.y,b.climbLip.z)
   }else{
    target.set(s*.239,.28-1.12*pull-.24*over,-.54+.22*over)
   }
   glove.position.copy(shoulder).lerp(target,reach)
   glove.rotation.set(0,0,0)
   dir.copy(glove.position).sub(shoulder)
   sleeve.position.copy(shoulder);sleeve.scale.y=Math.max(.001,dir.length())
   sleeve.quaternion.setFromUnitVectors(V(0,1,0),dir.normalize())
  }
 }
}
}
