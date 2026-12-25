import test from 'node:test'
import assert from 'node:assert/strict'
import {createCanvas} from '@napi-rs/canvas'
import {SchoolClass} from '../src/engine.mjs'
import {HUD} from '../src/paint.mjs'
import {GIFTS,parseCommand} from '../src/rules.mjs'
import {chatPages,paintChatHints,CHAT_SECONDS,GIFT_SECONDS_PER_PAGE,BOARD_TOP} from '../src/interaction-board.mjs'
import {lessons,lessonDuration,lessonOrder} from '../src/showcase.mjs'
import {room} from './classroom.mjs'

const normalize=value=>String(value).normalize('NFKC').replace(/\s/g,'')
const gifts=GIFTS.map(([name,,effect])=>[name,effect])
const chats=chatPages.map(page=>page.slice(1))
const giftPages=[gifts.slice(0,6),gifts.slice(6)]
const labels=new Set([...gifts.flat(),...chats.flat(3),...chatPages.map(([title])=>title)].map(normalize))
const headings=['礼物互动','发弹幕','弹幕互动']

// Probe the broadcast layer only. A saved photo or a close-up may draw its
// own copy of a label without making it visible on the live screen.
function board(t){
  const previous=globalThis.document
  const canvas=()=>createCanvas(900,1600)
  globalThis.document={createElement:canvas}
  t.after(()=>{if(previous)globalThis.document=previous;else delete globalThis.document})
  const hud=new HUD(canvas(),canvas(),canvas(),1)
  const live=hud.front.getContext('2d'),back=hud.back.getContext('2d')
  let rows,where,opening
  // Include the welcome message and the principal's banner above the board.
  const checkText=value=>{
    const text=normalize(value)
    assert.doesNotMatch(text,/[钻鑽💎]/u,where+' 画面出现钻数 '+text)
    if(opening)assert.doesNotMatch(text,/圣诞邀请函|送出?「?小心心|礼物「小心心」|待机/,where+' 开班邀请遮挡 '+text)
    return text
  }
  back.fillText=back.strokeText=live.strokeText=checkText
  live.fillText=(value,x,y)=>{
    const text=checkText(value)
    const m=live.getTransform()
    const left=m.a*x+m.c*y+m.e,top=m.b*x+m.d*y+m.f
    if(top>BOARD_TOP)assert.ok(!headings.includes(text),where+' 互动标题仍在底部')
    if(top>BOARD_TOP&&top<1290){
      assert.equal(text,'任何礼物都可以入座',where+' 字幕与入座提示重叠')
      assert.equal(left,450)
      assert.match(live.font,/\b[5-9]\dpx\b/)
    }else if(left<90||left>810||top<116||top>279)return
    // Substitute one unique pixel inside each label. A clip, shutter flash,
    // postcard or transition drawn over it will remove or change that pixel.
    const dx=live.textAlign==='center'?0:live.textAlign==='right'?-4:4
    const px=Math.floor(left+dx),py=Math.floor(top),id=rows.length+1
    rows.push({text,px,py,id,y:top})
    live.save();live.resetTransform()
    live.fillStyle='rgb(17,'+id+',239)'
    live.fillRect(px,py,1,1)
    live.restore()
  }
  return (g,events=[],camera=false,captions=true)=>{
    rows=[]
    opening=g.live&&g.phase==='board'&&g.count===g.guests.length
    hud.liveSlot=camera;hud.captions=captions
    where=[g.phase,g.giftFx?.kind,g.time.toFixed(2),camera?'镜头开':'镜头关'].join(' ')
    hud.draw(g,g.time,events)
    // In the empty test classroom there are no pupils or effects in front of
    // the first row. An icon extending past the board would paint this strip.
    if(g.standby&&g.route===1&&!events.length){
      const pixels=live.getImageData(90,280,721,48).data
      assert.ok(!pixels.some((v,i)=>i%4===3&&v),where+' 互动栏进入教室')
    }
    function visible({px,py,id}){
      const pixel=live.getImageData(px,py,1,1).data
      return pixel[0]===17&&pixel[1]===id&&pixel[2]===239&&pixel[3]===255
    }
    function checkPage(cells,title,pairs,subtitle){
      const expected=[title,...pairs.flat(2).map(normalize),normalize(subtitle)]
      const actual=cells.filter(r=>headings.includes(r.text)||labels.has(r.text)||/^\d+\/\d+$/.test(r.text))
      assert.deepEqual(actual.map(r=>r.text).sort(),expected.slice().sort(),where+' '+title+'轮播内容不符')
      for(const field of [0,1]){
        const order=pairs.flatMap(pair=>[pair[field]].flat().map(normalize))
        const shown=actual.filter(r=>order.includes(r.text)).sort((a,b)=>a.py-b.py||a.px-b.px)
        assert.deepEqual(shown.map(r=>r.text),order,where+' '+title+'顺序不符')
      }
      for(const row of actual)assert.ok(visible(row),where+' 遮挡 '+row.text)
      return expected
    }
    const banner=rows.filter(r=>r.y>BOARD_TOP)
    assert.equal(banner.length,1,where+' 缺少常驻入座提示')
    assert.ok(visible(banner[0]),where+' 入座提示被遮挡')
    const giftCells=rows.filter(r=>r.y>=200&&r.y<BOARD_TOP)
    for(const {text} of giftCells)assert.doesNotMatch(text,/^\d+$/,where+' 礼物格出现裸价 '+text)
    const giftIndex=Math.floor((g.time+1e-6)/GIFT_SECONDS_PER_PAGE)%giftPages.length
    const gift=checkPage(giftCells,'礼物互动',giftPages[giftIndex],(giftIndex+1)+'/2')
    const center=rows.filter(r=>r.y<=192)
    let chat=null
    if(!g.active||g.quiz||g.check||g.giftFx||g.invitations.size||(g.ambient&&g.phase==='lesson')){
      // A scene can ask for a specific reply, but should replace the rotating examples.
      const text=new Set(center.map(r=>r.text))
      assert.ok(!chats.flat().some(pair=>pair.flat().every(s=>text.has(normalize(s)))),where+' 黑板占用时仍显示口令示例')
    }else if(g.route===1||g.time-g.roundStart>=1){
      // A new class briefly fades in behind the transition, above the gift rail.
      const index=Math.floor((g.time+1e-6)/CHAT_SECONDS)%chats.length
      chat=checkPage(center,'发弹幕',chats[index],chatPages[index][0])
    }
    return {gift,chat,prompt:center.some(r=>r.text.includes('发弹幕')&&visible(r))}
  }
}

test('开场直接显示四只虚拟熊，首屏有小心心，之后照常轮播且不显示领熊邀请',t=>{
  const draw=board(t),g=new SchoolClass({live:true})
  for(const time of [0,5,6,12,19.9]){
    g.tick(time-g.time)
    assert.equal(g.count,4);assert.equal(g.guests.length,4)
    for(const camera of [false,true])assert.equal(draw(g,[],camera).gift.includes('小心心'),time%12<6)
  }
})

test('等待入座时课堂倒计时保持不变，礼物栏和弹幕栏仍按各自的周期翻页',t=>{
  const draw=board(t),g=new SchoolClass()
  for(let step=0;step<12;step++){
    if(step)g.tick(CHAT_SECONDS)
    assert.ok(g.standby);assert.equal(g.age,0)
    draw(g)
  }
})

test('待机、上课、开关真人镜头与字幕、颁奖、合照闪光和跨班转场均显示黑板下沿互动栏',t=>{
  const draw=board(t),events=[]
  const g=new SchoolClass({notify:e=>events.push(e)})
  const check=()=>{draw(g,events);draw(g,events,true,false)}
  check()
  g.gift('桃酥','小心心');g.tick(2);check()
  g.tick(18);assert.equal(g.phase,'lesson')
  g.handle({name:'桃酥',text:'圣诞快乐'});g.tick(.5);check()
  g.gift('桃酥','鲜花');g.tick(5);check()
  assert.ok(g.startQuiz(0));check()
  assert.ok(g.startCheck(g.match('桃酥')));check()
  g.advance();assert.equal(g.phase,'award');check()
  g.tick(9);assert.equal(g.phase,'photo');check()
  g.tick(.15);check();g.tick(2);check()
  g.advance();assert.equal(g.phase,'exit');check()
  g.tick(3.3);check();g.tick(.65);check()
  g.tick(.1);assert.ok(g.standby&&g.route===2);check()
  for(let i=0;i<4;i++){g.tick(GIFT_SECONDS_PER_PAGE);check()}
})

test('整轮礼物演练不显示钻数，礼物剧情让弹幕栏暂时隐藏，特写和校长快门不遮挡礼物栏',t=>{
  const draw=board(t),events=[],g=new SchoolClass({demo:true,notify:e=>events.push(e)})
  const play=lessons(g),seen=new Set()
  for(let second=0;second<=lessonDuration;second++){
    if(second)play(1)
    if(g.tour!=null)seen.add(lessonOrder[g.tour])
    draw(g,events,second%2===1)
  }
  assert.deepEqual([...seen],lessonOrder)
  assert.equal(events.filter(e=>e.type==='giftSnap').length,1)
})

test('抢答、巡查和邀请均提示发弹幕，事件与表演结束后恢复当期口令，礼物栏始终保留',t=>{
  const draw=board(t),g=room(3),p=g.spots[0],q=g.spots[2]
  function expectReply(event){
    const page=draw(g)
    assert.equal(page.chat,null)
    assert.ok(page.prompt,event+' 缺少发弹幕提示')
  }
  g.lastQuiz=3
  assert.ok(draw(g).chat)
  assert.ok(g.startQuiz(0));expectReply('水果抢答')
  assert.ok(g.answer(p,g.quiz.answers[0]))
  assert.equal(draw(g).chat,null)
  g.tick(g.quiz.hide-g.time+.1);assert.ok(draw(g).chat)
  assert.ok(g.startCheck(p));expectReply('巡查')
  assert.ok(g.sit(p));assert.ok(draw(g).chat)
  for(const swap of [false,true]){
    assert.ok(g.invite(p,q,swap));expectReply(swap?'换位申请':'同桌邀请')
    assert.ok(g.reply(q,false));assert.ok(draw(g).chat)
  }
  assert.ok(g.gift(p.name,'热气球'))
  const duration=g.giftFx.duration
  g.tick(duration/2);assert.equal(draw(g).chat,null)
  g.tick(duration/2);assert.ok(draw(g).chat)
})

test('每页四项，发弹幕只输入黄框里的口令，效果放在下方，邀请回复一格两个黄框',()=>{
  assert.match(chatPages[0][0],/只发.*黄框/)
  assert.deepEqual(chats[0].map(([word])=>word),['圣诞快乐','鼓掌','点赞','我在哪'])
  assert.deepEqual(chats[2][0],['换颜色','白熊↔棕熊'])
  assert.deepEqual(chats[3][3],[['同意','拒绝'],'回复邀请'])
  for(const [index,pairs] of chats.entries()){
    const positions=new Map(),boxes=[]
    paintChatHints({
      circle(){},poly(){},line(){},
      box(x,y,w,h,r,color){if(color==='#ffe39b')boxes.push({x,y,w,h})},
      label(text,x,y,size,color,align,width){positions.set(normalize(text),{x,y,width})}
    },index*CHAT_SECONDS)
    let last=170
    for(const [word,desc] of pairs){
      const effect=positions.get(normalize(desc))
      const commands=[word].flat().map(s=>positions.get(normalize(s)))
      for(const from of commands){
        assert.ok(from.y<effect.y&&effect.y<=187)
        const box=boxes.find(b=>b.x<from.x&&from.x<b.x+b.w&&b.y<from.y&&from.y<b.y+b.h)
        assert.ok(box&&box.y+box.h<effect.y,word+' 应单独加框')
        assert.ok(box.y>=145&&box.x>=last&&box.x+box.w<=730,word+' 不应遮挡其他口令或时钟')
        last=box.x+box.w
      }
      assert.equal(effect.x,(commands[0].x+commands.at(-1).x)/2)
      if(commands.length===2)assert.equal(positions.get('或').x,effect.x)
    }
  }
})

test('六种礼物六秒换页，四项弹幕五秒换页，分别十二秒和二十秒循环',t=>{
  const draw=board(t),g=room(4)
  assert.equal(GIFT_SECONDS_PER_PAGE,6);assert.equal(CHAT_SECONDS,5);assert.equal(BOARD_TOP,1181)
  assert.equal(gifts.length,12);assert.equal(chats.length,4)
  assert.ok(chats.every(page=>page.length===4))
  const actions=new Set()
  for(const commands of chats)for(const [words,description] of commands){
    assert.ok(description)
    for(const word of [words].flat()){
      const action=parseCommand(word)
      assert.ok(action,'无法识别弹幕示例 '+word)
      actions.add(action.type)
    }
  }
  assert.deepEqual(actions,new Set(['holiday','clap','like','find','chips','nap','pot','sit','shape','dress','move','swap','invite','yes','no','answer']))
  assert.equal(new Set([...actions].map(k=>['yes','no'].includes(k)?'reply':k)).size,15)
  g.lastQuiz=3
  // room() has already advanced through admission. Start on the next full
  // cycle and sample both sides of every boundary, including the wrap.
  g.tick(60-g.time)
  const first=draw(g)
  for(let second=1;second<=60;second++){
    if(second%5&&second%6)continue
    g.tick(60+second-.01-g.time)
    const before=draw(g)
    g.tick(.01)
    const after=draw(g)
    assert.equal(before.gift[1]!==after.gift[1],second%6===0)
    assert.equal(before.chat.join('|')!==after.chat.join('|'),second%5===0)
    if(second%12===0)assert.deepEqual(after.gift,first.gift)
    if(second%20===0)assert.deepEqual(after.chat,first.chat)
  }
})
