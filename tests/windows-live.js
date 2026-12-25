// Only injected in the offscreen --self-test desk. Its reader is an in-memory
// fixture, and the native process counts and discards all generated audio.
window.addEventListener('load', async () => {
  const pipe = window.chrome.webview
  const test = (action,text) => pipe.postMessage({type:'test',action,text})
  const wait = ms => new Promise(resolve => setTimeout(resolve,ms))
  let s, reader, snow = false
  pipe.addEventListener('message', ({data}) => {
    if (data.type === 'state') {
      s = data.state
      if (s.snowSeconds > 0) snow = true
    }
    if (data.type === 'winStatus') reader = data
  })
  const click = id => {
    const el = document.getElementById(id)
    if (!el || el.disabled) throw Error('Unavailable button: ' + id)
    el.click()
  }
  async function expect(description,ok,timeout=8500) {
    const end = performance.now()+timeout
    while (!ok()) {
      if (performance.now()>end) throw Error('Timed out: ' + description)
      await wait(70)
    }
    test('log',description)
  }
  try {
    await expect('Silent formal class with four virtual pupils',()=>s?.fps>0 && !s.demo && !s.sample &&
      s.guests===4 && s.people.length===4 && !s.music && !s.fx && !s.host.enabled)
    await expect('Three columns and 30 seats',()=>document.getElementById('players').textContent==='4/30' &&
      document.getElementById('seatGroups').children.length===3 &&
      document.getElementById('seatmap').querySelectorAll('button').length===30)
    click('pick')
    await expect('Reader preview ignores previous gifts',()=>reader?.connected && !reader.armed && !s.giftTotal)
    click('arm')
    test('baseline')
    await expect('Trigger enabled after baseline',()=>reader?.armed)
    test('deliver')
    await expect('Three viewers, one seat each, actual gifts and snow',()=>s.people.length===7 &&
      s.receipts['小心心']===3 && s.receipts['加油鸭']===1 && s.receipts['四季列车']===1 &&
      s.people.filter(p=>!p[9]&&p[7]===0).length===2 && s.giftTotal===5 && snow)
    await expect('First duck gift starts basketball after seating',()=>s.playingGift==='嘉豪打篮球',16000)
    test('disconnect')
    await expect('Disconnect disarmed',()=>!reader.connected && !reader.armed)
    click('stop')
    click('winAudio')
    await expect('Music, effects and three offline voices enabled',()=>s.music && s.fx &&
      s.host.enabled && Object.keys(s.host.mode).length===3 && Object.values(s.host.mode).every(v=>v!=='off'))
    test('log','Voice modes '+JSON.stringify(s.host.mode))
    await expect('Voice playback',()=>s.host.played>0,38000)
    await wait(1800)
    test('log','Stage FPS '+s.fps)
    click('winAudio')
    await expect('Silent again',()=>!s.host.enabled && !s.music && !s.fx)
    test('passed')
  } catch (e) {
    test('fail',e.message+' '+JSON.stringify({mode:s?.host.mode,info:s?.host.msg,
      phase:s?.phase,people:s?.people.length,receipts:s?.receipts,snow,reader}))
  }
})
