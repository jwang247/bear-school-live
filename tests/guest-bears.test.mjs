import test from 'node:test'
import assert from 'node:assert/strict'
import {SchoolClass,SEATS} from '../src/engine.mjs'
import {HEART,keyOf} from '../src/rules.mjs'

function checkClass(g,viewers=0){
  const pupils=g.list(),guests=pupils.filter(p=>p.guest),people=g.snapshot().people
  assert.equal(guests.length,4)
  assert.equal(g.count,viewers+4)
  assert.equal(pupils.length,g.count)
  assert.equal(g.spots.filter(Boolean).length,g.count)
  assert.equal(people.length,g.count)
  assert.equal(new Set(pupils.map(p=>keyOf(p.name))).size,g.count)
  assert.equal(new Set(guests.map(p=>p.badge)).size,4)
  for(const p of pupils){
    assert.ok(keyOf(p.name))
    assert.equal(g.players.get(p.key),p)
    assert.equal(g.spots[p.seat],p)
    const row=people.find(r=>r[1]===p.seat)
    assert.equal(row[0],p.name)
    assert.equal(row[7],p.hearts)
    assert.equal(row[9],!!p.guest)
    if(p.guest){
      assert.ok(Number.isInteger(p.badge))
      assert.equal(p.hearts,0)
    }else assert.ok(Number.isInteger(p.hearts)&&p.hearts>=0)
  }
  return guests
}

function noReceipts(g){
  assert.equal(g.giftTotal,0)
  assert.equal(g.receipts.size,0)
  assert.deepEqual(g.giftLog,[])
  assert.equal(g.giftFx,null)
  assert.deepEqual(g.giftQueue,[])
}

function nextClass(g){
  const route=g.route
  for(let i=0;i<5&&g.route===route;i++)g.advance()
  assert.equal(g.route,route+1)
  assert.equal(g.phase,'board')
}

test('正式直播首班四位虚拟同学直接入座，没人送礼也在预备 20 秒后上课',()=>{
  const g=new SchoolClass({live:true})
  const guests=checkClass(g)
  assert.ok(guests.every(p=>g.atSeat(p)))
  assert.equal(g.phase,'board');assert.equal(g.standby,false)
  assert.equal(g.remaining,20)
  noReceipts(g)
  g.tick(19.9);assert.equal(g.phase,'board')
  g.tick(.1);assert.equal(g.phase,'lesson')
  checkClass(g);noReceipts(g)
  g.tick(g.remaining);assert.equal(g.phase,'award')
  assert.equal(g.honors.count,4);noReceipts(g)
  nextClass(g);checkClass(g);noReceipts(g)
  assert.equal(g.standby,false);assert.equal(g.remaining,20)
})

test('只有正式直播自动安排虚拟同学，默认、演练及样本模式都不额外入座',()=>{
  for(const options of [{},{live:false},{demo:true},{live:true,demo:true},{live:true,sample:true},{sample:true}]){
    const g=new SchoolClass(options)
    assert.ok(!g.list().some(p=>p.guest))
    assert.ok(!g.snapshot().people.some(row=>row[9]))
    if(!options.demo)assert.equal(g.count,0)
    nextClass(g)
    assert.ok(!g.list().some(p=>p.guest))
  }
})

test('每班重新分配虚拟同学的昵称、座位和头像，不继承成绩或产生礼物',()=>{
  const g=new SchoolClass({live:true}),rounds=[]
  for(let i=0;i<8;i++){
    const guests=checkClass(g)
    assert.ok(guests.every(p=>!p.stars&&!p.mischief))
    assert.ok(guests.every(p=>p.seat>=0&&p.seat<30))
    assert.equal(new Set(guests.map(p=>Math.floor(p.seat/6))).size,4)
    assert.equal(new Set(guests.map(p=>Math.floor(p.seat%6/2))).size,3)
    rounds.push(guests.map(({name,seat,badge})=>({name,seat,badge})))
    g.score(guests[0],1,'课堂表扬')
    nextClass(g);noReceipts(g)
  }
  // Repeats across classes are fine. No particular draw or seed is required.
  for(const field of ['name','seat','badge']){
    const assignments=rounds.map(group=>JSON.stringify(group.map(p=>p[field])))
    assert.ok(new Set(assignments).size>1,field+' 每班都相同')
  }
})

test('虚拟同学能成为同桌、抢答、接受抽查、获得红花和淘气记录并参加颁奖',()=>{
  const g=new SchoolClass({live:true})
  const [a,b]=checkClass(g)
  g.lesson()
  if(!g.buddy(a))assert.ok(g.swap(b,a.seat^1))
  const mate=g.buddy(a),other=g.list().find(p=>p!==a&&p!==mate)
  assert.equal(g.buddy(mate),a)
  assert.ok(g.trouble(a,'pot'))
  assert.equal(mate.trouble.linked,a.key)
  assert.equal(g.topPair().n,1)
  g.clearTrouble(a)
  assert.ok(g.startQuiz(0));assert.ok(g.answer(a,g.quiz.answers[0]))
  assert.equal(g.quiz.winner,a.name)
  assert.ok(g.startCheck(a));assert.ok(g.sit(a))
  assert.equal(a.stars,2)
  assert.ok(g.startCheck(other));g.catch(other)
  assert.equal(other.mischief,1)
  g.advance()
  assert.equal(g.honors.best,a);assert.equal(g.honors.naughty,other)
  assert.equal(g.honors.pair.n,1);assert.equal(g.honors.count,4)
  noReceipts(g)
})

test('真人和虚拟同学同名时给真人独立座位，原小熊改名，连击与换位都归对人',()=>{
  const g=new SchoolClass({live:true})
  const [guest]=checkClass(g),{name,seat}=guest
  g.lesson()
  assert.ok(g.startQuiz(0));assert.ok(g.answer(guest,g.quiz.answers[0]))
  assert.ok(g.gift(name,HEART))
  const viewer=g.players.get(keyOf(name))
  assert.ok(viewer&&!viewer.guest)
  assert.notEqual(viewer.seat,seat)
  const renamed=g.spots[seat]
  assert.ok(renamed.guest);assert.notEqual(keyOf(renamed.name),keyOf(name))
  assert.equal(g.match(name),viewer);assert.equal(g.match(renamed.name),renamed)
  assert.equal(g.quiz.winner,renamed.name)
  assert.equal(renamed.stars,1);assert.equal(viewer.stars,0)
  assert.ok(g.gift(name,HEART,2))
  assert.equal(viewer.hearts,3);assert.equal(renamed.hearts,0)
  assert.equal(g.giftTotal,3);assert.equal(g.next.size,0)
  const old=viewer.seat
  assert.ok(g.swap(viewer,seat))
  assert.equal(g.spots[old],renamed);assert.equal(g.spots[seat],viewer)
  checkClass(g,1)
})

test('真人可按昵称邀请虚拟同学换位，虚拟同学回应后双方座号对应',()=>{
  const g=new SchoolClass({live:true})
  const [guest]=checkClass(g)
  g.gift('换位观众',HEART)
  const viewer=g.match('换位观众'),a=viewer.seat,b=guest.seat
  assert.ok(g.handle({name:viewer.name,text:'换位 '+guest.name}))
  assert.equal(g.invitations.get(guest.key).from,viewer.key)
  g.tick(g.remaining)
  assert.equal(g.invitations.size,0)
  assert.equal(g.spots[a],guest);assert.equal(g.spots[b],viewer)
  assert.equal(g.giftTotal,1)
  checkClass(g,1)
})

test('加油鸭可为与虚拟同学同名的观众领熊，打篮球和心心只归真人',()=>{
  const g=new SchoolClass({live:true,seed:120})
  const [guest]=checkClass(g),{name,seat}=guest
  assert.ok(g.gift(name,'加油鸭',2))
  const viewer=g.match(name)
  assert.ok(viewer&&!viewer.guest)
  assert.equal(viewer.hearts,0);assert.equal(g.spots[seat],guest)
  assert.notEqual(guest.name,name)
  assert.equal(g.giftFx,null);assert.equal(g.giftQueue.length,1)
  g.tick(6)
  assert.equal(g.giftFx.kind,'duck');assert.equal(g.giftFx.id,viewer.key)
  assert.ok(g.gift(name,HEART,3));assert.equal(viewer.hearts,3);assert.equal(guest.hearts,0)
  assert.equal(g.giftTotal,5);assert.equal(g.next.size,0)
  checkClass(g,1)
})

test('四位虚拟同学占用四席，26 位真人满班，下一位排到新班且不重复记账',()=>{
  const g=new SchoolClass({live:true})
  checkClass(g)
  for(let i=1;i<=SEATS-4;i++)assert.ok(g.gift('直播观众'+i,HEART))
  checkClass(g,26);assert.equal(g.count,SEATS);assert.equal(g.next.size,0)
  assert.ok(g.gift('候场观众',HEART));assert.ok(g.gift('候场观众',HEART,2))
  assert.deepEqual(g.snapshot().queue,['候场观众'])
  assert.equal(g.count,SEATS);assert.equal(g.giftTotal,29)
  nextClass(g)
  checkClass(g,1)
  const viewer=g.match('候场观众')
  assert.ok(viewer&&!viewer.guest);assert.equal(viewer.hearts,3)
  assert.equal(g.next.size,0);assert.equal(g.giftTotal,29)
  assert.equal(g.receipts.get(HEART),29)
})

test('三列教室坐满 26 位非小心心入场的观众后，候补连送只占一席且不补演',()=>{
  const g=new SchoolClass({live:true,seed:628})
  for(let i=0;i<26;i++)assert.ok(g.gift('观众'+i,'纸风车',2))
  checkClass(g,26);assert.equal(g.count,30)
  assert.ok(g.list().every(p=>p.hearts===0))
  assert.ok(g.gift('候补同学','加油鸭',2))
  assert.ok(g.gift('候补同学','啤酒',3))
  assert.deepEqual(g.snapshot().queue,['候补同学'])
  nextClass(g);g.tick(7);checkClass(g,1)
  const p=g.match('候补同学')
  assert.ok(p&&!p.guest);assert.equal(p.hearts,0)
  assert.equal(g.giftFx,null);assert.deepEqual(g.giftQueue,[])
  assert.deepEqual(g.snapshot().receipts,{'纸风车':52,'加油鸭':2,'啤酒':3})
  assert.equal(g.giftTotal,57)
})
