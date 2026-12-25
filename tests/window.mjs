// Offline video adapter test. The "stream" is only a generated in-memory canvas.
// There is no screen recording, system picker or connection to a browser.
import assert from 'node:assert/strict'
import path from 'node:path'
import fs from 'node:fs'
import {createRequire} from 'node:module'
import {ocrDir,languageData} from '../build/lstm.mjs'
import {createRecognizer} from '../src/ocr.mjs'
import {browserReader} from '../src/browser.mjs'
import {rehearsalPage} from '../src/mock.mjs'
import {WatchList,readPanel} from '../src/reader.mjs'
import {SchoolClass} from '../src/engine.mjs'
const require=createRequire(import.meta.url)
const {createCanvas}=require(path.resolve(fs.existsSync('node_modules/@napi-rs/canvas')?'node_modules':'../deps/node_modules','@napi-rs/canvas'))
const Tess=require(path.resolve(ocrDir,'tesseract.js-core/tesseract-core-simd-lstm.wasm.js'))
const fixture=createCanvas(840,1440),next={},toggle={}
rehearsalPage({
  documentElement:{},head:{append(){}},body:{replaceChildren(){}},defaultView:{addEventListener(){},clearInterval},
  createElement(){return {}},querySelector(id){return id==='canvas'?fixture:id==='#step'?next:id==='#group'?toggle:{}}
})
const campus=!process.argv.includes('--basic')
if(!campus)toggle.onclick()
const video=createCanvas(2048,2048),ctx=video.getContext('2d')
const x=1032,y=116
function draw(){ctx.fillStyle='#21343f';ctx.fillRect(0,0,2048,2048);ctx.drawImage(fixture,x,y)}
draw()
Object.assign(video,{play:async()=>{},pause(){},videoWidth:video.width,videoHeight:video.height})
const box={x:x/2048,y:y/2048,w:840/2048,h:1440/2048}
const data={'school-worker':'','school-wasm':'','school-lang':languageData().toString('base64')}
let surface='monitor',stops=0
const track={stop(){stops++},getSettings:()=>({displaySurface:surface})}
globalThis.document={
  getElementById:id=>({textContent:data[id]}),
  createElement:tag=>tag==='video'?video:createCanvas(1,1)
}
Object.defineProperty(globalThis,'navigator',{value:{mediaDevices:{getDisplayMedia:async o=>{
  assert.equal(o.audio,false);assert.equal(o.video.displaySurface,'window')
  return {active:true,getVideoTracks:()=>[track],getTracks:()=>[track]}
}}}})
const mod=await Tess({printErr(){}})
let scans=0
class ReaderStub{
  postMessage(d){
    if(d.type==='init'){this.ocr=createRecognizer(mod,new Uint8Array(d.data));queueMicrotask(()=>this.onmessage({data:{type:'ready'}}))}
    else{
      const words=this.ocr.recognize(d);scans++
      queueMicrotask(()=>this.onmessage({data:{type:'result',words,ms:80}}))
    }
  }
  terminate(){this.ocr?.release()}
}
globalThis.window={isSecureContext:true,WebAssembly,Worker:ReaderStub,addEventListener(){}}
globalThis.Worker=ReaderStub
let resolver
const finished=new Promise(r=>resolver=r),tracker=new WatchList(),events=[],g=new SchoolClass({demo:false})
let frame=0,gotPreview=false,ended=[]
const reader=browserReader(p=>{
  if(p.type==='stopped'){ended.push(p.message);if(surface==='window')resolver()}
  if(p.type==='cropPreview')gotPreview=p.jpeg.length>2000
  if(p.type!=='panel')return
  const rows=readPanel(p.words)
  if(process.env.DEBUG_OCR&&p.jpeg)console.log(frame,p.words.map(w=>w.s),rows.map(r=>[r.name,r.gift||r.text,r.count]))
  for(let r of tracker.observe(rows,frame*.4)){
    events.push([r.name,r.gift||r.text,r.count])
    g.handle(r)
  }
  g.tick(.4)
  ++frame
  if(frame%3===0&&frame<=15){next.onclick();draw()}
  if(frame===18)resolver()
})
for(surface of ['monitor','browser']){
  await reader.start(false,'manual');assert.ok(!gotPreview);assert.equal(scans,0)
}
assert.equal(stops,2);assert.equal(ended.length,2)
surface='window'
await reader.start(false,'manual')
assert.ok(gotPreview)
reader.crop({x:0,y:0,w:0,h:0});assert.equal(scans,0)
reader.crop(box)
const timeout=setTimeout(()=>{throw Error('simulated window timeout')},30000)
await finished;clearTimeout(timeout);reader.stop()
console.log(events)
assert.equal(ended.length,2,ended.at(-1))
assert.equal(scans,6)
assert.equal(stops,3)
const first=campus?'小心心':'抖音',second=campus?'小心心':'玫瑰'
assert.deepEqual(events,[
  ['小鹿','圣诞快乐',1],['小满','点赞',1],
  ['小鹿',first,1],['小鹿',first,2],['小满',second,1],
  ['小满','鼓掌',1]
])
g.tick(9)
assert.equal(g.count,2)
assert.equal(g.giftTotal,4);assert.equal(g.applause,1)
if(campus){
  assert.equal(g.match('小鹿').hearts,3);assert.equal(g.match('小满').hearts,1)
  assert.equal(g.receipts.get('小心心'),4)
}else{
  assert.equal(g.match('小鹿').hearts,0);assert.equal(g.match('小满').hearts,0)
  assert.equal(g.receipts.get('抖音'),3);assert.equal(g.receipts.get('玫瑰'),1)
  assert.equal(g.next.size,0)
}
console.log('PASS · 显示器和标签页拒绝、模拟窗口、手动框选、静帧、中文识别、连击、课堂')
