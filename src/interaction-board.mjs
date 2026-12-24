import {GIFTS,short,clamp} from './rules.mjs'

// Each cell shows an actual message first. The prompt below the page
// covers eligibility, timing or an example that needs more than one row.
export const CHAT_SECONDS=6
export const chatPages=[
  ['全场互动','前三条不用领熊，入座后发「我在哪」找座位',
    ['圣诞快乐','点灯下雪'],['鼓掌','积攒掌声'],['点赞','飘出爱心'],['我在哪','找小熊']],
  ['课堂捣蛋','领熊后可以捣蛋，被老师点名就赶紧发「坐好」',
    ['薯片','偷偷吃零食'],['午睡','趴桌睡觉'],['火锅','和同桌开锅'],['纸飞机','飞向讲台']],
  ['老师巡查','被点名后 7 秒内发「坐好」，通过巡查得红花',
    ['举手','我来回答'],['加油','欢呼比心'],['坐好','通过巡查'],['打小报告','举报同桌']],
  ['变身换装','领熊后直接发口令，衣服有五套可以轮换',
    ['换','切换角色'],['换装','换套衣服'],['一二','变成白熊'],['布布','变成棕熊']],
  ['同桌邀请','把小满换成对方昵称，邀请在 60 秒内有效',
    ['邀请同桌 小满','坐到一起'],['换位 56号','互换座位'],['同意','接受邀请'],['拒绝','婉拒邀请']],
  ['座位与抢答','看黑板猜水果，直接发答案，首位答对得红花',
    ['我在哪','查座号'],['换座','随机空位'],['离座','退出本班'],['香蕉','抢答示例']]
]
export const BOARD_TOP=1181
const cream='#fff8de',gold='#ffda85',berry='#951e30',teal='#0c544e',ink='#492c21'
const {sin,PI}=Math

export function interactionBoard({ctx,box,poly,line,circle,star,label,giftIcon,avatar,tint,
  holly,glimmer,book,cloud,snowCrystal}){
  function present(x,y){
    box(x-12,y-5,24,17,3,'#fff3cb')
    box(x-14,y-6,28,6,2,gold)
    box(x-2,y-5,4,17,1,'#db502e')
    for(const side of [-1,1]){
      line([x,y-6,x+side*5,y-13,x+side*10,y-12,x+side*9,y-8,x,y-6],gold,2.4)
    }
  }
  function message(x,y){
    box(x-14,y-11,27,19,6,'#fff5ca')
    poly([x-8,y+6,x-9,y+13,x-2,y+6],'#fff5ca')
    for(let j=-1;j<=1;j++)circle(x+j*6,y-1,1.62,teal)
  }
  function giftHeader(hud,g,scene){
    present(42,1216)
    label('礼物互动',67,1216,26,cream,'left',109,920)
    line([193,1204,193,1227],'#ffdc848c',1.8)
    if(scene){
      const {p,mate,kind,name,title,fx}=scene,anon=hud.anonymous
      const who=q=>anon?(q.seat+1)+'号':short(q.name,6)
      const recipient=mate&&(kind==='love'||kind==='rose')?' 送给 '+who(mate):''
      const lines=g.tour!=null?'演练 '+(g.tour+1)+'/12':'正在上演'
      const count=fx.count>1?' ×'+fx.count:''
      if(!anon)avatar(p,222,1215,15)
      label(who(p)+recipient+'  ·  '+name+count+'  ·  '+title,anon?215:246,1216,22,cream,'left',anon?505:478,860)
      box(741,1201,124,29,12,'#7b122b')
      label(lines,803,1216,17,gold,'center',115,880)
    }else{
      const tip=g.count===g.guests.length?'圣诞联欢会 · 12 种礼物玩法':'先送小心心领熊，入座后解锁全部玩法'
      label(tip,218,1216,22,cream,'left',490,830)
      holly(843,1217,.83,-.13)
      star(791,1216,8,gold,null,4)
      star(811,1212,4,cream,null,4)
    }
  }
  function giftTable(hud,g,scene,t){
    const c=ctx()
    box(12,1193,876,209,17,tint('#c5333a','#8e152b',1193,176),'#ffda87',2.6)
    giftHeader(hud,g,scene)
    c.save()
    box(18,1236,864,160,12,'#fff8e9')
    c.clip()
    for(let j=0;j<4;j++){
      const y=1236+40*j
      if(j%2)box(18,y,864,40,0,'#ffeed9')
      if(j)line([18,y,882,y],'#e9ceb2',1.15)
    }
    for(let col=1;col<3;col++){
      const x=18+col*288
      line([x,1237,x,1396],'#e8b577',2.4)
    }
    for(let i=0;i<GIFTS.length;i++){
      const [name,id,effect,icon]=GIFTS[i]
      const x=18+i%3*288,y=1256+Math.floor(i/3)*40
      const lit=scene?.kind===id||!scene&&g.tour===i
      const premium=id==='principal'&&!lit
      if(lit){
        box(x+2,y-19,284,38,9,'#ffda66',berry,2.6)
        if(scene)box(x+7,y+15,274*clamp(1-scene.d/scene.fx.duration,0,1),3,1,berry)
      }else if(premium)box(x+1,y-20,287,40,0,'#124b4c')
      else if(id==='heart')box(x,y-20,287,40,0,'#ffe1dc')
      giftIcon(icon,x+22,y,15)
      label(name,x+44,y+1,24,premium?cream:id==='heart'?berry:ink,'left',92,890)
      line([x+143,y-10,x+143,y+10],premium?'#ffe19c88':lit?'#ae6a29':'#e8b983',1.6)
      label(effect,x+215,y+1,23,premium?gold:teal,'center',128,810)
    }
    c.restore()
  }
  function topLine(x,y,w,title,page,g){
    const small=w<400
    message(x+25,y)
    label('弹幕互动',x+48,y,25,cream,'left',104,920)
    label(title,x+165,y,small?18:21,gold,'left',small?79:122,850)
    if(!small){
      const right=x+w-89
      box(right-69,y-14,145,28,12,'#0a403c')
      label('鼓掌 '+g.applause+'/8',right-58,y,17,cream,'left',72)
      for(let j=0;j<8;j++)box(right+14+j*6.5,y-6,4.6,12,2,j<g.applause?gold:'#649889')
    }
    const tail=x+w-(small?12:179)
    label((page+1)+'/'+chatPages.length,tail,y,18,cream,'right',47)
    if(!small)for(let j=0;j<chatPages.length;j++){
      box(tail-147+j*16,y-3.5,12,7,3,page===j?gold:'#639283')
    }
  }
  function chatCell(x,y,w,word,description,small){
    const length=Array.from(word).length
    const cmd=small?Math.min(136,Math.max(86,24*length+14)):
      Math.min(w*.55,Math.max(w*.41,24*length+21))
    box(x,y-17,cmd,35,10,'#ffe6ad','#ffce68',1.5)
    label(word,x+cmd*.5,y+1,small?20:25,berry,'center',cmd-9,920)
    const a=x+cmd+10
    line([a,y,a+14,y,a+9,y-5],gold,2.7)
    line([a+14,y,a+9,y+5],gold,2.7)
    label(description,a+24,y+1,small?20:23,cream,'left',w-cmd-37,780)
  }
  function chatPanel(hud,g,t,scene){
    const start=scene?285:12,end=hud.liveSlot?615:888
    const width=end-start,compact=width<400
    const page=Math.floor((t+1e-6)/CHAT_SECONDS)%chatPages.length
    const [title,tip,...commands]=chatPages[page]
    const now=g.dialog,caption=hud.captions&&now&&now.until>g.time
    const remark=caption?now.who+'老师  '+now.text:scene&&g.quiz&&hud.captions?scene.line:
      g.notice&&!scene?g.notice.text:tip
    box(start,1411,width,176,16,tint('#146859','#0b413c',1411,174),'#e8b65f',2.2)
    topLine(start,1434,width,title,page,g)
    line([start+13,1453,end-13,1453],'#e9ce897a',1.3)
    if(compact){
      for(let i=0;i<4;i++){
        const [word,desc]=commands[i]
        const x=start+width*(i%2+.5)/2,y=1471+Math.floor(i/2)*63
        label(word,x,y,22,gold,'center',width/2-12,910)
        label(desc,x,y+27,19,cream,'center',width/2-12)
      }
      return
    }
    const col=(width-26)/2
    for(let i=0;i<4;i++){
      const x=start+17+i%2*col,y=1478+Math.floor(i/2)*43
      chatCell(x,y,col-12,...commands[i],width<720)
    }
    box(start+8,1544,width-16,36,10,'#073732')
    label(remark,start+width/2,1562,21,caption?'#ffe18d':'#fff1c6','center',width-41,760)
    if(width>750){
      snowCrystal(start+23,1562,8,.35,gold)
      snowCrystal(end-23,1562,8,.35,gold)
    }
  }
  function cameraSlot(){
    const c=ctx()
    c.save();box(626,1411,262,176,15,'#e9d8ac',gold,2.5);c.clip()
    cloud(698,1534,.69,'#fff5d8');book(762,1498,42,-.1)
    for(const side of [-1,1])for(const v of [-1,1]){
      const x=757+side*118,y=1499+v*76
      line([x-16*side,y,x,y,x,y-16*v],cream,3)
    }
    c.restore()
  }
  return function board(hud,g,t,scene){
    const c=ctx();c.save()
    box(0,BOARD_TOP,900,1600-BOARD_TOP,0,tint('#134635','#062e2e',BOARD_TOP,419))
    for(let i=0;i<22;i++)box(44*i-6,1188,15,413,0,'#75ad8031')
    for(let i=0;i<10;i++)box(0,1190+44*i,900,13,0,'#75ad8031')
    box(0,1181,900,6,0,'#ffd796')
    for(let i=-1;i<27;i++){
      const x=i*36
      poly([x,1181,x+15,1181,x+10,1187,x-5,1187],'#c4363b')
      line([x+21,1186,x+26,1181],cream,2.4)
    }
    giftTable(hud,g,scene,t)
    chatPanel(hud,g,t,scene)
    if(hud.liveSlot)cameraSlot()
    for(let i=0;i<26;i++){
      const x=i*36,l=.82+.15*sin(t*2.5+i*PI*.63)
      glimmer(x,1595,9,'#ffd369',l*.55)
      circle(x,1595,3.22*l,[gold,'#f78075','#98dec6'][i%3])
    }
    c.restore()
  }
}
