import {PUPIL_SCALE,COLS,ROW_PITCH} from './seat-metrics.mjs'
import {principalPose,prankPose} from './ceremony.mjs'
import {playBasketball,SWISH} from './basketball.mjs'
import {setFloor,CS} from './projection.mjs'
import {ease,clamp} from './rules.mjs'
import {bubblePose,teacherVisit} from './gift-layout.mjs'
import {bossPose,guardPose,AT_DESK,SEATED} from './front.mjs'

const {sin,cos,PI,abs}=Math
const ramp=(t,a,b)=>ease(clamp((t-a)/(b-a),0,1))
const hold=(t,a,b,c,d)=>ramp(t,a,b)*(1-ramp(t,c,d))
const mix=(x,y,t)=>x+(y-x)*t

// Each motion runs after the normal rig update. No clock, character property
// or navigation path in the classroom simulation is changed here.
function expression(a,talk,blink=false){
  a.talk.visible=talk;a.smile.visible=!talk
  for(let i=0;i<2;i++){
    a.eyes[i].visible=!blink
    a.lids[i].visible=blink
  }
}
function stride(a,t,k,pace=13){
  const step=sin(t*pace)*k
  a.body.rotation.z=.067*step
  for(let i=0;i<2;i++){
    const s=i?1:-1
    a.legs[i].rotation.x=.72*s*step
    a.arms[i].rotation.set(-.31-s*step*.6,0,.32*s)
  }
}
function applause(a,t,k=1){
  const inward=.38+.58*abs(sin(t*9))
  for(let i=0;i<2;i++)a.arms[i].rotation.set(-1.37,0,(i?-1:1)*inward*k)
  a.body.position.y+=6*k*abs(sin(t*9))
}
function wavePaw(a,i,k,angle){
  const s=i?1:-1,arm=a.arms[i]
  arm.position.set(s*(21+3.8*k),49-3*k,7*k)
  arm.scale.y=1+.172*k
  arm.rotation.set(-.39,0,s*mix(.32,angle,k))
  const pads=arm.userData.pads
  pads.visible=k>.32
  pads.quaternion.copy(arm.quaternion).invert()
  pads.rotateX(-.68)
}
function posePhoto(a,hero,d){
  const i=a.seed,lift=hold(d,2.24,3.3,9.45,10),gesture=i%5
  const clock=Math.min(6,d),k=sin(clock*6+i)
  a.body.position.y+=lift*k*1.9
  a.head.rotation.set(-.64,.08*cos(i),lift*(hero?.048:.155)*sin(i*3.7+.4*k))
  const side=i%2?1:-1
  if(hero){
    a.body.rotation.z=.088*lift
    a.head.rotation.z=.044*lift
    wavePaw(a,1,lift,2.02+.42*sin(clock*9))
    wavePaw(a,0,lift,1.04)
    a.legs[0].rotation.x=-.72*lift
    expression(a,true)
  }else if(gesture===0||gesture===3){
    const right=gesture===3,s=right?1:-1
    a.body.rotation.z=.101*s*lift
    a.head.rotation.z=.131*s*lift
    wavePaw(a,right?1:0,lift,1.84+.29*k)
    a.legs[right?0:1].rotation.x=-.97*lift
    expression(a,true)
    if(gesture===3){a.eyes[0].visible=false;a.lids[0].visible=true}
  }else if(gesture===1){
    // Bashful cheeks, with both paws tucked under the chin.
    a.head.rotation.z=side*.176*lift
    a.head.rotation.x+=.141*lift
    for(let j=0;j<2;j++){
      a.arms[j].position.z=6*lift
      a.arms[j].rotation.set(-.24-1.78*lift,0,(j?1:-1)*.21)
    }
    expression(a,false,true)
  }else if(gesture===2){
    for(let j=0;j<2;j++)wavePaw(a,j,lift,1.39+.22*k)
    a.head.rotation.x-=.06*lift
    expression(a,true)
  }else{
    a.r.rotation.y=.38*lift*side
    a.head.rotation.y=-.19*lift*side
    a.head.rotation.z=.042*lift*side
    a.legs[0].rotation.x=-.96*lift
    for(let j=0;j<2;j++)a.arms[j].rotation.set(-.17-1.47*lift,0,(j?-1:1)*.89*lift)
    expression(a,false)
  }
}
function poseDance(a,p,d){
  const atDesk=hold(d,0,.7,3.8,4.6),dance=hold(d,.58,.92,3.65,3.93)
  const hip=sin(d*10.4),squat=abs(sin(d*8))
  const air=sin(PI*clamp(d/.7,0,1))+sin(PI*clamp((d-3.8)/.8,0,1))
  const turn=ramp(d,1.08,1.8)+ramp(d,2.77,3.56)
  setFloor(a.r,p.x+8*dance*hip,p.y+47*atDesk,54*atDesk+83*air+9*dance*squat)
  a.r.rotation.y=PI*turn+.39*hip*dance
  a.r.scale.setScalar(PUPIL_SCALE+.11*atDesk)
  a.body.rotation.x=.16*dance
  a.body.rotation.z=.23*hip*dance
  a.tail.rotation.y=.66*hip
  a.head.rotation.set(-.65+.13*dance*squat,.23*dance*cos(d*10.4),-.18*dance*hip)
  a.hat.userData.puff.rotation.z=.66*dance*hip
  for(let i=0;i<2;i++){
    const s=i?1:-1
    a.arms[i].rotation.set(-.82,0,s*(.4+dance*(1.31+.65*s*hip)+air))
    a.legs[i].rotation.x=-.73*(1-atDesk)-.49*air+.47*s*dance*hip
  }
  expression(a,d>3.5||hip>0,d>3.87&&d<4.56)
}
function poseBubble(a,p,d){
  const q=bubblePose(p,d),float=hold(d,1.1,1.73,3.74,4.22),flail=hold(d,3.57,3.72,4.17,4.35)
  setFloor(a.r,q.x,p.y,(p.y-q.y)/CS)
  a.r.rotation.z=.23*sin(d*3.8)*float-.3*flail
  a.head.rotation.x=-.567-.16*float
  const blow=hold(d,0,.35,1.12,1.45)
  for(let j=0;j<2;j++){
    const s=j?1:-1
    a.arms[j].rotation.set(-1.02-.86*blow,0,s*(.29-.97*blow+float*(1.13+.49*sin(d*8+s))+flail))
    a.legs[j].rotation.x=-.73+float*(.52+.61*s*cos(d*7))
  }
  expression(a,d<1.41||d>3.6,d>4.16&&d<4.58)
}
function poseLetter(a,p,d,fx,hero){
  const sign=p.seat%2?-1:1
  const k=hold(d,hero?.05:.71,hero?.77:1.53,fx.duration-.66,fx.duration)
  const reach=hold(d,hero?.37:1.18,hero?1.26:1.78,2.28,3.14)
  const shy=hero?0:hold(d,1.71,2.37,fx.duration-.5,fx.duration)
  a.r.rotation.y=.24*sign*k
  a.head.rotation.set(-.63+.084*shy,.27*sign*k,-.059*sign*k+.065*sin(d*9)*k)
  a.body.position.x+=sign*5.1*reach
  a.body.rotation.z=-sign*.075*reach
  const arm=a.arms[sign===1?1:0]
  arm.rotation.set(-1.14-.52*reach,0,sign*(.24+1.05*reach))
  if(!hero){
    a.arms[0].rotation.x-=.97*shy
    a.arms[1].rotation.x-=.97*shy
    expression(a,d>1&&d<1.92,shy>.54)
  }else expression(a,reach>.3,d>2.19&&d<2.47)
}
// The sender leans in. The recipient peeks out between two raised paws.
// Classmates react in a staggered wave without leaving their seats.
function poseLove(a,p,d,fx,hero,mate,lead){
  if(!hero&&p!==mate){
    if(!mate||p.trouble)return
    const delay=Math.min(.72,Math.hypot(p.x-lead.x,p.y-lead.y)*.00092)
    const clock=d-delay,k=hold(clock,5.74,6.11,8.79,9.68)
    if(!k)return
    const face=Math.sign(lead.x+mate.x-2*p.x)
    const beat=sin(9.4*clock+.48*(p.seat%3))
    a.head.rotation.set(-.66+.081*k*beat,face*.42*k,.14*k*beat)
    a.body.rotation.z=.08*k*beat
    if(p.seat%3){
      applause(a,clock+.1*(p.seat%3),k)
    }else{
      for(let i=0;i<2;i++)wavePaw(a,i,k,1.94+.29*beat)
      a.body.position.y+=k*(4+6*beat)
    }
    expression(a,beat>-.74,beat<-.66)
    return
  }
  const side=p.seat%2?-1:1
  const face=hold(d,hero?.37:1.06,hero?1.44:2.04,9.8,10.83)
  const pass=hold(d,hero?1.31:2.22,hero?2.44:3.19,3.58,4.27)
  const blush=mate?hold(d,hero?6.25:4.08,hero?7.03:4.9,9.65,10.57):0
  const cover=hero?0:hold(d,4.34,5.27,7.72,8.68)
  const peek=hero?0:hold(d,6.09,6.51,6.97,7.33)
  a.r.rotation.y=side*(.27*face-.23*blush)
  a.head.rotation.set(-.65+.19*pass+.31*cover-.27*peek,
    side*(.19*face-.33*cover+.42*peek),side*(-.14*face+.33*cover-.16*peek)+.044*blush*sin(d*13))
  a.body.position.x+=side*(5.8*pass-1.9*cover)
  a.body.rotation.z=side*(-.1*pass+.12*cover)
  a.flush.visible=blush>.28
  for(let i=0;i<2;i++){
    const arm=a.arms[i],s=i?1:-1
    const reach=s===side?pass:0
    const lift=hero?(s===side?0:.6*blush):cover-.59*(s===side?peek:0)
    arm.position.set(s*(21-4*lift),49+8*lift,7*pass+22*lift)
    arm.rotation.set(-1.06-.43*reach-1.3*lift,0,s*(.33+1.23*reach-.47*lift))
  }
  expression(a,hero?pass>.63:d>3.3&&d<4.52,hero?blush>.69&&sin(d*4)>.36:cover>.49&&peek<.52)
}
function poseDetention(a,p,d,g){
  const elapsed=g.time-p.penalty.end+8
  const peek=hold(elapsed,1.26,1.91,3.97,4.69),rub=hold(elapsed,4.73,5.25,6.66,7.17)
  const turn=sin((elapsed-1.6)*2.49)
  a.head.rotation.set(-.30-.295*peek+.06*cos(d*4),.61*turn*peek-.12*rub,.11-.18*peek*turn-.15*rub)
  a.head.position.y-=3.55*(1-peek)
  a.body.rotation.z=.047*sin(d*3.3)
  for(let i=0;i<2;i++){
    const arm=a.arms[i],s=i?1:-1,k=rub*(i?1:.86)
    arm.position.z=k*(6+.94*sin(d*11))
    arm.rotation.set(-1.35-.84*k+.19*k*cos(d*13+i),0,-s*(.93-.87*k))
  }
  expression(a,peek>.61,rub>.68||elapsed<.65||elapsed>7.42)
}
function throwBall(a,windup,release,s){
  const arm=a.arms[s>0?1:0]
  arm.rotation.set(-.96+1.48*windup-1.22*release,0,s*(.32+1.36*windup+.12*release))
  a.body.rotation.z=.27*s*(release-windup)
  a.head.rotation.x+=.25*release-.08*windup
  a.body.position.y+=10*(release+windup)
}
function poseSnow(a,p,d,fx){
  const hero=p.key===fx.id,hit=p.key===fx.target
  if(d>=10.1){
    a.head.rotation.set(-.63,0,0)
    a.body.rotation.set(0,0,0)
    for(const arm of a.arms)arm.rotation.set(-1.47,0,0)
    expression(a,false)
    return
  }
  if(d<3.5){
    if(hero){
      if(d<1.5){
        a.head.rotation.x=-.32
        for(let i=0;i<2;i++)a.arms[i].rotation.set(-1.44+.26*sin(d*15+i*PI),0,(i?-1:1)*.78)
      }else throwBall(a,hold(d,1.5,1.84,1.9,2.09),hold(d,1.91,2.1,2.26,2.65),1)
    }
    return
  }
  if(hit&&d<4.17){
    const recoil=sin(PI*(d-3.5)/.67)
    a.head.rotation.z=.42*recoil
    a.body.rotation.x=-.29*recoil
    expression(a,true,true)
    return
  }
  const s=p.seat%2?1:-1
  if(d<8.8){
    const phase=(d-3.5+(p.seat%7)*.245)%1.76
    if((p.seat+Math.floor(d))%4===0){
      const duck=sin(PI*phase/1.76)
      a.head.position.y-=24*duck;a.head.position.z+=13*duck
      a.head.rotation.x+=.88*duck
      for(let i=0;i<2;i++)a.arms[i].rotation.set(-2.28,0,(i?1:-1)*.63)
      expression(a,false,true)
    }else{
      a.r.rotation.y=.49*s*sin(d*2.1+a.seed)
      throwBall(a,hold(phase,.05,.54,.61,.78),hold(phase,.61,.78,.86,1.23),s)
      expression(a,true)
    }
  }else{
    const local=d-8.8-(p.seat%7)*.047
    throwBall(a,hold(local,-.16,.02,.09,.22),hold(local,.09,.22,.32,.63),s)
    expression(a,local<.4)
  }
}
function poseBoss(a,p,d){
  const q=bossPose(p,d),beat=d*7.55,step=sin(beat)*q.stride
  if(d>=SEATED)return
  setFloor(a.r,q.x,q.y,abs(step)*4);a.r.scale.setScalar(q.scale)
  stride(a,d,q.stride,7.55)
  a.head.position.y=mix(92,a.head.position.y,q.sit)
  a.r.rotation.y=.14*step+q.turn
  a.head.rotation.set(-.69+.5*q.form*(1-q.sit),.19*cos(beat*.45),-.11+.08*step+.11*q.sit)
  a.body.rotation.z=-.08*step
  const wave=hold(d,5.14,5.77,6.36,6.95)
  a.arms[1].rotation.z+=wave*(1.85+.32*sin(d*11))
  a.arms[0].rotation.z-=wave*.44
  for(let i=0;i<2;i++){
    a.arms[i].rotation.x-=.72*q.sit
    a.legs[i].rotation.x-=.73*q.sit
  }
  expression(a,wave>.1)
}
export function poseGuard(a,q,d,i){
  const pos=guardPose(q,d,i),{x,y,size,side}=pos
  const arrive=ramp(d,AT_DESK-.27,AT_DESK+.23)
  const pace=q.stride*(1-arrive),step=sin(d*7.55+i*PI)*pace
  setFloor(a.r,x,y,abs(step)*6)
  a.r.scale.setScalar(Math.max(.001,size))
  a.r.rotation.y=mix(q.turn+side*(.31+.13*step),q.side*.81,arrive)
  a.head.position.y=89
  a.head.rotation.set(-.69+.42*q.form*(1-arrive),.21*cos(d*3.81+i),-.061*step)
  stride(a,d+(i%2)*PI/7.55,pace,7.55)
  const bow=hold(d,12.51,12.99,13.16,13.54)
  a.body.rotation.x=.37*bow
  a.head.rotation.x+=.48*bow
  const salute=hold(d,5.23,5.66,6.31,6.85)+arrive
  for(let j=0;j<2;j++){
    const arm=a.arms[j]
    arm.rotation.x=mix(arm.rotation.x,-1.4,salute)
    arm.rotation.z=mix(arm.rotation.z,(j?-1:1)*.96,salute)
  }
  return pos
}
function headmaster(a,p,d){
  const q=principalPose(p,d)
  if(!q.front){
    a.r.scale.setScalar(q.scale)
    return
  }
  setFloor(a.r,q.x,q.y,q.h)
  a.r.scale.setScalar(q.scale)
  a.r.rotation.y=q.heading+.13*q.beat
  a.head.rotation.set(-.68+.54*q.lane+.53*q.bow,.12*sin(d*3),.062*q.beat+.09*q.salute)
  a.body.rotation.x=.36*q.bow
  a.body.position.y+=2.3*q.jump
  stride(a,d,q.stride,13.7)
  if(d<5.4)for(let j=0;j<2;j++)a.arms[j].rotation.set(-1.2,0,(j?1:-1)*.73)
  if(q.salute>0||q.jump>0){
    wavePaw(a,1,Math.max(q.salute,q.jump),2.28+.31*sin(d*10))
    wavePaw(a,0,q.jump,1.49)
  }
  if(a.regalia)a.regalia.tassel.rotation.z=.38*sin(d*6)+.17*q.beat
  expression(a,q.salute>.43,q.bow>.7)
}
function welcome(a,p,d){
  const delay=.043*(p.seat%COLS)+Math.floor(p.seat/COLS)*.09
  const clap=hold(d-delay,1.29,1.74,6.65,7.4)
  const align=hold(d,7.75,8.35,13.16,13.82)
  if(d>=13.8){
    posePhoto(a,false,clamp(d-10,0,10))
    return
  }
  if(clap>0){
    if(p.seat%3){
      applause(a,d+delay,clap)
    }else wavePaw(a,p.seat%2,clap,1.89+.34*cos(d*10+delay))
    a.head.rotation.z=.099*clap*sin(d*6+p.seat)
    expression(a,true)
  }
  if(align>0){
    const q=principalPose(p,d),near=clamp(1-Math.abs(q.y-p.y)/210,0,1)
    const side=Math.sign(q.x-p.x)
    a.body.position.y+=8*align
    a.head.rotation.set(-.67+.24*align*(1-near),side*.38*align,.035*side*align)
    for(let i=0;i<2;i++)a.arms[i].rotation.set(-.27,0,(i?1:-1)*.17)
    wavePaw(a,side>0?1:0,near,2.35)
    expression(a,near>.45)
  }
}
function prank(a,p,g,d){
  const q=prankPose(p,g.teacher,d)
  a.r.scale.setScalar(q.scale)
  if(!q.front)return
  setFloor(a.r,q.x,q.y,q.h)
  stride(a,d,q.tiptoe,12.5)
  const turn=hold(d,1,1.5,5.34,5.87),hide=hold(d,5.71,6.05,7.55,7.87)
  a.r.rotation.y=-.69*turn+.29*hide
  a.body.rotation.z=.12*q.beat+.2*q.reach-.23*q.sneeze
  a.head.rotation.set(-.61+.38*q.stand-.33*q.peek-.38*q.sneeze,
    -.22*turn-.51*q.peek-.57*hide,.14*q.reach+.18*hide+.061*q.beat)
  if(q.reach>0)a.arms[0].rotation.set(-1.31-.25*sin(d*26),0,-1.35*q.reach)
  if(hide>0)for(let i=0;i<2;i++)a.arms[i].rotation.set(.93*hide,0,(i?-1:1)*.35)
  const hands=q.sneeze+q.caughtJump
  if(hands>0)for(let i=0;i<2;i++)wavePaw(a,i,hands,2.04)
  if(q.stand>0){
    for(let i=0;i<2;i++)a.arms[i].rotation.set(-1.44,0,(i?-1:1)*.82)
    a.head.position.y-=4*q.stand
    a.flush.visible=true
  }
  expression(a,q.sneeze>.17||q.caughtJump>.11||q.peek>.5,hide>.3||q.stand>.66&&q.peek<.2)
}
function sneeze(a,p,d){
  const tickle=hold(d,3.53,4.1,5.21,5.54)
  const lean=hold(d,4.73,5.22,5.29,5.55)
  const sneeze=sin(PI*clamp((d-5.28)/.63,0,1))
  const suspect=hold(d,5.85,6.89,12.53,13.31)
  const point=hold(d,7.39,7.74,9.44,10.18)
  const watch=hold(d,.47,2.16,13.23,14.74)
  a.r.rotation.y=mix(p.angle,mix(-.69,.44,suspect),watch)
  a.head.rotation.set(-.67-.44*lean+.86*sneeze,.43*suspect-.19*tickle,
     .153*sin(d*25)*tickle-.2*suspect)
  a.body.rotation.x=.38*sneeze
  a.body.position.y+=8*tickle*abs(sin(d*12))
  a.arms[1].rotation.set(-.68,0,.3+1.43*point)
  a.arms[0].rotation.set(-.77-1.4*sneeze-.62*point,0,-.29+.91*sneeze)
  expression(a,tickle>.28||sneeze>.12||point>.5,sneeze>.11||tickle>.5)
}
export function playGesture(a,p,g,d,game){
  const fx=g.giftFx,hero=p.key===fx.id,lead=g.players.get(fx.id)
  if(!lead)return
  // Non-performers keep their normal scale, seat, height and walking route.
  if(fx.kind==='swan'){
    if(hero)return prank(a,p,g,d)
    if(!p.penalty&&!p.path.length&&!p.trouble&&d>5.36&&d<7.45){
      a.head.rotation.y=Math.sign(g.teacher.x-p.x)*.32
      a.body.position.y+=5*abs(sin(d*13+p.seat))
      expression(a,true,d>5.9)
    }
    return
  }
  if(game||fx.kind==='glasses'||fx.kind==='principal'){
    if(hero&&game)return playBasketball(a,game,d)
    if(hero&&fx.kind==='glasses')return poseBoss(a,p,d)
    if(p.penalty||p.path.length||p.trouble)return
    if(fx.kind==='principal')return hero?headmaster(a,p,d):welcome(a,p,d)
    if(game){
      const cheer=hold(d,SWISH+.014*(p.seat%12),SWISH+.37,11.03,11.43)
      if(cheer){
        applause(a,d+.18*p.seat,cheer)
        expression(a,true)
      }
    }
    return
  }
  if(fx.kind==='candy'&&hero&&p.penalty?.end)return poseDetention(a,p,d,g)
  if(p.penalty||p.path.length)return
  if(fx.kind==='bouquet')return poseSnow(a,p,d,fx)
  if(fx.kind==='love')return poseLove(a,p,d,fx,hero,g.players.get(fx.mate),lead)
  if(fx.kind==='rose'){
    if(hero||p.key===fx.mate)poseLetter(a,p,d,fx,hero)
    return
  }
  if(hero){
    if(fx.kind==='douyin')poseDance(a,p,d)
    if(fx.kind==='beer')poseBubble(a,p,d)
    if(fx.kind==='candy'&&d<2.1){
      throwBall(a,hold(d,0,.32,.4,.65),hold(d,.4,.64,.77,1.09),1)
      a.head.rotation.y=.27*ramp(d,.64,1.5)
      expression(a,d>1.43)
    }
    if(fx.kind==='flowers'){
      const k=hold(d,1.76,2.35,4.45,4.93)
      a.head.rotation.set(-.63-.13*k,.31*sin(d*4)*k,.12*k)
      a.body.position.y+=15*k
      for(let i=0;i<2;i++)a.arms[i].rotation.set(-1+.77*k,0,(i?1:-1)*(.36+.37*k))
      expression(a,k>.49,d>2.25&&d<3.11)
    }
  }else if(Math.abs(lead.x-p.x)<222&&Math.abs(lead.y-p.y)<ROW_PITCH+10){
    const award=fx.kind==='flowers'
    if(award||fx.kind==='douyin'){
      const k=hold(d,award?1.49:.4,award?2.05:1.03,4.2,4.81)
      a.head.rotation.y+=Math.sign(lead.x-p.x)*.72*k
      a.head.rotation.x+=Math.sign(lead.y-p.y)*.19*k
      if(award&&k>.02)applause(a,d+.04*p.seat,k)
    }
  }
}

export function poseHost(a,p,g,d){
  const isTeacher=p===g.teacher,fx=g.giftFx,sign=isTeacher?-1:1
  if(fx.kind==='candy'&&!isTeacher){
    const turn=hold(d,1.3,1.98,5.62,6.72)
    a.r.rotation.y=mix(p.angle,-.21,turn)
    a.head.rotation.set(-.65+.22*turn*sin(d*6),-.34*turn,-.16*turn)
    a.arms[0].rotation.z-=1.4*turn
    expression(a,d>1.87&&d<2.65)
  }
  if(isTeacher&&(fx.kind==='flowers'||fx.kind==='douyin')){
    const q=teacherVisit(g,d)
    setFloor(a.r,q.x,q.y,4*abs(sin(d*18))*q.stride)
    a.r.scale.setScalar(q.scale)
    a.r.rotation.y=.24*q.turn
    a.head.rotation.set(-.62,.31*q.turn,-.046*q.turn)
    stride(a,d,q.stride,18)
    a.arms[1].rotation.z+=abs(q.turn)*(.93+.26*sin(d*8))
    expression(a,abs(q.turn)>.5&&sin(d*16)>0)
    return q
  }
  if(fx.kind==='swan'&&isTeacher&&!p.path.length)return sneeze(a,p,d)
  if(fx.kind==='principal'&&!p.path.length){
    const salute=hold(d,2.71,3.33,13.32,14.37)
    a.r.rotation.y=mix(p.angle,-sign*(.34-.27*ramp(d,13.38,14.36)),hold(d,.55,1.22,18.96,19.94))
    a.head.rotation.set(-.66,-sign*.2*salute,sign*(.05+.068*salute))
    const arm=a.arms[isTeacher?0:1]
    arm.rotation.set(-1.21-.81*salute,0,sign*(.33+1.63*salute))
    if(d>14)arm.rotation.z=sign*(1.86+.23*sin(d*8))
    expression(a,d>3.8&&d<6.3||d>14)
    return
  }
  if((fx.kind==='glasses'||fx.kind==='duck')&&!p.path.length&&p.actEnd<=g.time){
    // Look at the performance or camera without taking a step. Choose the
    // turning direction by side to avoid a discontinuity at +/- pi.
    const k=hold(d,.03,1.02,fx.duration-.8,fx.duration)
    const nearBack=Math.abs(p.angle)>Math.PI/2
    const start=nearBack&&Math.sign(p.angle)===sign?p.angle-sign*2*PI:p.angle
    a.r.rotation.y=mix(start,-sign*.39,k)
    a.head.rotation.y=mix(a.head.rotation.y,-sign*.26,k)
  }
  if(fx.kind==='bouquet'&&d>8.45){
    a.r.rotation.y=mix(p.angle,isTeacher?.07:-.37,ramp(d,8.45,9.08))
    a.head.rotation.x=-.74
    a.arms[0].rotation.set(-1.47,0,-1.22)
    a.arms[1].rotation.set(-1.47,0,1.22)
    expression(a,true,d>9.58&&d<10.17)
  }
}
