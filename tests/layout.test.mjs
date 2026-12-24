import test from 'node:test'
import assert from 'node:assert/strict'
import {SchoolClass,SEATS,ROWS,COLS,GROUPS,groupOf,place,aisle,AISLES} from '../src/engine.mjs'
import {room} from './classroom.mjs'

test('四组各14席，全班28对同桌，桌牌、过道和画面边界互不重叠',()=>{
  assert.deepEqual([GROUPS,ROWS,COLS,SEATS],[4,7,8,56])
  const g=room(SEATS)
  assert.equal(g.count,56)
  const seats=Array.from({length:SEATS},(_,i)=>i)
  const positions=seats.map(place)
  for(let group=0;group<4;group++){
    const bank=seats.filter(i=>groupOf(i)===group)
    assert.equal(bank.length,14)
    assert.equal(new Set(bank.map(i=>positions[i].y)).size,7)
    assert.equal(new Set(bank.map(i=>positions[i].x)).size,2)
  }
  for(const i of seats){
    const {x,y}=positions[i]
    assert.ok(x-42>0&&x+42<900&&y-86>255&&y+25<1024)
    assert.equal(g.buddy(g.spots[i]),g.spots[i^1])
    assert.equal(groupOf(i),groupOf(i^1))
    assert.ok(AISLES.includes(aisle(i)))
    for(const lane of AISLES)assert.ok(Math.abs(lane-x)>41)
    for(const j of seats.slice(i+1)){
      assert.ok(Math.abs(x-positions[j].x)>=82||Math.abs(y-positions[j].y)>=103)
    }
  }
})
test('满班每席巡查路径在7秒内到达，1号和56号双向换位不丢名牌',()=>{
  const g=room(56)
  const a=g.spots[0],b=g.spots[55]
  for(const p of g.list()){
    g.guide.x=587;g.guide.y=1150
    assert.ok(g.startCheck(p))
    const steps=g.guide.path
    assert.ok(steps.reduce((n,step)=>n+step.dur,0)<7)
    assert.equal(steps.at(-1).tx,aisle(p.seat))
    assert.ok(g.sit(p))
  }
  assert.ok(g.handle({name:a.name,text:'换位 56号'}))
  assert.ok(g.handle({name:b.name,text:'同意'}));g.tick(7)
  assert.equal(g.spots[55],a);assert.equal(g.spots[0],b)
  assert.ok(g.atSeat(a)&&g.atSeat(b))
  assert.equal(g.buddy(a).seat,54);assert.equal(g.buddy(b).seat,1)
})
test('满座合照结束后，五条通道都能在离场倒计时内走完',()=>{
  const g=room(56)
  g.advance();g.advance()
  assert.equal(g.honors.count,56);assert.equal(g.phase,'photo')
  g.advance()
  assert.equal(g.phase,'exit')
  g.tick(3.87)
  for(const p of g.list())assert.ok(p.x<0||p.x>900||p.y<240,p.name)
  g.tick(.2);assert.equal(g.count,0);assert.ok(g.standby)
})
test('满班预览仅限演练，真实模式无论设置都空班启动',()=>{
  assert.equal(new SchoolClass({fullDemo:true}).count,0)
  const g=new SchoolClass({fullDemo:true,demo:true})
  assert.equal(g.count,56);assert.equal(g.spots.filter(Boolean).length,56)
  assert.equal(new SchoolClass({demo:true}).count,52)
})
