import {spawn} from 'node:child_process'
import {isAbsolute, join} from 'node:path'
import {createInterface} from 'node:readline'
import {question} from '../src/host.mjs'
import {parseRow, signature, WatchList} from '../src/reader.mjs'
import {cleanName, giftInfo, parseCommand, tidy, validGiftName} from '../src/rules.mjs'

const giftVerb = /给主播送出了?|赠送了?|送出了?|送给主播|送来了?|送了|投喂了?|打赏了?/u
const quantity = /^(?:(一)[个份支朵瓶根发枚辆颗束只副]|(\d{1,4})[个份支朵瓶根发枚辆颗束只副]?)?(.+?)(?:(?:连击[xX×✕✖*]?|[xX×✕✖*])(\d{1,4})(?:[个份支朵瓶根发枚辆颗束只副]|连击)?)?$/u
const decorations = /^(?:\[?(?:礼物)?(?:图片|图标)\]?|未(?:加标签|标记)的图片|(?:gift[-_ ]?)?(?:icon|image)|🕶️?)$/iu
const quantityPicture = /^(?:连击)?(?:[xX×✕✖*])?\d{1,4}$|^(?:连击|[xX×✕✖*])$/u
const metadata = /^(?:(?:粉丝团|粉丝|等级|Lv\.?)\s*\d{1,3}|房管|管理员|主播|铁粉|粉丝牌|\d{1,2}:\d{2}(?::\d{2})?)$/iu
const notice = /^(?:展示本场直播的(?:礼物|评论互动)消息|互动消息|说点什么.*|发送|系统消息|系统通知|平台公告|进入直播间|关注了主播|赞了主播|礼物消息|评论消息|全部消息)$/u
const rowRef = /^-?\d{1,12}\.\d{1,10}$/u
const rowTime = /^time:(\d{1,2}:\d{2}(?::\d{2})?)(?::\d+)?$/u
const compact = value => tidy(value).replace(/\s+/gu, '')
const displayGift = label => giftInfo(label.replace(/^thuglife$/iu, '墨镜').replace(/^抖音音符$/u, '抖音'))?.[0]
const imagePrefix = /^(?:礼物图标|礼物图片|图片|图标):?|(?:礼物图标|礼物图片|图片|图标)$/gu
const countSuffix = /(?:连击\s*[xX×✕✖*]?|[xX×✕✖*])\s*\d{1,4}\s*(?:[个份支朵瓶根发枚辆颗束只副]|连击)?$/u

// A receipt has to be identified from the gift lane first. A plausible
// string by itself (e.g. a toolbar label, chat text or count) is not enough.
function otherGift(label) {
  if (!validGiftName(label) || decorations.test(label) || metadata.test(label) ||
      notice.test(label) || giftVerb.test(label) || quantityPicture.test(label) ||
      /(?:连击|[×✕✖*]|[xX]\s*\d|未识别|未标记的图片|未加标签的图片|图标未识别|显示设置|系统消息|未知礼物|\.\.\.|…)/u.test(label)) return
  return label
}

function giftParts(source) {
  const body = compact(source).replace(/^(?:给主播|主播)?:?(?:礼物:)?/u, '')
  const match = quantity.exec(body)
  if (!match) return {}
  const [, single, prefix, label, trailing] = match
  const leading = single ?? prefix
  let count = single ? 1 : Number(prefix ?? trailing ?? 1)
  let gift = displayGift(label)
  // This label is sometimes exposed as "墨镜2副" rather than "墨镜 ×2".
  const glasses = !gift && /^(?:墨镜|thuglife)(\d{1,4})[个副]$/iu.exec(label)
  if (glasses && !leading && !trailing) {
    gift = '墨镜'
    count = Number(glasses[1])
  }
  // A digit embedded in a new gift's name need not be a count. In
  // particular "520烟花 ×2" means two items. Keep the platform title.
  const numericTitle = !gift && prefix && body.startsWith(prefix + label)
  const title = numericTitle ? prefix + label : label
  if (numericTitle) count = Number(trailing ?? 1)
  const uncertain = Boolean(leading && trailing && !numericTitle) || count < 1
  return {gift, label:title, count: Math.max(1, count), uncertain,
    hasAmount: Boolean(leading && !numericTitle || trailing || glasses)}
}

function parseGift(row, parts) {
  const imageIndices = new Set(Array.isArray(row.images) ? row.images : [])
  const first = parts.findIndex((part, index) => part && !imageIndices.has(index) &&
    (!metadata.test(part) || giftVerb.test(parts[index + 1] ?? '')))
  const start = first < 0 ? 0 : first
  const text = parts.slice(start).map((part, offset) => {
    return !imageIndices.has(start + offset) || quantityPicture.test(compact(part)) ? part : ''
  })
  const plain = text.join('')
  const verb = giftVerb.exec(plain)
  const hasVerb = Boolean(verb && verb.index > 0)
  if (!hasVerb && (row.structured !== true || !text[0] || text.length < 2)) return null

  const rawName = hasVerb ? plain.slice(0, verb.index) : text[0]
  if (notice.test(rawName) || /[:：<>]/u.test(rawName)) return null
  const name = cleanName(rawName)
  if (!name || giftVerb.test(name)) return null
  const body = hasVerb ? plain.slice(verb.index + verb[0].length) : text.slice(1).join('')
  let details = giftParts(body)

  // A labeled accessibility image can supply the gift if the text contains
  // only a quantity. A contradictory image always needs manual review.
  const bodyOffset = hasVerb ? verb.index + verb[0].length : text[0].length
  let offset = 0
  const images = parts.slice(start).flatMap((part, index) => {
    const position = offset
    offset += text[index].length
    if (position < bodyOffset || !imageIndices.has(start + index) || decorations.test(part) || quantityPicture.test(compact(part))) return []
    const label = compact(part).replace(imagePrefix, '')
    return [displayGift(label) ?? otherGift(label) ?? '']
  })
  const imageOnly = images.length === 1 && images[0] && /^(?:(?:连击)?[xX×✕✖*]\d{1,4})?$/u.test(compact(body))
  if (imageOnly && (hasVerb || row.structured === true && compact(body))) details = giftParts(images[0] + body)
  if (!details.gift && row.structured === true && (hasVerb || details.hasAmount)) {
    details.gift = otherGift(details.label)
  }
  const conflictingImage = images.some(gift => gift !== details.gift)
  if (!hasVerb && !details.gift && !details.hasAmount) return null
  if (details.gift && !giftInfo(details.gift)) {
    // The compact form is for matching only. Keep spaces in a clearly
    // delimited platform title when using it for receipts and seat labels.
    const exact = [body, ...parts.slice(start + 1)].map(part =>
      tidy(part.replace(imagePrefix, '').replace(countSuffix, ''))
    ).find(part => compact(part) === details.gift && validGiftName(part))
    if (exact) details.gift = exact
  }
  const uncertain = !details.gift || details.uncertain || conflictingImage
  const event = {type: uncertain ? 'review' : 'gift', name, gift: details.gift ?? (details.label || '图标未识别'),
    count: details.count ?? 1, source: 'gift', confidence: uncertain ? 0 : 1}
  if (uncertain) event.raw = parts.join(' ').slice(0, 220)
  return event
}

function parseComment(row, parts) {
  while (parts.length > 1 && metadata.test(parts[0])) parts.shift()
  const columns = row.structured === true && parts.length === 2 && !/[:：]/u.test(parts[0]) && !/^[:：]/u.test(parts[1])
  const comment = columns ? parts.join(':') : parts.join('')
  const text = row.structured === true && parts.length > 1 && !/[:：]/u.test(comment)
    ? parts[0] + ':' + parts.slice(1).join('') : comment
  const event = parseRow(text, 'chat', null, question)
  if (event?.type !== 'chat' || !(parseCommand(event.text) || question(event.text))) return null
  return {type:'chat', name:event.name, text:event.text, source:'chat', confidence:1}
}

function visibleEvents(rows) {
  const occurrences = new Map()
  const seen = new Set()
  const visible = []
  for (const row of rows) {
    if (!Array.isArray(row?.parts) || row.parts.length > 45 || !row.parts.length ||
      row.parts.some(part => typeof part !== 'string' || part.length > 220 || /[\p{Cc}\p{Zl}\p{Zp}]/u.test(part))) continue
    const parts = row.parts.map(tidy)
    const event = row.area === 'gift' ? parseGift(row, parts) : row.area === 'chat' ? parseComment(row, parts) : null
    if (!event) continue
    // Changing confidence must not create a second copy of the same receipt.
    // Track reviews and recognized labels together, restoring the review flag
    // only when an increment is actually delivered to the operator.
    if (event.type === 'review') {
      event.type = 'gift'
      event.needsReview = true
    }
    const match = typeof row.key === 'string' && rowTime.exec(row.key)
    const stamp = match?.[1]
    const content = signature(event)
    let key = null
    if (event.source === 'gift' && typeof row.ref === 'string' && rowRef.test(row.ref)) {
      key = JSON.stringify([row.ref, stamp, content])
      if (seen.has(key)) continue
      seen.add(key)
    } else if (stamp) {
      const group = JSON.stringify([stamp, content])
      const occurrence = occurrences.get(group) ?? 0
      occurrences.set(group, occurrence + 1)
      key = JSON.stringify([group, occurrence])
    }
    visible.push({...event, key, order:visible.length})
  }
  return visible
}

function createTracker() {
  const identified = new Map()
  const fallback = new WatchList()
  const histories = {
    gift: {views:new Set(), previous:'', replay:false, hits:0},
    chat: {views:new Set(), previous:'', replay:false, hits:0}
  }
  let frame = 0

  return function observe(visible, baseline = false) {
    const found = []
    ++frame
    // The panel can scroll back to an old set of rows. Where some rows have
    // no identity, an exact previous view is safer to treat as already seen.
    for (const [source, history] of Object.entries(histories)) {
      const rows = visible.filter(event => event.source === source)
      const view = rows.length ? JSON.stringify(rows.map(event => [event.key || signature(event), event.count ?? 1])) : ''
      if (view !== history.previous) {
        history.previous = view
        history.replay = history.views.delete(view)
        history.hits = 0
      }
      ++history.hits
      if (view && (baseline || history.replay || history.hits === (source === 'gift' ? 2 : 1))) history.views.add(view)
      if (history.views.size > 128) history.views.delete(history.views.values().next().value)
    }
    // Keep the position-based tracker even when the same row currently has an
    // ID. If the accessibility tree loses the ID, it can still match the row.
    const position = fallback.observe(visible)
    if (baseline) fallback.observe(visible)
    for (const event of visible) {
      if (!event.key) continue
      const count = event.count ?? 1
      const state = identified.get(event.key) ?? {highest: 0, candidate: 0, frame: -1, hits: 0}
      state.hits = state.frame === frame - 1 && state.candidate === count ? state.hits + 1 : 1
      state.frame = frame
      state.candidate = count
      if (baseline) state.highest = Math.max(state.highest, count)
      if (count > state.highest && (event.type === 'chat' || state.hits >= 2)) {
        found.push({...event, count: count - state.highest})
        state.highest = count
      }
      identified.delete(event.key)
      identified.set(event.key, state)
    }
    while (identified.size > 4096) identified.delete(identified.keys().next().value)
    if (!baseline) found.push(...position.filter(event => !event.key && !histories[event.source].replay))
    found.sort((first, second) => first.order - second.order)
    return found.map(({key, total, count, order, needsReview, ...event}) => event.type === 'chat' ? event :
      {...event, count, type:needsReview ? 'review' : 'gift'})
  }
}

const offline = {
  window: '没有找到可见的抖音直播伴侣主窗口。请打开直播伴侣并保持窗口可见。',
  panel: '未找到互动消息区。请在直播伴侣主窗口展开「互动消息」。',
  layout: '暂时无法区分礼物区和评论区。请检查「互动消息」面板布局。',
  slow: '读取直播伴侣超时，已暂停触发。',
  read_error: '暂时无法读取直播伴侣，已暂停触发。'
}

function run(executable) {
  return spawn(executable, ['--pipe', String(process.pid)], {windowsHide:true, stdio:['ignore', 'pipe', 'ignore']})
}

export function openReader(send, {root, launch = run, timeoutMs = 7000} = {}) {
  let session, closed = false, previousStatus

  function status(connected, message, armed = false) {
    const retrying = !connected && Boolean(session)
    if (previousStatus?.connected === connected && previousStatus.message === message && previousStatus.armed === armed &&
      previousStatus.retrying === retrying) return
    previousStatus = {type:'winStatus', connected, message, armed, retrying}
    send(previousStatus)
  }

  function disconnect(current, message) {
    current.connected = false
    current.validFrames = 0
    current.armed = false
    current.armRequested = false
    current.observe = createTracker()
    status(false, message)
  }

  function finish(current, message) {
    if (session !== current) return
    session = undefined
    clearTimeout(current.timer)
    current.lines?.close()
    current.child.kill()
    status(false, message)
  }

  function touch(current) {
    clearTimeout(current.timer)
    current.timer = setTimeout(() => finish(current, '读取器已失去响应。请检查直播伴侣后重新连接。'), timeoutMs)
  }

  function receive(current, line) {
    if (session !== current) return
    touch(current)
    let frame
    if (line.length <= 200000) {
      try { frame = JSON.parse(line) } catch { /* handled as an invalid snapshot */ }
    }
    if (frame?.connected === false) {
      const reason = Object.hasOwn(offline, frame.reason) ? offline[frame.reason] : offline.read_error
      disconnect(current, reason)
      return
    }
    if (frame?.connected !== true || !Array.isArray(frame.rows) || frame.rows.length > 600) {
      disconnect(current, '读取器返回了无效数据，已暂停触发。')
      return
    }
    if (Number.isSafeInteger(frame.workerRestarts) && frame.workerRestarts >= 0) {
      if (current.workerRestarts !== undefined && current.workerRestarts !== frame.workerRestarts) {
        disconnect(current, '读取器已重新启动，正在重新确认互动消息区。')
      }
      current.workerRestarts = frame.workerRestarts
    }
    const visible = visibleEvents(frame.rows)
    if (!current.connected) {
      current.observe(visible, true)
      if (++current.validFrames >= 2) {
        current.connected = true
        status(true, '已连接互动消息区，当前仅预览。')
      }
      return
    }
    if (current.armRequested) {
      current.observe(visible, true)
      current.armRequested = false
      current.armed = true
      status(true, '已开启触发，后续新互动将进入课堂。', true)
      return
    }
    const events = current.observe(visible)
    if (events.length) send({type:'winEvents', events, armed:current.armed})
  }

  function start() {
    if (session || closed) return false
    if (typeof root !== 'string' || !isAbsolute(root)) {
      status(false, '找不到跑操团项目。请配置其本机绝对路径后重试。')
      return false
    }
    const failed = '无法启动 Windows 互动读取器。请检查跑操团项目内的 StudioPanel-v8.exe。'
    let child
    try {
      child = launch(join(root, '跑操团V12', 'StudioPanel-v8.exe'))
    } catch {
      status(false, failed)
      return false
    }
    const current = session = {child, connected:false, armed:false, armRequested:false, validFrames:0, observe:createTracker()}
    const lines = current.lines = createInterface({input:child.stdout, crlfDelay:Infinity})
    lines.on('line', line => receive(current, line))
    lines.on('error', () => finish(current, '互动读取器的连接中断。请重新连接。'))
    child.on('error', () => finish(current, failed))
    child.once('close', () => finish(current, '互动读取器已退出。请检查直播伴侣后重新连接。'))
    status(false, '正在连接抖音直播伴侣的互动消息区。')
    touch(current)
    return true
  }

  function arm(value) {
    if (!session?.connected) return false
    if (value && !session.armed) session.armRequested = true
    if (!value) {
      session.armed = false
      session.armRequested = false
      status(true, '已暂停触发，当前仅预览。')
    }
    return true
  }

  function stop() {
    if (session) finish(session, '已停止读取直播伴侣。')
    else status(false, '已停止读取直播伴侣。')
  }

  return {start, arm, stop, close() { closed = true; stop() }}
}
