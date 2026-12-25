import {test} from 'node:test'
import assert from 'node:assert/strict'
import {room} from './classroom.mjs'
const setup=n=>room(n,'小淘气')
test('纸飞机飞到老师身旁才记录淘气，连续投递分开站位',()=>{
  const g=setup(6)
  for(let i=0;i<3;i++)assert.ok(g.trouble(g.spots[i],'plane'))
  g.tick(1.8);assert.equal(g.rank('mischief').length,0)
  g.tick(.4);assert.equal(g.rank('mischief').length,3)
  assert.equal(new Set(g.list().filter(p=>p.penalty).map(p=>p.penalty.x)).size,3)
  g.tick(15);assert.equal(g.list().filter(p=>p.penalty).length,0)
})
test('共享暖锅后会自动巡查，其他动作不能夺走目标特写',()=>{
  const g=setup(6)
  g.handle({name:g.spots[0].name,text:'火锅'});g.tick(7.1)
  assert.ok(g.check)
  const who=g.check.id
  assert.ok(who===g.spots[0].key||who===g.spots[1].key)
  g.handle({name:g.spots[4].name,text:'换颜色'})
  assert.equal(g.focus.id,who)
  assert.ok(g.handle({name:who,text:'坐好'}))
  assert.equal(g.check,null)
  assert.equal(g.spots[0].trouble,null);assert.equal(g.spots[1].trouble,null)
})
test('申请与答题各自计时，申请过期不交换',()=>{
  const g=setup(3)
  let a=g.spots[0],b=g.spots[2]
  g.invite(a,b,true);g.startQuiz(0);g.answer(b,'香蕉')
  g.tick(45);assert.equal(g.invitations.size,1)
  g.tick(15.1);assert.equal(g.invitations.size,0);assert.equal(a.seat,0);assert.equal(b.seat,2)
})
test('最后五秒和结算期间的新观众不论礼物种类都按次序等候，不补演或自动续座',()=>{
  const g=setup(2),p=g.spots[0]
  g.tick(235);g.gift(p.name,'小心心',8);g.gift('末班','小心心')
  g.gift('路过','棒棒糖',4);g.gift(p.name,'啤酒')
  assert.deepEqual(g.snapshot().queue,['末班','路过']);assert.equal(p.stars,0);assert.equal(p.trouble,null)
  assert.equal(p.hearts,9);assert.equal(g.giftFx.kind,'beer')
  g.advance();g.gift('结算','加油鸭');g.advance();g.gift('合影','小心心');g.advance();g.gift('离场','纸风车');g.advance()
  assert.deepEqual(g.list().map(p=>p.name),['末班','路过','结算','合影','离场'])
  assert.deepEqual(g.list().map(p=>p.hearts),[1,0,0,1,0])
  assert.equal(g.receipts.get('棒棒糖'),4);assert.equal(g.giftTotal,19)
  assert.equal(g.giftFx,null);assert.deepEqual(g.giftQueue,[])
})
test('整个教室没有空位时普通观众不能靠口令进入等候名单',()=>{
  const g=setup(30)
  for(const text of ['我在哪','上课','换装','1','入座','留座','预约','换位 2号'])g.handle({name:'云',text})
  assert.equal(g.next.size,0)
  g.gift('云','小心心',3)
  assert.deepEqual(g.snapshot().queue,['云'])
  assert.equal(g.handle({name:'云',text:'下课'}),false)
  assert.deepEqual(g.snapshot().queue,['云'])
})
test('同桌移走或离开后，不会遗留跨桌的锅或检查对象',()=>{
  const g=setup(4)
  g.trouble(g.spots[0],'pot');g.swap(g.spots[0],5);assert.equal(g.spots[1].trouble,null)
  g.trouble(g.spots[2],'nap');g.startCheck(g.spots[2]);g.leave(g.spots[2]);assert.equal(g.check,null)
  assert.equal(g.spots[3].trouble,null);assert.equal(g.match(''),null)
})
