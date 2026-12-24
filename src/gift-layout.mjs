// All positions use the original 900 × 1600 stage, before output scaling.
// The WebGL actors and the hand-painted overlays share these clocks.
import {aisle} from './engine.mjs'
import {ease,clamp} from './rules.mjs'

const {sin,cos,PI}=Math
const ramp=(value,a,b)=>ease(clamp((value-a)/(b-a),0,1))
const mix=(a,b,p)=>a+(b-a)*p

export function bubblePose(p,d){
  const up=ramp(d,1.1,3.48),fall=clamp((d-3.65)/.55,0,1)
  const lift=up*(1-fall*fall)
  const lane=aisle(p.seat),byWall=lane<60||lane>840
  const height=Math.min(p.y-312,byWall?54:135)
  const drift=ramp(d,1.08,2.06)*(1-ramp(d,3.65,4.2))
  const bounce=Math.max(0,sin(PI*clamp((d-4.2)/.32,0,1)))
  return {
    x:mix(p.x,clamp(lane+6.6*cos(d*3.45),65,835),drift),
    y:p.y-lift*(height+7*sin(d*5.35))-bounce*10
  }
}

export function teacherVisit(g,d){
  const p=g.players.get(g.giftFx?.id),teacher=g.teacher
  if(!p)return {x:teacher.x,y:teacher.y,scale:1.14,stride:0}
  const award=g.giftFx.kind==='flowers',out=d<(award?4:4.25)
  const a=award?.08:1.62,b=award?1.95:3.55
  const t=out?ramp(d,a,b):1-ramp(d,award?4:4.25,5)
  const x=aisle(p.seat),y=p.y+23
  const spanX=Math.abs(teacher.x-x),spanY=Math.abs(teacher.y-y)
  const progress=(spanX+spanY)*t
  return {
    x:mix(teacher.x,x,Math.min(1,progress/(spanX||1))),
    y:mix(teacher.y,y,clamp((progress-spanX)/(spanY||1),0,1)),
    scale:mix(1.14,.739,ramp(t,0,.42)),
    stride:clamp(Math.min(t,1-t)*6,0,1),
    turn:(p.x>x?1:-1)*ramp(t,.87,1)
  }
}
