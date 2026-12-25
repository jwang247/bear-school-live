import test from 'node:test'
import assert from 'node:assert/strict'
import {SchoolClass,SEATS} from '../src/engine.mjs'
import {SWISH} from '../src/basketball.mjs'
import {parseRow} from '../src/reader.mjs'
import {lessons} from '../src/showcase.mjs'
import {room} from './classroom.mjs'
const frontGifts=[['加油鸭','duck'],['墨镜','glasses'],['天鹅之梦','swan'],['热气球','principal']]

test('相似昵称分别入座，走到座位才开始各自的表演，弹幕不能代送',()=>{
  const g=new SchoolClass()
  for(const name of ['星星','星星糖'])assert.ok(g.handle(parseRow(name+' 送出 小心心 ×1','gift')))
  assert.ok(!g.handle({type:'gift',source:'chat',name:'星星',gift:'抖音'}))
  assert.ok(g.handle(parseRow('星 送出 抖音 ×1','gift')))
  assert.equal(g.giftQueue.length,1);assert.equal(g.giftFx,null)
  assert.ok(g.handle(parseRow('星星 送出 抖音 ×5','gift')))
  assert.equal(g.giftFx,null);assert.equal(g.snapshot().pendingGifts,2)
  g.tick(5)
  assert.equal(g.giftFx.id,'星');assert.equal(g.giftFx.count,1)
  g.tick(5)
  assert.ok(g.atSeat(g.players.get('星星')))
  assert.equal(g.giftFx.id,'星星');assert.equal(g.giftFx.kind,'douyin')
  assert.equal(g.giftFx.count,5);assert.equal(g.snapshot().pendingGifts,0)
  assert.equal(g.count,3);assert.equal(g.next.size,0)
})

test('加油鸭由已领熊同学触发，12 秒内连送只表演一次，欢呼不改原有成绩',()=>{
  const g=room(4),p=g.spots[0],events=[]
  g.notify=e=>events.push(e.type)
  g.lastQuiz=3
  const before=()=>g.list().map(o=>[o.key,o.name,o.seat,o.look,o.suit,o.stars,o.mischief,o.avatar])
  const original=before()
  assert.ok(!g.handle({name:'旁听生',type:'gift',source:'chat',gift:'加油鸭',count:1}))
  assert.equal(g.count,4);assert.equal(g.giftFx,null)
  assert.equal(g.handle({name:p.name,text:'加油鸭'}),false)
  assert.ok(g.handle(parseRow(p.name+' 送出了 加油鸭 ×1','gift')))
  assert.equal(g.snapshot().playingGift,'嘉豪打篮球')
  assert.equal(g.giftFx.id,p.key)
  const show=g.giftFx
  const at=seconds=>g.tick(show.at+seconds-g.time)
  assert.equal(show.duration,12)
  at(4.25)
  assert.ok(g.handle(parseRow(p.name+' 送出了 加油鸭 ×3','gift')))
  assert.equal(g.giftFx.count,4)
  assert.equal(g.giftQueue.length,0)
  at(SWISH-.01)
  assert.equal(events.includes('basket'),false)
  at(SWISH)
  assert.equal(events.includes('basket'),true)
  at(11.99)
  assert.equal(g.giftFx,show)
  at(12)
  assert.equal(g.giftFx,null)
  assert.equal(events.filter(e=>e==='basket').length,1)
  assert.equal(events.filter(e=>e==='giftFx').length,1)
  assert.equal(g.receipts.get('加油鸭'),4)
  assert.equal(g.applause,0)
  assert.deepEqual(before(),original)
})

test('鲜花只在老师到达时发一朵红花，周围鼓掌，连击计数合并且排队不打断',()=>{
  const g=room(4),[a,b,c]=g.spots
  g.gift(a.name,'鲜花',12)
  g.gift(b.name,'啤酒',2)
  g.gift(c.name,'玫瑰')
  g.gift(b.name,'啤酒',3)
  g.tick(2.05)
  assert.equal(a.stars,0);assert.equal(g.snapshot().pendingGifts,2)
  g.tick(.05)
  assert.equal(a.stars,1);assert.equal(b.act,'clap');assert.equal(g.applause,0)
  g.gift(a.name,'鲜花',3)
  assert.equal(g.giftFx.count,15);assert.equal(g.receipts.get('鲜花'),15)
  g.tick(2.9)
  assert.equal(g.giftFx.kind,'beer');assert.equal(g.giftFx.count,5)
  assert.equal(g.giftFx.id,b.key);assert.equal(a.stars,1)
  g.tick(5)
  assert.equal(g.giftFx.kind,'rose');assert.equal(g.giftFx.id,c.key)
  g.tick(4);assert.equal(g.giftFx,null)
})

test('玫瑰和情书交给开演时的同桌，演出中不换人，离座或无同桌时只留空桌',()=>{
  const g=room(4),[a,b,c,d]=g.spots
  g.gift(d.name,'抖音')
  g.gift(a.name,'爱你哟')
  assert.ok(g.swap(c,b.seat))
  g.tick(5)
  assert.equal(g.giftFx.kind,'love');assert.equal(g.giftFx.mate,c.key)
  assert.ok(!g.swap(c,b.seat));assert.ok(!g.swap(b,a.seat))
  g.leave(c)
  assert.equal(g.giftFx.mate,null)
  g.gift(a.name,'玫瑰');g.tick(11)
  assert.equal(g.giftFx.kind,'rose');assert.equal(g.giftFx.mate,null)
  g.pick=arr=>arr[0]
  g.gift(c.name,'小心心');g.tick(1)
  assert.equal(g.buddy(a).key,c.key);assert.equal(g.giftFx.mate,null)
  assert.equal(g.topPair(),null);assert.equal(g.count,4)
})

test('同桌情书持续 11 秒，拆信时只起哄一次，不计入成绩和鼓掌进度',()=>{
  const g=room(4),[a,b]=g.spots,cheers=[]
  g.notify=e=>{if(e.type==='celebrate')cheers.push(e.time)}
  g.applause=7
  g.gift(a.name,'爱你呦')
  const scene=g.giftFx
  assert.equal(scene.duration,11);assert.equal(scene.mate,b.key)
  g.tick(5.79);assert.equal(cheers.length,0)
  g.tick(.01);assert.equal(cheers.length,1)
  assert.ok(Math.abs(cheers[0]-scene.at-5.8)<1e-6)
  g.gift(a.name,'爱你呦',3)
  g.tick(5.19);assert.equal(g.giftFx,scene);assert.equal(scene.count,4)
  g.tick(.01);assert.equal(g.giftFx,null);assert.equal(cheers.length,1)
  assert.equal(g.applause,7);assert.equal(g.ovations,0);assert.equal(g.topPair(),null)
  assert.ok(g.list().every(p=>p.stars===0&&p.mischief===0&&g.atSeat(p)))
})

test('同桌为空或拆信前离座时不触发起哄，后来入座的人不代收情书',()=>{
  for(const count of [1,2]){
    const g=room(count),[a,b]=g.spots,events=[]
    g.notify=e=>events.push(e.type)
    g.gift(a.name,'爱你呦')
    if(b){assert.equal(g.giftFx.mate,b.key);g.leave(b)}
    assert.equal(g.giftFx.mate,null)
    g.pick=arr=>arr[0]
    g.gift('新同学','小心心')
    g.tick(5.8)
    assert.equal(g.buddy(a).name,'新同学');assert.ok(g.atSeat(g.buddy(a)))
    assert.equal(g.giftFx.mate,null)
    g.tick(5.2)
    assert.equal(g.giftFx,null);assert.ok(!events.includes('celebrate'))
  }
})

test('墨镜在开演时才穿戴，14 秒后保留，变身换座不摘，换装仅脱西服',()=>{
  const g=room(3),[a,b]=g.spots
  const gear=p=>[p.glasses,p.bossSuit]
  g.gift(b.name,'抖音')
  g.gift(a.name,'墨镜')
  g.tick(4.99);assert.deepEqual(gear(a),[false,false])
  g.tick(.01);assert.equal(g.giftFx.kind,'glasses')
  assert.equal(g.giftFx.duration,14);assert.deepEqual(gear(a),[true,true])
  g.tick(13.99);assert.equal(g.giftFx.kind,'glasses')
  g.tick(.01);assert.equal(g.giftFx,null);assert.deepEqual(gear(a),[true,true])
  const oldLook=a.look,oldSuit=a.suit
  assert.ok(g.handle({name:a.name,text:'换颜色'}));assert.notEqual(a.look,oldLook)
  assert.ok(g.swap(a,b.seat));g.tick(2)
  assert.equal(g.spots[1],a);assert.ok(g.atSeat(a))
  assert.deepEqual(gear(a),[true,true]);assert.deepEqual(gear(b),[false,false])
  assert.ok(g.handle({name:a.name,text:'换装'}));assert.notEqual(a.suit,oldSuit)
  assert.deepEqual(gear(a),[true,false])
  g.gift(a.name,'墨镜');assert.deepEqual(gear(a),[true,true])
  g.leave(a);g.gift(a.name,'小心心')
  const newcomer=g.match(a.name)
  assert.deepEqual(gear(newcomer),[false,false])
  assert.equal(newcomer.look,a.look);assert.equal(newcomer.suit,a.suit)
})

test('跳过墨镜表演仍保留全套装扮，清场后同名小熊不继承',()=>{
  const g=new SchoolClass({demo:true}),play=lessons(g,10),p=g.spots[26]
  assert.equal(g.giftFx.kind,'glasses');assert.equal(g.giftFx.id,p.key)
  play.jump('principal');assert.equal(g.giftFx.kind,'principal')
  assert.equal(g.giftFx.id,g.spots[20].key);assert.ok(g.spots[20].principal)
  assert.ok(p.glasses&&p.bossSuit)
  g.advance();assert.ok(p.glasses&&p.bossSuit)
  g.gift(p.name,'小心心');g.advance();g.advance();g.advance()
  const next=g.match(p.name)
  assert.notEqual(next,p);assert.equal(next.glasses,false);assert.equal(next.bossSuit,false)
})

test('天鹅之梦第 7.6 秒只抓一次，第 8.9 至 12.9 秒原地标记罚站，全班座位与路径不变',()=>{
  const g=room(SEATS),p=g.spots[26],events=[]
  g.lastQuiz=3
  g.notify=e=>events.push(e.type)
  const positions=()=>g.list().map(q=>[q.key,q.seat,q.x,q.y,q.path.length,q.penalty])
  const original=positions()
  assert.ok(g.handle(parseRow(p.name+' 送出了 天鹅之梦 ×2','gift')))
  const scene=g.giftFx,at=seconds=>g.tick(scene.at+seconds-g.time)
  const status=()=>g.snapshot().people[p.seat][6]
  assert.equal(scene.kind,'swan');assert.equal(scene.duration,15)
  assert.equal(g.snapshot().playingGift,'偷袭老师')
  assert.ok(!g.swap(p,p.seat+1));assert.ok(!g.trouble(p,'plane'))
  at(7.59);assert.equal(p.mischief,0);assert.ok(!scene.cued&&!events.includes('caught'))
  at(7.6);assert.equal(p.mischief,1);assert.ok(scene.cued&&events.includes('caught'))
  assert.ok(Math.abs(p.mischiefAt-scene.at-7.6)<1e-6)
  at(8.89);assert.notEqual(status(),'罚站')
  at(8.9);assert.equal(status(),'罚站');assert.equal(p.tag,'罚站')
  assert.ok(Math.abs(p.tagEnd-g.time-4)<1e-6)
  assert.deepEqual(positions(),original)
  g.gift(p.name,'天鹅之梦',3);assert.equal(scene.count,5)
  at(12.89);assert.equal(status(),'罚站')
  at(12.9);assert.notEqual(status(),'罚站')
  at(14.99);assert.equal(g.giftFx,scene)
  at(15);assert.equal(g.giftFx,null);assert.equal(g.giftQueue.length,0)
  assert.equal(events.filter(t=>t==='caught').length,1)
  assert.deepEqual(positions(),original)
  assert.ok(g.list().every(q=>q.stars===0&&q.mischief===(p===q?1:0)))
})

test('热气球 20 秒，连击只在第 4.6 秒欢迎一次，第 16 秒拍一次校长纪念照',()=>{
  const g=room(SEATS),p=g.spots[20],events=[]
  g.lastQuiz=3
  g.notify=e=>events.push(e.type)
  const before=()=>g.list().map(q=>[q.key,q.seat,q.x,q.y,q.stars,q.mischief])
  const original=before()
  assert.ok(g.handle(parseRow(p.name+' 送出了 热气球 ×1','gift')))
  const scene=g.giftFx,at=seconds=>g.tick(scene.at+seconds-g.time)
  assert.equal(scene.kind,'principal');assert.equal(scene.duration,20)
  assert.equal(g.snapshot().playingGift,'校长驾到')
  assert.ok(p.principal&&!p.glasses&&!p.bossSuit)
  at(4.59);assert.ok(!events.includes('celebrate'))
  at(4.6);assert.equal(events.at(-1),'celebrate')
  assert.ok(!scene.cued)
  g.gift(p.name,'热气球',2);assert.equal(scene.count,3)
  at(15.99);assert.ok(!events.includes('giftSnap'))
  at(16);assert.equal(events.at(-1),'giftSnap');assert.ok(scene.cued)
  assert.deepEqual(before(),original)
  at(19.99);assert.equal(g.giftFx,scene)
  at(20);assert.equal(g.giftFx,null);assert.ok(p.principal)
  assert.equal(events.filter(t=>t==='celebrate').length,1)
  assert.equal(events.filter(t=>t==='giftSnap').length,1)
  assert.ok(!events.includes('photo'));assert.equal(g.phase,'lesson')
  assert.equal(g.applause,0);assert.equal(g.ovations,0)
  assert.deepEqual(before(),original)
})

test('校长与校霸开演时才互换，变身和换座保留身份，换装只保留墨镜，离座清空',()=>{
  const g=room(2),[a,b]=g.spots,gear=p=>[p.glasses,p.bossSuit,p.principal]
  g.gift(a.name,'墨镜');g.gift(a.name,'热气球')
  g.tick(13.99);assert.deepEqual(gear(a),[true,true,false])
  g.tick(.01);assert.deepEqual(gear(a),[true,false,true])
  g.tick(20);assert.ok(g.handle({name:a.name,text:'换颜色'}))
  assert.ok(g.swap(a,b.seat));g.tick(2)
  assert.deepEqual(gear(a),[true,false,true]);assert.deepEqual(gear(b),[false,false,false])
  assert.ok(g.handle({name:a.name,text:'换装'}));assert.deepEqual(gear(a),[true,false,false])
  g.gift(a.name,'热气球');g.gift(a.name,'墨镜')
  g.tick(19.99);assert.deepEqual(gear(a),[true,false,true])
  g.tick(.01);assert.deepEqual(gear(a),[true,true,false])
  g.tick(14);g.gift(a.name,'热气球');assert.ok(a.principal)
  g.leave(a);g.gift(a.name,'小心心')
  assert.deepEqual(gear(g.match(a.name)),[false,false,false])
})

test('中断天鹅不补发抓捕或遗留罚站，中断校长保留本班装扮且不补发快门',()=>{
  const g=new SchoolClass({demo:true}),play=lessons(g,8),events=[]
  const p=g.spots[26],head=g.spots[20]
  g.notify=e=>events.push(e.type)
  play(7.5);play.jump('principal')
  play(5);play.jump('swan')
  assert.ok(head.principal);assert.ok(!events.includes('caught'))
  play(10);assert.equal(p.tag,'罚站');assert.ok(p.tagEnd>g.time)
  play.jump('beer');assert.ok(p.tagEnd<=g.time);assert.ok(g.atSeat(p))
  play(5);assert.equal(events.filter(t=>t==='caught').length,1)
  assert.ok(!events.includes('giftSnap'))
  g.advance();g.gift(head.name,'小心心');g.advance();g.advance();g.advance()
  assert.equal(g.match(head.name).principal,false)
})

test('棒棒糖飞行 2.1 秒后必被抓，全部 30 席走到前排后罚站满 8 秒并及时回座',()=>{
  const g=room(SEATS)
  g.lastQuiz=3
  const emitted=[]
  g.notify=e=>emitted.push(e.type)
  for(const p of g.list()){
    g.age=0
    g.gift(p.name,'棒棒糖',3)
    assert.ok(!g.handle({name:p.name,text:'坐好'}))
    assert.ok(!g.trouble(p,'plane'))
    assert.ok(!g.startCheck(p))
    g.tick(2.05);assert.equal(p.mischief,0);assert.equal(p.penalty,null)
    g.tick(.05);assert.equal(p.mischief,1);assert.equal(p.penalty.kind,'plane')
    assert.equal(p.penalty.end,0)
    g.tick(3)
    assert.equal(p.y,1120);assert.equal(p.x,450)
    const wait=p.penalty.end-g.time
    assert.ok(wait>5&&wait<=8)
    g.tick(wait-.02);assert.ok(p.penalty)
    g.tick(.08);assert.equal(p.penalty,null)
    g.tick(g.giftFx.at+16-g.time)
    assert.equal(g.giftFx,null);assert.ok(g.atSeat(p));assert.equal(p.mischief,1)
  }
  assert.equal(emitted.filter(t=>t==='caught').length,SEATS)
  assert.ok(!emitted.includes('paper'))
})

test('礼物等待既有检查和罚站，结束后不串人，不触发两份淘气',()=>{
  const g=room(4),p=g.spots[0]
  assert.ok(g.startCheck(p));g.gift(p.name,'鲜花')
  g.tick(7.2)
  assert.ok(p.penalty);assert.equal(g.giftFx,null);assert.equal(g.giftQueue.length,1)
  g.tick(19)
  assert.equal(p.mischief,1);assert.equal(g.giftFx.id,p.key);assert.equal(g.giftFx.kind,'flowers')
  g.tick(5);assert.equal(p.stars,1)
})

test('讲台前的四种表演等中间罚站位置腾空才开演，不移动旁边罚站的同学或老师',()=>{
  for(const [gift,kind] of frontGifts){
    const g=room(SEATS),center=g.spots[26],side=g.spots[29],lead=g.spots[0]
    for(const p of [center,side])assert.ok(g.trouble(p,'plane'))
    g.tick(2.2)
    assert.equal(center.penalty.x,450)
    assert.equal(center.penalty.end,0)
    g.gift(lead.name,gift)
    assert.equal(g.snapshot().pendingGifts,1)
    assert.ok(!lead.principal&&!lead.glasses)
    assert.equal(g.giftFx,null)
    g.tick(2.6)
    const positions=()=>[side,g.teacher,g.guide].map(p=>[p.x,p.y])
    const before=positions(),deadline=center.penalty.end,sideEnd=side.penalty.end
    assert.equal(side.x,573);assert.ok(sideEnd>deadline)
    g.tick(deadline-g.time-.02)
    assert.equal(g.giftFx,null);assert.equal(center.x,450)
    assert.equal(center.penalty.end,deadline)
    g.tick(.08)
    assert.equal(center.penalty,null);assert.equal(g.giftFx.kind,kind)
    assert.equal(g.giftFx.id,lead.key);assert.equal(g.snapshot().pendingGifts,0)
    assert.deepEqual(positions(),before);assert.equal(side.penalty.end,sideEnd)
    assert.ok(!g.teacher.path.length&&!g.guide.path.length)
  }
})

test('讲台前的四种表演不挪动老师，另有纸飞机时三名罚站学生分开站在两侧',()=>{
  for(const [gift,kind] of frontGifts){
    const g=room(SEATS),lead=g.spots[0],others=[g.spots[27],g.spots[25],g.spots[26]]
    g.gift(lead.name,gift)
    g.tick(.5)
    assert.deepEqual([g.teacher.x,g.guide.x],[313,587])
    assert.ok(!g.teacher.path.length&&!g.guide.path.length)
    const plane=p=>assert.ok(g.trouble(p,'plane'))
    plane(others[0]);g.tick(3.6)
    assert.equal(others[0].x,573);assert.equal(g.guide.x,693)
    const end=others[0].penalty.end
    assert.ok(end>g.time)
    plane(others[1]);plane(others[2]);g.tick(3.9)
    assert.equal(g.giftFx.kind,kind);assert.equal(lead.mischief,kind==='swan'?1:0)
    assert.equal(others[0].x,573);assert.equal(others[0].penalty.end,end)
    assert.equal(new Set(others.map(p=>p.x)).size,3)
    for(const [i,p] of others.entries())for(const q of others.slice(i+1))
      assert.ok(Math.hypot(p.x-q.x,p.y-q.y)>90)
    for(const p of others){
      assert.equal(p.mischief,1);assert.ok(p.penalty.end>g.time)
      assert.ok(p.x<366||p.x>535)
      for(const host of [g.teacher,g.guide])assert.ok(Math.hypot(p.x-host.x,p.y-host.y)>90)
    }
    g.tick(14)
    assert.ok(others.every(p=>!p.penalty&&g.atSeat(p)))
  }
})

test('老师巡查到后排时，纸飞机仍向前飞，命中时老师已经走回讲台',()=>{
  const g=room(3),p=g.spots[0]
  Object.assign(g.guide,{x:41,y:279})
  g.move(g.guide,[{x:593,y:279},{x:593,y:1055}])
  g.gift(p.name,'棒棒糖')
  g.tick(2.05)
  assert.equal(g.guide.x,587);assert.equal(g.guide.y,1150)
  assert.equal(g.guide.path.length,0);assert.equal(p.penalty,null)
  g.tick(.05);assert.ok(p.penalty);assert.equal(g.guide.act,'caught')
})

test('预备铃和红花发放同一帧时，按时计入本班且只记一次',()=>{
  const g=new SchoolClass()
  g.gift('小熊','小心心');g.tick(17.9);g.gift('小熊','鲜花')
  g.tick(2.1);assert.equal(g.phase,'lesson');assert.equal(g.match('小熊').stars,1)
  g.tick(3);assert.equal(g.giftFx,null);assert.equal(g.match('小熊').stars,1)
})

test('雪球不会选自己，目标离座后不再指定其他人',()=>{
  const g=room(2),[a,b]=g.spots
  g.gift(a.name,'送你花花');assert.equal(g.giftFx.target,b.key)
  g.leave(b);assert.equal(g.giftFx.target,null)
  g.tick(12);g.gift(a.name,'送你花花');assert.equal(g.giftFx.target,null)
})

test('离座和主动下课清除待演记录，重新入座和下一班均不承接旧演出',()=>{
  const g=room(3),[a,b,c]=g.spots
  g.gift(a.name,'抖音');g.gift(b.name,'鲜花');g.gift(c.name,'玫瑰')
  g.leave(b);g.leave(a)
  g.gift(b.name,'小心心');g.tick(.1)
  assert.equal(g.giftFx.id,c.key);assert.equal(g.giftQueue.length,0)
  g.gift(c.name,'爱你呦');g.advance()
  assert.equal(g.giftFx,null);assert.equal(g.giftQueue.length,0)
  g.gift(c.name,'小心心');g.advance();g.advance();g.advance();g.tick(5)
  assert.equal(g.count,1);assert.equal(g.giftFx,null)
  assert.equal(g.receipts.get('鲜花'),1)
})

test('自动下课先播完已受理演出，超出加演时长及归零后新增的演出只记账',()=>{
  const g=room(2),[a,b]=g.spots
  g.age=238
  g.gift(a.name,'棒棒糖');g.gift(b.name,'棒棒糖');g.gift(a.name,'鲜花')
  assert.equal(g.snapshot().pendingGifts,1);assert.match(g.giftLog[0].text,/已排满/)
  g.tick(2);assert.equal(g.label,'加演');assert.equal(g.remaining,0)
  g.gift(b.name,'玫瑰');assert.match(g.giftLog[0].text,/仅记录/)
  g.tick(14);assert.equal(g.giftFx.id,b.key)
  g.tick(16);assert.equal(g.phase,'award')
  assert.equal(a.mischief,1);assert.equal(b.mischief,1);assert.equal(a.stars,0)
  assert.equal(g.snapshot().pendingGifts,0);assert.equal(g.receipts.get('玫瑰'),1)
})

test('下课前排入的天鹅与校长演出按序播完，淘气和纪念照各结算一次',()=>{
  const g=room(2),[a,b]=g.spots,events=[]
  g.age=235
  g.notify=e=>events.push(e.type)
  g.gift(a.name,'天鹅之梦');g.gift(b.name,'热气球')
  g.gift(a.name,'热气球');assert.match(g.giftLog[0].text,/已排满/)
  g.tick(5);assert.equal(g.label,'加演');assert.ok(!a.principal&&!b.principal)
  g.gift(b.name,'天鹅之梦');assert.match(g.giftLog[0].text,/仅记录/)
  g.tick(10);assert.equal(g.giftFx.kind,'principal');assert.ok(!a.principal&&b.principal)
  g.tick(20);assert.equal(g.phase,'award');assert.equal(g.honors.naughty,a)
  assert.equal(a.mischief,1);assert.equal(b.mischief,0)
  assert.equal(events.filter(t=>t==='caught').length,1)
  assert.equal(events.filter(t=>t==='giftSnap').length,1)
  assert.equal(g.giftFx,null);assert.equal(g.giftQueue.length,0)
})

test('演练跳转清除纸飞机罚站、旧目标和旧队列，跳过的镜头不发快门',()=>{
  const g=new SchoolClass({demo:true}),play=lessons(g,4),events=[]
  g.notify=e=>events.push(e.type)
  play(5);const p=g.spots[21]
  assert.ok(p.penalty);g.gift(p.name,'鲜花');assert.equal(g.giftQueue.length,1)
  play.jump('principal')
  assert.equal(p.penalty,null);assert.ok(g.atSeat(p))
  assert.equal(g.giftFx.kind,'principal');assert.equal(g.giftQueue.length,0)
  play(3);play.jump('love')
  assert.equal(g.giftFx.kind,'love');assert.equal(g.giftFx.mate,g.spots[27].key)
  play(11);assert.equal(g.giftFx.kind,'swan');assert.ok(!events.includes('giftSnap'))
})
