import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'

// Map (weaponSlot, skinIndex) -> GLB asset config
// All 4 GLBs have barrel/blade pointing along -X, grip/stock toward +X, min.y = 0
const WEAPON_SPECS=[
 {w:0,k:0,url:'Models/weapons/ak47.glb',len:1.18,gripZ:.10,offsetY:-.22},
 {w:0,k:1,url:'Models/weapons/m4a1_pink.glb',len:1.18,gripZ:.10,offsetY:-.24},
 {w:1,k:0,url:'Models/weapons/sniper.glb',len:1.32,gripZ:.12,offsetY:-.22},
 {w:2,k:0,url:'Models/weapons/pistol.glb',len:.46,gripZ:.04,offsetY:-.42},
 {w:2,k:1,url:'Models/weapons/pistol_pink.glb',len:.46,gripZ:.04,offsetY:-.42},
 {w:3,k:0,url:'Models/weapons/sword.glb',len:1.16,gripZ:-.29,offsetY:-.08},
 {w:4,k:0,url:'Models/weapons/grenade.glb',height:.36}
]

// Local measurements on the normalized GLBs, before the third-person slot scale.
// [pistol grip Y/Z, support Y/Z, muzzle Y/Z] in metres. +Z points to the stock.
const sockets={
 '0_0':[-.091,.392,-.042,.022,.002,-.49],
 '0_1':[-.103,.396,-.037,.044,.008,-.49],
 '1_0':[-.116,.448,-.032,.052,.009,-.54],
 '2_0':[-.087,.169,0,0,.032,-.19],
 '2_1':[-.085,.174,0,0,.032,-.19]
}
// [hiltY, upperGripZ (right hand), lowerGripZ (left hand)] in normalized sword GLB local space
const swordGrips={
 '3_0':[.012,.044,.136]
}

export function mountWeapon(slot,model,w){
 const gun=model.clone(),socket=gun.userData.sockets
 slot.clear()
 if(w===3){
  // The imported hilt is 15 cm long. Preserve room for two closed palms.
  slot.scale.set(.94,.98,gun.userData.swordGrip?1.14:.75)
 }
 slot.userData.support=null
 slot.userData.muzzle=null
 if(socket){
  const [y,z,sy,sz,my,mz]=socket
  const gy=w===2?-.098:-.105,gz=w===2?.022:.072
  gun.position.set(0,gy/slot.scale.y-y,gz/slot.scale.z-z)
  slot.userData.support=[0,gy+(sy-y)*slot.scale.y,gz+(sz-z)*slot.scale.z]
  slot.userData.muzzle=[0,gy+(my-y)*slot.scale.y,gz+(mz-z)*slot.scale.z]
 }
 slot.add(gun)
}

const loaded=new Map()
let started=false

export function getWeaponGLB(w,k){
 return loaded.get(w*10+k)||(w===4?loaded.get(40):null)||null
}

export function initWeaponGLBs(onReady){
 if(started||typeof window==='undefined'||location.protocol==='file:')return
 started=true
 const loader=new GLTFLoader()
 for(const spec of WEAPON_SPECS){
  loader.load(spec.url,gltf=>{
   const src=gltf.scene
   src.updateMatrixWorld(true)
   const box=new T.Box3().setFromObject(src)
   const size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3())
   const scale=spec.height?(size.y>.001?spec.height/size.y:1):(size.x>.001?spec.len/size.x:1)
   const root=new T.Group()
   root.userData.sockets=sockets[spec.w+'_'+spec.k]
   root.userData.swordGrip=swordGrips[spec.w+'_'+spec.k]
   root.name='WeaponGLB_'+spec.w+'_'+spec.k
   if(spec.height){
    // Upright prop (grenade): keep +Y up and center squarely in palm/origin
    src.scale.setScalar(scale)
    src.position.set(-center.x*scale,-center.y*scale,-center.z*scale)
   }else{
    // Rotate -90 deg around Y so -X (barrel/blade tip) points straight forward along -Z
    src.rotation.y=-Math.PI/2
    src.scale.setScalar(scale)
    // Center laterally (X), place grip/barrel at expected height (Y) and forward offset (Z)
    src.position.set(-center.z*scale,spec.offsetY*scale,-center.x*scale+spec.gripZ)
   }
   src.traverse(o=>{
    if(o.isMesh){
     o.castShadow=false;o.receiveShadow=false;o.frustumCulled=true
     if(o.material&&o.material.roughness!=null)o.material.roughness=Math.max(.35,o.material.roughness)
    }
   })
   root.add(src)
   loaded.set(spec.w*10+spec.k,root)
   onReady?.(spec.w,spec.k)
  },undefined,()=>{})
 }
}
