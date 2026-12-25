import {AISLES,PAIR_GAP,ROW_PITCH} from './seat-metrics.mjs'
import {clamp,ease} from './rules.mjs'
const {cos,sin,PI}=Math
const ramp=(d,a,b)=>ease(clamp((d-a)/(b-a),0,1))
const pulse=(d,a,b,c,e)=>ramp(d,a,b)*(1-ramp(d,c,e))

// The light covers the double desk. Tags are drawn later so names remain
// legible, and the cone is clipped to the classroom below the blackboard.
function spotlight(c,cx,cy,d){
  const k=pulse(d,0,1.12,9.74,10.97)
  const width=128+5*sin(d*2.4)
  c.save()
  c.beginPath();c.rect(0,240,900,946);c.clip()
  c.globalAlpha=k
  c.save()
  c.translate(cx,cy);c.scale(width,80)
  const night=c.createRadialGradient(0,0,.66,0,0,1.59)
  // Let the class come back into view as the cheering starts.
  c.globalAlpha=k*(1-.46*pulse(d,5.49,6.39,9.88,10.94))
  night.addColorStop(0,'#30163700')
  night.addColorStop(.28,'#32133e17')
  night.addColorStop(.62,'#28133e68')
  night.addColorStop(1,'#17112b88')
  c.fillStyle=night;c.fillRect(-12,-18,24,36);c.restore()
  const top=228,ox=cx*.56+450*.44+10*sin(1.8*d)
  const cone=c.createLinearGradient(0,top,0,cy)
  cone.addColorStop(0,'#fffabe8f')
  cone.addColorStop(.3,'#ffda982b')
  cone.addColorStop(1,'#ffecbe37')
  c.fillStyle=cone
  c.beginPath();c.moveTo(ox-14,top);c.lineTo(ox+14,top)
  c.lineTo(cx+width,cy);c.ellipse(cx,cy,width,67,0,0,PI)
  c.closePath();c.fill()
  for(let i=0;i<23;i++){
    const y=(.317*i+.21*d)%1,dx=sin(i*64+d)*(.84*y*width+6)
    c.globalAlpha=k*.94*sin(y*PI)
    c.beginPath();c.arc(ox+(cx-ox)*y+dx,top+(cy-top)*y,1+i%3*.5,0,2*PI)
    c.fillStyle='#fff8c7';c.fill()
  }
  c.globalAlpha=k
  c.shadowColor='#ffd668';c.shadowBlur=10
  c.lineWidth=2.5;c.strokeStyle='#ffdf85'
  c.beginPath();c.ellipse(cx,cy,width,67,0,0,PI*2);c.stroke()
  c.lineWidth=1.2;c.strokeStyle='#fff6cc'
  c.beginPath();c.ellipse(cx,cy,width+5,71,0,0,PI*2);c.stroke()
  c.restore()
}
export function loveLetter({ctx,heart,box,label,line,glimmer,envelope,spark},s){
  const {p,d,mate,other}=s,c=ctx(),cx=(p.x+other.x)/2,cy=p.y-43
  const side=p.seat%2?-1:1
  spotlight(c,cx,cy,d)
  const light=pulse(d,.42,1.09,9.43,10.76)
  for(let j=0;j<8;j++){
    const a=j*PI/4+d*.76
    const x=cx+132*cos(a),y=cy+71*sin(a)
    spark(x,y,light*(3.4+2*sin(d*6+j)),a)
  }
  // The card reaches the second desk before it opens. An unclaimed
  // envelope stays sealed on the empty desk for the rest of the scene.
  const pass=ramp(d,1.47,3.46),open=mate?ramp(d,3.5,4.27):0
  const seal=pulse(d,.46,1.18,mate?5.73:9.28,mate?6.94:10.7)
  const x=p.x+side*22+side*pass*(PAIR_GAP-22-(mate?29:0))
  const y=p.y-14-9*sin(pass*PI)+pass*(mate?2:8)+open*3
  glimmer(x,y,44*seal,'#ffb8bf',.32*seal)
  envelope(x,y,open,seal*.79,side*(.16*sin(d*3)-.15*pass))
  if(!mate)return
  // A little flurry of hearts at the recipient, followed by a larger one
  // between the pair. Leave both faces clear as the recipient peeks up.
  const shy=pulse(d,4.04,4.81,9.31,10.14)
  for(let i=0;i<5;i++){
    const u=(d*.74+i*.2)%1,r=shy*sin(u*PI)*(6+i%2*2)
    const x=mate.x+(i%2?1:-1)*(28+8*sin(i+d*3))
    const y=cy+8-51*u
    heart(x,y,r+1.3*shy,'#ffe6d2');heart(x,y,r,i%2?'#fa2861':'#ff6484')
  }
  const pop=pulse(d,5.07,5.89,9.45,10.28)
  const r=pop*(11+1.6*sin(d*9)),hy=cy-25-3*sin(d*4)
  heart(cx,hy,r*1.18,'#fffadc');heart(cx,hy,r,'#f23158')
  if(d<5.8||d>=10)return
  // Shouts move through the free aisles in several short waves.
  for(let i=0;i<9;i++){
    const col=i%2,ax=AISLES[col+1],ay=336+Math.floor(i/2)*ROW_PITCH+48*col
    if(Math.abs(ax-cx)<130&&Math.abs(ay-cy)<86)continue
    const dt=d-5.8-((i*7)%9)*.31
    const k=pulse(dt,0,.21,1.02,1.33)
    if(k<=0)continue
    c.save();c.translate(ax,ay+3*cos(9*dt));c.scale(k,k);c.rotate((i%2?1:-1)*.11)
    box(-19,-16,38,32,13,'#fffbdd','#cf3e52',2)
    line([-6,14,-10,22,3,14],'#fffbdd',3)
    label(['哇！','噢～','哇哦'][i%3],1,0,17,'#ad1745','center',31,950)
    c.restore()
  }
}
