import {PUPIL_SCALE,AISLES} from './seat-metrics.mjs'
import {clamp,ease} from './rules.mjs'
import {CS} from './projection.mjs'
const {sin,cos,PI,abs}=Math
const ramp=(d,a,b)=>ease(clamp((d-a)/(b-a),0,1))
const hold=(d,a,b,c,e)=>ramp(d,a,b)*(1-ramp(d,c,e))
const mix=(a,b,k)=>a+(b-a)*k

// One timeline for the balloon, camera, headmaster, stage lights and shutter.
export const SHUTTER=16
export function principalPose(p,d){
  const enter=ramp(d,.42,4.57),fly=ramp(d,5.94,7.7)
  const arrival=d<.44,returning=d>=19.44
  const front=!arrival&&!returning
  const balloon={
    x:mix(40,412,enter)-485*fly,
    y:1168, h:(1-enter)*(6+4*sin(4*d))+fly*13,
    tilt:(1-enter+fly)*.082*cos(d*4.1),visible:front&&d<7.7
  }
  const jump=sin(PI*clamp((d-5.27)/1.04,0,1))
  const out=ramp(d,5.27,6.31)
  const lane=hold(d,7.45,8.25,13.13,14)
  const walk=hold(d,8.14,10.42,10.88,13.25)
  const stride=hold(d,7.86,8.21,10.11,10.45)+hold(d,10.84,11.21,12.98,13.35)
  const beat=sin(d*13.7)*stride
  const heading=PI*hold(d,7.57,8.27,10.31,10.94)
  const stage=hold(d,.42,.9,18.8,19.44)
  const scale=front?stage*mix(mix(.403,.88,out),.365,lane):
    PUPIL_SCALE*(arrival?1-ramp(d,0,.44):ramp(d,19.44,19.97))
  const pass=hold(d,7.38,8.08,13.27,13.99)
  const x=front?mix(mix(balloon.x,450,out)+28*jump,AISLES[1],pass):p.x
  const y=front?mix(balloon.y,1158,out)-795*walk:p.y
  const h=front?(balloon.h+5)*(1-out)+42*jump+3*abs(beat):0
  const tracking=hold(d,7.5,8.02,13.15,13.87)
  const salute=hold(d,3.61,4.03,4.88,5.32)+hold(d,6.36,6.66,7.28,7.66)+hold(d,14.28,14.96,16.6,17.41)
  const bow=hold(d,17.48,17.97,18.16,18.68)
  const pan=ramp(d,6.55,7.56)
  const view=front?{
    x:mix(Math.max(82,x),mix(450,AISLES[1],pass),pan),
    y:mix(mix(1085,1111,out),y-31,lane),
    w:mix(298,233,pan)
  }:{x:p.x,y:p.y-48,w:212}
  return {x,y,h,scale:Math.max(.001,scale),heading,beat,stride,balloon,front,jump,tracking,
    salute,bow,lane,walk,view,seatMix:front?0:1,screen:y-h*CS}
}

export const CAUGHT=7.6, STAND=8.9, RELEASE=12.9
export function prankPose(p,t,d){
  const arrival=d<.59,front=d>=.59&&d<14.47
  const sneak=ramp(d,1.16,3.62),rub=hold(d,3.48,3.89,5.02,5.4)
  const sneeze=sin(PI*clamp((d-5.28)/.64,0,1))
  const caught=ramp(d,CAUGHT,STAND),caughtJump=sin(PI*clamp((d-CAUGHT)/.5,0,1))
  const tiptoe=hold(d,1.06,1.49,3.26,3.75)+hold(d,7.65,7.99,8.62,STAND)
  const stand=hold(d,8.62,STAND,RELEASE,13.27)
  const recoil=ramp(d,5.32,5.93)
  const peek=hold(d,9.92,10.35,11.42,11.87)
  const reach=hold(d,3.19,3.86,5.13,5.56)
  const beat=sin(d*12.5)*tiptoe
  const scale=front?.727*hold(d,.59,1.06,13.94,14.47):PUPIL_SCALE*(arrival?1-ramp(d,.12,.59):ramp(d,14.47,14.96))
  const x=front?mix(mix(477,t.x+95,sneak)+42*recoil,450,caught):p.x
  const y=front?mix(1157,1135,sneak)+recoil*19:p.y
  const h=front?3*abs(beat)+sneeze*19+20*caughtJump:0
  const wide=hold(d,.85,2.3,7.81,9.23)
  return {x,y,h,scale:Math.max(.001,scale),front,beat,reach,tiptoe,stand,peek,caughtJump,
    sneeze,rub,recoil,view:{x:mix(x,(x+t.x)*.5,wide),y:y-55,w:mix(201,292,wide)}}
}
