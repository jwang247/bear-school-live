import fs from 'node:fs'
import path from 'node:path'
import {GIFTS,GIFT_SECONDS} from '../src/rules.mjs'
import {GROUPS,ROWS,COLS,SEATS} from '../src/engine.mjs'
import assert from 'node:assert/strict'
import {lessonOrder,lessonStarts,lessonDuration} from '../src/showcase.mjs'
import {writeLookup,giftNotes} from './lookup.mjs'

assert.deepEqual([GROUPS,ROWS,COLS,SEATS],[3,5,6,30],'update the reference seating chart when changing geometry')
assert.deepEqual(lessonOrder,GIFTS.map(row=>row[1]))
assert.deepEqual(Object.keys(giftNotes).sort(),['heart',...Object.keys(GIFT_SECONDS)].sort())
assert.deepEqual(Object.keys(giftNotes).sort(),lessonOrder.slice().sort())
assert.equal(lessonDuration,123,'check the rehearsal movie duration')
const stamp=seconds=>Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0')
const rows=lessonOrder.map((key,index)=>{
  const [name,,effect]=GIFTS[index]
  const t=lessonStarts[index]
  assert.equal((lessonStarts[index+1]??lessonDuration)-t,key==='heart'?4:GIFT_SECONDS[key])
  const duration=GIFT_SECONDS[key]
  const info=(duration?duration+' 秒 · ':'')+giftNotes[key]
  return '<tr><td><button type="button" data-time="'+t+'" aria-label="从 '+stamp(t)+' 看'+name+'">▶ '+stamp(t)+'</button></td>'+
    '<th scope="row">'+name+'</th><td><strong>'+effect+'</strong><small>'+info+'</small></td></tr>'
})
const template=fs.readFileSync(new URL('./guide-template.html',import.meta.url),'utf8')
const output=process.argv[2]||'dist/开播说明.html'
fs.mkdirSync(path.dirname(output),{recursive:true})
fs.writeFileSync(output,template.replace('<!-- giftRows -->',rows.join('\n')).replaceAll('__TOUR_SECONDS__',String(lessonDuration)))
console.log('Guide · '+rows.length+' gifts · '+output)
writeLookup(path.join(path.dirname(output),'互动速查.html'))
