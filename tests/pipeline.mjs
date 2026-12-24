import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {WatchList,readPanel} from '../src/reader.mjs'
import {SchoolClass} from '../src/engine.mjs'
const raw=execFileSync('dist/read-test',[],{encoding:'utf8'})
const frames=new Map(raw.trim().split('\n').map(s=>{let o=JSON.parse(s);return [o.frame,o.words]}))
const tracker=new WatchList(),room=new SchoolClass({demo:false}),events=[]
let words=[]
for(let n=0;n<=12;n++){
  words=frames.get(n)||words
  const rows=readPanel(words)
  for(const e of tracker.observe(rows,n*.46)){
    events.push(e);room.handle(e)
  }
  room.tick(.46)
}
room.tick(8)
console.log(events.map(e=>[e.name,e.type,e.gift||e.text,e.count].join(' ')).join('\n'))
assert.equal(events.length,6)
assert.equal(room.count,2)
assert.equal(room.match('小鹿').hearts,3)
assert.equal(room.match('小满').hearts,1)
assert.equal(room.applause,1)
assert.equal(room.giftTotal,4)
assert.equal(room.list().some(p=>p.stars||p.trouble),false)
console.log('PASS · 画面 → Apple Vision → 去重 → 课堂事件与状态')
