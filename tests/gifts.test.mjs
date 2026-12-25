import test from 'node:test'
import assert from 'node:assert/strict'
import {SchoolClass} from '../src/engine.mjs'
import {ACTIONS,QUIZZES,GIFTS,GIFT_SECONDS,giftInfo,parseCommand} from '../src/rules.mjs'
import {parseRow,readPanel,WatchList} from '../src/reader.mjs'
import {lessons,lessonDuration,lessonStarts} from '../src/showcase.mjs'
import {room} from './classroom.mjs'
const prices={'小心心':1,'抖音':1,'啤酒':2,'玫瑰':1,'棒棒糖':9,'鲜花':10,'加油鸭':15,'爱你呦':52,'天鹅之梦':50,'送你花花':49,'墨镜':99,'热气球':520}
const effects={'小心心':'领取昵称小熊','抖音':'课桌蹦迪','啤酒':'吹泡泡','玫瑰':'偷偷送花','棒棒糖':'纸飞机罚站','鲜花':'班主任表扬',
  '加油鸭':'嘉豪打篮球','爱你呦':'同桌情书','天鹅之梦':'偷袭老师','送你花花':'圣诞雪球大战','墨镜':'校霸驾到','热气球':'校长驾到'}
const removed=['入座','1','上课','入园','加入','入班','报到','报道','预约','留座','拍拍同桌','拍同桌','说悄悄话','悄悄话','击掌','取消邀请','一二加油','布布加油','给一二加油','给布布加油','我是哪队','哪队领先','参加','加入活动','上车','起飞','点名 同学1','敬礼',
  '举手','到','加油','跳','纸飞机','飞纸飞机','扔纸飞机','捣蛋','打小报告','告状','一二','布布','离座','下课','离开']

test('特效清单保留指定十二种与指定钻数，不给心心起模糊别名',()=>{
  assert.deepEqual(Object.fromEntries(GIFTS.map(a=>[a[0],a[4]])),prices)
  assert.equal(GIFTS.length,12);assert.equal(new Set(GIFTS.map(a=>a[1])).size,12)
  for(const [name,id,desc,icon,price] of GIFTS){
    assert.ok(id&&icon);assert.equal(giftInfo(name)[4],price)
    assert.equal(desc,effects[name])
    assert.equal(!!GIFT_SECONDS[id],name!=='小心心')
    const row=parseRow('七七 送出了 '+name+' ×3','gift')
    assert.equal(row.type,'gift');assert.equal(row.gift,name);assert.equal(row.count,3)
  }
  for(let [raw,canon] of [['爱你哟','爱你呦'],['大啤酒','啤酒'],['THUG LIFE','墨镜'],['天鹅之夢','天鹅之梦']])assert.equal(giftInfo(raw)[0],canon)
  for(const other of ['人气票','跑车','礼花筒','一束花开','一起恰火锅','天鹅湖','小心心儿','小心心礼物','小红心','心心','爱心','玫瑰花园'])assert.equal(giftInfo(other),undefined)
})
test('未识别的文字先核对，确认后的清单外礼物能领熊但没有特效，弹幕不能冒充礼物',()=>{
  const g=room(1),p=g.spots[0]
  for(const title of ['闪耀星辰','闪耀星晨']){
    assert.equal(giftInfo(title),undefined)
    const row=parseRow('待核对 送出 '+title+' ×1','gift')
    assert.equal(row.type,'review')
    assert.ok(!g.handle(row));assert.equal(g.match('待核对'),null)
  }
  for(const title of ['热气球','天鹅之梦','闪耀星辰','加油鸭']){
    assert.ok(!g.handle({type:'gift',source:'chat',name:'路过',gift:title}))
    assert.equal(parseRow(p.name+' 送出 '+title+' ×1','chat'),null)
  }
  assert.equal(g.giftFx,null);assert.equal(g.giftTotal,1);assert.equal(g.count,1)
  assert.ok(g.gift('已核对','闪耀星辰',2))
  assert.ok(g.handle({type:'gift',source:'gift',name:'已核对',gift:'纸风车',count:3}))
  assert.equal(g.count,2);assert.equal(g.match('已核对').hearts,0)
  assert.deepEqual(g.snapshot().receipts,{'小心心':1,'闪耀星辰':2,'纸风车':3})
  assert.equal(g.giftTotal,6);assert.equal(g.giftFx,null);assert.deepEqual(g.giftQueue,[])
})
test('缺失、占位、带份数或混入其他字段的礼物名称不能建熊或记账',()=>{
  const g=new SchoolClass()
  for(const title of [null,undefined,0,'','   ','未知礼物','图标未识别','礼物图标','×3','连击X99','123','纸风车×3','路过：纸风车','<未知>','风'.repeat(29)]){
    assert.equal(g.gift('路人',title),false,String(title))
  }
  assert.equal(g.count,0);assert.equal(g.next.size,0);assert.equal(g.giftTotal,0)
  assert.deepEqual(g.giftLog,[]);assert.equal(g.receipts.size,0)
})
test('被删内容不从弹幕、老事件、控场或模糊后缀恢复',()=>{
  const g=room(4),p=g.spots[1]
  // A report used to trigger a check only when the sender's neighbour was misbehaving.
  assert.ok(g.trouble(g.spots[0],'chips'))
  const before=structuredClone(p)
  for(const word of removed){
    assert.equal(parseCommand(word),null,word)
    assert.equal(parseCommand('#'+word+'！'),null,word)
    assert.equal(parseRow('同学1：'+word,'chat'),null,word)
    assert.equal(g.handle({type:'chat',text:word,name:'同学1'}),false,word)
  }
  for(const raw of ['同学1布布加油','同学1一二加油','同学1 给一二加油'])assert.equal(parseRow(raw),null)
  for(const type of ['join','reserve','pat','whisper','cancel','whiteVote','brownVote','participate','teamQuery','teamScore',
    'raise','cheer','plane','report','whiteBear','brownBear','leave'])assert.equal(g.handle({type,name:p.name}),false,type)
  assert.equal(g.check,null);assert.equal(g.spots[1],p);assert.deepEqual(p,before)
  assert.equal(g.count,4);assert.equal(g.next.size,0);assert.equal(g.topPair(),null)
  assert.equal('votes' in g.snapshot(),false);assert.ok(g.list().every(p=>!('team' in p)))
})
test('所有可解析弹幕、答对题、关注、点赞、伪装成礼物的评论均不能给普通观众建熊',()=>{
  const g=new SchoolClass()
  for(const word of [...Object.keys(ACTIONS),...removed,...QUIZZES.flatMap(x=>x.slice(1)),'小心心','换位 2号','邀请同桌 同学0','送出小心心 × 60']){
    g.handle({type:'chat',name:'路过',text:word});assert.ok(g.standby,word)
  }
  for(let e of [{type:'follow'},{type:'like'},{type:'gift',source:'chat',gift:'小心心'},{type:'review',gift:'小心心'}])g.handle({name:'路过',...e})
  assert.equal(g.count,0);assert.equal(g.next.size,0);assert.equal(g.giftTotal,0)
  g.gift('学生','小心心');g.lesson();g.startQuiz(0)
  assert.equal(g.handle({name:'路过',text:'香蕉'}),false)
  assert.equal(g.quiz.resolved,false);assert.equal(g.count,1)
  assert.ok(g.handle({name:'学生',text:'香蕉'}))
})
test('十二种清单礼物都能首次入座，落座后才表演，连送不重占座位',()=>{
  for(const [title,kind] of GIFTS){
    const g=room(2),p=g.spots[0],start=structuredClone(p),events=[]
    g.notify=e=>events.push(e)
    assert.ok(g.gift('路人',title,7))
    const viewer=g.match('路人')
    assert.equal(g.count,3);assert.equal(g.next.size,0);assert.equal(g.giftTotal,9)
    assert.equal(viewer.hearts,kind==='heart'?7:0);assert.match(g.giftLog[0].text,/入座/)
    assert.equal(g.atSeat(viewer),false);assert.equal(g.giftFx,null)
    assert.deepEqual(p,start)
    const effect=!!GIFT_SECONDS[kind]
    assert.equal(g.giftQueue.length,effect?1:0)
    assert.ok(g.gift('路人',title,2));assert.equal(g.match('路人'),viewer)
    assert.equal(g.receipts.get(title),kind==='heart'?11:9)
    assert.equal(g.giftTotal,11);assert.equal(g.count,3)
    assert.equal(viewer.hearts,kind==='heart'?9:0)
    assert.equal(events.filter(e=>e.type==='join').length,1)
    assert.equal(g.giftQueue.length,effect?1:0)
    for(let n=0;n<180&&!g.giftFx;n++)g.tick(.05)
    assert.equal(events.filter(e=>e.type==='giftFx').length,effect?1:0)
    assert.deepEqual(g.giftQueue,[])
    if(effect){
      assert.equal(g.giftFx.kind,kind);assert.equal(g.giftFx.id,viewer.key)
      assert.equal(g.giftFx.count,9)
    }else assert.equal(g.giftFx,null)
  }
})
test('满班、结算时送礼保留一个候补名额，候补期间的表演不延后执行',()=>{
  const g=room(2),p=g.spots[0]
  g.advance()
  for(const [title] of GIFTS.slice(1))assert.ok(g.gift(p.name,title))
  assert.deepEqual(g.snapshot().queue,[p.name])
  assert.equal(g.giftFx,null);assert.deepEqual(g.giftQueue,[])
  g.advance();g.advance();g.advance()
  assert.equal(g.count,1);assert.equal(g.giftTotal,13);assert.equal(g.match(p.name).hearts,0)
  assert.equal(g.giftFx,null);assert.deepEqual(g.giftQueue,[])
  const full=room(30)
  for(const [title] of GIFTS.slice(1)){
    assert.ok(full.gift('候场',title,7))
    assert.equal(full.receipts.get(title),7);assert.deepEqual(full.snapshot().queue,['候场'])
    assert.equal(full.giftFx,null);assert.match(full.giftLog[0].text,/尚在等候/)
  }
  assert.ok(full.gift('候场','小心心',2));assert.equal(full.giftTotal,109)
  full.leave(full.spots[0]);full.tick(6)
  assert.equal(full.match('候场').hearts,2);assert.equal(full.giftFx,null)
  assert.deepEqual(full.giftQueue,[]);assert.equal(full.giftTotal,109)
})
test('只处理礼物分区，低置信度、错字、未知图标、错误份数先核对',()=>{
  const list=new WatchList(),g=new SchoolClass()
  const row=(s,y,q=.96)=>({s,x:.14,y,w:.56,h:.025,q})
  const words=[row('小张 送出 小心心 ×1',.08,.19),row('小吴 送出 小心巳 ×2',.14),row('小鹿 送出 小心心 ×3',.23),row('小红 送出 小心心 ×4',.48),row('小王：小心心',.6)]
  list.observe([],0)
  let data=readPanel(words);assert.deepEqual(data.map(d=>d.type),['review','review','gift'])
  assert.equal(list.observe(data,.4).length,0)
  const arrivals=list.observe(data,.8)
  for(const a of arrivals)g.handle(a)
  assert.equal(g.count,1);assert.equal(g.match('小鹿').hearts,3)
  for(const count of [0,1.5,-3,Infinity,NaN,10000,'',null])assert.equal(g.gift('宝贝','小心心',count),false)
  assert.equal(g.count,1)
})
test('弹幕无法撤回同桌邀请，拒绝、同意和超时仍有效',()=>{
  const g=room(3)
  assert.ok(g.handle({name:'同学0',text:'邀请同桌 同学2'}))
  assert.equal(g.handle({name:'同学0',text:'取消邀请'}),false);assert.equal(g.invitations.size,1)
  assert.ok(g.handle({name:'同学2',text:'同意'}));assert.equal(g.buddy(g.match('同学0')).name,'同学2')
})
test('小心心连击只创建一只，断帧和滚动后追加只差额记账',()=>{
  const w=new WatchList(),g=new SchoolClass(),events=[]
  w.observe([],0)
  for(let [i,n] of [1,1,1,3,3,3,2,2,0,5,5,5].entries()){
    const rows=n?[parseRow('阿北 送出了 小心心 ×'+n,'gift')]:[]
    const added=w.observe(rows,i*.25+.25);events.push(...added);for(let a of added)g.handle(a)
  }
  assert.deepEqual(events.map(e=>e.count),[1,2,2]);assert.equal(g.count,1)
  assert.equal(g.giftTotal,5);assert.equal(g.match('阿北').hearts,5)
})
test('连续 117 个不同昵称送心，每位拿到一只且不会自动续班',()=>{
  const g=new SchoolClass(),seen=[]
  for(let i=0;i<117;i++)g.gift('同学'+i,'小心心',i+1)
  for(let n of [30,30,30,27]){
    assert.equal(g.count,n);seen.push(...g.list().map(p=>p.name))
    for(let j=0;j<5;j++)g.advance()
  }
  assert.equal(g.count,0);assert.equal(g.next.size,0);assert.equal(new Set(seen).size,117)
  assert.deepEqual(seen,Array.from({length:117},(_,i)=>'同学'+i))
})
test('礼物演练顺序与清单一致，已有小熊不重复占座，演练不能进入真实课堂',()=>{
  assert.throws(()=>lessons(new SchoolClass()))
  const events=[],g=new SchoolClass({demo:true}),play=lessons(g)
  g.notify=e=>events.push(e)
  for(let i=0;i<GIFTS.length;i++){
    const [title,kind,label]=GIFTS[i]
    assert.equal(g.tour,i);assert.equal(g.receipts.get(title),1)
    assert.ok(Math.abs(g.time-lessonStarts[i])<1e-6)
    assert.equal(g.count,27);assert.equal(g.match('雪梨'),null);assert.ok(g.match('桃酥'))
    if(GIFT_SECONDS[kind]){
      assert.equal(g.giftFx.kind,kind)
      assert.equal(g.giftFx.id,g.spots[kind==='candy'?21:kind==='principal'?20:26].key)
      assert.equal(g.snapshot().playingGift,label)
      assert.equal(g.giftFx.duration,GIFT_SECONDS[kind])
    }else assert.equal(g.giftFx,null)
    play(GIFT_SECONDS[kind]??4)
  }
  assert.deepEqual(lessonStarts,[0,4,9,14,18,34,39,51,62,77,89,103])
  assert.ok(Math.abs(g.time-lessonDuration)<1e-6);assert.equal(lessonDuration,123)
  assert.equal(g.tour,null);assert.equal(g.giftTotal,12);assert.equal(g.giftFx,null)
  assert.equal(events.filter(e=>e.type==='giftFx').length,11)
  const snaps=events.filter(e=>e.type==='giftSnap')
  assert.equal(snaps.length,1);assert.ok(Math.abs(snaps[0].time-119)<1e-6)
  assert.ok(g.spots[20].principal&&!g.spots[20].glasses&&!g.spots[20].bossSuit)
  assert.ok(g.spots[26].glasses&&g.spots[26].bossSuit&&!g.spots[26].principal)
  assert.equal(g.spots[26].mischief,1)
  assert.equal(g.spots[26].stars,1);assert.equal(g.spots[21].mischief,1)
})
