import {test} from 'node:test'
import assert from 'node:assert/strict'
import {WatchList,parseRow,readPanel} from '../src/reader.mjs'
import {SchoolClass,SEATS} from '../src/engine.mjs'
import {thanksLines} from '../src/thanks-lines.mjs'
import {GIFTS} from '../src/rules.mjs'
import {acceptedThanks,previewThanks,bindThanks} from '../src/public-thanks.mjs'

function gift(name='小满',gift='小心心',count=1){
  return {type:'gift',source:'gift',name,gift,count,q:.87}
}
test('十二种礼物各有五句独立致谢，昵称不合适时匿名，最长昵称也能安全显示',()=>{
  assert.deepEqual(Object.keys(thanksLines),GIFTS.map(row=>row[0]))
  const all=new Set()
  for(const [gift] of GIFTS){
    assert.equal(thanksLines[gift].length,5)
    for(const [index,line] of thanksLines[gift].entries()){
      const phrase=previewThanks('🍒小满',gift,false,index)
      assert.equal(phrase,line.replace('#','小满'))
      assert.ok(phrase.includes(gift)&&phrase.includes('谢'))
      assert.ok(Buffer.byteLength(previewThanks('一只小熊跑到教室门口',gift,false,index))<=80)
      all.add(phrase)
      const masked=previewThanks('小满',gift,true,index)
      assert.equal(masked,line.replace('#','你'))
      for(const who of ['加我微信','客服','13566778899','访客@123','<script>',''])
        assert.equal(previewThanks(who,gift,false,index),masked)
    }
  }
  assert.equal(all.size,60)
  assert.equal(previewThanks('小满','自定义文本',true),'')
})

test('新旧致谢回显不进入主持问答或游戏，覆盖图标误匹配、丢标点和换行',()=>{
  const word=(s,y)=>({x:.1,y,w:.6,h:.04,s})
  for(const [gift] of GIFTS)for(const line of thanksLines[gift]){
    const phrase=line.replace('#','多少')
    for(const zone of ['chat','gift']){
      for(const echo of [phrase,'熊熊小学：'+phrase,'[主播] 熊熊小学 '+[...phrase].join(' '),phrase.replace(/[！，「」]/g,''),'谢谢小满送的'+gift+'！']){
        assert.equal(parseRow(echo,zone,gift,()=>true),null,echo)
      }
      const y=zone==='chat'?.5:.1
      const first=word('熊熊小学：'+phrase.slice(0,8),y),second=word(phrase.slice(8),y+.05)
      assert.deepEqual(readPanel([first,second],undefined,()=>gift,()=>true),[],line)
    }
  }
  const thanks=previewThanks('小满','热气球')
  const rows=readPanel([word('感谢春天 送出了 鲜花',.10),word(thanks,.15),word('小满：鼓掌',.5)])
  assert.deepEqual(rows.map(r=>r.type),['gift','chat'])
  assert.equal(rows[0].name,'感谢春天')
})

test('开启前的基线、旧连击、新礼物的重复帧和核对项均不重复获得致谢凭据',()=>{
  const watch=new WatchList()
  let n=0
  const read=(rows,key)=>watch.observe(rows,++n/3,key)
  read([gift()])
  read([gift(),gift('春风')])
  const [old]=read([gift(),gift('春风')],'new')
  assert.equal(old.thanksFrame,undefined)
  const rows=[gift(),gift('春风'),gift('阿远')]
  assert.deepEqual(read(rows,'seen'),[])
  const [first]=read(rows)
  assert.equal(first.thanksFrame,'seen')
  assert.deepEqual(read(rows,'other'),[])
  const inc=[gift('小满','小心心',2),gift('阿远','小心心',3)]
  read(inc,'after')
  const changed=read(inc,'after2')
  assert.deepEqual(changed.map(v=>v.count),[1,2])
  assert.ok(changed.every(v=>!v.thanksFrame))
  const review={...gift('待核验'),type:'review'}
  read([review],'review')
  assert.ok(!read([review],'review2')[0].thanksFrame)
})

test('本班首份特效礼物和小心心可回传凭据，补录、待核对、等候、暂停和演练都不致谢',()=>{
  const out=[]
  let paused=false
  const make=opts=>new SchoolClass({...opts,seed:402,onReceipt:(e,id)=>{
    const ack=acceptedThanks(g,paused,e,id)
    if(ack)out.push(ack)
  }})
  let g=make({live:true})
  const panel=(name,what)=>g.handle({...gift(name,what),thanksID:'proof'})
  assert.equal(g.handle({...gift('未核对','墨镜'),type:'review',thanksID:'fake'}),false)
  assert.equal(g.match('未核对'),null)
  g.handle(gift('补录'))
  g.handle({...gift('普通'),source:undefined,thanksID:'fake'})
  assert.equal(out.length,0)
  assert.ok(panel('小满','加油鸭'));assert.equal(g.match('小满').hearts,0)
  assert.ok(panel('小满','小心心'))
  assert.ok(panel('小满','墨镜'))
  assert.deepEqual(out.map(a=>[a.type,a.id,a.name,a.gift]),[
    ['thanksReceipt','proof','小满','加油鸭'],['thanksReceipt','proof','小满','小心心'],['thanksReceipt','proof','小满','墨镜']])
  paused=true;panel('小满','啤酒');paused=false
  for(let j=0;g.count<SEATS&&j<SEATS;j++)g.gift('同学'+j,'小心心')
  assert.ok(panel('等待','小心心'))
  assert.ok(panel('候场','加油鸭'))
  assert.deepEqual(g.snapshot().queue,['等待','候场'])
  for(const opts of [{sample:true},{demo:true},{}]){g=make(opts);panel('新同学','小心心')}
  assert.equal(out.length,3)
})

test('检查和确认是两个独立动作，解除联动、换源和只预览不会提交内容',()=>{
  const els={},requests=[]
  const $=id=>els[id]??={value:'',addEventListener(){},classList:{toggle(){}}}
  $('thanksGift').value='小心心';$('thanksName').value='小满'
  const env={armed:false,manual:false,source:true,snap:{paused:false}}
  const panel=bindThanks({$,text:(id,t)=>$(id).textContent=t,native:m=>requests.push(m),get:()=>env,standalone:false})
  panel.render()
  assert.ok($('thanksCheck').disabled)
  env.armed=true;panel.render()
  assert.deepEqual(requests.at(-1),{type:'thanks',op:'link',enabled:true})
  panel.receive({type:'thanksStatus',source:true,ready:true})
  assert.ok(!$('thanksCheck').disabled)
  $('thanksNext').onclick()
  assert.equal(requests.at(-1).op,'preview')
  assert.equal(requests.at(-1).index,1)
  $('thanksCheck').onclick()
  panel.receive({type:'thanksStatus',ticket:'only-this-round',ready:true,seconds:30})
  assert.equal(requests.at(-1).op,'probe')
  $('thanksConfirm').onclick()
  assert.deepEqual(requests.at(-1),{type:'thanks',op:'confirm',ticket:'only-this-round'})
  panel.receive({type:'thanksStatus',enabled:true})
  $('thanksQuickStop').onclick()
  assert.equal(requests.at(-1).op,'stop')
  env.manual=true;panel.render()
  assert.deepEqual(requests.at(-1),{type:'thanks',op:'link',enabled:false})
  const web=bindThanks({$,text:()=>{},native:()=>assert.fail('网页不可调用原生发送器'),standalone:true,get:()=>env})
  web.render()
  const first=$('thanksLine').textContent
  for(let i=0;i<5;i++)$('thanksNext').onclick()
  assert.equal($('thanksLine').textContent,first)
  assert.ok(!requests.some(m=>m.op==='send'))
})
