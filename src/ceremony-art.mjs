import {AISLES,ROWS,ROW_PITCH} from './seat-metrics.mjs'
import {clamp,ease} from './rules.mjs'
import {prankPose,principalPose,CAUGHT,STAND,RELEASE,SHUTTER} from './ceremony.mjs'
const {cos,sin,PI}=Math,TAU=2*PI
const ramp=(d,a,b)=>ease(clamp((d-a)/(b-a),0,1))
const pulse=(d,a,b,c,e)=>ramp(d,a,b)*(1-ramp(d,c,e))
const blend=(x,y,t)=>x+(y-x)*t
const gold='#ffd571',ivory='#fff9dd',red='#bd1e34',navy='#15294c'
export function ceremonyPainter({ctx,line,poly,box,label,star,circle,oval,glimmer,tint,spark,twinkle}){
  function feather(x,y,rot,k){
    const c=ctx();c.save();c.translate(x,y);c.rotate(rot);c.scale(k,k)
    // Feather quill pivots about the paw, then sticks to the culprit's cap.
    line([0,0,0,-18],'#81452d',3.8);line([0,0,0,-18],gold,1.8)
    c.beginPath();c.moveTo(0,-10)
    c.bezierCurveTo(-15,-20,-10,-37,-3,-53)
    c.bezierCurveTo(12,-41,14,-19,0,-10)
    c.fillStyle=ivory;c.fill();c.strokeStyle='#526f90';c.lineWidth=1.5;c.stroke()
    for(let j=0;j<5;j++){
      const y=-15-5*j
      line([-6,y-6,-.2,y,7,y-9],'#95cbea',1.27)
    }
    line([0,-10,0,-31,-2,-48],'#537798',1.38)
    c.restore()
  }
  function swan(g,{p,d}){
    const t=g.teacher,q=prankPose(p,t,d)
    twinkle(p.x,p.y-39,31,d/.93)
    twinkle(p.x,p.y-39,31,(15-d)/.89)
    if(!q.front)return
    const fly=ramp(d,5.32,6.47),drop=ramp(d,8.13,8.74)
    const x=blend(q.x-21,q.x+10,fly)+24*drop
    const y=blend(q.y-21-q.h*.78,q.y-63,fly)-51*sin(PI*fly)+59*drop
    feather(x,y,-.51-.46*q.reach+.245*q.rub*sin(25*d)+fly*7.64+drop*3,
      pulse(d,.81,1.53,8.49,8.86))
    if(d>3.41&&d<5.3){
      for(let j=0;j<3;j++){
        const u=(d*1.68+j/3)%1
        spark(t.x+29+18*u,t.y-43-19*j,4*sin(PI*u),u)
      }
    }
    if(d>5.24&&d<6.36){
      const u=ramp(d,5.24,6.34)
      for(let j=0;j<7;j++)circle(t.x+43+u*(16+j*8),t.y-51+28*u*sin(j*4),3.4*sin(PI*u),'#b7e8ff','#477492',1)
      label('阿嚏！',t.x-12,t.y-108-12*u,25,red,'center',82,980,ivory,4)
    }
    if(d>6.46&&d<8.77){
      label(d<CAUGHT?'？':'！',t.x+31,t.y-108,34,red,'center',46,980,ivory,4)
      if(d>=CAUGHT)twinkle(q.x,q.y-51,39,(d-CAUGHT)/.76)
    }
    if(d>=STAND&&d<RELEASE){
      const n=Math.ceil(RELEASE-d)
      box(q.x-33,q.y-109,66,21,9,red,gold,1.4)
      label('罚站 '+n,q.x,q.y-98,14,ivory,'center',61)
      for(let i=0;i<2;i++){
        const u=(d*1.72+i/2)%1
        circle(q.x+32+5*u,q.y-46+29*u,3.2*sin(PI*u),'#88deff','#2b78ad',.8)
      }
    }
  }
  function bursts(c,x,y,t,color,k){
    if(t<=0||t>=1)return
    const open=1-(1-t)**3
    c.save();c.globalAlpha*=Math.pow(1-t,.5)
    for(let j=0;j<18;j++){
      const r=k*(j%2?.66:1),a=TAU*j/18+.32,dx=r*cos(a),dy=r*sin(a)
      const px=x+dx*open,py=y+dy*open+t*t*16
      line([px-dx*(1-t)*.37,py-dy*(1-t)*.37,px,py],j%2?ivory:color,1.8)
      circle(px,py,1.8,j%2?color:gold)
    }
    star(x,y,8*(1-t),ivory,null,4)
    c.restore()
  }
  function principal(g,{p,d}){
    const c=ctx(),q=principalPose(p,d)
    const k=pulse(d,.19,1,18.78,19.74)
    twinkle(p.x,p.y-42,32,d/.87)
    twinkle(p.x,p.y-42,32,(20-d)/.89)
    c.save();c.globalAlpha=k
    // A theatre border at the very sides of the room. All tags and faces
    // remain accessible while the honour guard lights ripple up the aisles.
    for(const side of [-1,1]){
      c.save();c.translate(side<0?0:900,0);c.scale(-side,1)
      poly([0,242,30,242,22,445,11,620,22,876,26,1104,0,1181],'#73152e')
      poly([0,242,17,242,8,558,16,1014,0,1181],red)
      line([28,245,20,453,10,621,22,888,25,1102],gold,2.4)
      for(let n=0;n<25;n++){
        const y=265+n*36,x=9+7*Math.abs((y-621)/560)
        circle(x,y,3.9,n%2?'#fff8ba':'#ffb33d')
        if(sin(6*d+n)>.33)glimmer(x,y,13,gold,.95)
      }
      for(let n=0;n<4;n++){
        const dt=d-[.52,4.01,13.21,16.16][n]-(side<0?.18:0)
        bursts(c,75,173,dt/1.2,n%2?'#ff8679':'#60ffe6',53)
      }
      c.restore()
    }
    for(let x of AISLES.slice(1,-1)){
      for(let i=0;i<15;i++){
        const y=286+i*52.4,luminance=.5+.5*sin(i*.9+d*6.25)
        if(x===AISLES[1]&&Math.abs(q.y-y-22)<42)continue
        glimmer(x,y,11+6*luminance,gold,.41+.45*luminance)
        star(x,y,3+5*luminance,ivory,'#dc8e24',4,.37,1,d*.45)
      }
    }
    // A runway lights up progressively along the first inner aisle.
    for(const side of [-1,1]){
      const edge=AISLES[1]+side*24
      const start=1027-763*ramp(d,1.1,4.27)
      line([edge,1027,edge,start],'#f9b936',2.1)
      for(let j=0;j<36;j++){
        const y=1018-j*21
        if(y<start)continue
        const sweep=sin(5*d+.41*j)
        circle(edge,y,2.2+.76*sweep,ivory)
        if(sweep>.33)glimmer(edge,y,8,gold,.87)
      }
    }
    // Two banks of pennants, raised as the principal passes each row.
    for(let j=0;j<ROWS;j++){
      for(let side of [-1,1]){
        const x=AISLES[side<0?1:2]+side*13,y=337+j*ROW_PITCH
        const lift=ramp(d,1+.18*j,1.48+.18*j)
        if(!lift)continue
        c.save();c.translate(x,y);c.scale(side*lift,lift)
        c.rotate(.1*sin(d*4+j))
        line([10,22,10,-16],navy,3.3);circle(10,-18,3.55,gold)
        poly([9,-15,-16,-15,-9,-4,-16,7,9,7],j%2?navy:red,gold,1.45)
        star(0,-4,6,gold);c.restore()
      }
    }
    if(q.front&&d<19){
      const rampUp=pulse(d,.6,1.3,18.48,19)
      const x=q.x
      for(const side of [-1,1]){
        const topX=450+side*(247+23*sin(d*2.03))
        const cone=c.createLinearGradient(topX,235,x,q.y)
        cone.addColorStop(0,'#fffede67');cone.addColorStop(.39,'#ffdc640a')
        cone.addColorStop(1,'#fff6bd16')
        c.save();c.globalAlpha*=rampUp
        poly([topX-6,238,topX+6,238,x+53,q.y-28,x-53,q.y-28],cone)
        glimmer(topX,239,25,ivory,.68)
        c.restore()
      }
    }
    if(d<7.7&&q.balloon.visible){
      const {x,y,h}=q.balloon
      for(let i=0;i<8;i++){
        const a=i*PI/4+d*.4
        spark(x+56*sin(a),y-107+45*cos(a)-.76*h,2.8+2.4*sin(i+d*7),a)
      }
    }
    if(d>7.78&&d<13.63){
      for(const side of [-1,1]){
        const k=pulse(d,7.8,8.36,12.98,13.55)
        glimmer(q.x+side*20,q.y-21,13,ivory,.65*k)
        spark(q.x+side*20,q.y-21,5.7*k,.2*sin(d))
      }
    }
    // Twin golden fountain jets are confined to the front aisle.
    for(let i=0;i<3;i++){
      const dt=d-[4.42,13.55,16.24][i]
      if(dt<0||dt>2.12)continue
      for(let s of [-1,1])for(let j=0;j<30;j++){
        const u=(dt-.027*j)/1.19
        if(u<0||u>1)continue
        const x=450+s*(68+u*(13+j*13%41)),y=1164-(69+j*9%65)*4*u*(1-u)
        spark(x,y,(2.6+j%3)*sin(u*PI),j+u)
      }
    }
    if(d>=13.75&&d<19.3){
      c.save()
      c.globalAlpha*=pulse(d,13.75,14.39,18.55,19.26)
      box(386,1153,128,24,8,tint('#ba2032','#801631',1158,26),gold,1.7)
      for(const side of [-1,1])star(450+side*48,1165,6,gold)
      label('校 长',450,1165,16,ivory,'center',77)
      for(const side of [-1,1])for(let j=0;j<4;j++){
        const x=450+side*(48+9*sin(j*1.5+d)),y=1069+j*20
        spark(x,y,3+2*cos(4*d+j),d)
      }
      c.restore()
    }
    if(d>=SHUTTER&&d<SHUTTER+.54)twinkle(450,1109,56,(d-SHUTTER)/.54)
    c.restore()
  }
  return {swan,principal}
}
