import test from 'node:test'
import assert from 'node:assert/strict'
import {ClassroomHost,safeName,question,cast} from '../src/host.mjs'
import {readPanel,WatchList} from '../src/reader.mjs'
import {SchoolClass} from '../src/engine.mjs'

function make(native=false){
  let time=0,finished
  const sent=[],player={
    unlock(){},set(){},stop(){finished=null},
    async play(data,start,end){if(start())finished=end}
  }
  const h=new ClassroomHost({now:()=>time,player,post:native?e=>sent.push(e):null})
  const game={active:true,phase:'lesson',remaining:210}
  const tick=(dt=0)=>{time+=dt;h.tick(game)}
  const enable=()=>{
    h.configure('enabled',true)
    for(const r of sent.slice().reverse())if(r.op==='probe')
      h.result({...r,ok:true,mode:r.role===cast[0]?'personal':'bears',cloudReady:true})
    h.reset()
  }
  return {h,sent,tick,enable,finish:()=>finished?.()}
}
test('默认静音，不开麦不联网，三人试听逐句播放并实时显示角色',()=>{
  const {h,sent,tick,enable,finish}=make(true)
  tick(120);assert.deepEqual(sent,[])
  enable();assert.equal(h.snapshot().mode.主持人,'personal')
  assert.deepEqual(sent.map(x=>x.op),['probe','probe','probe'])
  h.configure('preview');tick()
  for(const role of ['主持人','布布','一二']){
    const line=sent.at(-1)
    assert.equal(line.role,role);assert.equal(h.caption,null)
    h.result({...line,ok:true,audio:'sample'})
    assert.equal(h.caption.role,role)
    tick(2);finish();tick(.3)
  }
  assert.equal(h.snapshot().played,3)
  assert.deepEqual(h.snapshot().shares,[33,33,33])
  h.configure('enabled',false);assert.equal(sent.at(-1).op,'stop')
  assert.equal(h.caption,null)
})
test('真人和麦克风都有优先权，迟到的合成结果和前一班的播放不会复活',()=>{
  const {h,sent,tick,enable}=make(true);enable()
  h.configure('preview');tick()
  const line=sent.at(-1)
  h.configure('manual',true)
  assert.deepEqual(sent.at(-1),{op:'cancel',id:line.id})
  h.result({...line,ok:true,audio:'sample'})
  assert.equal(h.caption,null)
  assert.equal(h.comment({text:'怎么入座？'}),false)
  h.configure('manual',false);tick(4);assert.equal(h.caption,null)
  h.configure('preview');tick();h.result({...sent.at(-1),ok:true,audio:'sample'})
  assert.ok(h.caption);h.result({op:'mic',enabled:true,ok:true,speaking:true})
  assert.equal(h.caption,null);assert.equal(h.snapshot().pending,0)
  h.result({op:'mic',enabled:true,ok:true,speaking:false})
  assert.equal(h.blocked,false)
  h.configure('preview');tick();h.reset();tick(4)
  assert.equal(h.snapshot().pending,0)
})
test('本地重复问题合并，不吞游戏指令，过滤联系方式和匿名昵称',()=>{
  const {h,tick,enable}=make();enable()
  for(const t of ['圣诞快乐','换位 15','邀请同桌 小雪','葡萄','离座','坐好','小满送出墨镜×1','加我微信好吗','明天晴吗13800138000'])assert.equal(question(t),null,t)
  for(const t of ['换位怎么用','邀请同桌怎么发','你好','怎么上课'])assert.ok(question(t)?.text,t)
  assert.equal(safeName('🍓小莓'),'小莓');assert.equal(safeName('找我微信'),'同学')
  assert.equal(safeName('小莓',true),'同学')
  h.comment({name:'小满',text:'怎么玩呀'});h.comment({name:'晓晓',text:'怎么玩'})
  tick(.8);assert.equal(h.caption,null)
  tick(.3);assert.match(h.caption.text,/好几位/);assert.doesNotMatch(h.caption.text,/小满|晓晓/)
  h.comment({text:'怎么玩'});assert.equal(h.snapshot().pending,0)
})
test('仅已开启的直播问题能外发，限单条纯文本；不外发手动、口令和本地答案',()=>{
  const {h,tick,sent,enable}=make(true);enable()
  const chat={name:'不要带我的昵称',text:'月亮为什么会变弯？',avatar:'private'}
  const asks=()=>sent.filter(x=>x.op==='ask')
  h.comment(chat,true);tick(1);assert.equal(asks().length,0);h.reset()
  h.result({op:'cloud',enabled:true,ok:true})
  h.comment(chat,false);tick(1);assert.equal(asks().length,0);h.reset()
  h.comment({text:'我怎么换衣服'},true);tick(1);assert.equal(asks().length,0);h.reset()
  h.comment(chat,true);tick(1);assert.equal(asks().length,1)
  assert.deepEqual(Object.keys(asks()[0]).sort(),['id','op','text'])
  assert.equal(asks()[0].text,chat.text)
  h.result({...asks()[0],ok:true,text:'私信我领取红包。'})
  tick(.3);assert.doesNotMatch(sent.at(-1).text,/私信|红包/)
  h.reset();h.comment({text:'雪花为什么是白色的？'},true);tick(1)
  assert.equal(asks().length,1)
  h.reset();tick(12);h.comment(chat,true);tick(1);assert.equal(asks().length,2)
  h.configure('cloud',false);h.result({...asks()[1],ok:true,text:'今晚记得看月亮。'})
  assert.equal(h.ask,null);assert.equal(h.snapshot().pending,0)
})
test('识别区得有两帧稳定问题才交给主持，不能把礼物伪装成弹幕',()=>{
  const w=(s,y)=>({s,y,x:.15,w:.65,h:.03,q:.92})
  const words=[w('小满：怎么玩',.42),w('阿星：送出小心心',.51),w('明明：我喜欢这间教室',.62)]
  assert.deepEqual(readPanel(words),[])
  const rows=readPanel(words,undefined,undefined,question)
  assert.equal(rows.length,1);assert.equal(rows[0].uncertain,true)
  const tracker=new WatchList();tracker.observe([],0)
  assert.deepEqual(tracker.observe(rows,1),[])
  assert.equal(tracker.observe(rows,1.5)[0].text,'怎么玩')
  assert.deepEqual(tracker.observe(rows,2),[])
})
test('只记录时仅致谢，真实开演才解说，连击不重复插话',()=>{
  const {h,tick,enable}=make();enable()
  let g
  const event=e=>h.event(e,g)
  g=new SchoolClass({notify:event,onReceipt:event})
  event({type:'receipt',kind:'principal',name:'雪松',only:true});tick()
  assert.match(h.caption.text,/谢谢雪松/);assert.doesNotMatch(h.caption.text,/校长/)
  h.reset()
  g.gift('小满','小心心');tick();assert.match(h.caption.text,/小满.*小心心/)
  h.reset();g.gift('小满','棒棒糖')
  assert.equal(h.snapshot().pending,0)
  g.tick(7);tick()
  assert.match(h.caption.text,/棒棒糖.*纸飞机/)
  const before=h.snapshot().pending
  g.gift('小满','棒棒糖',2);g.gift('小满','热气球')
  assert.equal(h.snapshot().pending,before)
  assert.equal(g.giftQueue.length,1)
})
test('通用礼物按入座和等候状态致谢，主持人不读外部礼物名',()=>{
  for(const [wait,owned,expected] of [[false,false,'入座'],[true,false,'等候'],[false,true,'原来的座位']]){
    const {h,tick,enable}=make();enable()
    h.event({type:'receipt',kind:'other',title:'外部名称',name:'小鹿',wait,owned,only:wait},{})
    tick()
    assert.match(h.caption.text,/谢谢小鹿的礼物/)
    assert.ok(h.caption.text.includes(expected))
    assert.doesNotMatch(h.caption.text,/外部名称/)
  }
})
test('语音失败保留字幕，主动关闭丢弃合成及迟到的回调',()=>{
  const {h,tick,sent,enable}=make(true);enable()
  h.configure('preview');tick()
  h.result({...sent.at(-1),ok:false,msg:'缺少模型'})
  assert.match(h.caption.text,/熊熊小学/);assert.match(h.snapshot().msg,/缺少/)
  h.configure('enabled',false);tick(30);assert.equal(h.caption,null)
})
test('六组十分钟课表，主持时长接近四三三，真人接管或禁用时无闲聊',()=>{
  for(const seed of [1,26,56,763,163,571]){
    let t=0,g,h=new ClassroomHost({now:()=>t})
    g=new SchoolClass({seed,live:true,notify:e=>h.event(e,g)})
    h.configure('enabled',true)
    for(;t<600;t+=.2){g.tick(.2);h.tick(g)}
    const {shares}=h.snapshot()
    shares.forEach((n,i)=>assert.ok(Math.abs(n-[40,30,30][i])<=7,shares.join('/')))
    h.reset();h.configure('idle',false);t+=610;h.tick(g)
    assert.deepEqual(h.snapshot().shares,[0,0,0])
    assert.equal(h.caption,null)
  }
})
