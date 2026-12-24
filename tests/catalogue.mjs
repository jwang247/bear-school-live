// Both recognizers get exactly the same synthetic list, including combo quantities.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {createRequire} from 'node:module'
import {execFileSync} from 'node:child_process'
import {createRecognizer} from '../src/ocr.mjs'
import {languageData,ocrDir} from '../build/lstm.mjs'
import {readPanel} from '../src/reader.mjs'
import {GIFTS} from '../src/rules.mjs'
const require=createRequire(import.meta.url)
const {createCanvas,loadImage}=require(path.resolve(fs.existsSync('node_modules/@napi-rs/canvas')?'node_modules':'../deps/node_modules','@napi-rs/canvas'))
const Tess=require(path.resolve(ocrDir,'tesseract.js-core/tesseract-core-simd-lstm.wasm.js'))
const groups=[]
const replies=['圣诞快乐','鼓掌','换座','点赞','同意','拒绝','坐好','换装','午睡','薯片','火锅','我在哪']
for(let i=0;i<GIFTS.length;i+=4)groups.push([GIFTS.slice(i,i+4).map(g=>g[0]),replies.slice(i,i+4)])
const lines=execFileSync('dist/read-test',['--catalogue',JSON.stringify(groups)],{encoding:'utf8'}).trim().split('\n').map(l=>JSON.parse(l))
const reader=createRecognizer(await Tess({printErr(){}}),languageData())
const names=['小鹿','小满','小雨','桃子']
let missed=0
const scores={Vision:[0,0],WASM:[0,0]}
for(let i=0;i<groups.length;i++){
  let pic=await loadImage('dist/catalogue-'+i+'.png')
  let {width,height}=pic,c=createCanvas(width,height).getContext('2d')
  c.drawImage(pic,0,0)
  let portable=reader.recognize({width,height,rgba:c.getImageData(0,0,width,height).data})
  const results=[['Vision',lines[i]],['WASM',portable]]
  // Simulate a browser window on standard and high-density displays before
  // the portable reader scales a narrow list to its OCR target width.
  for(const rw of [420,525,630,840]){
    const small=createCanvas(rw,Math.round(rw*12/7))
    small.getContext('2d').drawImage(pic,0,0,small.width,small.height)
    const w=876,h=Math.round(w*12/7),target=createCanvas(w,h).getContext('2d')
    target.drawImage(small,0,0,w,h)
    const key='width'+rw
    scores[key]??=[0,0]
    results.push([key,reader.recognize({width:w,height:h,rgba:target.getImageData(0,0,w,h).data})])
  }
  for(let [engine,words] of results){
    const rows=readPanel(words)
    assert.equal(rows.length,8,engine+' must return exactly four receipts and four comments')
    for(let [n,name] of names.entries()){
      const gift=rows.find(row=>row.type==='gift'&&row.name===name)
      const chat=rows.find(row=>row.type==='chat'&&row.name===name)
      const ok=gift?.gift===groups[i][0][n]&&gift?.count===n+1
      const reply=chat?.text.replace(/\s/g,'')===groups[i][1][n]
      scores[engine][0]+=Number(ok);scores[engine][1]+=Number(reply)
      if(!ok||!reply){
        console.log(engine,groups[i][0][n],groups[i][1][n],ok,reply,words.filter(w=>w.s.includes(name)).map(w=>w.s).join(' | '))
        if(process.env.DEBUG_OCR)console.log(words.map(w=>w.s))
        missed++
      }
    }
  }
}
reader.release()
console.log('Exact synthetic matches of '+groups.length*4+' [gifts, replies]',scores)
assert.equal(missed,0)
