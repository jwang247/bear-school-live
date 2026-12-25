import {GIFTS,clamp} from './rules.mjs'

// The blackboard and gift rail advance independently on the class clock.
export const GIFT_SECONDS_PER_PAGE=6
export const CHAT_SECONDS=5
const sendHint='只发黄框里的字'
export const chatPages=[
  [sendHint,['圣诞快乐','点灯下雪'],['鼓掌','攒掌声'],['点赞','飘爱心'],['我在哪','找小熊']],
  [sendHint,['薯片','偷吃零食'],['午睡','趴桌睡觉'],['火锅','同桌开锅'],['坐好','通过巡查']],
  [sendHint,['换颜色','白熊↔棕熊'],['换装','换套衣服'],['换座','随机空位'],['香蕉','抢答示例']],
  ['替换昵称或座号',['我在哪','查座号'],['邀请同桌 小满','坐到一起'],['换位 30号','互换座位'],[['同意','拒绝'],'回复邀请']]
]
// Four choices in the same blackboard area. The last page borrows width
// from the seat lookup so the example with a target name stays legible.
const chatRows=chatPages.map(([, ...pairs])=>{
  const widths=pairs.some(([word])=>Array.isArray(word))?[99,172,131,150]:[138,138,138,138]
  let x=174
  return pairs.map(([word,effect],i)=>{
    const w=widths[i]
    x+=w
    return {word,effect,w,mid:x-w/2}
  })
})
export const BOARD_TOP=1181
const cream='#fff8de',gold='#ffda85',berry='#951e30',teal='#0c544e',ink='#492c21'

const giftsPerPage=6
const giftPages=Math.ceil(GIFTS.length/giftsPerPage)
const start=186,end=805
// Size columns once, taking both the gift name and its effect into account.
function layout(items){
  const weights=items.map(([name,,effect])=>
    Math.max(3.5,Array.from(name).length+1.3,Array.from(effect).length))
  const total=weights.reduce((a,b)=>a+b,0)
  let x=start
  return items.map((item,i)=>{
    const w=(end-start)*weights[i]/total
    const cell={item,x,w,mid:x+w/2,nameWidth:Math.min(Array.from(item[0]).length*22,w-34)}
    x+=w
    return cell
  })
}
const giftRows=Array.from({length:giftPages},(_,i)=>layout(GIFTS.slice(i*giftsPerPage,(i+1)*giftsPerPage)))
function pageStep(t,seconds){
  return Math.floor((Math.max(0,t)+1e-6)/seconds)
}

// Only the words in the yellow boxes are literal commands. Keep the two
// possible replies in one cell with a single shared explanation.
export function paintChatHints({box,label,line,circle,poly},t){
  const page=pageStep(t,CHAT_SECONDS)%chatPages.length
  box(314,115,115,28,14,'#b71e36','#ffd69b',1.6)
  box(324,121,23,15,5,cream)
  poly([328,135,328,140,335,135],cream)
  for(const x of [330,335.5,341])circle(x,128.5,1.6,berry)
  label('发弹幕',386,129,23,cream,'center',72,900)
  label(chatPages[page][0],513,129,22,gold,'center',150,820)
  function command(text,x,width){
    box(x-width/2,146,width,29,8,'#ffe39b')
    label(text,x,160,26,'#5c2b18','center',width-11,880)
  }
  for(const [i,{word,effect,w,mid}] of chatRows[page].entries()){
    if(i)line([mid-w/2,150,mid-w/2,193],'#fff8de55',1.5)
    if(Array.isArray(word)){
      command(word[0],mid-41,58)
      label('或',mid,160,20,cream,'center',20,750)
      command(word[1],mid+41,58)
    }else command(word,mid,Math.min(w-10,Math.max(90,word.length*26+18)))
    label(effect,mid,186,21,cream,'center',w-10,760)
  }
}

// The rail fits below the clock and lesson text, above the first row of desks.
// Both the actual HUD and the viewer preview call this same drawing routine.
export function paintInteractionRail({box,line,label,giftIcon,tint},t,active){
  const step=pageStep(t,GIFT_SECONDS_PER_PAGE)
  const index=step%giftPages
  const remaining=clamp(1-(t-step*GIFT_SECONDS_PER_PAGE)/GIFT_SECONDS_PER_PAGE,0,1)
  // Stay inside the central 720 units, including on a 886 × 1920 fill crop.
  const badge=tint('#cb3444','#a62135',208,54)
  box(91,207,718,64,13,'#85452c')
  box(91,204,718,63,12,tint('#ffe5a4','#dfa05b',204,63),'#8b4830',1.9)
  box(95,208,710,55,9,'#fffae9')
  box(95,208,start-95,55,9,badge)
  box(start-10,208,10,55,0,badge)
  label('礼物互动',140,223,20,cream,'center',82,900)
  label((index+1)+'/'+giftPages,140,248,19,'#ffe3a4','center',71,800)
  const cells=giftRows[index]
  for(const [i,{item,x,w,mid,nameWidth}] of cells.entries()){
    const [name,kind,effect,icon]=item
    if(i%2===0)box(x,208,w,55,0,'#ffedcf')
    if(kind===active)box(x+1,209,w-2,53,8,'#ffdb65')
    if(i)line([x,215,x,256],'#e2b984',1.4)
    giftIcon(icon,mid-nameWidth/2-2,223,12.5)
    label(name,mid+13.5,223,22,ink,'center',nameWidth,880)
    label(effect,mid,249,20.5,teal,'center',w-11,740)
  }
  box(104,264,692*remaining,2.4,1,berry)
}

// Split longer lines as the presenter speaks instead of compressing them
// to the width of a single caption.
function presenterLine(voice){
  const chars=Array.from(voice.text)
  const pages=Math.ceil(chars.length/24)||1,width=Math.ceil(chars.length/pages)
  const offset=Math.min(pages-1,Math.floor((voice.progress||0)*pages))*width
  return (voice.role==='主持人'?'AI 主持':voice.role+'老师')+'  '+chars.slice(offset,offset+width).join('')
}

export function interactionBoard(tools){
  const {ctx,box,poly,line,circle,star,label,avatar,tint,holly,glimmer,book,cloud,snowCrystal}=tools
  function admissionBanner(){
    // Keep the rule inside the same portrait crop as the gift rail.
    for(const side of [-1,1]){
      const x=450+side*345
      poly([x,1212,x+side*62,1212,x+side*44,1246,x+side*62,1278,x,1278],berry,gold,3)
    }
    box(98,1203,704,84,24,'#062d2e')
    box(98,1198,704,84,24,tint('#d82e3e','#9d1428',1198,84),gold,4)
    box(105,1205,690,70,18,null,'#fff0ac88',1.5)
    for(const x of [150,750]){
      star(x-26,1224,8,gold,null,4)
      star(x+26,1252,7,cream,null,4)
      for(const side of [-1,1])line([x,1231,x+side*9,1219,x+side*15,1224,x,1231],gold,4)
      box(x-17,1235,34,26,4,cream)
      box(x-20,1230,40,10,3,gold)
      box(x-4,1230,8,31,1,'#ed5643')
    }
    label('任何礼物都可以入座',450,1240,56,'#fff7c8','center',520,900,'#89122a',4)
  }
  function captions(hud,g,scene){
    const voice=hud.captions&&hud.hostCaption
    const speaking=hud.captions&&g.dialog?.until>g.time
    const msg=voice?presenterLine(voice):
      speaking?g.dialog.who+'老师  '+g.dialog.text:
      scene&&g.quiz&&hud.captions?scene.line:
      g.notice&&!scene?g.notice.text:null
    if(scene){
      const {p,mate,kind,name,title,fx}=scene
      const who=q=>hud.anonymous?(q.seat+1)+'号':q.name
      const recipient=mate&&(kind==='love'||kind==='rose')?' 送给 '+who(mate):''
      const count=fx.count>1?' ×'+fx.count:''
      const status=g.tour!=null?'演练 '+(g.tour+1)+'/12':'正在上演'
      box(108,1197,684,46,19,'#7b142b',gold,2)
      label(status,181,1220,20,gold,'center',128,820)
      if(!hud.anonymous)avatar(p,267,1220,16)
      label(who(p)+recipient+'  ·  '+name+count+'  ·  '+title,hud.anonymous?261:292,1220,22,cream,'left',hud.anonymous?511:482,790)
      box(131,1238,638*clamp(1-scene.d/fx.duration,0,1),3,1,gold)
    }
    // The second caption lane is free outside gift scenes. Show the
    // complete ID at once during a lookup or a long-name spotlight.
    if(!scene&&!hud.anonymous&&g.active&&g.focus){
      const p=g.players.get(g.focus.id)
      if(p){
        const c=ctx()
        c.font='800 27px "PingFang SC",system-ui,sans-serif'
        const width=c.measureText(p.name).width
        if(width>108||g.focus.reason==='#'+(p.seat+1)){
          const w=clamp(Math.ceil(width)+116,252,686),x=450-w/2
          box(x,1250,w,46,19,'#fff5d8','#dbad5f',2)
          box(x+5,1255,78,36,16,'#8d2732')
          label((p.seat+1)+' 号',x+44,1273,22,cream,'center',69,850)
          label(p.name,x+w/2+37,1273,27,'#4d3028','center',w-104,850)
        }
      }
    }
    if(!msg)return
    const y=scene?1277:1220
    box(107,y-21,686,42,17,'#062f30dd','#8faf87',1.4)
    label(msg,450,y,23,voice||speaking?gold:cream,'center',655,790)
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
  // Reserve the bottom corners from y=1411 for the close-up and camera.
  function floor(hud,g,t,scene){
    const c=ctx();c.save()
    box(0,BOARD_TOP,900,1600-BOARD_TOP,0,tint('#145347','#0b3535',BOARD_TOP,419))
    for(let i=0;i<15;i++)box(64*i-12,1188,17,412,0,'#98bf8a0a')
    for(let i=0;i<7;i++)box(0,1190+64*i,900,17,0,'#98bf8a0a')
    box(0,BOARD_TOP,900,6,0,'#ffd796')
    for(let i=-1;i<27;i++){
      const x=i*36
      poly([x,1181,x+15,1181,x+10,1187,x-5,1187],'#c4363b')
      line([x+21,1186,x+26,1181],cream,2.4)
    }
    for(let i=0;i<30;i++){
      const x=30+(i%6)*157+22*Math.sin(i*41),y=1230+Math.floor(i/6)*78+15*Math.cos(i*5)
      if(i%3===0)snowCrystal(x,y,14+(i%5)*2,i*.13,'#ffedb51a')
      else star(x,y,4+i%8,'#ffe1982e',null,4,.3)
    }
    admissionBanner()
    c.save();c.translate(0,98)
    for(const side of [-1,1]){
      holly(450+side*398,1220,.93,side*.18)
      for(let i=0;i<3;i++)circle(450+side*(365-i*10),1220,2.3-i*.35,'#fce6ab85')
    }
    captions(hud,g,scene)
    c.restore()
    if(hud.liveSlot)cameraSlot()
    for(let i=0;i<26;i++){
      const x=i*36,l=.82+.15*Math.sin(t*2.5+i*Math.PI*.63)
      glimmer(x,1595,9,'#ffd369',l*.55)
      circle(x,1595,3.22*l,[gold,'#f78075','#98dec6'][i%3])
    }
    c.restore()
  }
  function rail(g,t,scene){
    paintInteractionRail(tools,t,scene?.kind??GIFTS[g.tour]?.[1])
  }
  return {floor,rail}
}
