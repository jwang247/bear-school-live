// Stage decorations share logical coordinates with the actual Three.js actors.
// Everything is derived from the simulation clock, including the close-up.
import {GIFTS,clamp,ease,short} from './rules.mjs'
import {basketball,HOOP,SWISH,RELEASE} from './basketball.mjs'
import {CS} from './projection.mjs'
import {lapPosition,LAP_START,LAP_END} from './perimeter.mjs'
import {principalPose,prankPose,CAUGHT,STAND,RELEASE as DISMISS,SHUTTER} from './ceremony.mjs'
import {ceremonyPainter} from './ceremony-art.mjs'
import {loveLetter} from './letter.mjs'
import {insetFloor} from './lap-camera.mjs'
import {place} from './engine.mjs'
import {bubblePose,teacherVisit} from './gift-layout.mjs'
import {bossPose,escortView,guardPose,AT_DESK,SEATED} from './front.mjs'
const {PI,sin,cos,max,min,atan2}=Math,TAU=PI*2
const ramp=(v,a,b)=>ease(clamp((v-a)/(b-a),0,1))
const lerp=(a,b,k)=>a+(b-a)*k
const yellow='#ffdf81',cream='#fff6db',red='#bb273b',dark='#183844'
const gifts=new Map(GIFTS.map(r=>[r[1],r]))
export function giftScene(g){
  const fx=g.giftFx
  if(!fx)return null
  const p=g.players.get(fx.id)
  if(!p)return null
  const d=g.time-fx.at,kind=fx.kind,mate=g.players.get(fx.mate),target=g.players.get(fx.target)
  const [name,,title]=gifts.get(kind)
  const other=mate||place(p.seat^1)
  let line='',x=p.x,y=p.y-40,w=167
  switch(kind){
    case 'douyin':
      line=d<.7?'课桌借我当舞台！':d<3.2?'左扭扭，右扭扭！':d<4?'老师来了！':'我一直在看书呀'
      // Keep the leap and the landing inside the lens as well as the dance.
      y-=52*(sin(PI*clamp(d/.7,0,1))+sin(PI*clamp((d-3.8)/.8,0,1)))
      w=196
      if(d>2.5)x+=ramp(d,2.5,3.5)*(p.seat%2?25:-25)
      break
    case 'beer':{
      line=d<1.1?'吹一个超大的泡泡':d<3.65?'糟糕，飞起来啦！':'啵！落地成功'
      const a=bubblePose(p,d);x=a.x;y=a.y-40;w=215
      break
    }
    case 'rose':
      x=(p.x+other.x)*.5;w=190;y+=3
      line=d<1.35?'嘘，别让老师发现':mate?'这朵玫瑰送给你':'玫瑰放在同桌桌上'
      break
    case 'love':{
      const peek=mate?ramp(d,3.9,4.89)*(1-ramp(d,5.8,6.82)):0
      x=lerp((p.x+other.x)*.5,other.x,.79*peek)
      w=198-59*peek;y+=4
      line=d<1.47?'有封信，只想给你看':d<3.46?'悄悄递给同桌…':
        !mate?'把信留在同桌的桌上':d<4.32?'拆开看看？':d<5.8?'呀，脸都红啦！':
        d<8.84?'哇——哦！全班都看见啦！':'嘘，替我们保密呀！'
      break
    }
    case 'candy':
      line=d<2.1?'嗖！飞向讲台':p.penalty?(p.penalty.end?'还要站 '+max(0,Math.ceil(p.penalty.end-g.time))+' 秒':'被抓住了，去罚站！'):'罚站结束，回座位啦'
      if(d<2.1){const a=flight(p,d);x=a.x;y=a.y;w=208}
      else if(p.penalty){y-=5;w=180}
      break
    case 'flowers':
      line=d<1.95?'老师来发小红花啦':'小红花 +1，掌声送给你'
      x+=(p.seat%2?1:-1)*ramp(d,.55,1.9)*(1-ramp(d,4,5))*34
      w=191;break
    case 'duck':{
      const {player:a,ball:b}=basketball(p,d)
      line=d<LAP_START?'15 号嘉豪登场！':d<3.7?'绕班一圈，出发！':d<5.55?'后排换手，继续跑！':
        d<LAP_END?'最后一段，冲刺！':d<RELEASE?'一圈跑完，起跳！':d<SWISH?'这球能进吗？':'空心入网！嘉豪好球！'
      const wide=ramp(d,LAP_END+.12,RELEASE)*(1-ramp(d,SWISH+.51,SWISH+.91))
      const rim=ramp(d,SWISH-.4,SWISH+.04)*(1-ramp(d,SWISH+.41,SWISH+.81))
      x=lerp(lerp(lerp(a.x,b.x,.16*a.show),458,wide),HOOP.x,rim)
      const rebound=ramp(d,SWISH+.01,SWISH+.34)
      y=lerp(lerp(a.front?a.y-30:a.y-40,1097,wide),1096+22*rebound,rim)
      w=lerp(lerp(a.front?180:164,197,wide),125+27*rebound,rim)
      break
    }
    case 'bouquet':
      line=d<2?'偷偷捏个雪球':d<3.5?'接住啦！':d<8.8?'全班开战，快躲好！':d<10.1?'别往老师那边扔！':'谁把老师变成了雪人？'
      if(d>=8.2){x=g.teacher.x;y=g.teacher.y-75;w=267}
      else if(target&&d>2.6&&d<5){x=target.x;y=target.y-38}
      break
    case 'glasses':{
      line=d<1.5?'墨镜一戴，校霸登场！':d<5.45?'四大保镖，集合！':d<6.9?'老师好！':d<AT_DESK?'护送校霸回座！':d<SEATED?'到啦，请入座！':'护送完毕，墨镜留下！'
      const pos=bossPose(p,d)
      x=lerp(pos.x,pos.cx,.48*pos.sit);y=pos.y-(d>AT_DESK?30:39);w=pos.front?190:175
      break
    }
    case 'swan':{
      const q=prankPose(p,g.teacher,d)
      line=d<1.41?'捡到一根天鹅毛！':d<3.55?'嘘，悄悄靠近老师…':d<5.28?'挠一下，忍住别笑！':
        d<6.41?'阿嚏！谁在捣蛋？':d<CAUGHT?'老师，真不是我…':d<STAND?'头上的鹅毛出卖了你！':
        d<DISMISS?'被抓现行！还要站 '+Math.ceil(DISMISS-d)+' 秒':'老师我错啦，溜了溜了！'
      ;({x,y,w}=q.view);break
    }
    case 'principal':{
      const q=principalPose(p,d)
      line=d<2.57?'快看，校长的热气球！':d<5.29?'全体同学，欢迎校长！':d<7.75?'校长好！老师好！':
        d<10.56?'校长巡视，全班坐好！':d<13.78?'同学们，圣诞快乐！':d<SHUTTER-1e-6?'看镜头！  '+Math.ceil(SHUTTER-d):
        d<18.8?'校长纪念照拍好啦！':'欢迎校长回座！'
      ;({x,y,w}=q.view);break
    }
  }
  return {p,kind,d,fx,x,y,w,mate,other,target,name,title,line}
}

function flight(p,d){
  // Always move towards the podium, even from the very last row of desks.
  const k=clamp((d-.31)/1.68,0,1),side=p.x>587?-1:1
  return {x:lerp(p.x+side*15,587,ramp(k,0,1))+side*sin(PI*k)*75,
    y:lerp(p.y-41,1085,k)-sin(PI*k)*min(105,(1115-p.y)*.28),k}
}

export function giftPainter(brush){
  const {ctx,box,oval,circle,line,poly,star,heart,avatar,label,giftIcon,flower,bow,
    holly,snowCrystal,glimmer,tint,shade,airplane}=brush
  function spark(x,y,r,d){
    star(x,y,r+1,'#ffba36',cream,4,.23,1,d)
    star(x,y,.58*r,'#fffcdd',null,4,.24,1,d)
  }
  function soap(x,y,r){
    if(r<.2)return
    const c=ctx()
    c.save();c.translate(x,y)
    const g=c.createRadialGradient(-r*.08,-r*.04,r*.13,0,0,r)
    g.addColorStop(0,'#cafbff0a');g.addColorStop(.76,'#aef0fa30');g.addColorStop(.98,'#7edcff93')
    const rim=c.createLinearGradient(-r,-r,r,r)
    for(const [i,col] of ['#f796ec','#ffffff','#69e6ff','#ffeffb','#ffc5f0'].entries())rim.addColorStop(i/4,col)
    circle(0,0,r,g,rim,min(4,.1*r))
    c.lineWidth=r*.065;c.strokeStyle='#fffcff'
    for(const [a,b] of [[3.55,4.15],[4.31,4.49],[.5,1.06]]){
      c.beginPath();c.arc(0,0,.88*r,a,b);c.stroke()
    }
    circle(r*.56,-r*.46,r*.064,'#fffef7')
    c.restore()
  }
  function bubbles({p,d}){
    const a=bubblePose(p,d),inflate=ramp(d,.12,1.34),x=a.x+10*(1-inflate),y=a.y-39
    if(d<3.65){
      soap(x,y,(61+sin(d*5)*1.6)*inflate)
      for(let i=0;i<5;i++){
        const k=((i+1)/5+d*.49)%1
        soap(x+sin(2*i+1)*(48+32*k),y+47-143*k,inflate*(4+1.5*i)*sin(k*PI))
      }
    }else if(d<4.43){
      const k=(d-3.65)/.78,z=bubblePose(p,3.65)
      for(let i=0;i<21;i++){
        const j=i*2.4,r=56+k*(42+6*(i%7))
        const X=z.x+sin(j)*r,Y=z.y-42+cos(j)*r+55*k*k
        if(i%3)soap(X,Y,(1-k)*(5+i%6))
        else spark(X,Y,11*(1-k),i+k)
      }
    }
  }
  function musicNotes({p,d}){
    const c=ctx(),k=ramp(d,.3,.68)*(1-ramp(d,3.68,4.1))
    c.save();c.globalAlpha*=k
    for(let i=0;i<6;i++){
      const phase=(d*.78+i*.166)%1,sign=i%2?-1:1
      const x=p.x+sign*(40+29*phase+sin(d*6+i)*9),y=p.y-29-95*phase
      if(i%3===2){spark(x,y,10*sin(phase*PI),d);continue}
      c.save();c.translate(x,y);c.rotate(.3*sin(6*d+i))
      c.globalAlpha*=sin(phase*PI)
      const color=['#ed4567','#119e9f','#f98e1c'][i%3]
      for(const [col,width] of [[cream,8],[color,4]]){
        line([2,4,2,-12,10,-8],col,width)
        oval(-2,4,width+1.4,width*.8,col)
      }
      c.restore()
    }
    c.restore()
    if(d>3.35&&d<4.28)label('!',p.x,p.y-122,40,red,'center',50,950,cream,5)
  }
  function paperFlight({p,d}){
    if(d>2.38){
      if(d<3.2||!p.penalty?.end)return
      const c=ctx(),x=p.x,y=p.y-58
      c.save();c.translate(x+32,y+3*sin(4*d))
      poly([0,-11,6,0,3,5,-2,6,-5,2,-5,-2],'#87ddf7','#348dc3',1.4)
      circle(-2,1,1.9,'#ddfaff');c.restore()
      return
    }
    const c=ctx(),{x,y,k}=flight(p,d),ahead=flight(p,d+.012)
    if(d<2){
      const trail=[]
      for(let i=0;i<24;i++){const a=flight(p,d-(23-i)*.036);trail.push(a.x,a.y)}
      c.save();c.setLineDash([8,10]);line(trail,'#168997',5);line(trail,'#fffce3',3);c.restore()
      c.save();shade(6,5,'#382e5488')
      airplane(x,y,(25+17*sin(k*PI))*ramp(d,0,.24),.38+atan2(ahead.y-y,ahead.x-x||.001))
      c.restore()
    }
    if(d>1.78){
      const u=ramp(d,1.78,2.38)
      for(let i=0;i<9;i++)spark(587+sin(i*TAU/9)*68*u,1085+cos(i*TAU/9)*68*u,12*sin(u*PI),i+u)
    }
  }
  function envelope(x,y,open,scale,turn){
    const c=ctx()
    c.save();c.translate(x,y);c.rotate(turn);c.scale(scale,scale)
    const accent='#b93554'
    box(-22,-15,44,31,3,'#ff93af',accent,2)
    if(open>0){
      poly([-22,-15,0,-15-17*open,22,-15],'#ffabbe',accent,2)
      box(-18,-12-17*open,36,24,2,cream,'#d88379',1.3)
      heart(0,-4-17*open,7,'#f23f63')
    }
    poly([-22,15,-22,-14,0,1,22,-14,22,15],'#ffe5e7',accent,1.5)
    poly([-22,15,0,-1,22,15],'#fff0eb',accent,1.5)
    if(open<.1)poly([-22,-15,0,2,22,-15],cream,accent,1.5)
    heart(0,2,7,'#e52c4d')
    c.restore()
  }
  function rose(size){
    const c=ctx();c.save();c.scale(size,size)
    line([0,16,1,-4],'#105c3b',3.4)
    for(let side of [-1,1]){
      c.save();c.scale(side,1);c.translate(0,side<0?11:8)
      c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(2,-9,13,-8);c.quadraticCurveTo(10,3,0,0)
      c.fillStyle=side<0?'#167358':'#329759';c.fill();line([1,0,8,-5],'#99d679',1);c.restore()
    }
    c.translate(0,-6)
    // Folded outer petals and a curled centre, distinct from the reward rosette.
    for(let i=0;i<6;i++){
      c.rotate(PI/3)
      oval(1,-6.2,8.6,6.7,i%2?'#e43648':'#bc173f','#ff9981',1.15)
    }
    circle(0,0,9.8,'#b81841')
    c.beginPath();c.moveTo(-8,-4);c.bezierCurveTo(2,-17,14,4,3,5)
    c.bezierCurveTo(-7,8,-8,-5,-1,-4);c.bezierCurveTo(3,-4,4,1,0,1)
    c.strokeStyle='#ff7971';c.lineWidth=2.6;c.stroke()
    c.restore()
  }
  function exchange({p,d,mate,other,fx}){
    const c=ctx(),sgn=p.seat%2?-1:1,k=ramp(d,.62,2.28)
    const scale=ramp(d,.08,.55)*(1-ramp(d,fx.duration-.37,fx.duration))
    const x=lerp(p.x+sgn*22,other.x-(mate?sgn*29:0),k)
    const y=p.y-15-8*sin(k*PI)+(mate?4:12)*k
    glimmer(x,y,42*scale,'#ffd6d7',.38)
    c.save();shade(2,2)
    c.translate(x,y);c.rotate(-sgn*(.33-.86*sin(PI*k))+.09*sin(6*d))
    rose(scale*1.12);bow(0,11,.28*scale,-.1)
    c.restore()
    if(!mate||d<1.58)return
    const reaction=ramp(d,1.58,2.4)*scale
    for(let side of [-1,1]){
      for(let i=0;i<2;i++){
        const f=((d-1.58)*.80+i*.5+side*.05+1)%1
        heart(other.x+side*(13+24*f)+.5*sin(i+d*6),other.y-66-46*f,13*sin(f*PI)*reaction,i?'#f56e8a':'#ed3155')
      }
    }
  }
  function award(g,{p,d}){
    if(d<1.8)return
    const host=teacherVisit(g,d),k=ramp(d,1.8,2.42),s=ramp(d,1.8,2.06)*(1-ramp(d,4.43,5))
    const x=lerp(host.x,p.x+10,k),y=lerp(host.y-41,p.y-21,k)-48*sin(k*PI)
    const size=(14+10*sin(k*PI))*s
    for(let j of [-1,1])poly([x,y,x+j*size*.86,y+size*1.57,x+j*size*.19,y+size*1.41],'#b72329','#ffb753',1)
    flower(x,y,size*1.13,d*.9,'#ffdf76');flower(x,y,size,d*.9,'#e43235')
    if(d>2.28)for(let i=0;i<10;i++){
      const a=i*TAU/10
      spark(p.x+48*sin(a),p.y-40+49*cos(a),s*(6+3*sin(i+d*7)),a+d)
    }
  }
  function snowball(x,y,r){
    if(r<.1)return
    circle(x,y,r,'#b6e1ff','#538cb3',min(r*.11,1.6))
    circle(x-.06*r,y-r*.18,r*.83,'#f7ffff')
    circle(x+.42*r,y+.38*r,.17*r,'#d6f2fd')
    circle(x-.43*r,y-.12*r,.095*r,'#beeaff')
  }
  function lob(a,b,t,arc,size,index){
    if(t<0||t>=1.53)return
    const pos=k=>({x:lerp(a.x,b.x,k),y:lerp(a.y,b.y,k)-4*k*(1-k)*arc})
    if(t<1){
      for(let i=3;i>=0;i--){
        const q=pos(max(0,t-.027*i))
        if(i===0)snowball(q.x,q.y,size*(1+.25*sin(PI*t)))
        else circle(q.x,q.y,size*(1-.24*i),'#ecffffba')
      }
    }else{
      const f=(t-1)/.53
      for(let i=0;i<9;i++){
        const v=TAU*i/9+index,l=(54+i%4*8)*f
        const X=b.x+sin(v)*l,Y=b.y+cos(v)*l+41*f*f
        if(i%3===0)snowCrystal(X,Y,11*(1-f),f*4)
        else circle(X,Y,7*(1-f),'#f2feff')
      }
    }
  }
  function snowfight(g,{p,d,target}){
    const c=ctx(),all=g.list().filter(q=>g.atSeat(q)),n=all.length
    const start=q=>({x:q.x+(q.seat%2?19:-19),y:q.y-24})
    const aim=q=>({x:q.x,y:q.y-50})
    const end={x:g.teacher.x,y:g.teacher.y-70}
    c.save()
    c.globalAlpha*=ramp(d,1,4)*(1-ramp(d,11.45,12))
    box(0,239,900,947,0,'#88d8ff21')
    for(let i=0;i<92;i++){
      const x=28+(i*379)%842+13*sin(i+d),y=247+(i*117.7+97*d)%925
      if(i%5)circle(x,y,1.2+i%4,'#f2fdffb8')
      else snowCrystal(x,y,6+i%6,i+d*.7,'#ffffffbf')
    }
    c.restore()
    if(d<2){const a=start(p);snowball(a.x,a.y,17*ramp(d,.07,1.75))}
    else if(d<4.4)lob(start(p),target?aim(target):aim(g.guide),(d-2)/1.42,145,16,0)
    if(d>3.48&&n){
      for(let i=0;i<min(64,n*4);i++){
        const j=(i*31+Math.floor(i/n)*3)%n
        const a=all[j],b=all[(j+1+i*13%(n-1||1))%n]
        const age=d-3.48-4.54*(i/min(64,n*4)),flight=.66+.09*(i%4)
        if(age<0||age>flight*1.53)continue
        lob(start(a),aim(b===a?g.guide:b),age/flight,80+(47*i)%120,9+i%4,i)
      }
      for(let i=0;i<n;i++){
        const hit=9.64+(i%9)*.054
        lob(start(all[i]),{x:end.x+sin(i*4)*33,y:end.y+cos(i*3)*31},(d-hit+.83)/.83,134,12,i)
      }
    }
    if(d>10.03){
      const k=ramp(d,10.03,10.65)
      for(let i=0;i<20;i++){
        const a=i*TAU/20,r=k*(i%2?152:104)
        snowball(end.x+cos(a)*r,end.y+sin(a)*r,(1-k)*29)
      }
      for(let i=0;i<9;i++){
        const a=i*TAU/9
        spark(end.x+cos(a)*92,end.y+sin(a)*80,(10+2*cos(i+d*6))*k,i)
      }
    }
  }
  // Keep local sparkles inside the footprint of the starring pupil or prop.
  function twinkle(x,y,size,age){
    if(age<=0||age>=1)return
    const k=sin(PI*age)
    for(let i=0;i<9;i++){
      const a=i*TAU/9+.46*age,r=size*(.63+.42*age)
      spark(x+r*cos(a),y+r*sin(a),(3+i%3)*k,a)
    }
  }
  function entrance({p,d,fx}){
    const left=fx.duration-d
    twinkle(p.x,p.y-39,34,d/.86)
    twinkle(p.x,p.y-39,34,left/.86)
  }
  function entourage(s){
    entrance(s)
    const {p,d}=s,hero=bossPose(p,d)
    if(d>6.65){
      if(d>12.6)for(let i=0;i<4;i++){
        const q=guardPose(hero,d,i)
        twinkle(q.x,q.y-11,8,(d-13.03-i*.048)/.74)
      }
      return
    }
    if(!hero.front)return
    twinkle(hero.x,hero.y-40,42,(d-.48)/.83)
    for(let i=0;i<6;i++){
      const side=i%2?-1:1
      const k=sin((d*3.6+i)*PI/3)
      if(k>0)spark(hero.x+side*(34+i*4),hero.y-78+(i%3)*14,4*k,i+d*.32)
    }
  }
  function hoopLights(s){
    entrance(s)
    const {p,d}=s
    twinkle(416,1113,38,(d-.48)/.74)
    // A brief trail follows the outside lane. It never paints a court or
    // lays a persistent route across the students' nameplates.
    if(d>LAP_START&&d<LAP_END+.22){
      const c=ctx();c.save()
      for(let i=1;i<=9;i++){
        const t=d-i*.025
        if(t<LAP_START||t>LAP_END)continue
        const q=lapPosition(t),k=1-i/10
        c.globalAlpha=k*ramp(d,LAP_START,LAP_START+.32)*(1-ramp(d,LAP_END-.16,LAP_END+.12))
        circle(q.x,q.y-5,1+3*k,i%2?'#fff7c4':'#ffb029','#92480d',.65)
      }
      c.restore()
    }
    if(d>RELEASE&&d<SWISH+.22){
      for(let j=1;j<9;j++){
        const t=d-j*.028
        if(t<RELEASE||t>SWISH)continue
        const v=basketball(p,t).ball
        circle(v.x,v.screen,4-.4*j,'#ffec8ebd')
      }
    }
    twinkle(HOOP.x,HOOP.y-HOOP.h*CS,38,(d-SWISH)/.89)
    if(d>SWISH&&d<11.67){
      for(let i=0;i<19;i++){
        const k=(d-SWISH-(i%7)*.06)/1.22
        if(k<=0||k>=1)continue
        const c=ctx()
        c.save()
        c.globalAlpha*=sin(PI*k)
        c.translate(451+(i%2?1:-1)*(21+(i*29)%37+16*k),1143-(70+i%5*9)*4*k*(1-k))
        c.rotate(i+k*9)
        box(-2,-4,4,8,1,[yellow,'#8fffe1','#ffa49c',cream][i%4])
        c.restore()
      }
    }
  }
  const special=ceremonyPainter({...brush,spark,twinkle})
  function drawProps(g,s){
    const c=ctx();c.save()
    switch(s.kind){
      case 'douyin':musicNotes(s);break
      case 'beer':bubbles(s);break
      case 'rose':exchange(s);break
      case 'love':loveLetter({ctx,heart,box,label,line,glimmer,envelope,spark},s);break
      case 'flowers':award(g,s);break
      case 'candy':paperFlight(s);break
      case 'duck':hoopLights(s);break
      case 'bouquet':snowfight(g,s);break
      case 'glasses':entourage(s);break
      case 'principal':special.principal(g,s);break
      case 'swan':special.swan(g,s);break
    }
    c.restore()
  }
  // Crop the live view before name tags and notices are painted, keeping
  // expressions and hand-offs legible even on a phone with 56 occupied seats.
  function closeUp(hud,s){
    const w=s.w,h=w*.666,x=clamp(s.x-w*.5,0,900-w),y=clamp(s.y-h*.5,0,1181-h)
    const canvas=hud.lens??=document.createElement('canvas')
    if(canvas.width!==336){canvas.width=336;canvas.height=224}
    const l=canvas.getContext('2d')
    l.clearRect(0,0,336,224)
    for(const layer of hud.layers){
      const r=layer.width/900
      l.drawImage(layer,x*r,y*r,w*r,h*r,0,0,336,224)
    }
    if(s.kind==='principal'){
      const hero=principalPose(s.p,s.d)
      if(hero.tracking>0)principalShot(l,hud.model,s.d,hero)
    }
    if(s.kind==='glasses'){
      const hero=bossPose(s.p,s.d)
      if(hero.tracking>0)escortShot(l,hud.model,s.d,hero)
    }
    if(s.kind==='duck'){
      const frame=basketball(s.p,s.d)
      if(frame.tracking>0)trackingShot(l,hud.model,s.d,frame)
    }
  }
  function principalShot(l,model,d,q){
    l.save();l.globalAlpha=q.tracking
    const gradient=l.createLinearGradient(0,0,0,224)
    gradient.addColorStop(0,'#092842');gradient.addColorStop(.7,'#236566');gradient.addColorStop(1,'#1b2f49')
    l.fillStyle=gradient;l.fillRect(0,0,336,224)
    l.fillStyle='#ae2037'
    l.beginPath();l.moveTo(102,130);l.lineTo(234,130);l.lineTo(331,224);l.lineTo(5,224);l.fill()
    for(const side of [-1,1]){
      l.save();l.translate(168,0);l.scale(side,1)
      for(let i=0;i<6;i++){
        const k=((d*1.25+i/6)%1)**2
        l.fillStyle='#ffe493'
        l.beginPath();l.arc(66+k*97,130+94*k,1.8+4*k,0,TAU);l.fill()
        l.fillRect(89+14*i,0,1,35+19*cos(i))
        l.beginPath();l.arc(89+14*i,35+19*cos(i),3+i%3,0,TAU);l.fill()
      }
      l.restore()
    }
    l.fillStyle='#340e257d';l.beginPath();l.ellipse(168,181,36,8,0,0,TAU);l.fill()
    l.drawImage(model,0,model.height*.85,model.width*.4,model.height*.15,0,0,336,224)
    l.restore()
  }
  function escortShot(l,model,d,q){
    l.save()
    l.globalAlpha=q.tracking
    const wall=l.createLinearGradient(0,0,0,224)
    wall.addColorStop(0,'#18213d');wall.addColorStop(.55,'#484269');wall.addColorStop(1,'#67142d')
    l.fillStyle=wall;l.fillRect(0,0,336,224)
    l.fillStyle='#991e36';l.fillRect(0,105,336,119)
    // Festive gold trim and moving runway lights in the tracking view.
    for(const side of [-1,1]){
      l.save();l.translate(168,0);l.scale(side,1)
      for(let i=0;i<7;i++){
        const t=((d*.9+i/7)%1)**2
        l.fillStyle='#ffce71'
        l.beginPath();l.arc(70+t*115,105+121*t,1+4*t,0,TAU);l.fill()
      }
      for(let j=0;j<8;j++){
        const a=1.5+j*1.9,off=19+21*j
        l.fillStyle='#ffdb89';l.globalAlpha=q.tracking*(.62+.32*sin(d*4+j))
        l.fillRect(off,0,1,34+16*cos(a));l.beginPath();l.arc(off,34+16*cos(a),2+j%3,0,TAU);l.fill()
      }
      l.restore()
    }
    const focus=escortView(q)
    for(const unit of [q,...Array.from({length:4},(_,i)=>guardPose(q,d,i))]){
      const feet=insetFloor(focus,unit.x,unit.y)
      l.fillStyle='#370f2785';l.beginPath();l.ellipse(feet.x,feet.y,unit===q?30:16,6,0,0,TAU);l.fill()
    }
    l.drawImage(model,0,model.height*.85,model.width*.4,model.height*.15,0,0,336,224)
    l.restore()
  }
  function trackingShot(l,model,d,{player:q,ball,tracking}){
    l.save()
    l.globalAlpha=tracking
    const wall=l.createLinearGradient(0,0,0,176)
    wall.addColorStop(0,'#155463');wall.addColorStop(1,'#217970')
    l.fillStyle=wall;l.fillRect(0,0,336,224)
    // The inset is a sports close-up. The stage itself stays untouched.
    l.fillStyle='#f3b357';l.fillRect(0,147,336,12)
    l.fillStyle='#975830';l.fillRect(0,156,336,6)
    for(let j=0;j<18;j++){
      const x=397-((d*193+j*131)%450),y=18+(j*59)%120
      l.fillStyle=j%4?'#a4eddb42':'#ffdf90ad'
      l.fillRect(x,y,j%4?26:45,3)
    }
    l.fillStyle='#fac784';l.fillRect(0,162,336,62)
    for(let j=0;j<5;j++){
      const h=(j+d*4)%5
      l.fillStyle='#c58749';l.fillRect(0,162+62*(h/5)**1.5,336,1.3)
    }
    const feet=insetFloor(q,q.x,q.y),under=insetFloor(q,ball.x,ball.y)
    l.fillStyle='#713c2e48';l.beginPath();l.ellipse(feet.x,feet.y,49-3*Math.abs(q.step),9,0,0,2*PI);l.fill()
    l.fillStyle=q.beat<.3?'#6332225c':'#63322232'
    l.beginPath();l.ellipse(under.x,under.y,18+3*q.beat,6,0,0,2*PI);l.fill()
    l.drawImage(model,0,model.height*.85,model.width*.4,model.height*.15,0,0,336,224)
    l.restore()
  }
  function card(hud,s){
    // The lens has its own column in the chat area. It never intersects
    // the fixed gift chart or the optional lower-right camera feed.
    const c=ctx()
    c.save()
    box(12,1411,262,176,15,'#193b41',yellow,3)
    c.clip()
    c.drawImage(hud.lens,12,1411,262,176)
    for(const side of [-1,1]){
      const x=143+side*120
      line([x,1433,x,1422,x-side*11,1422],cream,2.7)
      line([x,1565,x,1576,x-side*11,1576],cream,2.7)
    }
    c.restore()
  }
  // This footer is painted only on the saved image. Live viewers keep the
  // classroom, close-up and message controls throughout the exposure.
  function album(g,s,hud){
    const c=ctx(),p=s.p
    c.save()
    box(0,1196,900,404,0,tint('#15284c','#0b544c',1196,404))
    for(let i=0;i<71;i++){
      const x=13+(i*329)%872,y=1211+(i*89)%374
      if(Math.abs(x-450)<310)continue
      if(i%3)circle(x,y,1.6+i%3,'#fff3ce')
      else spark(x,y,5+i%6,i)
    }
    for(const side of [-1,1]){
      const x=450+side*357
      star(x,1300,24,'#f9c150',cream,5,.57,2,side*.24)
      line([x,1196,x,1279],yellow,2)
      holly(x,1500,1.26,side*.36)
    }
    label('校长纪念照',450,1268,51,cream,'center',525,950)
    label('熊熊小学  ·  '+g.title+'     /     '+g.count+' 位同学',450,1331,26,yellow,'center',551)
    for(let side of [-1,1]){
      c.save();c.translate(450,0);c.scale(side,1)
      poly([161,1394,257,1394,236,1421,257,1448,161,1448],'#921734','#f8b760',2)
      c.restore()
    }
    box(250,1374,400,66,15,tint('#de3c3d','#a71e37',1374,66),'#ffca6c',3)
    if(!hud.anonymous)avatar(p,291,1407,23)
    label(hud.anonymous?'今日校长':short(p.name,8)+' 校长',hud.anonymous?450:471,1408,32,cream,'center',285,900)
    label('熊熊小学圣诞联欢会 · 校长留影',450,1503,30,cream,'center',551,860)
    snowCrystal(450,1553,14,.16,yellow)
    for(const side of [-1,1])line([450+side*32,1553,450+side*153,1553],yellow,1.6)
    box(9,9,882,1582,19,null,'#ffda8a',4)
    c.restore()
  }
  return {album,drawProps,closeUp,card}
}
