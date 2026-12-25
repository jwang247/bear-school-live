import test from 'node:test'
import assert from 'node:assert/strict'
import {SchoolClass} from '../src/engine.mjs'
import {showcase} from '../src/showcase.mjs'

const chat=(g,name,text)=>g.handle({type:'chat',name,text})

test('收到小心心后开始 20 秒预备铃，发「换颜色」可切换双熊，单字「换」和角色名无效',()=>{
  const g=new SchoolClass({demo:false})
  g.tick(310)
  assert.ok(g.standby);assert.equal(g.route,1);assert.equal(g.remaining,20)
  assert.equal(chat(g,'果果','坐好'),false)
  assert.equal(chat(g,'果果','坐下'),false);assert.ok(g.gift('果果','小心心'))
  const p=g.match('果果'),initial=p.look
  for(const name of ['换','一二','布布'])assert.equal(chat(g,'果果',name),false)
  assert.equal(p.look,initial)
  g.tick(2);assert.ok(chat(g,'果果','换颜色'));assert.equal(p.look,1-initial)
  g.tick(2);assert.ok(chat(g,'果果','换颜色'));assert.equal(p.look,initial)
  g.tick(15.95);assert.equal(g.phase,'board')
  g.tick(.1);assert.equal(g.phase,'lesson');assert.equal(g.count,1)
})

test('集体入场按门口错开，换座不插队，30 人都能在预备铃前坐定',()=>{
  let g=new SchoolClass({demo:false}),users=[]
  g.pick=list=>list[0]
  for(let i=0;i<30;i++){g.gift('学生'+(i+1),'小心心');users.push(g.match('学生'+(i+1)))}
  delete g.pick
  for(const side of [true,false]){
    const a=users.filter(p=>(p.x<0)===side).map(p=>p.wait)
    assert.equal(a.length,15)
    for(let j=1;j<a.length;j++)assert.ok(a[j]-a[j-1]>=.329)
  }
  const last=users.at(-1),delay=last.wait
  assert.ok(g.swap(last,14))
  assert.equal(last.wait,delay)
  g.tick(2)
  assert.ok(g.dialog.text.includes('等 4 位'))
  assert.equal(g.toGreet.length,26)
  g.tick(13);assert.ok(g.list().every(p=>g.atSeat(p)))
  assert.equal(g.spots[14],last);assert.equal(g.phase,'board')
  g.tick(5);assert.equal(g.phase,'lesson')
})

test('最后一只小熊离座后回到待机，不会自动续座',()=>{
  const g=new SchoolClass()
  g.gift('夏天','小心心',5)
  assert.equal(chat(g,'夏天','离座'),false)
  assert.equal(g.count,1)
  g.leave(g.match('夏天'))
  assert.ok(g.standby)
  g.tick(60);assert.equal(g.count,0);assert.equal(g.route,1);assert.equal(g.giftTotal,5)
  assert.equal(chat(g,'夏天','入座'),false)
  g.gift('夏天','小心心');assert.equal(g.match('夏天').hearts,1)
})
test('连击不播放旧效果且不重复欢迎',()=>{
  const ev=[],g=new SchoolClass({notify:e=>ev.push(e)})
  g.gift('桃子','小心心');g.tick(.6)
  for(let gift of ['小心心','抖音','啤酒','棒棒糖'])g.gift('桃子',gift,5)
  assert.equal(g.count,1);assert.equal(g.next.size,0)
  assert.equal(g.match('桃子').hearts,6);assert.equal(g.giftTotal,21)
  assert.equal(ev.filter(e=>e.type==='join').length,1)
  assert.equal(ev.filter(e=>['reward','gift','show'].includes(e.type)).length,0)
})
test('课堂与演练均允许首送加油鸭入座，后来送小心心不再欢迎或重演',()=>{
  for(const options of [{live:true},{demo:true},{sample:true},{}]){
    const ev=[],g=new SchoolClass({...options,seed:327,notify:e=>ev.push(e)})
    const n=g.count,name='测试同学'
    assert.ok(g.gift(name,'加油鸭',2))
    const p=g.match(name)
    assert.equal(g.count,n+1);assert.equal(p.hearts,0)
    assert.equal(g.giftFx,null);assert.equal(g.giftQueue[0].kind,'duck')
    assert.ok(g.gift(name,'小心心',4));assert.equal(g.match(name),p);assert.equal(p.hearts,4)
    assert.equal(g.giftTotal,6);assert.equal(g.count,n+1);assert.equal(g.next.size,0)
    assert.equal(ev.filter(e=>e.type==='join'&&e.id===p.key).length,1)
    g.tick(6)
    assert.equal(g.giftFx?.kind,'duck');assert.equal(g.giftFx.id,p.key)
    assert.equal(g.giftFx.count,2);assert.equal(g.giftQueue.length,0)
  }
})
test('一分钟试播与实际课堂共用输入，按时完成抢答、点赞、巡查、交换、偷吃、颁奖、合影、下一班',()=>{
  const g=new SchoolClass({demo:true}),advance=showcase(g)
  const at=t=>{while(g.time+.1<t-1e-6)advance(.1);advance(t-g.time)}
  at(2.4);assert.equal(g.quiz.winner,'小北')
  const pupil=g.match('远山'),likes=pupil.likes
  at(5.3);assert.equal(pupil.likes,likes+1)
  at(9.7);assert.equal(g.check.id,'阿福')
  at(11.8);assert.equal(g.check,null);assert.ok(g.match('阿福').stars>0)
  at(14.5);assert.equal(g.invitations.size,1)
  at(16);assert.equal(g.spots[6].name,'栗子');assert.equal(g.invitations.size,0)
  at(26);assert.equal(pupil.trouble.kind,'chips');assert.equal(pupil.penalty,null)
  at(34);assert.ok(g.ovations>0);assert.ok(g.match('桃酥'));assert.equal(g.count,30)
  at(43);assert.equal(g.phase,'award');assert.ok(g.honors.best&&g.honors.naughty&&g.honors.pair)
  at(52);assert.equal(g.phase,'photo');assert.equal('votes' in g.honors,false)
  at(56);assert.equal(g.phase,'exit')
  at(58.7);assert.ok(g.list().every(p=>p.x<=0||p.x>=900||p.y<240))
  at(59.8);assert.equal(g.phase,'board');assert.equal(g.route,2);assert.equal(g.count,0)
})
