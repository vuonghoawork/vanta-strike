// Replay exactly the same articulated pose at both ends of a shot.
export function samplePose(first,last,t){
 if(!first||first.life!==last.life||first===last)return last
 const a={...(t<.5?first:last)}
 for(const key of ['x','y','z','pitch','slide','crouch','prone','phase','moveSide','moveFwd','stride','reload','blast','sw','ads','pk','climbU']){
  const x=first[key]||0
  a[key]=x+((last[key]||0)-x)*t
 }
 if(first.action===last.action&&last.actionAge>=first.actionAge)a.actionAge=first.actionAge+(last.actionAge-first.actionAge)*t
 const turn=last.yaw-first.yaw
 a.yaw=first.yaw+Math.atan2(Math.sin(turn),Math.cos(turn))*t
 return a
}
export function framePair(history,view,now){
 if(!Array.isArray(view)||view.length!==3)return null
 const [lo,hi,t]=view
 if(!Number.isInteger(lo)||!Number.isInteger(hi)||hi<lo||hi-lo>6||!Number.isFinite(t)||t<0||t>1)return null
 const a=history.find(s=>s.seq===lo),b=history.find(s=>s.seq===hi)
 if(!a||!b||b.at-a.at>320||now-a.at>1200)return null
 return [a,b,t]
}
