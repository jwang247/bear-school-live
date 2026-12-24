import test from 'node:test'
import assert from 'node:assert/strict'
import {createCanvas} from '@napi-rs/canvas'
import {SchoolClass} from '../src/engine.mjs'
import {HUD} from '../src/paint.mjs'
import {GIFTS,parseCommand} from '../src/rules.mjs'
import {chatPages} from '../src/interaction-board.mjs'
import {lessons,lessonDuration,lessonOrder} from '../src/showcase.mjs'
import {room} from './classroom.mjs'

// Probe the broadcast layer only. A saved photo or a close-up may draw its
// own copy of a label without making it visible on the live screen.
function board(t){
  const previous=globalThis.document
  const canvas=()=>createCanvas(900,1600)
  globalThis.document={createElement:canvas}
  t.after(()=>{if(previous)globalThis.document=previous;else delete globalThis.document})
  const hud=new HUD(canvas(),canvas(),canvas(),1)
  const live=hud.front.getContext('2d'),back=hud.back.getContext('2d')
  let rows,layout,where,opening
  // Include the welcome message and the principal's banner above the board.
  const checkText=value=>{
    const text=String(value).normalize('NFKC').replace(/\s/g,'')
    assert.doesNotMatch(text,/[钻鑽💎]/u,where+' 画面出现钻数 '+text)
    if(opening)assert.doesNotMatch(text,/圣诞邀请函|送出?「?小心心|礼物「小心心」|待机/,where+' 开班邀请遮挡 '+text)
    return text
  }
  back.fillText=back.strokeText=live.strokeText=checkText
  live.fillText=(value,x,y)=>{
    const text=checkText(value)
    const m=live.getTransform()
    const left=m.a*x+m.c*y+m.e,top=m.b*x+m.d*y+m.f
    if(top<=1181)return
    // Substitute one unique pixel inside each label. A clip, shutter flash,
    // postcard or transition drawn over it will remove or change that pixel.
    const dx=live.textAlign==='center'?0:live.textAlign==='right'?-4:4
    const px=Math.floor(left+dx),py=Math.floor(top),id=rows.length+1
    rows.push({text,x:left,y:top,px,py,id})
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
    function visible(label,expected){
      assert.ok(label,where+' 缺少 '+expected)
      const {id,px,py}=label
      assert.ok(px>=0&&px<900&&py<1600,where+' 超出画面 '+expected)
      assert.deepEqual([...live.getImageData(px,py,1,1).data],[17,id,239,255],where+' 遮挡 '+expected)
      return [label.x,label.y]
    }
    assert.doesNotMatch(rows.map(r=>r.text).join('|'),/红花榜|淘气榜|等你上榜/,where)
    for(const title of ['礼物互动','弹幕互动'])visible(rows.find(r=>r.text.startsWith(title)),title)
    // Standalone numbers elsewhere can be seat labels or countdowns.
    const cells=rows.filter(r=>r.x>=18&&r.x<=882&&r.y>=1236&&r.y<1396)
    for(const {text} of cells)assert.doesNotMatch(text,/^\d+$/,where+' 礼物格出现裸价 '+text)
    const grid=GIFTS.map(([name,,effect])=>{
      const gift=cells.find(r=>r.text===name)
      const position=visible(gift,name)
      const description=visible(cells.find(r=>r.text===effect&&Math.abs(r.y-gift.y)<8),name+' '+effect)
      assert.ok(description[0]>position[0]&&description[0]<position[0]+248,where+' 效果与礼物错位 '+name)
      return {position,description}
    })
    assert.equal(grid.length,12)
    for(const [i,{position:[x,y]}] of grid.entries()){
      if(i%3)assert.ok(grid[i-1].description[0]<x,where+' 相邻礼物效果重叠')
      if(i>=3)assert.ok(y>grid[i-3].position[1],where+' 礼物行重叠')
      assert.equal(y,grid[i-i%3].position[1],where+' 行未对齐')
      assert.equal(x,grid[i%3].position[0],where+' 列未对齐')
    }
    layout??=grid
    assert.deepEqual(grid,layout,where+' 礼物位置改变')
    return rows.map(r=>r.text)
  }
}

test('开场直接显示四只虚拟熊，保留小心心礼物格，隐藏领熊邀请',t=>{
  const draw=board(t),g=new SchoolClass({live:true})
  for(const step of [0,5,14.9]){
    g.tick(step)
    assert.ok(draw(g).includes('小心心'))
    assert.ok(draw(g,[],true).includes('小心心'))
  }
})

test('待机、上课、开关真人镜头与字幕、颁奖、合照闪光和跨班转场均完整显示底部互动板',t=>{
  const draw=board(t),events=[]
  const g=new SchoolClass({notify:e=>events.push(e)})
  const check=()=>{draw(g,events);draw(g,events,true,false)}
  check()
  g.gift('桃酥','小心心');g.tick(2);check()
  g.tick(18);assert.equal(g.phase,'lesson')
  g.handle({name:'桃酥',text:'圣诞快乐'});g.tick(.5);check()
  g.gift('桃酥','鲜花');g.tick(5);check()
  g.advance();assert.equal(g.phase,'award');check()
  g.tick(9);assert.equal(g.phase,'photo');check()
  g.tick(.15);check();g.tick(2);check()
  g.advance();assert.equal(g.phase,'exit');check()
  g.tick(3.3);check();g.tick(.65);check()
  g.tick(.1);assert.ok(g.standby&&g.route===2);check()
})

test('整轮礼物演练不显示钻数，特写、欢迎和校长快门均不遮挡十二种礼物与效果',t=>{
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

test('普通课堂弹幕互动每六秒翻一页，六页后重复，展示完整玩法和邀请示例',t=>{
  const draw=board(t),g=room(4)
  const actions=new Set()
  for(const [, ,...commands] of chatPages)for(const [word] of commands){
    const action=parseCommand(word)
    assert.ok(action,'无法识别弹幕示例 '+word)
    actions.add(action.type)
  }
  assert.equal(actions.size,23)
  g.lastQuiz=3
  const pages=[
    ['圣诞快乐','鼓掌','点赞','我在哪'],
    ['薯片','午睡','火锅','纸飞机'],
    ['举手','加油','坐好','打小报告'],
    ['换','换装','一二','布布'],
    ['邀请同桌','换位','同意','拒绝'],
    ['换座','离座','香蕉','我在哪']
  ]
  // Start on a whole cycle in a seated, non-demo class. Probe either side
  // of every boundary without depending on binary rounding at exactly 6 s.
  function pageAt(seconds){
    g.tick(36+seconds-g.time)
    return draw(g).map(s=>s.replace(/[「」]/g,''))
  }
  for(let i=0;i<=6;i++){
    const expected=pages[i%6]
    for(const offset of [.01,5.99]){
      const labels=pageAt(i*6+offset)
      assert.ok(labels.some(s=>s.includes((i%6+1)+'/6')),'页码与时间不符 '+g.time.toFixed(2))
      for(const word of expected){
        const match=labels.some(s=>word==='换'?s===word:s.startsWith(word))
        assert.ok(match,'第 '+(i%6+1)+' 页缺少 '+word+'，时间 '+g.time.toFixed(2))
      }
    }
  }
})
