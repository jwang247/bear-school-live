import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {createRequire} from 'node:module'
import {execFileSync} from 'node:child_process'
import {createRecognizer} from '../src/ocr.mjs'
import {languageData,ocrDir} from '../build/lstm.mjs'
import {WatchList,readPanel} from '../src/reader.mjs'
import {locateAvatar,portraitMasks} from '../src/avatar.mjs'
import {SchoolClass} from '../src/engine.mjs'
const require=createRequire(import.meta.url)
const {createCanvas,loadImage}=require(path.resolve(fs.existsSync('node_modules/@napi-rs/canvas')?'node_modules':'../deps/node_modules','@napi-rs/canvas'))
const Tess=require(path.resolve(ocrDir,'tesseract.js-core/tesseract-core-simd-lstm.wasm.js'))
const native=new Map(execFileSync('dist/read-test',['--fixture'],{encoding:'utf8'}).trim().split('\n').map(line=>{
  const {frame,words}=JSON.parse(line)
  return [frame,readPanel(words)]
}))
const ocr=createRecognizer(await Tess({printErr:()=>{}}),languageData())
const game=new SchoolClass({demo:false}),tracker=new WatchList(),received=[]
let rows=[]
for(let frame=0;frame<=12;frame++){
  if([0,1,3,6,8,10].includes(frame)){
    const img=await loadImage('dist/fixture-'+frame+'.png')
    const {width,height}=img,ctx=createCanvas(width,height).getContext('2d')
    ctx.drawImage(img,0,0)
    const picture=ctx.getImageData(0,0,width,height)
    const words=ocr.recognize({width,height,rgba:picture.data})
    rows=readPanel(words)
    const gifts=rows.filter(r=>r.type==='gift')
    assert.equal(gifts.length,frame<3?0:frame<8?1:2)
    assert.equal(portraitMasks(picture).length,gifts.length,'only portraits should be masked')
    const apple=native.get(frame).filter(r=>r.type==='gift')
    const identity=row=>[row.name,row.gift,row.count]
    assert.deepEqual(apple.map(identity),gifts.map(identity))
    for(const [entries,w,quality] of [[apple,620,.82],[gifts,840,.88]]){
      // Use the same compressed preview scale for the crop as each local UI.
      const h=Math.round(w*height/width),small=createCanvas(w,h),c=small.getContext('2d')
      c.drawImage(img,0,0,w,h)
      const jpg=await loadImage(small.toBuffer('image/jpeg',Math.round(quality*100)))
      c.drawImage(jpg,0,0)
      const preview=c.getImageData(0,0,w,h)
      for(const row of entries){
        const b=locateAvatar(preview,row,{top:.055,split:.329})
        assert.ok(b&&Math.abs(b.x+b.d/2-67*w/width)<4&&Math.abs(b.d-52*w/width)<6,'missed avatar of '+row.name)
        const [r,g]=c.getImageData(Math.floor(b.x+b.d*.13),Math.floor(b.y+b.d/2),1,1).data
        assert.ok(row.name==='小鹿'?r>g+60:g>r+60,'wrong avatar for '+row.name)
      }
    }
  }
  for(let e of tracker.observe(rows,frame*.46)){
    received.push([e.name,e.gift||e.text,e.count]);game.handle(e)
  }
  game.tick(.46)
}
game.tick(8)
ocr.release()
console.log(received)
assert.deepEqual(received,[
  ['小鹿','圣诞快乐',1],['小满','点赞',1],
  ['小鹿','小心心',1],['小鹿','小心心',2],['小满','小心心',1],
  ['小满','鼓掌',1]
])
assert.equal(game.count,2)
assert.equal(game.match('小鹿').hearts,3)
assert.equal(game.match('小满').hearts,1)
assert.equal(game.applause,1)
assert.equal(game.giftTotal,4)
assert.equal(game.list().some(p=>p.stars||p.trouble),false)
console.log('PASS · Vision 和 WASM 的礼物行、两种 JPEG 预览头像、增量连击、课堂状态')
