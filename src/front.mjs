import {PUPIL_SCALE} from './seat-metrics.mjs'
import {frontPosition} from './entrance.mjs'
import {aisle} from './engine.mjs'
import {clamp,ease} from './rules.mjs'

const ramp=(d,a,b)=>ease(clamp((d-a)/(b-a),0,1))

// Choreography is derived from the seat, independent of pathfinding and chat.
// The procession files into the pupil's own aisle. Only the pupil turns
// into the seat. The guards wait beside it until the pupil is seated.
const mix=(a,b,t)=>a+(b-a)*t
export const DEPART=7.45, AT_DESK=11.85, SEATED=12.79, FAREWELL=13.8
export function bossPose(p,d){
  const walk=ramp(d,1.28,5.54)
  const stride=ramp(d,1.14,1.65)*(1-ramp(d,5.02,5.54))
  const x=450+stride*3*Math.sin(d*7.55)
  const front=frontPosition(p,d,Infinity,x,1110+38*walk,.61+.14*walk)
  const a=aisle(p.seat),lane=a<60?20:a>840?880:a
  const side=Math.sign(p.x-lane),way=Math.sign(lane-450)||side
  const form=ramp(d,6.39,DEPART)
  const startY=1128,distX=Math.abs(lane-450),distY=startY-p.y
  // Brief easing at the corner keeps the guards in the open aisle.
  const bend=DEPART+(AT_DESK-DEPART)*distX/(distX+distY)
  const across=distX?ramp(d,DEPART,bend):0
  const along=ramp(d,bend,AT_DESK)
  const inSeat=ramp(d,AT_DESK,SEATED)
  const cx=mix(front.x,lane,across),cy=mix(mix(front.y,startY,form),p.y,along)
  const turnTowardAisle=distX?ramp(d,bend-.29,bend+.32):1
  const facing=mix(1.49,Math.PI,turnTowardAisle)*way*form
  const turnToDesk=ramp(d,AT_DESK-.28,AT_DESK+.38)
  const sit=ramp(d,SEATED-.53,SEATED)
  // Match the equivalent angle on the other side of pi to avoid a full spin.
  const turn=front.turn+mix(facing,side*1.23+(way-side)*Math.PI,turnToDesk)*(1-sit)+(way-side)*Math.PI*sit
  const march=ramp(d,DEPART-.2,DEPART+.24)*(1-ramp(d,SEATED-.42,SEATED))
  const scale=mix(mix(front.scale,.37,form),PUPIL_SCALE,inSeat)
  return {...front,walk,stride:stride+march,form,turn,scale,sit,side,way,cx,cy,
    x:mix(cx,p.x,inSeat),y:cy,front:front.front&&d<SEATED,
    tracking:ramp(d,6.68,7.38)*(1-ramp(d,AT_DESK-.28,AT_DESK+.28))}
}

export function guardPose(q,d,i){
  const side=i%2?1:-1,front=i<2
  const appear=ramp(d,1.19+i*.095,1.91+i*.094)*(1-ramp(d,13.2+i*.05,FAREWELL))
  const size=appear*mix(.375+.042*q.walk,.202,q.form)
  const x=q.cx+side*mix(front?63:55,10.35,q.form)
  const y=q.cy+mix(front?20:-29,front?23:-30,q.form)
  return {x,y,size,side}
}

// Keep the seated classroom in the main shot and all five walking figures
// in the inset. These coordinates are also used for their floor shadows.
export function escortView(q){
  return {x:q.cx,y:q.cy,heading:q.way*2.23-.36,scale:mix(1.18,.61,q.form)}
}
