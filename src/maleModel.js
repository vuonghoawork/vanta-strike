import {durations} from './arsenal.js'
import * as T from 'three'
import {FBXLoader} from 'three/examples/jsm/loaders/FBXLoader.js'
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js'

let sharedClips=null,cachedMale=null,cachedFemale=null,maleStarted=false,femaleStarted=false
const _p0=new T.Vector3(),_p1=new T.Vector3(),_p2=new T.Vector3()
const _v1=new T.Vector3(),_v2=new T.Vector3(),_v3=new T.Vector3(),_v4=new T.Vector3()
const _qParent=new T.Quaternion(),_qDelta=new T.Quaternion(),_qLocal=new T.Quaternion()
const _basis=new T.Matrix4(),_up=new T.Vector3(0,1,0)
const _rightPalm=new T.Quaternion().setFromRotationMatrix(_basis.makeBasis(_up,new T.Vector3(0,0,-1),new T.Vector3(-1,0,0)))
const _leftPalm=new T.Quaternion().setFromEuler(new T.Euler(-Math.PI/2,-1.28,.15,'ZYX'))
const _brace=new T.Quaternion().setFromRotationMatrix(_basis.makeBasis(new T.Vector3(0,-1,0),new T.Vector3(0,0,-1),new T.Vector3(1,0,0)))
function seatHand(hand,worldRot,orientation){
 if(!hand?.parent)return
 hand.parent.getWorldQuaternion(_qParent)
 hand.quaternion.copy(_qParent).invert().multiply(worldRot).multiply(orientation)
 hand.updateMatrixWorld(true)
}

function b64ToBuf(b64){
 const bin=atob(b64),len=bin.length,bytes=new Uint8Array(len)
 for(let i=0;i<len;i++)bytes[i]=bin.charCodeAt(i)
 return bytes.buffer
}
// Generic 2-bone IK in world space: works on any Mixamo bone orientation without rest-pose assumptions
function solveBoneIK(upper,lower,hand,targetWorld,poleWorld){
 if(!upper||!lower||!hand)return
 upper.parent.updateMatrixWorld(true)
 upper.getWorldPosition(_p0)
 lower.getWorldPosition(_p1)
 hand.getWorldPosition(_p2)
 const L1=_p0.distanceTo(_p1),L2=_p1.distanceTo(_p2)
 if(L1<1e-4||L2<1e-4)return
 _v1.copy(targetWorld).sub(_p0)
 const d=T.MathUtils.clamp(_v1.length(),Math.abs(L1-L2)+.01,L1+L2-.005)
 _v1.normalize()
 const cosA=T.MathUtils.clamp((L1*L1+d*d-L2*L2)/(2*L1*d),-1,1)
 const sinA=Math.sqrt(Math.max(0,1-cosA*cosA))
 _v2.copy(poleWorld).sub(_p0)
 _v2.addScaledVector(_v1,-_v2.dot(_v1))
 if(_v2.lengthSq()<1e-5)_v2.set(0,-1,0)
 _v2.normalize()
 _v3.copy(_p0).addScaledVector(_v1,L1*cosA).addScaledVector(_v2,L1*sinA)
 _v4.copy(_p1).sub(_p0).normalize()
 _v2.copy(_v3).sub(_p0).normalize()
 _qDelta.setFromUnitVectors(_v4,_v2)
 upper.parent.getWorldQuaternion(_qParent)
 _qLocal.copy(_qParent).invert().multiply(_qDelta).multiply(_qParent)
 upper.quaternion.premultiply(_qLocal)
 upper.updateMatrixWorld(true)
 lower.getWorldPosition(_p1)
 hand.getWorldPosition(_p2)
 _v4.copy(_p2).sub(_p1).normalize()
 _v2.copy(targetWorld).sub(_p1).normalize()
 _qDelta.setFromUnitVectors(_v4,_v2)
 lower.parent.getWorldQuaternion(_qParent)
 _qLocal.copy(_qParent).invert().multiply(_qDelta).multiply(_qParent)
 lower.quaternion.premultiply(_qLocal)
 lower.updateMatrixWorld(true)
}

function makeInPlace(clip,lockYTo=null){
 if(!clip)return clip
 const tr=clip.tracks.find(t=>t.name==='mixamorigHips.position')
 if(!tr)return clip
 const v=tr.values,x0=v[0],y0=v[1],z0=v[2]
 for(let i=0;i<v.length;i+=3){
  v[i]=x0
  v[i+2]=z0
  if(lockYTo!=null)v[i+1]=lockYTo+(v[i+1]-y0)*.18
 }
 return clip
}

function getSharedClips(){
 if(sharedClips)return sharedClips
 const pack=typeof window!=='undefined'&&window.__MALE_FBX__
 if(!pack)return {}
 const loader=new FBXLoader()
 const parseClip=(b64,name,inPlace=false,lockY=null)=>{
  if(!b64)return null
  const g=loader.parse(b64ToBuf(b64),'')
  const clip=g.animations?.[0]
  if(!clip)return null
  clip.name=name
  return inPlace?makeInPlace(clip,lockY):clip
 }
 sharedClips={
  Walking:parseClip(pack.walking,'Walking',true),
  Running:parseClip(pack.running,'Running',true),
  Run:parseClip(pack.run,'Run',true),
  Jump:parseClip(pack.jump,'Jump',false),
  RifleIdle:parseClip(pack.rifleIdle,'RifleIdle',true),
  RifleRelaxIdle:parseClip(pack.rifleRelaxIdle,'RifleRelaxIdle',true),
  PistolIdle:parseClip(pack.pistolIdle,'PistolIdle',true),
  PistolKneelIdle:parseClip(pack.pistolKneelIdle,'PistolKneelIdle',true),
  RifleWalk:parseClip(pack.rifleWalk,'RifleWalk',true),
  RifleWalkBack:parseClip(pack.rifleWalkBack,'RifleWalkBack',true),
  RifleRun:parseClip(pack.rifleRun,'RifleRun',true),
  PistolWalk:parseClip(pack.pistolWalk,'PistolWalk',true),
  CrouchIdle:parseClip(pack.crouchIdle,'CrouchIdle',true),
  CrouchWalk:parseClip(pack.crouchWalk,'CrouchWalk',true),
  CrouchWalkBack:parseClip(pack.crouchWalkBack,'CrouchWalkBack',true),
  WalkBack:parseClip(pack.walkBack,'WalkBack',true),
  WalkBackLeft:parseClip(pack.walkBackLeft,'WalkBackLeft',true),
  WalkBackRight:parseClip(pack.walkBackRight,'WalkBackRight',true),
  FireRifle:parseClip(pack.fireRifle,'FireRifle',true),
  FirePistol:parseClip(pack.firePistol,'FirePistol',true),
  Reload:parseClip(pack.reload,'Reload',true),
  ProneReload:parseClip(pack.proneReload,'ProneReload',true),
  SwapPistol:parseClip(pack.swapPistol,'SwapPistol',true),
  SwapOverShoulder:parseClip(pack.swapOverShoulder,'SwapOverShoulder',true),
  ProneIdle:parseClip(pack.proneIdle,'ProneIdle',true),
  ProneForward:parseClip(pack.proneForward,'ProneForward',true),
  Slide:parseClip(pack.slide,'Slide',true),
  CrouchStrafeLeft:parseClip(pack.crouchStrafeLeft,'CrouchStrafeLeft',true),
  CrouchStrafeRight:parseClip(pack.crouchStrafeRight,'CrouchStrafeRight',true),
  SwordRun:parseClip(pack.swordRun,'SwordRun',true),
  GreatSwordSlash:parseClip(pack.swordSlash1,'GreatSwordSlash',true),
  SwordCombo:parseClip(pack.swordFinisher,'SwordCombo',true),
  PunchLeft:parseClip(pack.punchLeft,'PunchLeft',true),
  PunchRight:parseClip(pack.punchRight,'PunchRight',true),
  ThrowGrenade:parseClip(pack.throwGrenade,'ThrowGrenade',true),
  Pickup:parseClip(pack.pickup,'Pickup',true),
  Climb:parseClip(pack.climb,'Climb',true,52.4),
  FemaleIdle:parseClip(pack.femaleIdle,'Idle',true)
 }
 return sharedClips
}

function loadCharacterFBX(url,texUrl,targetHeight,useFemaleIdle,assign,onReady){
 if(typeof window==='undefined'||location.protocol==='file:')return
 // Preload texture in parallel with the FBX so web/GitHub Pages loads 3-5s faster
 const tex=new T.TextureLoader().load(texUrl)
 tex.colorSpace=T.SRGBColorSpace;tex.flipY=true;tex.anisotropy=4
 // Optimized FBXs still reference the source material by its Blender image name.
 const manager=new T.LoadingManager()
 manager.setURLModifier(path=>/\/Image_\d+_\d+$/.test(path)?texUrl:path)
 const loader=new FBXLoader(manager)
 loader.load(url,base=>{
  const drop=[]
  base.traverse(o=>{if(o.isLight||o.isCamera)drop.push(o)})
  for(const o of drop)o.parent?.remove(o)
  base.traverse(o=>{
   if(o.isMesh){
    o.castShadow=false;o.receiveShadow=false;o.frustumCulled=false
    o.material=new T.MeshStandardMaterial({map:tex,color:0xffffff,roughness:.76,metalness:.06})
   }
  })
  base.updateMatrixWorld(true)
  const box=new T.Box3().setFromObject(base),size=box.getSize(new T.Vector3())
  const scale=size.y>.001?targetHeight/size.y:.018
  const shared=getSharedClips()
  const baseIdle=base.animations?.[0]?makeInPlace(Object.assign(base.animations[0],{name:'Idle'})):null
  const idleClip=(useFemaleIdle&&shared.FemaleIdle)?shared.FemaleIdle:baseIdle
  const clips={...shared,Idle:idleClip}
  // Measure animated foot & hip position so soles rest squarely on ground y = 0 (local -1.65)
  const probe=SkeletonUtils.clone(base)
  probe.scale.setScalar(scale);probe.rotation.y=Math.PI
  const pm=new T.AnimationMixer(probe)
  if(idleClip){pm.clipAction(idleClip).play();pm.update(.05)}
  probe.updateMatrixWorld(true)
  const lToe=probe.getObjectByName('mixamorigLeftToe_End')||probe.getObjectByName('mixamorigLeftFoot')
  const rToe=probe.getObjectByName('mixamorigRightToe_End')||probe.getObjectByName('mixamorigRightFoot')
  const hips=probe.getObjectByName('mixamorigHips')
  const lv=new T.Vector3(),rv=new T.Vector3(),hv=new T.Vector3()
  if(lToe)lToe.getWorldPosition(lv)
  if(rToe)rToe.getWorldPosition(rv)
  if(hips)hips.getWorldPosition(hv)
  prepareHands(base,scale)
  assign({base,scale,offsetX:-hv.x,offsetY:-1.622-Math.min(lv.y,rv.y),offsetZ:-hv.z,clips})
  onReady?.()
 },undefined,()=>{})
}

export function initMaleFBX(onReady){
 if(maleStarted)return
 maleStarted=true
 loadCharacterFBX('Models/male/idle.fbx','Models/male/tex.jpg',1.80,false,t=>{cachedMale=t},onReady)
}

export function initFemaleFBX(onReady){
 if(femaleStarted)return
 femaleStarted=true
 loadCharacterFBX('Models/female/idle.fbx','Models/female/tex.jpg',1.74,false,t=>{cachedFemale=t},onReady)
}

export function createMaleFBX(){
 return buildRigInstance(cachedMale,'MaleFBX')
}

export function createFemaleFBX(){
 return buildRigInstance(cachedFemale,'FemaleFBX')
}

export function createFirstPersonFBX(isFemale=false){
 const tpl=isFemale?cachedFemale:cachedMale
 if(!tpl)return null
 const wrap=new T.Group()
 wrap.name=isFemale?'FP_FemaleFBX':'FP_MaleFBX'
 const model=SkeletonUtils.clone(tpl.base)
 model.scale.setScalar(tpl.scale)
 model.rotation.y=Math.PI
 model.position.set(tpl.offsetX,tpl.offsetY,tpl.offsetZ)
 wrap.add(model)
 const mixer=new T.AnimationMixer(model)
 if(tpl.clips.Idle){mixer.clipAction(tpl.clips.Idle).play();mixer.update(.05)}
 // Hide head/neck, spine torso, and legs so ONLY real arms & hands appear cleanly in 1st-person view
 for(const n of ['mixamorigNeck','mixamorigHead','mixamorigLeftUpLeg','mixamorigRightUpLeg']){
  const b=model.getObjectByName(n)
  if(b)b.scale.setScalar(.0001)
 }
 const bones={
  rArm:model.getObjectByName('mixamorigRightArm'),
  rFore:model.getObjectByName('mixamorigRightForeArm'),
  rHand:model.getObjectByName('mixamorigRightHand'),
  lArm:model.getObjectByName('mixamorigLeftArm'),
  lFore:model.getObjectByName('mixamorigLeftForeArm'),
  lHand:model.getObjectByName('mixamorigLeftHand')
 }
 wrap.position.set(0,-.10,-.16)
 const fpHands=[]
 model.traverse(o=>{if(o.morphTargetDictionary?.RightHold===0)fpHands.push(o)})
 const setFpGrip=(r,l)=>{for(const m of fpHands){m.morphTargetInfluences[0]=r;if(m.morphTargetInfluences.length>1)m.morphTargetInfluences[1]=l}}
 const _rt=new T.Vector3(),_lt=new T.Vector3(),_rp=new T.Vector3(),_lp=new T.Vector3(),_off=new T.Vector3(),_fpRot=new T.Quaternion()
 function updateFP(weapon,gunSlot,rPunchNode,lPunchNode,climbTargets=null){
  if(climbTargets){
   setFpGrip(0,0)
   // 1st-person ledge climb using real FBX arms & hands
   const {lPos,rPos}=climbTargets
   const midZ=(lPos.z+rPos.z)*.5,midY=(lPos.y+rPos.y)*.5
   wrap.position.set(0,midY-.02,Math.min(.04,midZ+.36))
   wrap.updateMatrixWorld(true)
   _lp.set(-.45,midY-.42,midZ+.22)
   _rp.set(.45,midY-.42,midZ+.22)
   solveBoneIK(bones.lArm,bones.lFore,bones.lHand,lPos,_lp)
   solveBoneIK(bones.rArm,bones.rFore,bones.rHand,rPos,_rp)
   return
  }
  if(weapon<0){
   setFpGrip(0,0)
   wrap.position.set(0,-.08,-.10)
   wrap.updateMatrixWorld(true)
   _rp.set(.42,-.46,-.18);_lp.set(-.42,-.46,-.18)
   if(rPunchNode){
    rPunchNode.updateMatrixWorld(true)
    _rt.set(0,-.04,-.24).applyMatrix4(rPunchNode.matrixWorld)
    solveBoneIK(bones.rArm,bones.rFore,bones.rHand,_rt,_rp)
   }
   if(lPunchNode){
    lPunchNode.updateMatrixWorld(true)
    _lt.set(0,-.04,-.24).applyMatrix4(lPunchNode.matrixWorld)
    solveBoneIK(bones.lArm,bones.lFore,bones.lHand,_lt,_lp)
   }
   return
  }
 }
 return {wrap,model,bones,updateFP}
}

// These FBXs terminate at the wrist. Bake a reusable closed-hand morph in
// bind space so the original open hand remains available for other actions.
function prepareHands(base,scale){
 base.traverse(mesh=>{
  if(!mesh.isSkinnedMesh)return
  const g=mesh.geometry,{position,skinIndex,skinWeight}=g.attributes
  if(g.morphAttributes.position?.length)return
  const deltaR=new T.BufferAttribute(new Float32Array(position.count*3),3)
  const deltaL=new T.BufferAttribute(new Float32Array(position.count*3),3)
  const point=new T.Vector3(),back=new T.Vector3()
  for(const side of [1,-1]){
   const delta=side>0?deltaR:deltaL
   const index=mesh.skeleton.bones.findIndex(b=>b.name==='mixamorig'+(side>0?'Right':'Left')+'Hand')
   if(index<0)continue
   const local=mesh.skeleton.boneInverses[index].clone().multiply(mesh.bindMatrix)
   const inverse=local.clone().invert()
   const units=scale*mesh.skeleton.boneInverses[index].clone().invert().getMaxScaleOnAxis()
   for(let i=0;i<position.count;i++){
    let weight=0
    for(let j=0;j<4;j++)if(skinIndex.getComponent(i,j)===index)weight+=skinWeight.getComponent(i,j)
    if(weight<.2)continue
    point.fromBufferAttribute(position,i)
    back.copy(point).applyMatrix4(local).multiplyScalar(units)
    const {x,y,z}=back
    if(y<=.042)continue
    // Bend the fingers around the grip, keep the thumb on its opposite side.
    const thumb=T.MathUtils.smoothstep(side*x,.027,.053)*T.MathUtils.smoothstep(z,.018,.04)
    const trigger=side>0?T.MathUtils.smoothstep(x,.012,.034):0
    const start=.086-.23*Math.max(0,-side*x)+.025*trigger
    const arc=Math.max(0,y-start)
    const angle=Math.min(3.45,arc/.032)
    const depth=z-(side<0?.16:.055)*y
    const radius=.032-depth
    const bend=1-thumb
    back.y=T.MathUtils.lerp(y,Math.min(y,start)+Math.sin(angle)*radius,bend)
    back.z=T.MathUtils.lerp(z,depth+(1-Math.cos(angle))*radius,bend)
    back.x*=1-.22*T.MathUtils.smoothstep(y,.04,.11)
    back.divideScalar(units).applyMatrix4(inverse).sub(point).multiplyScalar(weight)
    delta.setXYZ(i,back.x,back.y,back.z)
   }
  }
  deltaR.name='RightHold'
  deltaL.name='LeftHold'
  g.morphTargetsRelative=true
  g.morphAttributes.position=[deltaR,deltaL]
  mesh.updateMorphTargets()
 })
}


// Mixamo Sword Combo 3Hit (88 frames) and Great Sword Slash (38 frames).
// Per-click ranges use the same clock as combat and the remote pose sampler.
const swordFrames=[null,[0,28],[28,55],[55,88],[0,38]]
const bladeAngles=[
 null,
 [[0,1.32,-.16],[.36,.82,-1.35],[.60,.08,0],[.79,-.45,1.35],[1,1.32,-.16]],
 [[0,1.32,-.16],[.26,-.4,1.2],[.54,.01,0],[.77,.6,-1.28],[1,1.32,-.16]],
 [[0,1.32,-.16],[.18,.75,-1.34],[.35,.02,0],[.62,-.4,1.42],[1,1.32,-.16]],
 [[0,1.32,-.16],[.34,1.94,-.48],[.47,.15,0],[.63,-.98,.56],[1,1.32,-.16]]
]
function bladeRotation(action,t,out,euler){
 const keys=bladeAngles[action]
 if(!keys)return out.setFromEuler(euler.set(1.32,-.16,-.08,'YXZ'))
 let i=1
 while(i<keys.length-1&&keys[i][0]<t)i++
 const a=keys[i-1],b=keys[i],f=T.MathUtils.smoothstep(t,a[0],b[0])
 return out.setFromEuler(euler.set(T.MathUtils.lerp(a[1],b[1],f),T.MathUtils.lerp(a[2],b[2],f),-.08,'YXZ'))
}
// The handle runs down local Z. Thumbs point at the guard and fingers close across it.
const hiltTurn=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-Math.PI/2)
const swordRight=hiltTurn.clone().multiply(_rightPalm),swordLeft=hiltTurn.clone().multiply(_brace)

function buildRigInstance(tpl,wrapName){
 if(!tpl)return null
 const wrap=new T.Group()
 wrap.name=wrapName
 const model=SkeletonUtils.clone(tpl.base)
 model.scale.setScalar(tpl.scale)
 model.rotation.y=Math.PI
 model.position.set(tpl.offsetX,tpl.offsetY,tpl.offsetZ)
 wrap.add(model)
 const bones={
  rArm:model.getObjectByName('mixamorigRightArm'),
  rFore:model.getObjectByName('mixamorigRightForeArm'),
  rHand:model.getObjectByName('mixamorigRightHand'),
  lSh:model.getObjectByName('mixamorigLeftShoulder'),
  lArm:model.getObjectByName('mixamorigLeftArm'),
  lFore:model.getObjectByName('mixamorigLeftForeArm'),
  lHand:model.getObjectByName('mixamorigLeftHand'),
  lFoot:model.getObjectByName('mixamorigLeftFoot'),
  rFoot:model.getObjectByName('mixamorigRightFoot'),
  lToe:model.getObjectByName('mixamorigLeftToe_End')||model.getObjectByName('mixamorigLeftFoot'),
  rToe:model.getObjectByName('mixamorigRightToe_End')||model.getObjectByName('mixamorigRightFoot')
 }
 const rHandRest=bones.rHand?.quaternion.clone(),lHandRest=bones.lHand?.quaternion.clone()
 const mixer=new T.AnimationMixer(model)
 const actions={}
 for(const [name,clip] of Object.entries(tpl.clips)){
  if(!clip||name==='FemaleIdle')continue
  const act=mixer.clipAction(clip)
  const oneShot=new Set(['Jump','Climb','Reload','ProneReload','SwapPistol','SwapOverShoulder','Slide','GreatSwordSlash','SwordCombo','PunchLeft','PunchRight','ThrowGrenade','Pickup'])
  if(oneShot.has(name)){
   act.setLoop(T.LoopOnce,1)
   act.clampWhenFinished=true
   if(name==='Jump')act.timeScale=1.55
  }
  actions[name]=act
 }
 let current='Idle'
 if(actions.Idle)actions.Idle.play()
 function play(name,fade=.14,restart=false){
  const next=actions[name]||actions.Idle
  if(!next)return
  if(current===name&&!restart)return
  const prev=actions[current]
  if(prev&&prev!==next)prev.fadeOut(fade)
  next.reset().fadeIn(fade).play()
  current=name
 }
 const _rTarget=new T.Vector3(),_lTarget=new T.Vector3(),_rPole=new T.Vector3(),_lPole=new T.Vector3(),_footPos=new T.Vector3()
 const hips=model.getObjectByName('mixamorigHips')
 const across=new T.Vector3(),spine=new T.Vector3(),back=new T.Vector3()
 function fitSling(rack){
  if(!rack||!hips||!bones.lArm||!bones.rArm)return
  bones.rArm.getWorldPosition(right)
  bones.lArm.getWorldPosition(left)
  hips.getWorldPosition(goal)
  center.lerpVectors(left,right,.5)
  across.subVectors(right,left).normalize()
  spine.subVectors(center,goal).normalize()
  back.crossVectors(across,spine).normalize()
  across.crossVectors(spine,back).normalize()
  rack.position.copy(center).lerp(goal,.39).addScaledVector(back,.164)
  rack.parent.worldToLocal(rack.position)
  rack.parent.getWorldQuaternion(parentRot)
  rack.quaternion.setFromRotationMatrix(_basis.makeBasis(across,spine,back)).premultiply(parentRot.invert())
 }
 const hands=[]
 model.traverse(o=>{if(o.morphTargetDictionary?.RightHold===0)hands.push(o)})
 const right=new T.Vector3(),left=new T.Vector3(),center=new T.Vector3(),offset=new T.Vector3()
 const axis=new T.Vector3(),goal=new T.Vector3(),worldRot=new T.Quaternion(),parentRot=new T.Quaternion()
 function seat(hand,orientation){seatHand(hand,worldRot,orientation)}
 function limitReach(shoulder,wrist,reach){
  axis.copy(center).add(wrist).sub(shoulder)
  const distance=axis.length()
  if(distance>reach)center.addScaledVector(axis,reach/distance-1)
 }
 function armLength(arm,fore,hand,shoulder){
  fore.getWorldPosition(axis)
  return axis.distanceTo(shoulder)+axis.distanceTo(hand.getWorldPosition(goal))-.012
 }


 const carryRotation=new T.Quaternion()
 const chest=model.getObjectByName('mixamorigSpine2')
 const alignChest=new T.Quaternion(),chestSpace=new T.Quaternion()
 function braceSlide(root,slide){
  // The unarmed slide clip turns the shoulders almost sideways. Counter-rotate
  // the upper spine while keeping the pelvis and legs on the original track.
  root.updateWorldMatrix(true,true)
  bones.rArm.getWorldPosition(right);bones.lArm.getWorldPosition(left)
  across.subVectors(right,left).normalize()
  root.getWorldQuaternion(parentRot)
  axis.set(1,0,0).applyQuaternion(parentRot)
  alignChest.setFromUnitVectors(across,axis)
  chest.parent.getWorldQuaternion(chestSpace)
  parentRot.copy(chestSpace).invert().multiply(alignChest).multiply(chestSpace)
  alignChest.identity().slerp(parentRot,.78*slide)
  chest.quaternion.premultiply(alignChest)
 }
 const bladeEuler=new T.Euler()
 let held=-1,raise=0
 let lastAct=0,lastActAge=99
 function update(dt,{moving=false,running=false,sprinting=false,air=false,jumpTrig=false,crouch=0,prone=0,slide=0,weapon=-1,grip=null,backRack=null,root=null,thrusters=null,boots=false,climbing=false,climbU=0,moveFwd=1,moveSide=0,aiming=false,firing=false,reloading=false,swapping=false,pickup=false,action=0,actionAge=0}={}){
  const actStarted=action>0&&(action!==lastAct||actionAge<lastActAge)
  lastAct=action;lastActAge=actionAge
  const hasProneClip=!!(actions.ProneIdle||actions.ProneForward||actions.ProneReload)
  const useNativeProne=prone>.35&&hasProneClip
  const useNativeSlide=slide>.25&&!!actions.Slide
  // Compensate vertical offset so Mixamo's native prone/slide/crouch animations sit flush on the floor
  wrap.rotation.x=(prone>.05&&!useNativeProne)?-1.48*prone:0
  if(useNativeProne)wrap.position.set(0,1.32*prone,0)
  else if(prone>.05)wrap.position.set(0,-.26*prone,.62*prone)
  else if(useNativeSlide)wrap.position.set(0,.58*slide,0)
  else wrap.position.set(0,crouch>.05?.49*crouch:0,0)

  let desired='Idle',speedScale=1,restart=false,disableIK=false
  if(climbing&&actions.Climb){
   desired='Climb';disableIK=true
  }else if(pickup&&actions.Pickup){
   desired='Pickup';speedScale=1.8;disableIK=true
  }else if(reloading&&prone>.35&&actions.ProneReload){
   desired='ProneReload';disableIK=true
  }else if(reloading&&actions.Reload){
   desired='Reload';disableIK=true
  }else if(swapping){
   if(weapon===2&&actions.SwapPistol){desired='SwapPistol';speedScale=1.8;disableIK=true}
   else if(actions.SwapOverShoulder){desired='SwapOverShoulder';speedScale=1.9;disableIK=true}
  }else if(action===5&&actions.ThrowGrenade){
   desired='ThrowGrenade';speedScale=1.5;restart=actStarted;disableIK=true
  }else if(action===6&&actions.PunchLeft){
   desired='PunchLeft';speedScale=1.35;restart=actStarted;disableIK=true
  }else if((action===7||action===8)&&actions.PunchRight){
   desired='PunchRight';speedScale=action===8?.58:1.35;restart=actStarted;disableIK=true
  }else if(weapon===3&&action>=1&&action<=4){
   desired=action===4?'GreatSwordSlash':'SwordCombo'
  }else if(useNativeSlide){
   desired='Slide';speedScale=1.76
  }else if(jumpTrig){
   desired='Jump';restart=true
  }else if(air){
   desired='Jump'
  }else if(useNativeProne){
   desired=(moving&&actions.ProneForward)?'ProneForward':'ProneIdle'
   speedScale=moving?1.15:1.0
  }else if(firing&&!moving&&crouch<=.35&&((weapon===0||weapon===1)&&actions.FireRifle||weapon===2&&actions.FirePistol)){
   desired=weapon===2?'FirePistol':'FireRifle'
  }else if(crouch>.35){
   if(!moving){
    if(weapon===2&&actions.PistolKneelIdle)desired='PistolKneelIdle'
    else if(actions.CrouchIdle)desired='CrouchIdle'
    else if(actions.CrouchWalk){desired='CrouchWalk';speedScale=0}
   }else{
    if(moveFwd<-.25&&actions.CrouchWalkBack)desired='CrouchWalkBack'
    else if(moveSide<-.35&&Math.abs(moveFwd)<.55&&actions.CrouchStrafeLeft)desired='CrouchStrafeLeft'
    else if(moveSide>.35&&Math.abs(moveFwd)<.55&&actions.CrouchStrafeRight)desired='CrouchStrafeRight'
    else if(actions.CrouchWalk)desired='CrouchWalk'
    speedScale=running?1.2:1.0
   }
  }else if(moving){
   if(moveFwd<-.25){
    if((weapon===0||weapon===1)&&actions.RifleWalkBack)desired='RifleWalkBack'
    else if(moveSide<-.25&&actions.WalkBackLeft)desired='WalkBackLeft'
    else if(moveSide>.25&&actions.WalkBackRight)desired='WalkBackRight'
    else if(actions.WalkBack)desired='WalkBack'
    else desired='Walking'
    speedScale=running?1.3:1.0
   }else if(weapon===3&&actions.SwordRun){
    desired='SwordRun';speedScale=running?1.08:.78
   }else if((weapon===0||weapon===1)&&(actions.RifleRun||actions.RifleWalk)){
    desired=running?(actions.RifleRun?'RifleRun':'Run'):(actions.RifleWalk?'RifleWalk':'Walking')
   }else if(weapon===2&&actions.PistolWalk){
    desired='PistolWalk';speedScale=running?1.42:1.0
   }else{
    desired=sprinting?'Run':(running?(actions.Running?'Running':'Run'):'Walking')
   }
  }else{
   if(weapon===0||weapon===1){
    if(aiming&&actions.RifleIdle)desired='RifleIdle'
    else if(actions.RifleRelaxIdle)desired='RifleRelaxIdle'
    else if(actions.RifleIdle)desired='RifleIdle'
   }else if(weapon===2&&actions.PistolIdle)desired='PistolIdle'
   else desired='Idle'
  }
  play(desired,restart?.07:desired==='Climb'?.08:.14,restart)
  const act=actions[current]
  if(act){
   if(current==='SwordCombo'||current==='GreatSwordSlash'){
    const [a,b]=swordFrames[action]
    const t=T.MathUtils.clamp(actionAge/durations[action],0,1)
    act.timeScale=0
    act.time=Math.min(act.getClip().duration-.0001,(a+(b-a)*t)/30)
   }else if(current==='Climb'){
    act.timeScale=0
    act.time=T.MathUtils.clamp(climbU,0,1)*act.getClip().duration
   }else if(current!=='Jump'){
    act.timeScale=speedScale
   }
  }
  mixer.update(Math.min(.05,Math.max(0,dt)))
  // Dynamic AAA foot-sole grounding when crouching so feet NEVER sink into the floor on any Mixamo crouch clip
  if(!air&&!climbing&&crouch>.05&&prone<=.35&&slide<=.25&&root&&bones.lToe&&bones.rToe){
   root.updateMatrixWorld(true)
   bones.lToe.getWorldPosition(_footPos);root.worldToLocal(_footPos);const ly=_footPos.y
   bones.rToe.getWorldPosition(_footPos);root.worldToLocal(_footPos);const ry=_footPos.y
   const minToeY=Math.min(ly,ry),floorY=-1.622+.49*crouch
   if(minToeY<floorY){wrap.position.y+=floorY-minToeY;wrap.updateMatrixWorld(true)}
  }
  if(current==='Slide'&&chest&&root&&weapon>=0)braceSlide(root,slide)
  if(!climbing&&action!==5&&(slide>.01||grip?.visible&&(swapping||reloading||pickup)))disableIK=false
  const releaseSupport=reloading&&slide<=.01
  if(weapon===4&&action===5&&grip?.visible&&bones.rHand){
   bones.rHand.getWorldQuaternion(worldRot).multiply(parentRot.copy(_rightPalm).invert())
   bones.rHand.getWorldPosition(center)
   grip.position.copy(center).add(axis.set(-.058,.008,-.081).applyQuaternion(worldRot))
   grip.parent.worldToLocal(grip.position)
   grip.parent.getWorldQuaternion(parentRot)
   grip.quaternion.copy(parentRot).invert().multiply(worldRot)
  }
  if(disableIK||weapon<0||weapon>3){
   if(bones.rHand&&rHandRest)bones.rHand.quaternion.copy(rHandRest)
   if(bones.lHand&&lHandRest)bones.lHand.quaternion.copy(lHandRest)
  }
  if(disableIK||weapon<0||weapon>=3)held=-1
  if(grip&&root&&weapon>=0&&!disableIK){
   root.updateWorldMatrix(true,true)
   if(weapon<3&&bones.rHand&&bones.lHand){
    const pistol=weapon===2,slot=grip.children[weapon]
    const {raise:targetRaise=0,sprint=0,recoil=0,aimTarget}=grip.userData
    // Damp transitions in body space, leaving camera turns and live aim responsive.
    const blend=held===weapon?1-Math.exp(-24*dt):1
    raise+=(targetRaise-raise)*blend
    grip.getWorldQuaternion(worldRot)
    root.getWorldQuaternion(parentRot)
    worldRot.premultiply(parentRot.invert())
    carryRotation.slerp(worldRot,aimTarget?1:blend)
    worldRot.copy(carryRotation).premultiply(parentRot.invert())
    grip.parent.getWorldQuaternion(parentRot)
    grip.quaternion.copy(parentRot).invert().multiply(worldRot)
    held=weapon
    bones.rArm.getWorldPosition(right)
    bones.lArm.getWorldPosition(left)
    const reachR=armLength(bones.rArm,bones.rFore,bones.rHand,right)
    const reachL=armLength(bones.lArm,bones.lFore,bones.lHand,left)
    // Anchor to the animated shoulders, never the previous frame's grip.
    root.getWorldQuaternion(parentRot)
    center.lerpVectors(left,right,.5)
    offset.set(.078-.052*raise+.026*sprint,-.21+.193*raise-.015*sprint+.084*slide*(1-raise),
     (pistol?-.412-.145*raise:-.294-.022*raise)+.044*sprint+.028*recoil)
    // Pivot the raised arms with pitch instead of rotating the stock through the face.
    const tilt=Math.asin(T.MathUtils.clamp(axis.set(0,0,-1).applyQuaternion(carryRotation).y,-1,1))
    offset.applyAxisAngle(axis.set(1,0,0),tilt*raise*.88)
    center.add(offset.applyQuaternion(parentRot))
    const gy=pistol?-.098:-.105,gz=pistol?.022:.072
    for(let pass=0;pass<(aimTarget?2:1);pass++){
     if(aimTarget){
      goal.copy(center).sub(axis.set(0,gy,gz).applyQuaternion(worldRot))
      worldRot.setFromRotationMatrix(_basis.lookAt(goal,aimTarget,_up))
      grip.parent.getWorldQuaternion(parentRot)
      grip.quaternion.copy(parentRot).invert().multiply(worldRot)
     }
     _rTarget.set(.039,.004,.083).applyQuaternion(worldRot)
     if(pistol)_lTarget.set(-.043,-.015,.066)
     else{
      if(slot?.userData.support)_lTarget.fromArray(slot.userData.support)
      else _lTarget.set(0,weapon?-.086:-.062,weapon?-.244:-.213)
      _lTarget.x-=.075;_lTarget.y-=gy+.028;_lTarget.z+=.028-gz
     }
     _lTarget.applyQuaternion(worldRot)
     // Project the carry point into the common reach of both arms.
     for(let i=0;i<3;i++){
      limitReach(right,_rTarget,reachR)
      limitReach(left,_lTarget,reachL)
     }
    }
    grip.position.copy(center).sub(axis.set(0,gy,gz).applyQuaternion(worldRot))
    grip.parent.worldToLocal(grip.position)
    _rTarget.add(center);_lTarget.add(center)
    root.getWorldQuaternion(parentRot)
    _rPole.set(.24,-.42,.095).applyQuaternion(parentRot).add(right)
    _lPole.set(-.13,-.46,.045).applyQuaternion(parentRot).add(left)
    solveBoneIK(bones.rArm,bones.rFore,bones.rHand,_rTarget,_rPole)
    seat(bones.rHand,_rightPalm)
    if(!releaseSupport){
     solveBoneIK(bones.lArm,bones.lFore,bones.lHand,_lTarget,_lPole)
     seat(bones.lHand,pistol?_brace:_leftPalm)
    }
   }else if(weapon===3&&bones.rHand&&bones.lHand){
    const slot=grip.children[3],socket=slot?.children[0]?.userData.swordGrip
    const hiltY=socket?socket[0]*slot.scale.y:0
    const upper=socket?socket[1]*slot.scale.z:0,lower=socket?socket[2]*slot.scale.z:.112
    const mid=(upper+lower)*.5
    const swing=action>=1&&action<=4?action:0
    const t=swing?T.MathUtils.clamp(actionAge/durations[swing],0,1):0
    bones.rArm.getWorldPosition(right);bones.lArm.getWorldPosition(left)
    const reachR=armLength(bones.rArm,bones.rFore,bones.rHand,right)
    const reachL=armLength(bones.lArm,bones.lFore,bones.lHand,left)
    root.getWorldQuaternion(parentRot)
    bladeRotation(swing,t,worldRot,bladeEuler).premultiply(parentRot)
    // Follow the two animated wrists before IK. Blend toward a reachable guard
    // during windup/recovery so separated or crossed Mixamo hands cannot flip the blade.
    bones.rHand.getWorldPosition(goal)
    goal.lerp(bones.lHand.getWorldPosition(axis),.5)
    center.lerpVectors(left,right,.5)
    offset.subVectors(goal,center).applyQuaternion(parentRot.invert())
    parentRot.invert()
    const weight=swing?T.MathUtils.smoothstep(t,0,.18)*(1-T.MathUtils.smoothstep(t,.78,1)):0
    offset.x=T.MathUtils.lerp(.105,T.MathUtils.clamp(offset.x,-.32,.32),weight)
    offset.y=T.MathUtils.lerp(-.218+.08*slide,T.MathUtils.clamp(offset.y,-.32,.30),weight)
    offset.z=T.MathUtils.lerp(-.399,T.MathUtils.clamp(offset.z-.155,-.55,-.28),weight)
    center.add(offset.applyQuaternion(parentRot))
    _rTarget.set(.032,.083,upper-mid).applyQuaternion(worldRot)
    _lTarget.set(-.032,.083,lower-mid).applyQuaternion(worldRot)
    for(let i=0;i<6;i++){
     limitReach(right,_rTarget,reachR)
     limitReach(left,_lTarget,reachL)
    }
    grip.position.copy(center).sub(axis.set(0,hiltY,mid).applyQuaternion(worldRot))
    grip.parent.worldToLocal(grip.position)
    _rTarget.add(center);_lTarget.add(center)
    _rPole.set(.31,-.42,.12).applyQuaternion(parentRot).add(right)
    _lPole.set(-.31,-.42,.12).applyQuaternion(parentRot).add(left)
    grip.parent.getWorldQuaternion(parentRot)
    grip.quaternion.copy(parentRot).invert().multiply(worldRot)
    solveBoneIK(bones.rArm,bones.rFore,bones.rHand,_rTarget,_rPole)
    solveBoneIK(bones.lArm,bones.lFore,bones.lHand,_lTarget,_lPole)
    seat(bones.rHand,swordRight);seat(bones.lHand,swordLeft)
   }else if(weapon===4&&bones.rHand){
    // A grenade stays in the closed right palm until release.
    bones.rArm.getWorldPosition(right)
    root.getWorldQuaternion(worldRot)
    _rTarget.set(.034,-.15,-.305).applyQuaternion(worldRot).add(right)
    _rPole.set(.28,-.5,.12).applyQuaternion(worldRot).add(right)
    solveBoneIK(bones.rArm,bones.rFore,bones.rHand,_rTarget,_rPole)
    seat(bones.rHand,_rightPalm)
    bones.rHand.getWorldPosition(center)
    grip.position.copy(center).add(axis.set(-.058,.008,-.081).applyQuaternion(worldRot))
    grip.parent.worldToLocal(grip.position)
    grip.parent.getWorldQuaternion(parentRot)
    grip.quaternion.copy(parentRot).invert().multiply(worldRot)
   }
  }

  const rHold=weapon>=0&&weapon<=4&&(!disableIK||action===5&&grip?.visible)?1:0
  const lHold=weapon>=0&&weapon<=3&&!disableIK&&!releaseSupport?1:0
  for(const mesh of hands){mesh.morphTargetInfluences[0]=rHold;if(mesh.morphTargetInfluences.length>1)mesh.morphTargetInfluences[1]=lHold}


  fitSling(backRack)
  // Glue Jet Boots heel thruster pods directly to the FBX character's actual feet
  if(thrusters&&thrusters.length===2&&bones.lFoot&&bones.rFoot){
   const feet=[bones.lFoot,bones.rFoot]
   for(let i=0;i<2;i++){
    const pod=thrusters[i].pod
    if(!pod.visible)continue
    feet[i].getWorldPosition(_footPos)
    pod.parent.worldToLocal(_footPos)
    pod.position.set(_footPos.x,_footPos.y-.045,_footPos.z+.075)
   }
  }
 }
 return {wrap,model,bones,mixer,actions,play,update}
}
