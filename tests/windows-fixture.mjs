import {EventEmitter} from 'node:events'
import {PassThrough} from 'node:stream'

let child
const gift = (ref,name,label,n) => ({area:'gift', structured:true, ref, parts:[name,'送出',label,'×'+n]})
const old = gift('1.0','旧消息','小心心',8)
function frame(rows) {
  child.stdout.write(JSON.stringify({connected:true,rows})+'\n')
}

// This is the only worker available to the Windows self-test. There is no
// fallback to the live helper, even if the fixture fails.
export function launch() {
  child = new EventEmitter()
  child.stdout = new PassThrough()
  child.kill = () => child.stdout.end()
  setImmediate(() => { frame([old]); frame([old]) })
  return child
}

export function check(message,write) {
  switch (message.action) {
    case 'deliver': {
      frame([old])
      const a = gift('2.0','雪团','小心心',1)
      const b = gift('3.0','雪球','加油鸭',1)
      const c = gift('4.0','雪花','四季列车',1)
      const chat = {area:'chat',structured:true,parts:['雪团','：','圣诞快乐'],key:'time:12:21:02:0'}
      for (const n of [1,1,3,3,3]) frame([old,{...a,parts:['雪团','送出','小心心','×'+n]},b,c,chat])
      break
    }
    case 'baseline': frame([old]); break
    case 'disconnect':
      child.stdout.write(JSON.stringify({connected:false,reason:'window'})+'\n')
      break
    case 'passed': write('passed'); break
    case 'log': case 'fail':
      write((message.action === 'fail' ? 'fail ' : 'check ') + String(message.text).replace(/[\r\n]/g,' '))
      break
  }
}
