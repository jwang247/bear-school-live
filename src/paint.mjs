import {paintPartyTitle,DEFAULT_TITLE_STYLE} from './title-styles.mjs'
import {beijingTime} from './board-clock.mjs'
import {SHUTTER} from './ceremony.mjs'
import {giftScene,giftPainter} from './gift-art.mjs'
import {interactionBoard,paintChatHints,BOARD_TOP} from './interaction-board.mjs'
import { shortTime, clamp, ease } from './rules.mjs'
import {drawID} from './nameplate.mjs'
import { SEATS,COLS,PAIR_GAP,AISLES } from './engine.mjs'

const {PI,sin,cos,min,max,abs}=Math,TAU=2*PI
const teal='#125453',dark='#183e47',gold='#ffcc55',red='#ea5942',white='#fff9df',paper='#fff5d6',ink='#533831'
let c
const path=()=>c.beginPath()
const save=()=>c.save(),restore=()=>c.restore()
function tint(a,b,y=0,h=140){let g=c.createLinearGradient(0,y,0,y+h);g.addColorStop(0,a);g.addColorStop(1,b);return g}
function shade(blur=8,y=4,col='#49311944'){c.shadowBlur=blur;c.shadowOffsetY=y;c.shadowColor=col}
function shadowOff(){c.shadowBlur=0;c.shadowOffsetY=0;c.shadowColor='transparent'}
function box(x,y,w,h,r,f,s,sw=1){
  path();c.roundRect(x,y,w,h,r)
  if(f){c.fillStyle=f;c.fill()}if(s){c.strokeStyle=s;c.lineWidth=sw;c.stroke()}
}
function circle(x,y,r,f,s,w=1){oval(x,y,r,r,f,s,w)}
function oval(x,y,rx,ry,f,s,w=1){
  path();c.ellipse(x,y,abs(rx),abs(ry),0,0,TAU);if(f){c.fillStyle=f;c.fill()}
  if(s){c.lineWidth=w;c.strokeStyle=s;c.stroke()}
}
function poly(a,f,s,w=1,close=true){
  path();c.moveTo(a[0],a[1]);for(let i=2;i<a.length;i+=2)c.lineTo(a[i],a[i+1]);if(close)c.closePath()
  if(f){c.fillStyle=f;c.fill()}if(s){c.lineWidth=w;c.strokeStyle=s;c.stroke()}
}
function line(a,s,w=1){poly(a,null,s,w,false)}
function font(sz,weight=800){c.font=weight+' '+sz+'px "PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans CJK SC",system-ui,sans-serif'}
function label(txt,x,y,size,col=ink,align='center',mw=900,weight=800,outline=null,sw=4){
  font(size,weight);c.textBaseline='middle';c.textAlign=align
  if(outline){c.strokeStyle=outline;c.lineWidth=sw;c.strokeText(String(txt),x,y,mw)}
  c.fillStyle=col;c.fillText(String(txt),x,y,mw)
}
function star(x,y,r,f=gold,s=null,n=5,k=.53,w=2,rot=0){
  let a=[];for(let i=0;i<2*n;i++){let t=i*PI/n+rot,R=(i%2?k:1)*r;a.push(x+sin(t)*R,y-cos(t)*R)}
  poly(a,f,s,w)
}
function heart(x,y,r,f='#ff6775'){
  save();c.translate(x,y);c.scale(r/12,r/12);path();c.moveTo(0,10);c.bezierCurveTo(-21,-3,-8,-16,0,-7);c.bezierCurveTo(8,-16,21,-3,0,10);c.fillStyle=f;c.fill();restore()
}
function flower(x,y,r,rot=0,petals='#ef695e',middle='#ffda62'){
  save();c.translate(x,y);c.rotate(rot);c.scale(r/15,r/15)
  for(let i=0;i<5;i++)circle(sin(i*TAU/5)*8,cos(i*TAU/5)*8,7.2,petals)
  circle(0,0,6.5,middle);circle(-2,-2,1.65,'#fff7ca');restore()
}
function book(x,y,r,rot=0,col=teal){
  save();c.translate(x,y);c.rotate(rot);c.scale(r/22,r/22)
  for(let s of [-1,1]){
    save();c.scale(s,1)
    poly([0,-12,11,-16,24,-14,24,15,10,13,0,17],col,col,3)
    poly([0,-11,10,-15,21,-14,21,11,10,10,0,14],white,'#d7b782',1.3)
    for(let i=-1;i<=1;i++)line([5,i*5+1,11,i*5-1,17,i*5],'#92a2a0',1.25)
    restore()
  }
  line([0,-11,0,14],'#cba57d',1.9);poly([2,-11,6,-12,6,3,4,1,2,4],red);restore()
}
function leaf(x,y,r,rot=0,color='#7dba74'){
  save();c.translate(x,y);c.rotate(rot);c.scale(r/14,r/14)
  path();c.moveTo(0,12);c.bezierCurveTo(19,6,11,-8,0,-16);c.bezierCurveTo(-10,-6,-16,8,0,12);c.fillStyle=color;c.fill()
  line([0,17,0,-9],'#468665',1.7);line([0,3,6,-2],'#468665',1.4);restore()
}
function airplane(x,y,r,rot=-.25){
  save();c.translate(x,y);c.rotate(rot);c.scale(r/24,r/24)
  poly([-23,-6,22,-12,-17,4],white,'#74b0b5',1.3)
  poly([-17,4,-11,15,22,-12],'#318ba0')
  poly([-11,15,-10,6,22,-12],'#a5e0e0')
  poly([-11,5,22,-12,6,14],white,'#74b0b5',1.3)
  line([10,6,15,-3],red,3)
  restore()
}
function cloud(x,y,s,f='#fffdeb'){
  save();c.translate(x,y);c.scale(s,s)
  oval(0,5,93,22,f)
  circle(-52,-8,27,f);circle(-15,-23,42,f);circle(24,-15,30,f);circle(51,0,22,f)
  restore()
}
// Tiny stage decorations are drawn at logical size on both the broadcast
// canvas and the saved class postcard. No external fonts or image requests.
function snowCrystal(x,y,r,spin=0,col='#fffcec'){
  save();c.translate(x,y);c.rotate(spin);c.scale(r/12,r/12)
  path()
  for(let i=0;i<6;i++){
    c.rotate(PI/3);c.moveTo(0,0);c.lineTo(0,-11.8);c.moveTo(-3.6,-9.6);c.lineTo(0,-6);c.lineTo(3.6,-9.6)
  }
  c.lineWidth=2.1;c.strokeStyle=col;c.stroke();restore()
}
function holly(x,y,k=1,rot=0){
  save();c.translate(x,y);c.scale(k,k);c.rotate(rot)
  for(let j of [-1,1]){
    save();c.scale(j,1)
    poly([1,1,5,-12,10,-10,18,-18,19,-14,30,-13,24,-5,27,-.5,13,0,14,4],j<0?'#0c674b':'#25805c','#ffdf8e',1.4)
    line([4,1,19,-8],'#abc580',1.35);restore()
  }
  for(let [a,b] of [[-6,-2],[6,-2],[0,5]]){
    circle(a,b,5.8,'#dd3032','#90222b',1.3);circle(a-1.8,b-1.5,1.6,'#ffe0a0')
  }
  restore()
}
function bow(x,y,k,rot=0){
  save();c.translate(x,y);c.rotate(rot);c.scale(k,k)
  for(let side of [-1,1]){
    save();c.scale(side,1)
    poly([0,3,10,1,22,23,13,20,8,27],'#a71d2b','#ffc96f',1.4)
    path();c.moveTo(0,0);c.bezierCurveTo(35,-39,36,29,0,5);c.closePath()
    c.fillStyle='#d93035';c.fill();c.strokeStyle='#ffc967';c.lineWidth=1.8;c.stroke()
    oval(15,3,7,3,'#9e1d30');line([7,-4,15,-8,20,-8],'#fd7760',2)
    restore()
  }
  box(-6,-5,12,13,4,'#ee3d35','#ffc05f',1.3);restore()
}
function glimmer(x,y,r,color,amount=.31){
  save();c.globalAlpha*=amount
  let g=c.createRadialGradient(x,y,.5,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'#ffc36800')
  circle(x,y,r,g);restore()
}
function pine(x,y,k,co='#176568',snow='#f1f8f6'){
  save();c.translate(x,y);c.scale(k,k)
  box(-3,-14,6,20,1,'#505477')
  for(let j=0;j<3;j++){
    let w=26-j*4,b=-j*18
    poly([-w,b,0,b-40,w,b,10,b-1,6,b+3,-4,b,-10,b+3],co)
    poly([-w+2,b-3,0,b-41,w-2,b-3,w*.57,b-8,6,b-7,1,b-12,-7,b-6,-10,b-10],snow)
  }
  restore()
}
function snowWindow(s,t){
  box(-12,-18,146,231,6,'#774735');box(-7,-22,135,227,6,'#ffdea3')
  save();path();c.rect(0,0,119,197);c.clip()
  box(0,0,120,198,0,tint('#092643','#477ea3',0,173))
  for(let j=0;j<7;j++)star(11+(j*53+13*s+117)%113,18+j*31%98,2.9+1.5*sin(t+j),white,null,4,.3)
  oval(70,184,100,43,'#93bed0')
  for(let i=0;i<4;i++)pine(15+i*36,157+i%2*8,.76+.23*cos(i),'#235369','#a2c4d6')
  const x=s===1?48:91
  box(x-23,143,46,33,1,'#834541')
  poly([x-29,143,x,120,x+29,143],'#b53941')
  line([x-30,143,x,118,x+30,143],'#f3fcff',6)
  for(let i of [-1,1]){
    box(x+11*i-4,150,8,12,1,'#ffdb83')
    glimmer(x+11*i,155,19,'#ffda8b',.65)
  }
  oval(54,190,112,23,'#def3fd')
  pine(s===1?92:40,186,1.07,'#0e5754','#d4f2fc')
  for(let j=0;j<41;j++){
    let y=3+(t*(12+(j*27)%23)+j*71)%202
    let x=(j*41+21+s*7+10*sin(t*.67+j))%138
    circle(x,y,1+j%4*.6,j%2?'#fffffb':'#e4faffc9')
  }
  box(62,0,6,194,1,'#ffdda4');box(0,86,120,7,1,'#ffdda4')
  poly([4,112,89,0,117,0,7,160],'#fdfffb1d');restore()
  box(-6,197,143,13,3,'#a66142');box(-7,193,146,8,3,'#ffdea2')
  const d=sin(t*.9+s)*1.7
  path();c.moveTo(-7,0);c.lineTo(47,0);c.quadraticCurveTo(42,62,14,116);c.lineTo(34+d,179);c.quadraticCurveTo(18,191,-7,185);c.closePath()
  c.fillStyle=tint('#91142c','#cf3435',0,188);c.fill()
  line([26,0,12,107,16+d,183],'#a12130',8)
  line([36,0,21,81,10,116,25+d,180],'#ef6445',3)
  line([-5,175,13,178,31+d,175],'#ffce74',4)
  box(-5,111,25,11,3,'#edac42');box(-5,111,24,3,1,'#ffed9c')
}
function wall(g,t,scene){
  box(0,0,900,285,0,tint('#c17849','#ffdea3',0,213))
  box(0,216,900,36,2,'#ad5534')
  for(let i=0;i<18;i++)box(i*52,220,48,33,1,'#bd6b43')
  box(0,215,900,6,1,'#8b452d');box(0,215,900,2,1,'#ffe390')
  for(let s of [-1,1]){
    save();c.translate(s===1?900:0,0);c.scale(-s,1)
    snowWindow(s,t)
    if(s===1||!g.focus||scene?.kind==='principal'){
      for(const [x,h,w] of [[79,28,33],[50,19,26],[103,16,22]]){
        let col=x===79?'#bc2036':x===50?'#1e7d5c':'#e28534',tape=x===50?'#fff4ce':'#ffcf69'
        box(x-w/2,193-h,w,h,2,col,'#78412b',1)
        box(x-w/2-1,193-h,w+2,6,1,col,'#ffd896',1)
        box(x-3,193-h,6,h,1,tape);bow(x,191-h,.39,.12)
      }
    }
    restore()
  }
  if(g.active&&g.focus&&scene?.kind!=='principal'){
    shade(6,3);circle(72,167,60,'#ffc563','#fff5d0',4);shadowOff()
    circle(72,167,52,tint('#ffe3a6','#fffbe3',116,105),'#c47940',2)
    for(let j=0;j<8;j++)circle(72+56*sin(j*PI/4),167+56*cos(j*PI/4),2,white)
  }
}
function festoon(t,lit,notice){
  for(const sign of [-1,1]){
    save();c.translate(450,0);c.scale(sign,1)
    // Branches, a velvet knot, hanging baubles and little fairy bulbs.
    line([108,0,163,14,217,21,259,17,309,3],'#0c4137',10)
    for(let j=0;j<21;j++){
      const x=111+j*9.8,y=3+17*sin(PI*j/20)
      for(let k of [-1,1]){
        save();c.translate(x,y);c.rotate(k*.46+.3*cos(j*.36))
        oval(0,0,13,5.8,['#14543f','#288455','#176549'][j%3])
        line([-8,0,7,0],'#96bd64',.86);restore()
      }
    }
    const ornaments=sign<0&&!notice
    if(ornaments)for(const [x,y,r,fill] of [[181,48,10,'#d43132'],[220,73,14,'#edaa39'],[258,54,12,'#bd2432']]){
      line([x,20,x,y-r],'#ecc769',1.7)
      box(x-4,y-r-5,8,7,1,'#efbd64')
      circle(x,y,r,fill,'#ffe4a0',1.5)
      for(let z=-1;z<=1;z++)line([x-r*.85,y+z*3,x-r*.41,y-2+z*3,x+.25*r,y+z*3,x+.84*r,y-1+z*3],'#fff6c7',1.05)
      circle(x-3,y-r*.52,r*.2,'#ffefb1')
    }
    for(let j=0;j<10;j++){
      let x=121+j*19,y=10+18*sin(j*PI/9),glow=.55+.37*cos(t*2.1+sign*j*1.4)
      glimmer(x,y,lit?29:15,'#fff7b1',lit?.92:glow*.75)
      circle(x,y,lit?5.3:3.3+.5*glow,j%3===1?'#ff8070':'#ffe48a')
      circle(x-.55,y-.45,1.75,'#fffce0')
    }
    bow(278,16,1.04,.33)
    if(!ornaments){restore();continue}
    snowCrystal(268,96,13,t*.12,'#cde4db')
    star(171,92,7+sin(t*2)*1.4,'#ffe7a2',null,4,.3)
    star(245,77,4,'#ffecbe',null,4,.3)
    restore()
  }
}
function clockOnBoard(time){
  save();c.translate(674,62)
  // Brass hanging loop, two bear ears, enamel frame and an ivory dial.
  line([-18,-33,0,-53,18,-33],'#ffdb8c',2.6)
  circle(0,-53,3.6,'#fff0ad','#92532e',1.2)
  for(const sign of [-1,1]){
    circle(sign*32,-28,12.5,'#b12735','#ffe19b',2.2)
    circle(sign*32,-28,7.2,'#f59570','#862934',1.2)
  }
  shade(5,3,'#041c2080')
  circle(0,0,41,'#a52331','#ffdf8e',2.6);shadowOff()
  circle(0,0,36,tint('#ffe6b1','#fffbed',-36,55),'#c77939',2)
  for(let i=0;i<60;i++){
    const a=i*TAU/60,major=i%5===0,r=major?28:32
    line([r*sin(a),-r*cos(a),34*sin(a),-34*cos(a)],major?'#613d32':'#b88b58',major?2.5:1)
  }
  for(const n of [3,6,9,12]){
    const a=n*TAU/12
    label(n,21*sin(a),-21*cos(a),12,'#633527','center',18,900)
  }
  function hand(turn,r,width,color,tail){
    const a=TAU*turn
    line([-tail*sin(a),tail*cos(a),r*sin(a),-r*cos(a)],color,width)
  }
  hand(time.hour,16,4.8,'#163e38',2)
  hand(time.minute,26,3.2,'#163e38',3)
  hand(time.second,30,1.8,'#d12532',8)
  circle(0,0,3.8,'#d43736','#ffe7aa',1.4)
  restore()
  box(613,102,122,40,10,'#073b34','#e2b767',1.6)
  label('北京时间',674,111,15,'#ffe29e','center',104,820)
  label(time.text,674,130,21,'#fff9dc','center',112,900)
}

function liveNotice(){
  save()
  for(const x of [188,274])line([x,24,x,53],'#eabb6b',2.4)
  shade(5,3,'#031e2480')
  box(165,44,132,91,12,'#093f36','#ebc278',2);shadowOff()
  box(169,48,124,29,8,tint('#d44335','#ab2034',48,29))
  circle(184,62,4.2,'#fff2b1')
  label('正常直播',237,63,20,white,'center',93,870)
  label('无不良引导',231,93,19,'#ffe2a1','center',120,800)
  label('实时直播非录播',231,118,17,white,'center',122,800)
  restore()
}
function welcomeBoard(scene,anonymous,quiz,notice){
  const d=scene.d,k=ease(clamp(Math.min(d/.36,(20-d)/.49),0,1))
  save();c.globalAlpha=k
  box(152,8,596,222,12,tint('#16203a','#193958',8,220),'#eeaa3c',4)
  box(160,16,580,205,8,null,'#ffe290',2)
  for(let j=0;j<22;j++){
    const x=175+j*26.2
    for(const y of [17,221]){
      const k=.52+.47*sin(6*d+j*1.43)
      glimmer(x,y,11,'#fff9b4',k)
      circle(x,y,3.12+1.16*k,white)
    }
  }
  for(const side of [-1,1]){
    save();c.translate(450,0);c.scale(side,1)
    if(side>0||notice){
      star(248,177,10+sin(d*3),gold,white,5,.5,1,d*.4)
      star(264,161,5,white,null,4,.36);restore();continue
    }
    poly([172,46,273,46,246,74,273,102,162,102],'#a20c34','#f9c854',2)
    poly([182,85,201,92,182,102],'#6a132f','#e29042',1)
    for(let i=0;i<3;i++){
      const x=223+20*i,y=141+13*sin(i+d*.7)
      line([x,103,x,y],gold,1.4);star(x,y,7+1.8*cos(d*4+i),gold,white,5,.52,1)
    }
    restore()
  }
  box(300,29,300,64,14,tint('#ed4341','#a21231',28,67),'#ffda79',3)
  for(const side of [-1,1])star(450+side*134,60,10,gold,white,5,.5,1,d*.4)
  const name=anonymous?'熊熊小学':scene.p.name+' 校长'
  label(name,450,61,39,'#fff9d5','center',240,950,'#81182a',4)
  label('热气球  ·  校长驾到',450,118,26,'#ffda7e','center',290,860)
  const message=quiz?(quiz.resolved?'谜底是「'+quiz.answers[0]+'」':'发弹幕猜水果 · '+quiz.clue+'？'):scene.line
  label(message,450,165,35,'#fff6d2','center',450,900)
  box(238,193,424,5,2,'#925143')
  box(238,193,424*(1-clamp(d/20,0,1)),5,2,gold)
  restore()
}
// Only the selected mark is cached. It is shared by the screen, mirror and photos.
function partyMark(hud){
  if(hud.titleStyle===0||typeof document==='undefined'){paintPartyTitle(c,hud.titleStyle);return}
  if(hud.titleArt?.style!==hud.titleStyle){
    const canvas=document.createElement('canvas')
    canvas.width=756;canvas.height=168
    const pen=canvas.getContext('2d')
    pen.scale(2.4,2.4);pen.translate(-295,-45)
    paintPartyTitle(pen,hud.titleStyle)
    hud.titleArt={style:hud.titleStyle,canvas}
  }
  c.drawImage(hud.titleArt.canvas,295,45,315,70)
}
function title(g,t,anonymous,scene,notice,hud){
  save();shade(9,7,'#542f2644')
  box(145,9,610,234,12,'#703929');shadowOff()
  box(145,4,610,232,11,tint('#ffdd8c','#c58443',6,234),'#953e2c',2)
  box(155,12,590,215,6,'#663c2b')
  box(159,16,582,207,5,tint('#0a3835','#195f4e',11,214))
  box(164,21,572,198,4,null,'#c1f2c856',1.4)
  for(let i=0;i<22;i++){
    const x=169+i*101%411,y=30+i*71%180
    line([x,y,x+55+i%8*9,y-4],'#fbffe807',2+(i%5)*1.5)
  }
  box(138,227,624,14,4,'#934630')
  box(136,224,628,8,3,'#efaf64')
  box(643,210,56,16,4,'#263e40');box(645,208,53,10,3,'#df9854')
  box(235,218,36,6,2,'#f6eed9');box(278,218,25,6,2,'#ffa895')
  const lit=g.winterUntil>t
  festoon(t,lit,notice)
  for(const s of [-1,1]){
    save();c.translate(450,0);c.scale(s,1)
    poly([86,19,147,15,135,34,151,49,79,49],'#b32531','#ffcc73',2)
    poly([88,39,108,44,87,51],'#8e2431')
    restore()
  }
  box(343,8,214,42,12,'#911d2c')
  box(341,5,218,42,12,tint('#ec4f3a','#be182e',5,42),'#ffd580',2.5)
  for(let s of [-1,1])star(450+s*86,26,8.2,'#ffe794',null,5,.5,1,s*.25)
  for(let j=0;j<4;j++)label('熊熊小学'[j],450+(j-1.5)*35,26.5,29,'#fff4cc','center',33,950,'#fff1cf',.65)
  partyMark(hud)
  restore()
  let remaining=g.standby?'待机':shortTime(g.remaining)
  for(let side of [0,1]){
    const x=side?826:74
    line([x-29,-3,x-29,31,x+29,31,x+29,-3],'#815a40',3)
    save();shade(5,4)
    box(x-63,26,126,57,16,'#ab6c40');shadowOff()
    box(x-64,22,128,56,16,'#fff4d0','#b77a4d',2.3)
    for(let k of [-1,1])circle(x+k*49,30,2.75,'#c68a5e')
    if(!side){
      label(g.title,x,37,19,'#966140','center',87,850)
      label(g.count+'/'+SEATS,x,60,25,'#583733','center',100,850)
    }else{
      if(g.phase==='photo')label('全班照',x,50,25,teal,'center',110,900)
      else label(remaining,x,52,30,g.remaining<10&&!g.standby?'#cb493f':'#754326','center',108,900)
    }
    restore()
  }
  if(g.demo||g.sample){box(20,82,103,25,10,'#af2930');label(g.sample?'自测中':'演练中',71,94,17,white)}
  else if(g.guests.length){
    box(11,81,126,27,10,'#10594c','#ffd996',1.6)
    label('含 '+g.guests.length+' 只虚拟熊',74,94,17,white,'center',117,850)
  }
  if(g.active&&g.focus&&scene?.kind!=='principal'){
    const p=g.players.get(g.focus.id)
    box(10,135,124,29,13,'#b46333')
    box(10,132,124,29,13,'#fff0b1','#ab572d',1.5)
    label(g.focus.reason,72,147,18,ink,'center',116,900)
    if(p&&!anonymous){
      const w=126
      box(10,163,w,32,15,'#823626')
      box(10,160,w,32,15,'#fffbe1','#c47a3b',2)
      font(23,850);c.fillStyle=ink
      if(drawID(c,p,10+w/2,176,w,t-g.focus.at))avatar(p,25,176,12)
    }
  }
  if(g.active&&g.applause){
    box(770,161,111,30,13,'#10594c','#ffd996',1.6)
    label('鼓掌 '+g.applause+'/8',826,176,19,white,'center',100,850)
  }
  if(g.next.size&&g.phase!=='photo'){box(761,86,131,30,13,white,teal,1.5);label('等候 '+g.next.size+' 人',826,101,18,teal)}
  if(scene?.kind==='principal'&&!g.check){
    welcomeBoard(scene,anonymous,g.quiz,notice)
    return
  }
  let q=g.quiz,ch=g.check,subtitle='',main='',pct=0,mainColor=white,showChat=false
  if(ch){
    main=(anonymous?'同学':g.players.get(ch.id)?.name||'同学')+'  发弹幕「坐好」'
    subtitle='巡查中   ·   '+max(0,ch.end-g.time).toFixed(1)+' 秒'
    pct=(ch.end-g.time)/7;mainColor='#fff393'
  }else if(q){
    if(q.resolved){
      main=q.winner?(anonymous?'同学':q.winner)+' 答对了！  '+q.answers[0]:'谜底是「'+q.answers[0]+'」'
      subtitle=q.winner?'抢答正确   ·   红花 +1':'下一个谜题见';mainColor='#ffe577'
    }else{
      subtitle='发弹幕猜水果  ·  '+Math.ceil(q.end-g.time)+' 秒'
      main=q.clue+'？';pct=(q.end-g.time)/25
    }
  }else if(scene){
    subtitle=scene.name+'   ·   '+scene.title
    main=scene.line;mainColor='#fff7ce'
    pct=clamp(1-scene.d/scene.fx.duration,0,1)
  }else if(g.invitations.size&&g.active){
    const [id,req]=[...g.invitations][Math.floor(g.time/4)%g.invitations.size]
    subtitle=(req.swap?'换位申请':'同桌邀请')+'   ·   '+Math.max(0,Math.ceil(req.end-g.time))+' 秒'
    main=(anonymous?'同学':g.players.get(req.from)?.name||'同学')+' → '+(anonymous?'同学':g.players.get(id)?.name||'同学')+'  发弹幕「同意」或「拒绝」'
    pct=(req.end-g.time)/60
  }else if(g.ambient&&g.phase==='lesson'){
    subtitle=({butterfly:'星星来访',doze:'布布打瞌睡',wind:'初雪来信'})[g.ambient.kind]+'   ·   '+Math.ceil(g.ambient.until-g.time)+' 秒'
    main=({butterfly:'嘘，找找它停在哪一排？',doze:'轻一点，别吵醒老师',wind:'看，窗外的雪花飘进来啦！'})[g.ambient.kind];pct=(g.ambient.until-g.time)/(g.ambient.until-g.ambient.at)
  }else if(g.active){
    showChat=true
    if(g.phase==='board')pct=g.remaining/20
  }else if(g.phase==='award'){
    subtitle=g.title+'   ·   下课评比'
    main=g.remaining<3?'看镜头  ·  '+Math.ceil(g.remaining):g.honors.best||g.honors.naughty?'本班代表，请到前方集合':'大家靠近一点，一起合影！'
  }else{
    main=g.phase==='exit'?'下一班见！':'全班合影   看镜头！';subtitle=g.title+'   ·   今天也很棒'
  }
  save()
  if(ch)box(305,115,290,34,17,'#bd543f')
  else if(!showChat)for(const x of [318,582])star(x,132,6,'#ffeabb',null,4,.27)
  if(showChat)paintChatHints({box,line,label,circle,poly},t)
  else{
    label(subtitle,450,133,24,ch?'#fff7df':'#ffe6a7','center',ch?276:244,800)
    label(main,450,170,34,mainColor,'center',536,850)
  }
  if(pct>0){
    const y=showChat?198:194,h=showChat?3:6
    box(242,y,416,h,3,'#183b3359')
    box(242,y,max(1,416*pct),h,3,pct<.24?'#ffac91':'#ffdb8a')
  }
  restore()
}
function giftIcon(kind,x,y,r){
  save();c.translate(x,y);c.scale(r/20,r/20)
  if(kind==='heart'){heart(0,0,20,'#fc627b');oval(-7,-7,4,2.2,'#ffdeec')}
  if(kind==='rose'){
    line([0,17,4,-5],'#318765',4);oval(-5,10,7,4,'#42ad78')
    circle(3,-5,12,'#eb4351');circle(7,-9,7,'#ff7e75');circle(1,-8,6,'#d6334a');circle(0,-3,3.9,'#ff8e86')
  }
  if(kind==='douyin'){
    circle(0,0,19,'#233039')
    for(let [x,y,f] of [[-1.6,-1.8,'#22e8e2'],[1.6,1.8,'#ff4870'],[0,0,white]]){
      circle(x-5,y+6,5.9,f);line([x-.7,y+6,x-.7,y-10,x+4,y-5,x+8,y-4],f,4.1)
    }
  }
  if(kind==='beer'){
    box(-2,-7,19,19,5,null,'#c97b23',4)
    box(-15,-12,26,30,4,'#ffbc32','#ad6b25',1.8)
    for(let x of [-9,-1,6])line([x,-2,x,12],'#ffe98e',3)
    for(let [x,y,r] of [[-11,-9,6],[-3,-12,7],[6,-11,5],[-8,-4,4]])circle(x,y,r,white,'#dfac59',1.2)
  }
  if(kind==='duck'){
    oval(0,7,17,11,'#ffc335','#ce7828',1.5);circle(-5,-6,11,'#ffda48','#dd8428',1.4)
    oval(-14,-3,6,3.5,'#ff7329');circle(-7,-8,2.6,ink);circle(-6.5,-9,.9,white)
    oval(4,7,8,4.5,'#fff1a1');star(13,-11,6,'#ff9841',null,4)
  }
  if(kind==='flowers'){
    line([0,18,-2,-1],'#318765',3);oval(5,11,7,3.5,'#46a366')
    flower(-2,-5,14,-.1,'#f478a3')
  }
  if(kind==='love'){
    heart(-4,2,17,'#f0406d');heart(9,-9,10,'#fe9eaa');star(12,9,7,'#ffc335',null,4)
    oval(-9,-3,3.4,1.8,white)
  }
  if(kind==='principal'){
    for(let s of [-1,1])line([s*9,2,s*5,15],ink,1.7)
    oval(0,-6,16,14,'#c52839','#8c1525',1.6)
    oval(0,-5,10,14,'#ffcd59');oval(0,-5,5,14,'#e9393b')
    star(0,-4,5,white)
    box(-7,11,14,8,2,'#d57728',ink,1.7)
    box(-8,10,16,3,1,gold)
  }
  if(kind==='candy'){
    line([-9,17,2,-2],'#914537',4);circle(3,-4,13,'#ec6785');circle(3,-4,8,'#fff0ac');circle(3,-4,4,'#ec6785')
  }
  if(kind==='bouquet'){
    poly([-16,-6,15,-5,4,18,-4,18],'#3ba482')
    for(let i=-1;i<2;i++)flower(10*i,-9+7*i*i,10,i,i?'#ed6c75':'#fdac4d')
    bow(0,10,.36)
  }
  if(kind==='glasses'){line([-20,-5,20,-5],'#202137',4);for(let s of [-1,1]){box(s*10-9,-7,18,15,6,'#242541','#e39a33',1.6);line([s*10-4,1,s*10+2,-4],white,2.2)}}
  if(kind==='swan'){
    circle(0,0,19,'#70bfd7');oval(1,7,15,7,white)
    line([-4,9,-8,-5,-4,-11],white,6);circle(-4,-10,6,white);circle(-2,-11,1.3,ink);poly([1,-10,8,-7,1,-6],gold)
    oval(6,4,8,3,'#ffe59f')
  }
  restore()
}
// Render the same original pictogram for the operator's 12 gift buttons.
export function classroomIcon(canvas,kind){
  const previous=c
  canvas.width=canvas.height=72
  try{
    c=canvas.getContext('2d')
    c.lineCap=c.lineJoin='round'
    giftIcon(kind,36,36,29)
  }finally{c=previous}
}
// The image belongs to the student object. A reset or new class releases it.
// When a gift line lacks a reliable picture, draw a clearly local bear badge.
// Eight local mini portraits. Keep the silhouettes legible at nameplate size.
function guestBadge(id){
  const bg=['#e78191','#60ada3','#758bc9','#ffb254','#63abbf','#f6d577','#a790d3','#df8c6f']
  const fur=['#ffcd78','#fff9eb','#fff5f2','#203e58','#f18b3f','#83c961','#afc2ce','#ffde58'][id]
  const dark='#382325',milk='#fff9e9'
  circle(0,0,11,bg[id])
  for(const s of [-1,1]){
    if(id===0||id===4)poly([s*9,-7,s*8,0,s*2,-3],fur)
    if(id===1||id===6)circle(s*6.1,-4,3.5,id===1?dark:fur)
    if(id===2){oval(s*3.8,-5,2.55,5,fur);oval(s*3.8,-5,1,3,'#ef9a96')}
    if(id===5)circle(s*4.7,-3.9,3.8,fur)
  }
  oval(0,1.9,8.9,7.4,fur)
  if(id===3||id===4)for(const s of [-1,1])oval(s*3.15,3.8,4.35,4.5,milk)
  if(id===7)poly([-2,-4,-1,-9,1,-7,4,-8,2,-4],fur)
  for(const s of [-1,1]){
    const eyeY=id===5?-3.6:1
    if(id===1)oval(s*3.6,1,2.35,2.7,dark)
    if(id===5)circle(s*4,-3.6,2.4,milk)
    circle(s*(id===5?4:3.6),eyeY,1.1,id===1?milk:dark)
    oval(s*5.6,3.5,1.6,.96,'#ff9080')
  }
  if(id===3||id===7)oval(0,3.5,2.7,1.55,'#f18222')
  else if(id===5)line([-3,2,0,3.4,3,2],dark,1.3)
  else oval(0,3.3,1.5,id===6?2.6:1.08,id===2?'#c75567':dark)
}
const avatars=new WeakMap()
function avatar(p,x,y,r){
  const bg=['#448e84','#e58d68','#8491c5','#dc7391','#e1ac46','#5393ad'][p.seed%6]
  save()
  circle(x,y,r+.8,white,'#d79551',1)
  circle(x,y,r,bg);c.clip()
  if(p.guest){
    c.translate(x,y);c.scale(r/11,r/11)
    guestBadge(p.badge);restore();return
  }
  let cached=avatars.get(p)
  if(p.avatar&&cached?.source!==p.avatar){
    const img=new Image()
    img.src=p.avatar
    cached={source:p.avatar,img};avatars.set(p,cached)
  }else if(!p.avatar&&cached)avatars.delete(p)
  if(p.avatar&&cached?.img.complete&&cached.img.naturalWidth){
    c.drawImage(cached.img,x-r,y-r,2*r,2*r)
  }else{
    c.translate(x,y);c.scale(r/11,r/11)
    const coat=p.look?'#f5bf89':'#fff8ea'
    for(const s of [-1,1]){
      circle(s*5.9,-4.3,2.9,coat);circle(s*5.9,-4.3,1.5,'#ec9467')
    }
    oval(0,1.2,8.6,7.5,coat)
    for(const s of [-1,1]){circle(s*3.5,.4,1.05,'#532b21');oval(s*5.7,3,1.5,1,'#ef947a')}
    oval(0,2.6,1.3,1,'#6e3428')
  }
  restore()
}
function tag(p,g,t){
  const walking=p.path.length>0,atDesk=!walking&&!p.penalty&&g.active
  const isAward=g.honors&&(g.honors.best===p||g.honors.naughty===p)
  if(g.phase==='exit')return
  const focused=g.focus?.id===p.key||g.check?.id===p.key||isAward
  let x=clamp(p.x,45,855),y=walking?p.y-101:!p.penalty&&!isAward?p.y+12:p.y+18
  if(p.x<12||p.x>888||p.y>1192)return
  const w=isAward||p.penalty?96:81
  if(walking)y=clamp(y,271,1169)
  let paperCol=focused?'#ffe080':'#fff6dd'
  box(x-w/2,y-10,w,24,10,'#7e482e80')
  box(x-w/2,y-13,w,24,10,paperCol,focused?'#ae5a29':'#cf9862',focused?2.4:1.4)
  font(17.8,850);c.fillStyle=ink
  if(drawID(c,p,x,y-1,w,t-p.joined,g.phase==='photo',17.8))avatar(p,x-w/2+11.8,y-1,9.35)
  if(g.check?.id===p.key||p.penalty||p.tagEnd>g.time&&g.active&&!walking&&!p.tag.startsWith('★')){
    let warn=g.check?.id===p.key||p.penalty
    let text=warn?(p.penalty?(p.penalty.end?max(0,Math.ceil(p.penalty.end-g.time))+'秒':'!'):'?'):p.tag
    let ty=clamp(p.y-58+(warn?sin(t*7)*2:0),245,1150)
    if(walking)ty=clamp(y+34,297,1140)
    if(p.penalty&&!walking)ty=p.y-94
    let tx=clamp(x+(p.seat%2?1:-1)*(atDesk?37:32),50,850),tw=clamp(text.length*18+12,34,94)
    if(g.check?.id===p.key&&p.seat%COLS===0)tx=x+32
    if(g.check?.id===p.key&&p.seat%COLS===COLS-1)tx=x-32
    box(tx-tw/2,ty-15,tw,31,13,warn?'#db4938':teal,white,2)
    poly([tx-6,ty+14,tx+5,ty+14,tx-6,ty+23],warn?'#db4938':teal)
    label(text,tx,ty,20,white,'center',tw-7,850)
  }
  if((g.check?.id===p.key||g.focus?.id===p.key)&&!walking&&!isAward){
    const active=g.check?.id===p.key?'#ff5a40':'#ffce54'
    for(let side of [-1,1]){
      let dx=x+side*(37+2*sin(t*5));star(dx,p.y-30,6,active,white,4,.31,1.5,t*2)
    }
  }
  if(!p.trouble||walking)return
  if(p.trouble.kind==='nap'){
    for(let i=0;i<2;i++){
      let k=(t*.52+i*.5)%1
      label('z',x+16+k*14,p.y-41-k*28,13+7*k,'#48759a','center',28,850,white,3)
    }
  }else if(p.trouble.kind==='pot'&&p.trouble.owner===p.key){
    let sx=x+(!p.trouble.linked?0:(p.seat%2?-PAIR_GAP/2:PAIR_GAP/2))
    for(let i=0;i<3;i++){
      let h=(t*.59+i*.33)%1
      save();c.globalAlpha=.67*(1-h);circle(sx+(i-1)*12+sin(h*6)*5,p.y-16-h*41,4+h*4,'#fffde8');restore()
    }
  }
}
function greeting(g,t){
  if(!g.active||!(g.winterUntil>t))return
  const dt=t-g.winterAt
  save();c.globalAlpha=ease(clamp(min(dt*3,(g.winterUntil-t)*1.6),0,1))
  for(let i=0;i<68;i++){
    const a=(dt*(.16+i%4*.035)+i*.247)%1
    const x=AISLES[i%AISLES.length]+(i%7-3)*6+11*sin(t*1.7+i)
    const y=300+a*870
    if(i%3===1)snowCrystal(x,y,8+3.3*sin(dt*3+i),i+dt*.56,'#fffef6')
    else if(i%5===3)star(x,y,5+2*sin(t*4+i),'#ffdf71',white,4,.32,1)
    else circle(x,y,1.6+i%4*.8,'#fffcf0df')
  }
  const blink=1+.17*cos(t*6)
  glimmer(810,1019,63*blink,'#fff12b',.86)
  star(810,1019,18.5,'#ffe144','#fff5a2',5,.5,1.6,-.08)
  for(let i=0;i<9;i++){
    const x=807+sin(i*2.4)*(29+i*3),y=1042+i*9.1
    glimmer(x,y,16*blink,'#ffe785',.85)
    star(x,y,6+2.1*cos(t*5+i),white,null,4,.25,0,dt)
  }
  restore()
}
const interaction=interactionBoard({ctx:()=>c,box,poly,line,circle,star,label,giftIcon,avatar,tint,
  holly,glimmer,book,cloud,snowCrystal})
function effects(g,events){
  for(let e of events){
    const age=g.time-e.time
    if(age<0||age>4.5)continue
    const f=clamp(age/1.32,0,1)
    save()
    if(e.type==='burst'&&f<1){
      const col=e.kind==='heart'?'#f47183':e.kind==='alert'?'#f2543e':e.kind==='flower'?'#ffed8e':gold
      c.globalAlpha=min(1,(1-f)*2.5)
      for(let i=0;i<8;i++){
        let a=i*2.39996,r=12+(1-(1-f)**3)*(i%2?53:77)
        let x=e.x+sin(a)*r,y=e.y+cos(a)*r+f*f*52
        if(e.kind==='heart')heart(x,y,10*(1-f*.6))
        else if(e.kind==='flower')flower(x,y,(10+i%3*2)*(1-f*.5),i+f*4,i%3?'#ee6152':'#fff8dd')
        else star(x,y,(8+i%3*2)*(1-f*.55),col,white,4,.36,1.8,2*f+i)
      }
      if(e.text)label(e.text,e.x,e.y-32*f,29,col,'center',160,1000,teal,5)
    }else if((e.type==='glint'||e.type==='paper')&&f<1){
      let x=e.x+(e.tx-e.x)*f,y=e.y+(e.ty-e.y)*f-sin(PI*f)*130
      if(e.heart){heart(x,y,18);heart(x-20,y-19,8)}
      else if(e.type==='glint'){flower(x,y,17,f*TAU)}
    }else if(e.type==='celebrate'){
      for(let i=0;i<31;i++){
        const a=(age-.044*(i%11))/2.75
        if(a<0||a>1)continue
        const x=33+i*147.44%842+21*sin(a*8+i),y=1123-847*a+240*a*a-(i%5)*122
        c.globalAlpha=clamp(min(a*4,(1-a)*3),0,1)*.92
        if(i%3===1)star(x,y,12,'#ffdc68',white,5,.53,1.6,i+a*6)
        else flower(x,y,10+i%6,i+a*7,i%3?'#fa7563':'#fff4cf','#eab633')
      }
    }else if(e.type==='win'||e.type==='correct'||e.type==='departure'){
      for(let k=0;k<(e.type==='correct'?26:75);k++){
        let v=(age*(.23+.044*(k%7))-k%8*.074)
        if(v<0||v>1)continue
        c.globalAlpha=min(1,(1-v)*3.3)
        save();c.translate((k*176.23)%910+sin(k+v*12)*31,115+v*v*1040)
        c.rotate(k+v*9);box(-4,-8,8,16,2,[gold,red,'#7be8c2',white,'#fb8a8d'][k%5]);restore()
      }
    }else if(e.type==='like'&&age<2)heart(820+28*sin(age*6),1190-age*119,17+sin(age*9)*5)
    restore()
  }
  if(g.ambient){
    let u=(g.time-g.ambient.at)/(g.ambient.until-g.ambient.at)
    if(g.ambient.kind==='butterfly'){
      for(let i=0;i<3;i++){
        let x=970-u*1130+i*39,y=586+sin(u*9+i*.6)*144+i*74
        glimmer(x,y,41,'#ffca68',.82);star(x,y,15+3*cos(17*u+i),gold,white,5,.52,2,u*6+i)
        star(x+16,y-16,6,'#fffae5',null,4,.27)
      }
    }else if(g.ambient.kind==='wind'){
      for(let i=0;i<10;i++)snowCrystal(u*1530-i*63,339+i*84+41*sin(u*14+i),13,u*6+i,'#fffef6')
    }else label('z Z',g.guide.x+50,g.guide.y-120+7*sin(g.time*3),33,teal,'left',64,800,white,5)
  }
}
function postcard(g,pic,dt,anonymous){
  const data=g.honors
  if(!data||!pic)return
  let k=ease(clamp(dt*3.8,0,1))
  save();c.globalAlpha=k*.85;box(0,0,900,1600,0,'#103f49');c.globalAlpha=k
  c.translate(450,BOARD_TOP/2);c.scale(.66+k*.114,.66+k*.114);c.rotate((1-k)*.15-.012)
  shade(26,16);box(-419,-719,838,1438,29,'#fff5d6');shadowOff()
  const steps=18
  for(let i=0;i<steps;i++){
    let x=i*44-374
    box(x-8,-709,16,19,6,'#a18c69')
    box(x-4,-718,8,24,4,'#e7cab2','#96775b',1.5)
    line([x-1,-713,x-1,-698],'#fff0db',2)
  }
  c.drawImage(pic,0,0,pic.width,Math.floor(pic.height*BOARD_TOP/1600),-390,-667,780,1040)
  label(g.title+'  ·  圣诞合影',0,430,45,teal)
  let date=new Date()
  label([date.getFullYear(),date.getMonth()+1,date.getDate()].join('.')+'     /     '+data.count+' 位同学     /     '+data.ovations+' 次掌声',0,488,25,'#98694e')
  line([-338,527,338,527],'#d3ad77',2)
  const a=data.best,b=data.naughty,p=data.pair
  label('红花之星   '+(a?(anonymous?'同学':a.name) :'继续加油')+'      淘气之星   '+(b?(anonymous?'同学':b.name) :'继续加油'),0,573,28,ink,'center',710)
  label(p?'默契搭档   '+(anonymous?'同学':p.a)+'  ×  '+(anonymous?'同学':p.b)+'   ·   '+p.n+' 次':'明天见，记得带上好心情',0,628,27,ink,'center',710)
  save();c.translate(312,424);c.rotate(-.19);c.scale(.84,.84);circle(0,0,61,null,'#cc5136',4);circle(0,0,53,null,'#cc5136',1.5)
  snowCrystal(0,-26,13,0,'#cd4634');label('好样的',0,3,24,'#cc5136');line([-34,23,34,23],red,3);restore()
  for(let i=0;i<steps;i++){let x=i*44-374;if(i%3===1)holly(x,684,.58,.1);else circle(x,684,3,'#86b59a')}
  restore()
  if(dt<.3){save();c.globalAlpha=1-dt/.3;box(0,0,900,1600,0,'white');restore()}
}
const art=giftPainter({ctx:()=>c,box,oval,circle,line,poly,star,heart,avatar,label,
  giftIcon,flower,bow,holly,snowCrystal,glimmer,tint,shade,shadowOff,pine,airplane})
export class HUD{
  constructor(back,front,model,scale=1.2){
    this.back=back;this.front=front;this.model=model;this.layers=[back,model,front]
    this.liveNotice=true;this.exporting=false;this.titleStyle=DEFAULT_TITLE_STYLE
    this.resize(scale);this.captions=true;this.liveSlot=false;this.photo=null;this.silent=false
  }
  resize(s){
    this.dpr=s
    for(let canvas of [this.back,this.front]){
      canvas.width=Math.round(s*900);canvas.height=Math.round(s*1600)
      let ctx=canvas.getContext('2d');ctx.setTransform(s,0,0,s,0,0);ctx.lineCap='round';ctx.lineJoin='round';ctx.imageSmoothingQuality='high'
    }
  }
  image(){
    let out=document.createElement('canvas');out.width=1080;out.height=1920
    let ctx=out.getContext('2d');for(let cn of this.layers)ctx.drawImage(cn,0,0,1080,1920)
    return out
  }
  draw(g,t,events=[],epochMs=Date.now()){
    const scene=giftScene(g),stars=scene?.kind==='principal'
    if(!stars||this.starFx!==scene.fx){this.starPrint=null;this.starFx=null}
    c=this.back.getContext('2d');c.clearRect(0,0,900,1600)
    wall(g,t,scene)
    c=this.front.getContext('2d');c.clearRect(0,0,900,1600)
    const notice=this.liveNotice&&g.live&&!this.exporting
    title(g,t,this.anonymous,scene,notice,this)
    const time=beijingTime(epochMs)
    this.clockSecond=time.epochSecond
    clockOnBoard(time)
    greeting(g,t)
    if(scene){
      art.drawProps(g,scene)
      art.closeUp(this,scene)
    }
    let actors=g.list()
    if(!this.anonymous){
      for(const walking of [false,true])for(const p of actors){
        if(!!p.path.length!==walking)continue
        // The seat and its nameplate remain together during every gift.
        tag(p,g,t)
      }
    }
    effects(g,events)
    interaction.floor(this,g,t,scene)
    if(scene){
      art.card(this,scene)
      this.lens.getContext('2d').clearRect(0,0,this.lens.width,this.lens.height)
    }
    if(stars&&scene.d>=SHUTTER-1e-6&&!this.starPrint){
      this.starFx=scene.fx
      this.starPrint=this.image()
      c=this.starPrint.getContext('2d')
      c.setTransform(1.2,0,0,1.2,0,0)
      art.album(g,scene,this)
    }
    c=this.front.getContext('2d')
    // The live label belongs to the running stage, never to a saved class or principal photo.
    if(notice&&g.phase!=='photo')liveNotice()
    // Keep class transitions above the viewer comment area.
    save();path();c.rect(0,0,900,BOARD_TOP);c.clip()
    if(g.phase==='photo'){
      if(this.photoRoute!==g.route||this.lastGame!==g){
        this.photo=this.image();this.photoRoute=g.route;this.lastGame=g
      }
      postcard(g,this.photo,g.age,this.anonymous)
    }
    if(g.phase==='exit'){
      let a=ease(clamp((g.age-2.65)/1.35,0,1)),height=1850-1940*a
      box(0,height,900,1900,0,white)
      for(let i=0;i<=7;i++)cloud(45+i*114,height+i%3*44,3.9,white)
      if(a>.67){save();c.globalAlpha=clamp((a-.67)*3,0,1);book(450,731,54,-.15);label('下一班准备上课',450,842,35,teal);restore()}
    }
    if(g.phase==='board'&&g.time-g.roundStart<.9&&g.route>1){
      let a=ease((g.time-g.roundStart)/.9),height=1680-2020*a
      box(0,-510,900,Math.max(0,510+height),0,white)
      for(let i=0;i<=7;i++)cloud(45+i*114,height+i%3*44,3.9,white)
      if(a<.37){save();c.globalAlpha=clamp((.37-a)*3,0,1);book(450,731,54,-.15);label('下一班准备上课',450,842,35,teal);restore()}
    }
    restore()
    interaction.rail(g,t,scene)
  }
}
