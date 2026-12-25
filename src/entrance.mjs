import {PUPIL_SCALE} from './seat-metrics.mjs'
import {clamp,ease} from './rules.mjs'
const ramp=(d,a,b)=>ease(clamp((d-a)/(b-a),0,1))

// Only the featured pupil changes location. Fade the rig to a sparkle before
// switching anchors, so even a back-row entrance never flies across a desk.
export function frontPosition(p,d,duration,x,y,size){
  const t=Math.min(d,duration-d)
  const front=t>=.48
  const pop=front?ramp(t,.48,1.04):1-ramp(t,.08,.48)
  const scale=Math.max(.001,pop*(front?size:PUPIL_SCALE))
  return {front,scale,x:front?x:p.x,y:front?y:p.y,
    turn:(d>duration/2?-1:1)*(1-pop)*Math.PI}
}

