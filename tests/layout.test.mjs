import test from 'node:test'
import assert from 'node:assert/strict'
import {SchoolClass,SEATS,ROWS,COLS,GROUPS,groupOf,place,aisle,AISLES} from '../src/engine.mjs'
import {room} from './classroom.mjs'

test('三组各10席，全班15对同桌，桌牌、过道和画面边界互不重叠',()=>{
  assert.deepEqual([GROUPS,ROWS,COLS,SEATS],[3,5,6,30])
  const g=room(SEATS)
  assert.deepEqual(AISLES,[41,307,593,859])
  assert.deepEqual(Array.from({length:COLS},(_,i)=>place(i).x),[109,219,395,505,681,791])
  assert.deepEqual(Array.from({length:ROWS},(_,i)=>place(i*COLS).y),[390,531,672,813,954])
  assert.equal(g.count,30)
  const seats=Array.from({length:SEATS},(_,i)=>i)
  const positions=seats.map(place)
  for(let group=0;group<3;group++){
    const bank=seats.filter(i=>groupOf(i)===group)
    assert.equal(bank.length,10)
    assert.equal(new Set(bank.map(i=>positions[i].y)).size,5)
    assert.equal(new Set(bank.map(i=>positions[i].x)).size,2)
  }
  for(const i of seats){
    const {x,y}=positions[i]
    assert.ok(x-55>0&&x+55<900&&y-111>270&&y+34<1024)
    assert.equal(g.buddy(g.spots[i]),g.spots[i^1])
    assert.equal(groupOf(i),groupOf(i^1))
    assert.ok(AISLES.includes(aisle(i)))
    for(const lane of AISLES)assert.ok(Math.abs(lane-x)>54)
    for(const j of seats.slice(i+1)){
      assert.ok(Math.abs(x-positions[j].x)>=106||Math.abs(y-positions[j].y)>=134)
    }
  }
})
test('满班每席巡查路径在7秒内到达，1号和30号双向换位不丢名牌',()=>{
  const g=room(30)
  const a=g.spots[0],b=g.spots[29]
  for(const p of g.list()){
    g.guide.x=587;g.guide.y=1150
    assert.ok(g.startCheck(p))
    const steps=g.guide.path
    assert.ok(steps.reduce((n,step)=>n+step.dur,0)<7)
    assert.equal(steps.at(-1).tx,aisle(p.seat))
    assert.ok(g.sit(p))
  }
  assert.ok(g.handle({name:a.name,text:'换位 30号'}))
  assert.ok(g.handle({name:b.name,text:'同意'}));g.tick(7)
  assert.equal(g.spots[29],a);assert.equal(g.spots[0],b)
  assert.ok(g.atSeat(a)&&g.atSeat(b))
  assert.equal(g.buddy(a).seat,28);assert.equal(g.buddy(b).seat,1)
})
test('满座合照结束后，四条通道都能在离场倒计时内走完',()=>{
  const g=room(30)
  g.advance();g.advance()
  assert.equal(g.honors.count,30);assert.equal(g.phase,'photo')
  g.advance()
  assert.equal(g.phase,'exit')
  g.tick(3.87)
  for(const p of g.list())assert.ok(p.x<0||p.x>900||p.y<240,p.name)
  g.tick(.2);assert.equal(g.count,0);assert.ok(g.standby)
})
test('满班预览仅限演练，真实模式无论设置都空班启动',()=>{
  assert.equal(new SchoolClass({fullDemo:true}).count,0)
  const g=new SchoolClass({fullDemo:true,demo:true})
  assert.equal(g.count,30);assert.equal(g.spots.filter(Boolean).length,30)
  assert.equal(new SchoolClass({demo:true}).count,26)
})
