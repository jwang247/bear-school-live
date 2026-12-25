import test from 'node:test'
import assert from 'node:assert/strict'
import {createCanvas} from '@napi-rs/canvas'
import {drawID,placeID} from '../src/nameplate.mjs'
import {HUD} from '../src/paint.mjs'
import {SchoolClass} from '../src/engine.mjs'

test('普通昵称借用徽章空间，满座时各自留在名牌里',()=>{
  for(const [w,size] of [[81,17.8],[96,23],[104,23],[126,23]]){
    const plan=n=>placeID(n*size,w,0,false,size)
    assert.equal(plan(2).badge,true)
    assert.equal(plan(4).badge,w===126)
    for(const n of [2,3,4,5,5.52]){
      const a=plan(n)
      assert.equal(a.travel,0)
      assert.ok(a.inset+a.x>=0 && a.inset+a.x+a.scale*size*n<w)
    }
    if(w===104)assert.equal(plan(6).travel,0)
  }
})
test('长名开头末尾均停留，往返后回到起点，合影时一次显示全部',()=>{
  for(const length of [142,300,644]){
    const at=t=>placeID(length,104,t)
    const a=at(0),end=1.15+a.travel,cycle=2*end
    assert.ok(a.travel>0)
    assert.equal(a.x,at(.9).x)
    assert.ok(Math.abs(at(end+.35).x+length*a.scale-a.space)<.001)
    assert.ok(at(end/2+.5).x<0)
    assert.equal(at(cycle+.3).x,a.x)
    const photo=placeID(length,104,1,true)
    assert.equal(photo.travel,0)
    assert.ok(photo.scale*length<=photo.space+.001)
  }
})
test('绘制保留标点、数字、表情和同前缀的尾字，改名后更新测量且画面不越界',()=>{
  const ctx=createCanvas(180,80).getContext('2d'),p={}
  ctx.font='bold 23px sans-serif'
  const drawn=[],draw=ctx.fillText.bind(ctx),measure=ctx.measureText.bind(ctx)
  let calls=0
  ctx.fillText=(name,...args)=>{drawn.push(name);draw(name,...args)}
  ctx.measureText=s=>{calls++;return measure(s)}
  const names=['A.7b9','0123456789','🍓同学✨','雪夜的小熊甲','雪夜的小熊乙','X'.repeat(28)]
  for(const name of names){
    p.name=name
    for(const t of [0,1.7,5])drawID(ctx,p,90,40,104,t)
  }
  assert.deepEqual(drawn,names.flatMap(n=>[n,n,n]))
  assert.equal(calls,names.length)
  for(const x of [0,142])assert.equal(ctx.getImageData(x,0,38,80).data.some(Boolean),false)
})
test('我在哪显示完整昵称与座号，匿名和聚焦结束后收起，原有昵称匹配及礼物数量不变',()=>{
  const g=new SchoolClass({live:true,seed:73219})
  const name='乘着雪橇来收集星光的小浣熊'
  for(const n of [name,name+'乙'])assert.ok(g.handle({type:'gift',gift:'小心心',name:n,count:1}))
  g.tick(15)
  assert.ok(g.handle({type:'chat',name,text:'我在哪'}))
  const seat=g.players.get(g.focus.id).seat
  const hud=new HUD(...Array.from({length:3},()=>createCanvas(900,1600)),1)
  const ctx=hud.front.getContext('2d')
  const printed=[]
  ctx.fillText=(value,x,y)=>{if(y===1273)printed.push(value)}
  hud.draw(g,g.time)
  assert.deepEqual(printed,[(seat+1)+' 号',name])
  printed.length=0;hud.anonymous=true;hud.draw(g,g.time)
  assert.deepEqual(printed,[])
  hud.anonymous=false;g.tick(3.2);hud.draw(g,g.time)
  assert.deepEqual(printed,[])
  assert.equal(g.giftTotal,2)
})
