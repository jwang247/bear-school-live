import {EventEmitter} from 'node:events'
import {join, resolve} from 'node:path'
import {PassThrough} from 'node:stream'
import {setTimeout as delay} from 'node:timers/promises'
import assert from 'node:assert/strict'
import test from 'node:test'
import {openReader} from '../native/windows-reader.mjs'
import {GIFTS} from '../src/rules.mjs'

const gift = (ref, parts, options = {}) => ({area:'gift', structured:true, ref, parts, ...options})
const chat = (parts, key) => ({area:'chat', structured:true, parts, key})

function fixture(t, options = {}) {
  const messages = []
  const root = resolve('fixture-root')
  const workers = []
  const reader = openReader(message => messages.push(message), {
    root,
    launch(filename) {
      assert.equal(filename, join(root, '跑操团V12', 'StudioPanel-v8.exe'))
      const child = new EventEmitter()
      child.stdout = new PassThrough()
      child.kills = 0
      child.kill = () => { ++child.kills }
      workers.push(child)
      return child
    },
    ...options
  })
  t.after(() => reader.close())
  const write = frame => workers.at(-1).stdout.write(JSON.stringify(frame) + '\n')
  const send = (rows, fields = {}) => write({connected:true, rows, ...fields})
  const events = () => messages.filter(message => message.type === 'winEvents')
  const status = () => messages.filter(message => message.type === 'winStatus').at(-1)
  return {reader, workers, write, send, events, status}
}

test('connect and arm each establish a baseline without replaying existing interactions', t => {
  const {reader, send, events, status} = fixture(t)
  const giftRow = (count, ref = '11.1') => gift(ref, ['观众甲', '送出', '小心心', '×' + count])
  const early = chat(['观众乙', '：', '鼓掌'], 'time:20:30:10:0')

  assert.equal(reader.start(), true)
  assert.equal(status().retrying, true)
  assert.equal(reader.arm(true), false)
  send([giftRow(1), early])
  assert.equal(status().connected, false)
  send([giftRow(1), early])
  assert.equal(status().connected, true)
  assert.deepEqual(events(), [])

  send([giftRow(2), early])
  send([giftRow(2), early])
  assert.equal(events().at(-1).armed, false)
  assert.equal(events().at(-1).events[0].count, 1)

  assert.equal(reader.arm(true), true)
  send([giftRow(4), early, chat(['观众丙', '换座'])])
  assert.equal(status().armed, true)
  assert.equal(events().length, 1)
  send([giftRow(7), early])
  send([giftRow(7), early])
  send([giftRow(6), early])
  send([giftRow(7), early])
  send([giftRow(7), early])
  assert.deepEqual(events().at(-1), {type:'winEvents', armed:true, events:[{
    type:'gift', name:'观众甲', gift:'小心心', count:3, source:'gift', confidence:1
  }]})
  assert.equal(events().length, 2)

  send([giftRow(7), giftRow(1, '12.1'), early])
  send([giftRow(7), giftRow(1, '12.1'), early])
  assert.equal(events().at(-1).events[0].count, 1)
  send([])
  send([giftRow(7), giftRow(1, '12.1'), early])
  send([giftRow(7), giftRow(1, '12.1'), early])
  assert.equal(events().length, 3)

  assert.equal(reader.arm(false), true)
  send([chat(['观众甲', '：', '鼓掌'], 'time:20:30:20:0')])
  assert.equal(events().at(-1).armed, false)
  assert.equal(events().at(-1).events[0].text, '鼓掌')
})

test('re-arming skips paused gifts and comments even without row identifiers', t => {
  const {reader, send, events, status} = fixture(t)
  reader.start()
  send([])
  send([])
  reader.arm(true)
  send([])
  assert.equal(status().armed, true)
  reader.arm(false)
  const one = gift(null, ['小满', '送出', '小心心', '×1'])
  const line = chat(['小满','圣诞快乐'])
  send([one, line])
  reader.arm(true)
  send([one, line])
  send([one, line])
  assert.equal(events().some(message => message.armed), false)
  const three = gift(null, ['小满', '送出', '小心心', '×3'])
  const seat = chat(['小满', '换位 56号'])
  send([three, line, seat])
  send([three, line, seat])
  assert.deepEqual(events().filter(message => message.armed).flatMap(m =>
    m.events.map(e => e.type === 'gift' ? [e.gift,e.count] : [e.text])), [['换位 56号'],['小心心',2]])
})

test('structured rows cover every classroom gift, authorized chat commands, local questions and reviews', t => {
  const {reader, send, events} = fixture(t)
  reader.start()
  send([])
  send([])
  reader.arm(true)
  send([])
  const names = GIFTS.map(([name]) => name)
  const gifts = names.map((name, index) => gift(`${index + 1}.0`, ['小叶', '赠送', '２份', name]))
  const extras = [
    gift('51.0', ['管理员', '送出', 'Thuglife', '3副']),
    gift('52.0', ['小猫', '送出', '抖音音符', '连击', 'x4']),
    gift('53.0', ['小狗', '热气球', '×', '5']),
    gift('54.0', ['小雪', '送出', '礼物图标:鲜花', '×6'], {images:[2]}),
    gift('55.0', ['小鹿', '送出', '玫瑰', '小心心', '×2'], {images:[3]}),
    gift('56.0', ['松子', '送出', '四季列车', '×2']),
    gift('57.0', ['松子', '送出']),
    gift('58.0', ['松子', '显示设置']),
    gift('59.0', ['珍珠', '送出', '8鲜花'])
  ]
  const comments = [
    chat(['观众甲', '：', '圣诞快乐！'], 'time:20:31:02:0'),
    chat(['观众乙', '我在哪'], 'time:20:31:02:1'),
    chat(['观众丙', '：', '怎么入座？'], 'time:20:31:02:2'),
    chat(['观众丁', '：', '送出鲜花×6']),
    chat(['观众戊', '：', '验证码是多少？'])
  ]
  send([...gifts, ...extras, ...comments])
  send([...gifts, ...extras, ...comments])
  const confirmed = events().flatMap(message => message.events)
  assert.deepEqual(confirmed.filter(event => event.type === 'chat').map(event => event.text), ['圣诞快乐!', '我在哪', '怎么入座?'])
  const paid = confirmed.filter(event => event.type === 'gift')
  assert.deepEqual(paid.slice(0, names.length).map(event => event.gift), names)
  assert.ok(paid.slice(0, names.length).every(event => event.count === 2))
  assert.deepEqual(paid.slice(names.length).map(({name, gift, count}) => [name, gift, count]), [
    ['管理员', '墨镜', 3], ['小猫', '抖音', 4], ['小狗', '热气球', 5], ['小雪', '鲜花', 6], ['松子', '四季列车', 2], ['珍珠', '鲜花', 8]
  ])
  assert.deepEqual(confirmed.filter(event => event.type === 'review').map(({name, gift}) => [name, gift]), [
    ['小鹿', '玫瑰'], ['松子', '图标未识别']
  ])
})

test('other gifts keep the platform name, require structured gift evidence, and never come from comments', t => {
  const {reader, send, events} = fixture(t)
  reader.start();send([]);send([]);reader.arm(true);send([])
  const rows = [
    gift('1.0',['晴天','送出','嘉年华']),
    gift('2.0',['雪松','送出了','礼物图标:圣诞树','×2'],{images:[2]}),
    gift('3.0',['枫叶','雪花','x3']),
    gift('4.0',['汽水','赠送了','520烟花','×5']),
    gift('5.0',['小月','送出','四季列车','×5'],{structured:false}),
    gift('6.0',['小星','送出','飞机','跑车','×3'],{images:[3]}),
    gift('7.0',['小熊','送出','火箭','×0']),
    gift('8.0',['小鹏','送出','未标记的图片','×3'],{images:[2]}),
    gift('9.0',['小枫','送出','烟火','x99999']),
    gift('10.0',['小山','显示设置']),
    gift('11.0',['山茶','礼物图标:大雪人','×2'],{images:[1]}),
    gift('12.0',['棉花','送出','Snow Bear ×3']),
    chat(['小松','：','送出火箭×10']),
    chat(['小松','：','送出小心心×10']),
    chat(['小松','：','四季列车']),
  ]
  send(rows);send(rows)
  const received=events().flatMap(e=>e.events)
  assert.deepEqual(received.filter(e=>e.type==='gift').map(e=>[e.name,e.gift,e.count]),[
    ['晴天','嘉年华',1],['雪松','圣诞树',2],['枫叶','雪花',3],['汽水','520烟花',5],
    ['山茶','大雪人',2],['棉花','Snow Bear',3]
  ])
  assert.deepEqual(received.filter(e=>e.type==='review').map(e=>e.name),['小月','小星','小熊','小鹏','小枫'])
})

test('unlisted gifts do not replay after a confidence change, disconnect, or a new reader session', t => {
  const {reader,send,events,write,status}=fixture(t)
  const row=(n,structured=true)=>gift('71.1',['花花','送出','四季列车','×'+n],{structured})
  reader.start();send([]);send([]);reader.arm(true);send([])
  send([row(1,false)]);send([row(1,false)])
  send([row(1)]);send([row(1)])
  send([row(3)]);send([row(3)])
  write({connected:false,reason:'panel'})
  send([row(3)]);send([row(3)])
  assert.equal(status().armed,false)
  reader.arm(true);send([row(3)]);send([row(3)])
  reader.stop();reader.start()
  send([row(5)]);send([row(5)])
  assert.equal(status().armed,false)
  reader.arm(true);send([row(5)]);send([row(6)]);send([row(6)])
  assert.deepEqual(events().flatMap(e=>e.events).map(e=>[e.type,e.gift,e.count]),[
    ['review','四季列车',1],['gift','四季列车',2],['gift','四季列车',1]
  ])
})

test('invalid snapshots, collector restarts and ended pipes disarm without replaying', t => {
  const {reader, workers, write, send, events, status} = fixture(t)
  const row = gift('1.0', ['小叶', '送出', '加油鸭'])
  reader.start()
  send([], {workerRestarts:0})
  send([], {workerRestarts:0})
  reader.arm(true)
  send([], {workerRestarts:0})
  assert.equal(status().armed, true)
  write({connected:true, rows:null})
  assert.equal(status().armed, false)
  assert.match(status().message, /无效数据/u)
  send([], {workerRestarts:0})
  send([], {workerRestarts:0})
  reader.arm(true)
  send([], {workerRestarts:0})
  assert.equal(status().armed, true)
  send([row], {workerRestarts:1})
  assert.equal(status().connected, false)
  assert.equal(status().armed, false)
  assert.equal(status().retrying, true)
  send([row], {workerRestarts:1})
  send([row], {workerRestarts:1})
  assert.equal(status().connected, true)
  assert.deepEqual(events(), [])
  write({connected:false, reason:'window'})
  assert.equal(status().connected, false)
  assert.equal(status().retrying, true)
  const first = workers[0]
  first.emit('close', 1)
  assert.equal(status().retrying, false)
  assert.equal(first.kills, 1)
  assert.equal(reader.start(), true)
  send([row])
  send([row])
  reader.stop()
  assert.equal(workers[1].kills, 1)
  assert.equal(status().retrying, false)
  workers[1].stdout.write(JSON.stringify({connected:true, rows:[]}) + '\n')
  assert.equal(status().connected, false)
  reader.close()
  assert.equal(reader.start(), false)
})

test('a silent collector has a deadline and can be restarted explicitly', async t => {
  const {reader, workers, status} = fixture(t, {timeoutMs:25})
  reader.start()
  await delay(60)
  assert.equal(status().retrying, false)
  assert.match(status().message, /失去响应/u)
  assert.equal(workers[0].kills, 1)
  assert.equal(reader.start(), true)
})
