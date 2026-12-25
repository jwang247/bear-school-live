import test from 'node:test'
import assert from 'node:assert/strict'
import {createCanvas} from '@napi-rs/canvas'
import {SchoolClass} from '../src/engine.mjs'
import {HUD} from '../src/paint.mjs'
import {lessons,lessonDuration,lessonOrder,lessonStarts} from '../src/showcase.mjs'

test('完整演练保留教室和名牌，校长纪念照只存一张，实时画面继续更新',t=>{
  const previous=globalThis.document
  globalThis.document={createElement:()=>createCanvas(900,1600)}
  t.after(()=>{if(previous)globalThis.document=previous;else delete globalThis.document})
  const events=[],g=new SchoolClass({demo:true,seed:73219,notify:e=>events.push(e)})
  const play=lessons(g),seen=new Set()
  const hud=new HUD(...Array.from({length:3},()=>createCanvas(900,1600)),1)
  const live=hud.front.getContext('2d')
  // Inspect vector shapes independently of installed CJK fonts. WebKit
  // exercises the actual text in the portable and native application tests.
  live.fillText=live.strokeText=()=>{}
  const alpha=(x,y)=>live.getImageData(x,y,1,1).data[3]
  const snap=lessonStarts[lessonOrder.indexOf('principal')]+16
  let album
  for(let t=0;t<=lessonDuration;t++){
    if(t)play(1)
    hud.draw(g,g.time,events)
    if(g.tour!=null)seen.add(lessonOrder[g.tour])
    if(g.giftFx){
      for(const p of g.list()){
        if(g.atSeat(p))assert.equal(alpha(p.x,p.y+15),255,'missing nameplate at '+p.seat+' s='+t)
      }
      if(['duck','glasses','swan'].includes(g.giftFx.kind)){
        assert.equal(alpha(350,296),0,'a gift covered the classroom at '+t)
      }
    }
    if(g.giftFx?.kind==='principal')assert.ok(alpha(350,296)<130)
    if(t<snap)assert.equal(hud.starPrint,null)
    if(t===snap){
      album=hud.starPrint
      assert.ok(album&&album.width===1080&&album.height===1920)
      assert.notDeepEqual(album.getContext('2d').getImageData(540,1650,1,1).data,live.getImageData(450,1375,1,1).data)
    }
    if(t>snap&&t<lessonDuration)assert.equal(hud.starPrint,album)
  }
  assert.deepEqual([...seen],lessonOrder)
  assert.equal(hud.starPrint,null)
})
