// Blackboard title marks. Draw in stage coordinates, in the space between the
// live sign and the Beijing clock. All accents are part of the same vector art.
export const DEFAULT_TITLE_STYLE=9
export const titleStyles=Object.freeze([
  '原版','奶油圣诞帽','彩虹蜡笔','蝴蝶结礼盒','小熊贴贴','姜饼糖霜',
  '草莓牛奶','小熊举牌','麋鹿铃铛','雪人围巾','薄荷拐杖糖'
])
const title='圣诞联欢会',tau=2*Math.PI
const sans='"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif'
const ivory='#fff6d6',white='#fffdf0'
function grad(c,y,h,...colors){
  const g=c.createLinearGradient(0,y,0,y+h)
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
  return g
}
function ink(c,fill,stroke,w){
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.lineWidth=w;c.strokeStyle=stroke;c.stroke()}
}
function box(c,x,y,w,h,r,fill,stroke,sw=1){
  c.beginPath();c.roundRect(x,y,w,h,r);ink(c,fill,stroke,sw)
}
function dot(c,x,y,r,color,edge,w=1){
  c.beginPath();c.arc(x,y,r,0,tau);ink(c,color,edge,w)
}
function line(c,xy,color,w=1){
  c.beginPath();c.moveTo(xy[0],xy[1])
  for(let i=2;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1])
  ink(c,null,color,w)
}
function spark(c,x,y,r,color){
  c.beginPath();c.moveTo(x,y-r)
  for(const [a,b] of [[1,0],[0,1],[-1,0],[0,-1]])c.quadraticCurveTo(x,y,x+r*a,y+r*b)
  ink(c,color)
}
function letter(c,ch,size,face,edge,width=1,y=0,family=sans,weight=900){
  c.font=weight+' '+size+'px '+family
  if(edge){c.lineWidth=width;c.strokeStyle=edge;c.strokeText(ch,0,y,size+1)}
  if(face){c.fillStyle=face;c.fillText(ch,0,y,size+1)}
}
function each(c,pitch,fn){
  for(let i=0;i<5;i++){
    c.save();c.translate((i-2)*pitch,0)
    fn(title[i],i,i-2)
    c.restore()
  }
}
function original(c){
  each(c,58,(ch,i,m)=>{
    c.translate(0,m*m*.7);c.rotate(m*.029+.014*Math.sin(i*6))
    const face=i===2?'#ffdf75':'#fff5d3'
    letter(c,ch,53,'#642424','#75212c',8.3,4.3)
    letter(c,ch,53,'#f7a43c','#ce382f',6.3,1)
    letter(c,ch,53,face,face,1.95,-.3)
  })
}
function santaHat(c){
  c.save();c.translate(-130,-15.5);c.rotate(-.26);c.scale(.95,.92)
  c.beginPath();c.moveTo(-14,0);c.quadraticCurveTo(-13,-14,0,-13)
  c.quadraticCurveTo(12,-12,21,-6);c.lineTo(11,0);c.closePath()
  ink(c,'#ee3e38','#901637',1.5)
  line(c,[4,-11,10,-6,10,-2],'#ba1e32',2)
  dot(c,20,-5,4.5,white,'#bcdce8',1)
  box(c,-16,-3,30,7,3.5,white,'#bbe1f0',1.4)
  c.restore()
}
function snowy(c){
  each(c,57,(ch,i,m)=>{
    c.translate(0,[-0.2,-1.5,1,-1.5,1][i]);c.rotate([-.07,.05,-.05,.05,-.06][i])
    const face=grad(c,-20,40,'#ff6350','#ea2035','#c30d35')
    letter(c,ch,49,'#123b45','#082e37',12,4)
    letter(c,ch,49,'#b4eced','#9bdce4',10,2)
    letter(c,ch,49,white,white,9.2)
    letter(c,ch,49,face,face,2)
    // Scalloped snowy caps follow the tops of the individual letters.
    if(i===0||i===2||i===4)return
    c.save();c.translate(i===1?7:-10,i===1?-20:-17)
    for(const [dx,dy,r] of [[-10,0,2.6],[-6,-1,4.2],[0,-1,4.6],[5,-2,3.5],[9,-2,2.8]])dot(c,dx,dy,r,'#eafaff')
    box(c,-6,0,3.4,5,2,'#eafaff');c.restore()
  })
  santaHat(c)
  heart(c,137,-19,7,'#ff6183',.38);spark(c,-90,22,4,'#fff9ac')
  dot(c,144,-6,1.9,white)
}

// Single-stroke lettering for crayons, icing and strawberry milk. Coordinates run from
// -20 to +20. A 4-value segment describes a quadratic curve.
const outlines=[
  [[[-16,-18],[14,-18],[6,-5,-20,-2]],[[-11,-15],[-1,-5,20,-3]],
   [[0,-2],[0,18]],[[-14,7],[14,7]],[[-19,18],[19,18]]],
  [[[-19,-19],[-13,-14]],[[-20,-6],[-15,-6],[-15,13],[-10,8]],
   [[-9,-15],[-3,-15],[-9,-4],[-3,-4],[-4,10,-10,19]],
   [[-9,5],[-1,21,20,17]],[[17,-19],[3,-16]],[[11,-17],[11,8]],
   [[11,-7],[19,-7]],[[3,-8],[3,8],[19,8]]],
  [[[-20,-17],[-3,-17]],[[-17,-17],[-17,12]],[[-6,-17],[-6,20]],
   [[-16,-8],[-7,-8]],[[-16,1],[-7,1]],[[-20,13],[-3,9]],
   [[1,-19],[5,-13]],[[17,-19],[12,-12]],[[0,-9],[19,-9]],
   [[-1,2],[20,2]],[[10,-9],[10,12,-1,19]],[[10,3],[15,15,20,18]]],
  [[[-19,-13],[-4,-13],[-7,8,-20,17]],[[-18,-5],[-4,10]],
   [[5,-20],[3,-11,-2,-5]],[[3,-12],[20,-12],[16,-3]],
   [[9,-6],[8,11,-3,19]],[[9,0],[12,13,20,19]]],
  [[[0,-20],[-7,-10,-20,-5]],[[0,-20],[8,-10,20,-6]],
   [[-10,-4],[10,-4]],[[-19,5],[19,5]],[[-3,5],[-13,18],[13,16]],[[7,10],[16,20]]]
]
function path(c,i){
  c.beginPath()
  for(const [start,...rest] of outlines[i]){
    c.moveTo(...start)
    for(const p of rest)if(p.length===4)c.quadraticCurveTo(...p);else c.lineTo(...p)
  }
}
function trace(c,color,width){
  c.strokeStyle=color;c.lineWidth=width;c.stroke()
}
function chalk(c){
  each(c,56,(_,i,m)=>{
    c.translate(0,[-1,-3,0,-4,-2][i])
    c.rotate([-.13,.035,-.05,.09,-.08][i]);c.transform(1,0,-.065,1,0,0)
    const color=['#ff8a89','#ffe689','#f8fcfa','#92e9ff','#c4f884'][i]
    path(c,i);trace(c,color,5.6)
    c.translate(1,-.7);path(c,i);trace(c,'#fffdeb8f',1.3)
    c.setLineDash([.9,4,1.7,5]);trace(c,'#0a4c4136',2.8)
  })
  c.beginPath();c.moveTo(-115,27);c.quadraticCurveTo(-20,22,111,23);trace(c,'#fff3b7',2.1)
  line(c,[48,28,99,26],'#fff3b7',1.4)
  for(const s of [-1,1]){
    line(c,[140*s,-18,147*s,-24],'#ffdf83',2.3)
    line(c,[141*s,-11,149*s,-12],white,2.2)
    heart(c,s*139,15,7.4,s<0?'#ff829f':'#ffae66',s*.3)
  }
}
function tags(c){
  each(c,58,(ch,i)=>{
    const y=[1,-1,1.5,-1,1][i]
    c.translate(0,y);c.rotate([-.08,.04,-.033,.045,.086][i])
    const color=['#ffb4be','#b5f0df','#ffe596','#bedbff','#ffb4be'][i]
    const ribbon=['#e94055','#058e78','#f35451','#437cbc','#e94055'][i]
    const text=['#973043','#08624c','#a7522f','#345890','#973043'][i]
    box(c,-25,-14,50,44,6,'#532936')
    box(c,-25,-15,50,43,5,color,ivory,1.6)
    box(c,-27,-20,54,8,3,ribbon,ivory,1.6)
    box(c,-4,-20,8,8,1,'#fff3c7')
    bow(c,0,-24,.82,ribbon)
    letter(c,ch,37,text,text,1.1,6.5)
  })
}
function heart(c,x,y,r,color,angle=0){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(r/10,r/10)
  c.beginPath();c.moveTo(0,9)
  c.bezierCurveTo(-19,-3,-7,-14,0,-6)
  c.bezierCurveTo(7,-14,19,-3,0,9)
  ink(c,color,'#fff5d9',1.6)
  dot(c,-4.5,-4,1.6,'#fffde4');c.restore()
}
function bow(c,x,y,k,color='#ef4662'){
  c.save();c.translate(x,y);c.scale(k,k)
  for(const s of [-1,1]){
    c.save();c.scale(s,1)
    c.beginPath();c.moveTo(0,0);c.bezierCurveTo(22,-20,21,16,0,3)
    ink(c,color,'#fff2ce',1.7)
    line(c,[4,1,10,-1],'#9f263e',1.4)
    line(c,[12,-4,14,-3],'#ffdade',1.7);c.restore()
  }
  dot(c,0,1,4,color,'#fff2ce',1.4);c.restore()
}
function bearFace(c,x,y,fur,angle,wink=false){
  c.save();c.translate(x,y);c.rotate(angle)
  const edge='#63372a',isWhite=fur===white
  for(const s of [-1,1]){
    dot(c,s*13,-13,7.4,fur,edge,1.8)
    dot(c,s*13,-13,4.4,isWhite?'#ffb1a8':'#77422c')
  }
  c.beginPath()
  c.moveTo(0,-17);c.bezierCurveTo(-14,-17,-19,-8,-20,2)
  c.bezierCurveTo(-22,14,-9,17,0,17)
  c.bezierCurveTo(9,17,22,14,20,2);c.bezierCurveTo(19,-8,14,-17,0,-17)
  ink(c,fur,edge,1.9)
  for(const s of [-1,1]){
    if(wink&&s===1)line(c,[10,-4,6,-1,10,0],edge,1.8)
    else{
      dot(c,s*8,-1,2.2,'#452619')
      dot(c,s*8-.5,-1.7,.65,white)
    }
    box(c,13*s-3.8,2,7.6,4.4,2.2,isWhite?'#ff9ca5':'#ed756e')
  }
  box(c,-6,1,12,8,4,'#fff0d2')
  box(c,-2,1,4,2.7,1.35,'#4b231d')
  c.beginPath();c.moveTo(-3.8,5);c.quadraticCurveTo(-2,8,0,4)
  c.quadraticCurveTo(2,8,3.8,5);ink(c,null,edge,1.4)
  for(const s of [-1,1])dot(c,s*9,17,5,fur,edge,1.55)
  if(isWhite)bow(c,-10,-14,.56)
  c.restore()
}
function twins(c){
  // A scalloped tag between two small, peeking classroom mascots.
  box(c,-115,-23,230,51,18,'#a95347','#6b3d30',2)
  box(c,-115,-26,230,51,17,'#ffefc4','#fffde5',2.3)
  for(let j=-6;j<=6;j++)dot(c,j*16,22,6,'#ffefc4')
  each(c,41,(ch,i,m)=>{
    c.rotate(m*.027)
    const ink=i<2?'#d53a4c':'#874128'
    letter(c,ch,38,ink,ink,1.3,-1)
  })
  bearFace(c,-126,2,white,-.15)
  bearFace(c,126,2,'#c88b5e',.14,true)
  heart(c,-106,-23,6,'#fb6984',.32)
  heart(c,106,-23,6,'#fb6984',-.32)
}
function berry(c,x,y,angle){
  c.save();c.translate(x,y);c.rotate(angle)
  c.beginPath();c.moveTo(0,-5);c.bezierCurveTo(-15,-11,-11,6,0,12)
  c.bezierCurveTo(11,6,15,-11,0,-5);ink(c,'#f74865','#fff9cf',1.8)
  for(const [u,v] of [[-5,-1],[0,1],[5,-1],[-3,4],[2,6]])dot(c,u,v,.95,'#fffac3')
  c.beginPath();c.moveTo(-8,-8);c.lineTo(-3,-9);c.lineTo(-1,-13);c.lineTo(3,-9)
  c.lineTo(8,-9);c.lineTo(5,-5);c.lineTo(0,-7);c.lineTo(-5,-4);c.closePath()
  ink(c,'#73bd62','#fff8c7',1.3)
  c.restore()
}
function strawberry(c){
  each(c,53,(_,i,m)=>{
    c.translate(0,m*m*1.25-3)
    c.rotate(m*.085)
    path(c,i)
    trace(c,'#7b2444',15.4);trace(c,'#ffafc2',13.6);trace(c,'#fff8f4',11.6)
    trace(c,'#d92961',7.8)
    trace(c,grad(c,-21,42,'#ff9abc','#ff6391','#ff457d'),5.8)
    c.translate(-.6,-1.5);path(c,i);trace(c,'#ffd3de',1.15)
  })
  berry(c,-136,-14,-.46);berry(c,138,12,.56)
  heart(c,126,-20,8,'#ff799d',.3)
  dot(c,-140,4,2.9,white);spark(c,-142,18,6,'#fff4ad')
}
function deer(c){
  // The first character wears two felt antlers. A bell hangs off the last.
  for(const s of [-1,1]){
    c.save();c.translate(-109,0);c.scale(s,1)
    for(const [w,col] of [[7,ivory],[4.5,'#9f522a']]){
      line(c,[11,-13,17,-20,18,-27],col,w)
      line(c,[16,-19,23,-22,25,-26],col,w)
    }
    c.restore()
  }
  each(c,52,(ch,i,m)=>{
    c.translate(-5,i===0?7:[0,1,-3,1,3][i]);c.rotate([-.06,.025,-.04,.08,-.02][i])
    const size=i===0?41:46
    const top=i%2?'#ff9666':'#ffe786',bot=i%2?'#f04d39':'#ffad39'
    letter(c,ch,size,'#6c321c',ivory,9.8,1)
    letter(c,ch,size,'#773417','#73351e',6.1,1)
    const f=grad(c,-18,37,top,bot)
    letter(c,ch,size,f,f,1.2,-1)
  })
  c.save();c.translate(136,6);c.rotate(-.35)
  dot(c,0,8,4,'#ffad29','#813f1f',1.4)
  c.beginPath();c.moveTo(-11,6);c.bezierCurveTo(-6,1,-11,-11,0,-11)
  c.bezierCurveTo(11,-11,6,1,11,6);c.closePath()
  ink(c,'#ffbc2a','#fff2be',1.6)
  line(c,[-5,0,-4,-5],'#fff7bb',2.6)
  box(c,-12,4,24,4,2,'#ffe681','#9c5526',1.25)
  bow(c,0,-12,.8);c.restore()
  spark(c,145,-19,5,'#ffe699')
  heart(c,-139,4,6,'#ff6373',-.39)
}
function snowman(c){
  // A knitted scarf runs under the title and ends with tassels.
  c.beginPath();c.moveTo(-122,13);c.bezierCurveTo(-81,40,63,13,135,26)
  trace(c,ivory,8);trace(c,'#e63747',6);c.setLineDash([5,6]);trace(c,'#ffb180',5);c.setLineDash([])
  for(let i=0;i<3;i++)line(c,[136,24+i*2,144,23+i*3],'#ff8373',2.2)
  each(c,47,(ch,i,m)=>{
    c.translate(18,-1-Math.cos(m)*3);c.rotate([-.06,.055,-.045,.047,.06][i])
    letter(c,ch,43,'#29598b','#24648b',9.2,2)
    letter(c,ch,43,'#72c8ec','#4ab4e6',5.5,1)
    letter(c,ch,43,'#fffdfa',white,.9,-1)
  })
  c.save();c.translate(-127,0);c.rotate(-.13)
  dot(c,0,15,16,'#e0f5fe',white,1.5)
  dot(c,0,21,2.5,'#4a3650')
  box(c,-15,10,32,8,4,'#f44857','#fff2cd',1)
  dot(c,0,-3,17.3,'#fffcf3','#94daf2',1.8)
  for(const s of [-1,1]){
    dot(c,s*7,-3,1.9,'#372b38')
    dot(c,s*11,2,2.7,'#ffb1aa')
  }
  line(c,[0,1,5,0],'#ff7d25',3.3)
  c.beginPath();c.arc(0,4,4,.34,Math.PI-.34);trace(c,'#58342a',1.5)
  box(c,-14,-25,28,14,8,'#ea3647',ivory,1.3)
  dot(c,-2,-27,4.7,white)
  box(c,-18,-16,36,7.2,3.6,'#ff7971',ivory,1.7)
  c.restore()
  for(let i=0;i<6;i++){
    const a=i*tau/6
    line(c,[139,-15,139+8*Math.cos(a),-15+8*Math.sin(a)],'#ceefff',2.2)
  }
  dot(c,144,0,2.2,white)
}
function cookies(c){
  each(c,57,(_,i)=>{
    c.translate(0,[0,1,-1,1,0][i]);c.rotate([-.055,.045,0,-.04,.055][i])
    path(c,i);trace(c,'#6c321e',15)
    trace(c,'#f4b868',12.7);trace(c,'#bd642f',10.9);trace(c,'#d97e3b',9)
    trace(c,'#8c401f',5.9);trace(c,'#fff5cc',4.8);trace(c,white,2.5)
    for(const [x,y] of [[-23,19],[23,-16]]){
      dot(c,x,y,3.6,'#843d21')
      dot(c,x,y-.7,3,i%2?'#ff3c40':'#24bf93')
      dot(c,x-.8,y-1.7,1,'#fff3b8')
    }
  })
  spark(c,-142,-18,5.8,'#ffdf77');spark(c,143,15,5.5,'#ffdf77')
}
function bears(c){
  each(c,59,(ch,i)=>{
    c.translate(0,i%2?1:-1)
    const fur=i%2?'#ffefd3':'#bd7345',inside=i%2?'#ffb19c':'#7e3c2e'
    for(const d of [-1,1]){
      dot(c,d*17,-18,9.3,fur,'#542920',1.8)
      dot(c,d*17,-18,5,inside)
    }
    box(c,-27,-22,54,51,16,fur,'#673322',1.6)
    box(c,-24.5,-19,49,44,13,i%2?'#188474':'#c93240','#ffe6a8',1.6)
    letter(c,ch,40,white,white,1.0,2)
    for(const d of [-1,1]){
      dot(c,17*d,23,6.9,fur,'#6e3927',1.4)
      dot(c,17*d,24,2.6,inside)
      for(const j of [-1,0,1])dot(c,17*d+3*j,20+Math.abs(j),1.05,inside)
    }
  })
}
function candy(c){
  each(c,56,(ch,i,m)=>{
    c.translate(0,m*m*1.2-2.5);c.rotate(m*.05)
    const stripe=c.createLinearGradient(-55,-35,48,35)
    for(let n=0;n<12;n++){
      for(const [d,col] of [[0,'#fffcef'],[.64,'#fffcef'],[.64,'#ffb2a1'],[.86,'#ffb2a1'],[.86,'#fff4d5'],[1,'#fff4d5']])stripe.addColorStop((n+d)/12,col)
    }
    letter(c,ch,48,'#062929','#062929',13,3)
    letter(c,ch,48,'#61e2ac','#61e2ac',10.5,2)
    letter(c,ch,48,'#96132e','#96132e',7,1.8)
    letter(c,ch,48,stripe,'#da1735',5.2,-.5)
    letter(c,ch,48,stripe,stripe,.8,-.5)
  })
  for(const x of [-143,143]){
    heart(c,x,-11,5.4,'#ff8190',x/390);spark(c,x,4,5.8,white)
  }
}
const designs=[original,snowy,chalk,tags,twins,cookies,strawberry,bears,deer,snowman,candy]
export function paintPartyTitle(c,index=DEFAULT_TITLE_STYLE){
  c.save()
  c.beginPath();c.rect(299,48,308,67);c.clip()
  c.translate(450,80)
  c.lineCap='round';c.lineJoin='round'
  c.textAlign='center';c.textBaseline='middle'
  designs[Number.isInteger(index)&&designs[index]?index:DEFAULT_TITLE_STYLE](c)
  c.restore()
}
