// Feet follow the outer aisles, starting at the lectern. Distances use
// projected stage units, so the runner maintains a steady speed on screen.
import {clamp,ease} from './rules.mjs'
import {SN} from './projection.mjs'

const {PI,sin,cos}=Math
export const LAP_START=1.04,LAP_END=8.24
const left=18.5,right=880,back=281,front=1169,r=39
const start=416,arc=PI*r/2,side=front-back-2*r,across=right-left-2*r
const first=start-left-r,last=right-r-start
const distance=first+2*side+across+4*arc+last

// A short, symmetric acceleration ramp, with a constant-speed middle.
function progress(d){
  const t=clamp((d-LAP_START)/(LAP_END-LAP_START),0,1),a=.046
  if(t<a)return t*t/(2*a*(1-a))
  if(t>1-a)return 1-(1-t)**2/(2*a*(1-a))
  return (t-a/2)/(1-a)
}
export function lapPosition(d){
  const u=progress(d),s=distance*u
  let x=start,y=front,yaw=-PI/2
  // Each corner is a quarter-circle tangent to both adjoining straights.
  const corner=(cx,cy,angle,t)=>{
    const a=angle+t/r
    x=cx+r*cos(a);y=cy+r*sin(a)
    yaw=-a+Math.atan2(-sin(a)*cos(a)*(1-1/SN),sin(a)**2+cos(a)**2/SN)
  }
  let n=s
  if(n<=first)x-=n
  else if((n-=first)<=arc)corner(left+r,front-r,PI/2,n)
  else if((n-=arc)<=side){x=left;y=front-r-n;yaw=-PI}
  else if((n-=side)<=arc)corner(left+r,back+r,PI,n)
  else if((n-=arc)<=across){x=left+r+n;y=back;yaw=-1.5*PI}
  else if((n-=across)<=arc)corner(right-r,back+r,1.5*PI,n)
  else if((n-=arc)<=side){x=right;y=back+r+n;yaw=-2*PI}
  else if((n-=side)<=arc)corner(right-r,front-r,2*PI,n)
  else{x=right-r-(n-arc);yaw=-2.5*PI}
  // Ease out of the central rug and return to the exact same take-off spot.
  const anchor=1-ease(clamp(Math.min(s,distance-s)/94,0,1))
  y-=19*anchor
  const tight=ease(clamp(Math.min(x-left,right-x,y-back)/100,0,1))
  const backRow=1-ease(clamp((y-back)/52,0,1))
  const narrow=1-ease(clamp((x-left)/64,0,1))
  const size=.39+.093*tight+.167*anchor-.065*backRow-.035*narrow*(1-backRow)
  return {x,y,size,yaw,u}
}
