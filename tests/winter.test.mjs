import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {SchoolClass} from '../src/engine.mjs'
import {pupilRig,animateActor} from '../src/models.mjs'
import {parseRow} from '../src/reader.mjs'
import {parseCommand,OUTFITS,giftInfo} from '../src/rules.mjs'
import {cueTrack,cuts} from '../src/sound.mjs'
import {showcase,lessons,lessonDuration} from '../src/showcase.mjs'

const greet=(g,n='桃子')=>g.handle(parseRow(n+'：圣诞快乐！'))
import {room} from './classroom.mjs'
function activeClass(n=3){
  const g=room(n)
  g.nextRisk=Infinity
  return g
}

test('祝福口令从评论进入，礼物表和普通对话不会触发',()=>{
  assert.deepEqual(parseCommand('圣诞 快乐！'),{type:'holiday'})
  assert.deepEqual(parseCommand('聖誕快樂'),{type:'holiday'})
  assert.equal(parseCommand('祝大家圣诞快乐'),null)
  assert.ok(!giftInfo('圣诞快乐'))
  assert.equal(parseRow('桃子 送出了 圣诞快乐 × 1','gift')?.type,'review')
  const custom=activeClass()
  assert.ok(custom.handle({name:'同学0',type:'gift',gift:'圣诞快乐',count:1}))
  assert.equal(custom.receipts.get('圣诞快乐'),1)
  assert.ok(custom.winterUntil<0)
  const g=new SchoolClass({demo:false})
  assert.equal(greet(g),true)
  assert.equal(g.count,0);assert.equal(g.standby,true);assert.equal(g.next.size,0)
  assert.ok(g.dialog.text.includes('圣诞快乐'))
})
test('同一班雪景约 4.6 秒，八秒内合并刷屏，不抢座不变更分数',()=>{
  const events=[],g=activeClass(30)
  g.notify=e=>events.push(e)
  const before=g.list().map(p=>[p.name,p.seat,p.stars,p.mischief])
  assert.ok(greet(g,'同学2'))
  for(let i=0;i<140;i++)assert.equal(greet(g,'祝福'+i),false)
  assert.equal(events.filter(e=>e.type==='snow').length,1)
  assert.ok(g.winterUntil>g.time);g.tick(4.65);assert.ok(g.winterUntil<g.time)
  assert.equal(greet(g),false);g.tick(3.42);assert.equal(greet(g),true)
  assert.equal(events.filter(e=>e.type==='snow').length,2)
  assert.equal(g.next.size,0);assert.equal(g.count,30);assert.equal(g.next.size,0)
  assert.deepEqual(before,g.list().map(p=>[p.name,p.seat,p.stars,p.mischief]))
})
test('祝福不会打断老师巡查，也不影响等候中的观众',()=>{
  const g=activeClass()
  const p=g.list()[0]
  assert.ok(g.startCheck(p))
  const check=g.check,dialog=g.dialog,focus=g.focus
  assert.ok(greet(g,p.name))
  assert.equal(g.check,check);assert.equal(g.dialog,dialog);assert.equal(g.focus,focus)
  assert.ok(g.handle({name:p.name,text:'坐好'}))
  const h=activeClass(30)
  h.gift('新生','小心心');assert.ok(greet(h,'同学1'))
  assert.deepEqual(h.snapshot().queue,['新生'])
  h.advance();assert.equal(greet(h),false)
})
test('整班装扮覆盖两位老师、两种小熊及每套衣服，帽球随头部运动',()=>{
  const g=activeClass()
  for(let kind of [0,1,3,4])for(let suit=0;suit<OUTFITS.length;suit++)for(let enabled of [true,false]){
    const actor=pupilRig(kind,suit,suit+1,enabled),p=kind===3?g.teacher:kind===4?g.guide:g.list()[0]
    assert.equal(actor.hat.parent,actor.head);assert.equal(actor.hat.visible,enabled)
    animateActor(actor,p,g,2.73);actor.r.updateMatrixWorld(true)
    assert.ok(actor.hat.userData.puff.matrixWorld.elements.every(Number.isFinite))
    assert.ok(actor.hat.children.some(part=>part.geo?.attributes.position.count>300))
  }
})
test('两套演练都播放录制素材，音效范围及重复限制有效',()=>{
  const bank=readFileSync('media/bells.wav')
  assert.equal(bank.subarray(0,4).toString(),'RIFF')
  assert.ok(readFileSync('media/winter.mp3').length>200000)
  for(const [offset,len,gain] of Object.values(cuts)){
    assert.ok(offset>=0&&len>.1&&offset+len<=20&&gain>0)
  }
  for(const [tour,seconds] of [[showcase,60],[lessons,lessonDuration]]){
    const select=cueTrack(),sounds=[]
    const g=new SchoolClass({demo:true})
    g.notify=e=>{let key=select(e,e.time);if(key)sounds.push([key,e.time,e.type])}
    const play=tour(g)
    for(let i=0;i<seconds*30;i++)play(1/30)
    assert.ok(sounds.every(([key])=>cuts[key]))
    if(tour===showcase)assert.equal(sounds.filter(s=>s[2]==='snow').length,2)
    else {assert.equal(sounds.filter(s=>s[2]==='join').length,1);assert.equal(g.receipts.size,12)}
  }
})
