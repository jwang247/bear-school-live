import test from 'node:test'
import assert from 'node:assert/strict'
import {SchoolClass,place} from '../src/engine.mjs'
import {parseCommand,GIFTS} from '../src/rules.mjs'
import {room as plain} from './classroom.mjs'
const chat=(f,n,t)=>f.handle({type:'chat',name:'同学'+n,text:t})
function consistent(g){
  let entries=g.spots.filter(Boolean);assert.equal(entries.length,g.count)
  assert.equal(new Set(entries.map(x=>x.key)).size,g.count)
  for(let [id,p] of g.players){
    assert.equal(g.spots[p.seat],p);assert.equal(id,p.key);assert.ok(Number.isFinite(p.x+p.y))
    if(g.buddy(p))assert.equal(g.buddy(g.buddy(p)),p)
    assert.ok(p.stars>=0&&p.mischief>=0&&Number.isInteger(p.hearts)&&p.hearts>=0)
  }
  if(g.check)assert.ok(g.players.get(g.check.id))
}
test('30 个座位坐标、空座、同名去重、候补和离开补位',()=>{
  const f=plain(30);assert.equal(new Set(f.list().map(x=>JSON.stringify(place(x.seat)))).size,30)
  f.gift('同学1','小心心');f.gift('同学30','小心心');f.gift('同学30','小心心');assert.equal(f.next.size,1);assert.equal(f.count,30)
  assert.equal(chat(f,0,'换座'),false);assert.ok(chat(f,1,'换位 同学2'));assert.equal(f.players.get('同学1').seat,1)
  assert.equal(f.invitations.get('同学2').end,f.time+60);assert.ok(chat(f,2,'同意'));assert.equal(f.players.get('同学1').seat,2)
  f.leave(f.spots[5]);assert.equal(f.players.get('同学30').seat,5);assert.equal(f.next.size,0);consistent(f)
})
test('发同桌邀请后确认、拒绝和超时，无重叠座位',()=>{
  let f=plain(6)
  assert.equal(chat(f,1,'邀请同桌同学2'),false)
  f.leave(f.spots[0])
  assert.ok(chat(f,1,'邀请同桌同学2'));assert.equal(f.invitations.size,1)
  assert.ok(chat(f,2,'同意'));assert.equal(f.buddy(f.players.get('同学1')).name,'同学2')
  assert.equal(chat(f,1,'拍拍同桌'),false);assert.equal(chat(f,2,'说悄悄话'),false);assert.equal(f.topPair(),null)
  chat(f,1,'换位 4号');assert.ok(chat(f,3,'拒绝'));assert.equal(f.invitations.size,0)
  f.tick(2.1);assert.ok(chat(f,1,'换位 同学5'));f.tick(40);assert.equal(f.invitations.size,1);f.tick(21);assert.equal(chat(f,5,'同意'),false);consistent(f)
})
test('谜题只计首次，超时不再计分，无关聊天不占座',()=>{
  let f=plain(2);assert.equal(chat(f,5,'今天好美'),false)
  f.startQuiz(0);assert.equal(chat(f,0,'香蕉'),true);assert.equal(chat(f,1,'香蕉'),false)
  assert.equal(f.spots[0].stars,1);assert.equal(f.spots[1].stars,0)
  f.lastQuiz=3;f.startQuiz(2);f.tick(25.15);assert.equal(chat(f,1,'草莓'),false);assert.equal(f.count,2)
})
test('躲查和罚站各走一遍，罚站到达后计 8 秒，再回原位',()=>{
  const f=plain(3);f.nextShow=Infinity;let p=f.spots[1]
  chat(f,1,'火锅');assert.equal(f.spots[0].trouble.kind,'pot')
  assert.ok(f.startCheck(p));f.tick(5);chat(f,1,'坐好');assert.equal(p.stars,1);assert.equal(f.check,null);assert.equal(f.spots[0].trouble,null)
  assert.ok(chat(f,1,'薯片'));assert.ok(f.startCheck(p));f.tick(7.1);assert.equal(p.mischief,1);assert.ok(p.penalty)
  while(!p.penalty.end)f.tick(.1)
  let wait=p.penalty.end-f.time;assert.ok(wait>7.8&&wait<=8.01);f.tick(wait+.12);assert.equal(p.penalty,null);f.tick(6);assert.ok(f.atSeat(p));consistent(f)
})
test('八次鼓掌一次集体庆祝，点赞不改变座位',()=>{
  const g=plain(2)
  for(let i=0;i<8;i++)assert.ok(chat(g,100+i,'鼓掌'))
  assert.equal(g.ovations,1);assert.equal(g.applause,0);assert.equal(g.count,2)
  for(let i=0;i<10;i++)assert.ok(g.handle({type:'like',name:'观众'}))
  assert.equal(g.count,2)
})
test('满座且有同名连击，未领到小熊的按顺序入场，已经在座的不会续座',()=>{
  const g=plain(30)
  g.gift('同学0','小心心',9);g.gift('球球','小心心',2);g.gift('叶子','小心心',1);g.gift('球球','小心心',5)
  assert.deepEqual(g.snapshot().queue,['球球','叶子'])
  g.leave(g.spots[8])
  assert.equal(g.match('球球').seat,8);assert.equal(g.match('球球').hearts,7)
  g.advance();assert.equal(g.phase,'award')
  g.gift('蓝莓','鲜花',25);g.gift('山楂','小心心')
  g.advance();g.advance();g.advance()
  assert.deepEqual(g.list().map(p=>p.name),['叶子','蓝莓','山楂']);assert.equal(g.next.size,0)
  assert.deepEqual(g.list().map(p=>p.hearts),[1,0,1])
  assert.equal(g.receipts.get('鲜花'),25);assert.equal(g.receipts.get('小心心'),48)
  assert.equal(g.giftFx,null);assert.deepEqual(g.giftQueue,[])
  assert.equal(g.giftTotal,73)
})
test('角色换装跨班保持，未操作的普通观众不会被虚构入座',()=>{
  let f=plain(2);chat(f,0,'换颜色');chat(f,0,'换装');let p=f.spots[0]
  chat(f,0,'预约');for(let x=0;x<4;x++)f.advance()
  assert.equal(f.count,0);f.gift('同学0','小心心');let q=f.players.get('同学0');assert.equal(q.look,p.look);assert.equal(q.suit,p.suit)
  assert.equal(parseCommand('谁送出了火锅'),null);assert.equal(parseCommand('换位 @小熊').target,'小熊')
})
test('连续 120 场随机输入，玩家、检查对象、座位和余额保持一致',()=>{
  let g=new SchoolClass({demo:true,seed:54}),evt=['换颜色','换座','同意','坐好','点赞','睡觉','换位 2号','邀请同桌 9号','拒绝','薯片','火锅','我在哪','圣诞快乐','鼓掌','换装','香蕉']
  for(let i=0;i<17000;i++){
    g.tick(2);if(i%3===0)g.handle({type:'chat',name:g.pick(g.list())?.name||'青枫',text:g.pick(evt)})
    if(i%23===0)g.gift('人'+(i%33),g.pick(GIFTS)[0],1+i%3)
    consistent(g)
  }
  assert.ok(g.route>120)
  assert.equal([...g.receipts.values()].reduce((a,b)=>a+b,0),g.giftTotal)
})
