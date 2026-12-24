// One court clock drives the animated rig, 3D basketball, net and director's
// close-up. x/y are floor coordinates; h is real height above the court.
import {clamp,ease} from './rules.mjs'
import {SN,CS,setFloor} from './projection.mjs'
import {frontPosition} from './entrance.mjs'
import {lapPosition,LAP_END,LAP_START} from './perimeter.mjs'
export const COURT=0, RELEASE=9.02, SWISH=10.02, RADIUS=10.5
// The portable hoop and its backboard fit on the existing Christmas rug.
export const HOOP_SCALE=.43
export const HOOP={x:490,y:1151,h:175*HOOP_SCALE,r:38*HOOP_SCALE}
const {sin,cos,PI,abs}=Math
const mix=(a,b,k)=>a+(b-a)*k
const ramp=(d,a,b)=>ease(clamp((d-a)/(b-a),0,1))
const pulse=(d,a,b,c,e)=>ramp(d,a,b)*(1-ramp(d,c,e))
const parabola=u=>4*u*(1-u)
export const DRIBBLES=18
const launch={x:446,y:1161,h:106}
const bottom=COURT+RADIUS

// Keep the ball at the palm at each end of a dribble. A bounce reverses the
// vertical velocity at the floor, never below the radius of the leather shell.
function dribble(d){
  const cycles=DRIBBLES*clamp((d-LAP_START)/(LAP_END-LAP_START),0,1)
  const q=cycles%1
  // Two crossovers along the back wall, then switch to the shooting hand.
  const side=-1+2*(ramp(cycles,7.08,7.92)-ramp(cycles,9.08,9.92)+ramp(cycles,16.08,16.92))
  return {side,beat:(2*q-1)**2}
}
function afterRim(d){
  const u=clamp((d-SWISH)/.35,0,1)
  const age=Math.max(0,d-SWISH-.35)
  let h=mix(HOOP.h,bottom,1.19*u-.19*u*u),left=age,peak=33
  for(let interval=.44;left>0&&interval>.055;interval*=.61){
    if(left<interval){h=bottom+peak*parabola(left/interval);break}
    left-=interval;peak*=.61**2
  }
  return {x:HOOP.x-2*u-23*(1-Math.exp(-age*1.76)),
    y:HOOP.y+2*u+11*(1-Math.exp(-age*1.62)),h}
}

export function basketball(p,d){
  const open=pulse(d,LAP_END-.26,LAP_END+.22,11.28,11.94)
  const route=lapPosition(d),run=pulse(d,.93,1.31,LAP_END-.29,LAP_END+.12)
  const step=sin((d-LAP_START)*PI/.16)
  const {side,beat}=dribble(d)
  const gather=ramp(d,LAP_END,8.65),raise=ramp(d,8.65,RELEASE)
  const jump=parabola(clamp((d-8.67)/.74,0,1))
  const celebrate=pulse(d,SWISH,10.31,11.01,11.39)
  const cheers=celebrate*abs(sin((d-SWISH)*PI/.47))
  const x=route.x+6*ramp(d,SWISH+.08,10.68),y=route.y-6*ramp(d,SWISH+.08,10.68)
  const loc=frontPosition(p,d,12,x,y,route.size)
  const show=loc.front?1:0,shrink=route.size/.65
  const h=show*(COURT+4*shrink*run*abs(step)+33*jump+16*cheers)
  const heading=mix(route.yaw*ramp(d,.84,1.27),-2*PI,ramp(d,LAP_END-.19,LAP_END+.22))
  const player={...loc,h,run,side,step,jump,raise,cheers,celebrate,show,heading,lap:route.u,
    beat,squash:pulse(d,LAP_END,8.59,8.67,8.91)}
  let ball
  if(d<RELEASE){
    const close=gather*(1-raise)
    const grip=(29+6*close)*shrink
    const sideline=ramp(x,836,877),away=ramp(-cos(heading),.28,1)
    const lateral=side*(28-9*close-6*sideline)*shrink
    // When facing away, bounce next to the hip, clear of the head in
    // the overhead view. In the return aisle lead the stride with the ball.
    const forward=(17+13*run+(1-abs(side))*13+13*close-26*away)*shrink
    // Resolve the hand in the moving bear's coordinate system, then project
    // the floor depth. The ball turns with the player through all four bends.
    const handX=x+cos(heading)*lateral+sin(heading)*forward
    const handY=y+SN*(cos(heading)*forward-sin(heading)*lateral)
    const floor=COURT+RADIUS*shrink
    ball={x:mix(handX,launch.x,raise),y:mix(handY,launch.y,raise),
      h:mix(floor+(grip-floor)*beat,launch.h,raise)}
  }else if(d<SWISH){
    const f=(d-RELEASE)/(SWISH-RELEASE)
    ball={x:mix(launch.x,HOOP.x,f),y:mix(launch.y,HOOP.y,f),
      h:mix(launch.h,HOOP.h,f)+48*parabola(f)}
  }else ball=afterRim(d)
  ball.k=shrink*pulse(d,.74,1.02,10.96,11.37)
  const settle=SWISH+.62
  ball.spin=d<RELEASE?(d-1)*5.8:(RELEASE-1)*5.8+9*(Math.min(d,settle)-RELEASE)+4*(1-Math.exp(-Math.max(0,d-settle)*2))
  ball.screen=ball.y-CS*ball.h
  return {player,ball,open,tracking:pulse(d,.92,1.18,8.08,8.44),net:pulse(d,SWISH-.01,SWISH+.14,SWISH+.22,SWISH+.55)}
}

export function playBasketball(a,b,d){
  const q=b.player
  const {show,run,step,jump,side,beat,raise,cheers,celebrate}=q
  setFloor(a.r,q.x,q.y,q.h)
  a.r.scale.setScalar(q.scale)
  const aim=pulse(d,LAP_END,RELEASE,SWISH,SWISH+.33)
  a.r.rotation.y=q.turn+q.heading-.08*side*run+.38*aim+.16*celebrate*sin(7*d)
  a.body.position.y-=9*q.squash+4*run*(1-beat)
  a.body.rotation.x=.1*run
  a.body.rotation.z=-.12*run*side+.07*run*step+.115*cheers
  a.head.position.y+=7*show
  a.head.rotation.set(-.66+.16*(1-beat)*run-.23*aim,.22*side*run+.29*aim,.1*run*step+.14*celebrate*sin(d*7))
  const finish=raise*(1-ramp(d,RELEASE+.2,RELEASE+.68))
  for(let i=0;i<2;i++){
    const s=i?1:-1,arm=a.arms[i],leg=a.legs[i]
    const hand=clamp(side*s*1.3,0,1)
    const bend=mix(-.43+s*step*.62,-.91+.47*(1-beat),hand)
    const swing=mix(.45,.73+.37*beat,hand)
    const wind=pulse(d,LAP_END,8.58,8.71,RELEASE)
    arm.position.y=49-4*q.squash
    arm.rotation.set(bend-wind*.75-finish*.94,0,s*(swing-.41*wind+finish*(i?1.52:1.16)))
    if(celebrate>0){
      arm.rotation.x=mix(arm.rotation.x,-.67,celebrate)
      arm.rotation.z=mix(arm.rotation.z,s*(1.68+.52*cheers),celebrate)
    }
    leg.rotation.x=-.67*(1-show)+s*step*.87*run+.51*jump*s-.5*q.squash+.37*cheers*s
    if(cheers>.78){a.eyes[i].visible=false;a.lids[i].visible=true}
  }
  a.talk.visible=celebrate>.3||jump>.65
  a.smile.visible=!a.talk.visible
}
