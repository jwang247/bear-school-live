import test from 'node:test'
import assert from 'node:assert/strict'
import {createCanvas} from '@napi-rs/canvas'
import {beijingTime} from '../src/board-clock.mjs'
import {HUD} from '../src/paint.mjs'
import {SchoolClass} from '../src/engine.mjs'

test('北京时间使用二十四小时制，表针与数字同步跨过正午和午夜',()=>{
  const at=s=>beijingTime(Date.parse('2026-12-24T'+s+'Z'))
  assert.equal(at('15:59:59.999').text,'23:59:59')
  const midnight=at('16:00:00')
  assert.equal(midnight.text,'00:00:00')
  assert.deepEqual([midnight.hour,midnight.minute,midnight.second],[0,0,0])
  assert.equal(at('04:00:00').text,'12:00:00')
  const now=at('07:30:15')
  assert.equal(now.text,'15:30:15')
  assert.equal(now.hour,(3+30.25/60)/12)
  assert.equal(now.minute,30.25/60)
  assert.equal(now.second,.25)
  assert.equal(now,at('07:30:15.987'))
})

test('课堂计时与时钟独立，正式场次显示直播提示，演练、自测和导出隐藏提示',t=>{
  const original=globalThis.document,canvas=()=>createCanvas(900,1600)
  globalThis.document={createElement:canvas}
  t.after(()=>{globalThis.document=original})
  const hud=new HUD(canvas(),canvas(),canvas(),1)
  const page=hud.front.getContext('2d')
  const text=[]
  page.fillText=s=>text.push(s)
  const g=new SchoolClass({live:true,seed:27})
  function check(game,show,now='03:04:05'){
    text.length=0
    hud.draw(game,game.time,[],Date.parse('2026-12-24T'+now+'+08:00'))
    assert.ok(text.includes('北京时间')&&text.includes(now))
    for(const line of ['正常直播','无不良引导','实时直播非录播'])assert.equal(text.includes(line),show,line)
  }
  check(g,true)
  assert.ok(text.includes('00:20'))
  check(g,true,'03:04:06')
  assert.ok(text.includes('00:20'))
  g.tick(8.1);check(g,true,'03:04:07')
  assert.ok(text.includes('00:12'))
  hud.liveNotice=false;check(g,false)
  hud.liveNotice=true;hud.exporting=true;check(g,false)
  hud.exporting=false
  check(new SchoolClass({demo:true}),false)
  check(new SchoolClass({sample:true}),false)
  g.lesson();g.startQuiz(0);check(g,true)
  assert.ok(text.includes(g.quiz.clue+'？'))
})
