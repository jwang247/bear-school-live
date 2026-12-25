// The desktop has no local HTTP server or inbound socket. The two WebViews
// and the reader/voice workers communicate through the parent process only.
import {createInterface} from 'node:readline'
import {join} from 'node:path'
import {mkdir, writeFile} from 'node:fs/promises'
import {homedir} from 'node:os'
import {openReader} from './windows-reader.mjs'
import {openPresenter} from './presenter.mjs'

const root = process.env.BEAR_RUN_HOME
const testing = process.argv.includes('--self-test')
const fixture = testing ? await import('../tests/windows-fixture.mjs') : null
let closed = false
let deskReady = false
let stageReady = false
let presenter
let armed = false
let latest

function write(line) {
  if (!closed) process.stdout.write(line + '\n')
}
function stage(message) {
  write('stage ' + JSON.stringify(message))
}
function desk(message) {
  if (deskReady) write('desk ' + JSON.stringify(message))
}
function setArmed(value) {
  if (armed === value) return
  armed = value
  if (!armed && latest?.host?.enabled) stage({type:'host',key:'clear'})
}

const reader = openReader(message => {
  if (message.type === 'winStatus') setArmed(message.connected && message.armed)
  desk(message)
}, {root, launch:fixture?.launch})

function closeVoice() {
  presenter?.then(service => service.close()).catch(() => {})
  presenter = undefined
}
async function voice(message) {
  if (message.op === 'stop') return closeVoice()
  if (!['probe','speak','cancel'].includes(message.op)) return
  const service = presenter ??= openPresenter(result => stage({...result, type:'hostResult'}), {root, platform:'win32'})
  try {
    const engine = await service
    if (service === presenter) engine.request(message)
  } catch {
    if (service !== presenter) return
    presenter = undefined
    stage({type:'hostResult', op:message.op, id:message.id, ok:false, mode:'off', msg:'本机语音未就绪，已切换字幕'})
  }
}

async function savePhoto(data) {
  const prefix = 'data:image/png;base64,'
  if (typeof data !== 'string' || !data.startsWith(prefix) || data.length > 16_000_000) return
  try {
    const dir = join(homedir(), 'Pictures', 'BearSchool')
    const file = '圣诞联欢会-' + Date.now() + '.png'
    await mkdir(dir, {recursive:true})
    await writeFile(join(dir,file), Buffer.from(data.slice(prefix.length),'base64'), {flag:'wx'})
    desk({type:'toast',text:'已保存到 图片 / BearSchool / ' + file})
  } catch {
    desk({type:'toast',text:'截图保存失败，请检查图片目录权限及剩余空间。'})
  }
}

function stageMessage(message) {
  switch (message.type) {
    case 'ready':
      stageReady = true
      if (deskReady) write('ready')
      stage({type:'ping'})
      break
    case 'presenter': void voice(message); break
    case 'state':
      latest = message.state
      desk(message)
      break
    case 'toast': desk(message); break
    case 'photoReady': desk(message); break
    case 'save': if (!testing) void savePhoto(message.data); break
    case 'drag': case 'showDesk': write(message.type); break
  }
}

function command(data) {
  if (!stageReady || !data) return
  if (data.type === 'arm') {
    if (!data.value) {
      reader.arm(false)
      setArmed(false)
    } else if (!latest || latest.demo || latest.sample || latest.paused || latest.speed !== 1 || !reader.arm(true)) {
      desk({type:'winStatus',connected:false,armed:false,message:'未能开启触发，请重新连接直播伴侣。'})
      reader.stop()
    }
    return
  }
  if (['reset','tour','reel'].includes(data.type)) reader.stop()
  if (data.type === 'speed' && +data.value !== 1) reader.arm(false)
  if (data.type === 'host' && ['mic','cloud'].includes(data.key)) return
  if (data.type === 'batch' && !armed && !latest?.demo) {
    data.events = data.events.filter(e => e.source === 'operator' || e.source === 'review')
    if (!data.events.length) return
  }
  stage(data)
}

function deskMessage(message) {
  switch (message.type) {
    case 'ready':
      deskReady = true
      if (stageReady) {
        write('ready')
        stage({type:'ping'})
      }
      break
    case 'command': command(message.data); break
    case 'pick': if (stageReady && !latest?.demo && !latest?.sample) reader.start(); break
    case 'stop': reader.stop(); break
    case 'showStage': case 'locate': write(message.type); break
    case 'test': if (testing) fixture.check(message,write); break
  }
}

const input = createInterface({input:process.stdin,crlfDelay:Infinity,terminal:false})
input.on('line', line => {
  try {
    const split = line.indexOf(' ')
    const role = line.slice(0,split).trim()
    const message = JSON.parse(line.slice(split+1))
    if (message.type === 'error') write('fail ' + String(message.message).replace(/[\r\n]/g,' '))
    else if (role === 'stage') stageMessage(message)
    else if (role === 'desk') deskMessage(message)
  } catch {
    write('fail 本机窗口消息格式异常，请重新打开联欢会。')
  }
})
function close() {
  if (closed) return
  closed = true
  reader.close()
  closeVoice()
  input.close()
  process.stdin.destroy()
}
input.once('close',close)
process.stdout.on('error',close)
for (const signal of ['SIGTERM','SIGINT','SIGHUP']) process.once(signal,close)
