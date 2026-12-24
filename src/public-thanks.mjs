import {GIFTS,tidy} from './rules.mjs'
import {thanksLines} from './thanks-lines.mjs'

// The browser has no sender. Its preview has a conservative fallback. The Mac
// preview and actual submission both use PublicThanksAX.line in the app.
export function previewThanks(name,gift,anonymous=false,index=0){
  const nick=tidy(name).replace(/^[\p{Extended_Pictographic}\p{Emoji_Modifier}\ufe0f ]+|[\p{Extended_Pictographic}\p{Emoji_Modifier}\ufe0f ]+$/gu,'')
  const unsafe=/主播|老师|校长|主持人|官方|客服|管理员|私信|群|微信|加我|加油|关注|主页|联系|电话|手机|账号|加微|打赏|送礼|送出|谢谢|送的|刷礼|充值|退款|红包|抽奖|点赞|礼物|转账|扫码|领取|链接|\d{4}|[一二三四五六七八九零幺两]{4}|wx|vx|qq|www|http|wechat|admin/iu
  const ok=!anonymous&&/^[\u4e00-\u9fffA-Za-z0-9]{1,10}$/u.test(nick)&&!/^[0-9]+$/.test(nick)&&!unsafe.test(nick)
  const line=Object.hasOwn(thanksLines,gift)&&thanksLines[gift][index]
  return typeof line==='string'?line.replace('#',ok?nick:'你'):''
}

// Only an accepted stage receipt can redeem an ID attached by the native reader.
// This is independent of the presenter's speech switch or generated replies.
export function acceptedThanks(game,paused,receipt,id){
  if(!id||!game.live||game.demo||game.sample||!game.active||paused||
    receipt.type!=='receipt'||receipt.wait||receipt.only)return null
  return {type:'thanksReceipt',id,name:receipt.name,gift:receipt.title}
}
const errors={
  permission:'请在系统设置的「隐私与安全性 → 辅助功能」中允许熊熊小学，再重新检查。',
  window:'请选直播伴侣主窗口，保持互动消息区可见、无遮挡。',
  changed:'已停止。请确认共享的是同一个直播伴侣主窗口。',
  layout:'找不到唯一的公屏输入框和发送按钮，请退出私聊或回复状态。',
  offline:'无法确认正在直播，请核对主播账号、房间和直播状态。',
  busy:'输入框有草稿或正在编辑，已停止。请先检查原有内容。',
  expired:'检查已过期或处理超时，请核对公屏后重新检查。',
  interrupted:'联动中断或课堂状态变化，已关闭。恢复后请重新检查。',
  unsupported:'当前窗口不支持安全提交，请使用直播伴侣手动发言。',
  failed:'提交异常，已关闭。请检查公屏和输入框，程序不会重试。'
}
export function thanksPanel(standalone){
  return `<div class="card" id="thanksCard">
    <div class="sub"><strong>公屏自动致谢</strong><span class="pill" id="thanksStatus">已关闭</span></div>
    <div class="thanksDemo">
      <div class="row"><input id="thanksName" value="小满" maxlength="28" autocomplete="off" aria-label="模拟送礼昵称" placeholder="模拟昵称">
      <select id="thanksGift" aria-label="模拟礼物">${GIFTS.map(([gift])=>'<option>'+gift+'</option>').join('')}</select></div>
      <div class="sub"><small>仅预览　<span id="thanksIndex"></span></small>
        <button id="thanksNext" type="button" aria-label="换一句感谢语，仅预览">换一句</button></div>
      <output id="thanksLine" aria-live="polite"></output>
    </div>
    <p id="thanksHint" role="status"></p>
    ${standalone?'':`<div class="row" id="thanksActions">
      <button id="thanksCheck" disabled>检查公屏</button>
      <button class="primary" id="thanksConfirm" hidden>确认自动发送</button>
      <button id="thanksStop" hidden>关闭自动发送</button>
      <small id="thanksCount"></small></div>
      <small>用直播伴侣当前主播账号公开发言。全场每 10 秒最多一条，同一昵称 30 秒内一次。只感谢本班受理的新礼物。换房或换号前请先关闭。</small>`}
  </div>`
}
export function bindThanks({$,text,native,standalone,get}){
  let status={},anonymous=false,linked=false,initialized=false
  const tell=(op,fields={})=>{if(!standalone)native({type:'thanks',op,...fields})}
  // The preview lets the host read all five lines in order. Its index never
  // advances the separate, randomized live rotation.
  let index=0
  function preview(){
    const name=$('thanksName').value,gift=$('thanksGift').value
    text('thanksIndex',(index+1)+' / '+thanksLines[gift].length)
    if(standalone)text('thanksLine',previewThanks(name,gift,anonymous,index))
    else tell('preview',{name,gift,anonymous,index})
  }
  $('thanksName').addEventListener('input',preview)
  $('thanksGift').addEventListener('change',()=>{index=0;preview()})
  $('thanksNext').onclick=()=>{
    index=(index+1)%thanksLines[$('thanksGift').value].length
    preview()
  }
  function render(){
    const {armed,source,manual,snap}=get()
    if(snap&&(!initialized||anonymous!==!!snap.anonymous)){initialized=true;anonymous=!!snap.anonymous;preview()}
    const enable=!!(armed&&source&&!manual)
    if(linked!==enable){linked=enable;tell('link',{enabled:enable})}
    if(standalone){
      text('thanksStatus','仅预览')
      text('thanksHint','网页只模拟文案，不会发弹幕。要用主播账号致谢，请打开 Mac 版。')
      return
    }
    const {enabled,checking,sending,reason,ticket,ready,seconds,submitted,skipped}=status
    const canCheck=linked&&ready&&!snap?.paused&&!snap?.demo&&!snap?.sample
    const help=!source?'请先在上方选择直播伴侣主窗。检查只读取控件，不会发言。':
      manual?'请暂停触发并关闭「礼物先核对」。人工核对和补录不会自动致谢。':
      !status.source?'系统未能核验窗口来源，请选择直播伴侣主窗口。':
      !armed?'核对预览的礼物区后，点击上方「开启触发」。':
      !canCheck?'请恢复正常倍速的正式课堂，等待识别画面更新。':'先检查公屏输入框。检查不会发言，需要系统辅助功能权限。'
    text('thanksStatus',enabled?(sending?'提交中':'已开启'):checking?'检查中':ticket?'待确认':'已关闭')
    text('thanksHint',enabled?'每种礼物随机选一句，五句用完再轮换。提交次数不代表已显示，请以真实公屏为准。':
      checking?'正在检查直播伴侣公屏，不会发送弹幕。':
      ticket?'已找到公屏。请确认平台允许自动发言，账号和直播间正确。程序无法核实房间号。请在 '+seconds+' 秒内确认。':errors[reason]||help)
    $('thanksCard').classList.toggle('thanksOn',!!enabled)
    $('thanksCheck').hidden=!!(ticket||enabled||checking)
    $('thanksCheck').disabled=!canCheck
    $('thanksConfirm').hidden=!ticket
    $('thanksConfirm').disabled=!ticket||!canCheck
    $('thanksStop').hidden=!(enabled||ticket||checking)
    text('thanksStop',enabled?'关闭自动发送':'取消')
    text('thanksCount',submitted||skipped||enabled?'已提交 '+(submitted||0)+' · 跳过 '+(skipped||0):'')
    $('thanksQuickStop').hidden=!enabled
  }
  if(!standalone){
    $('thanksCheck').onclick=()=>tell('probe')
    $('thanksConfirm').onclick=()=>{if(status.ticket)tell('confirm',{ticket:status.ticket})}
    $('thanksQuickStop').onclick=$('thanksStop').onclick=()=>tell('stop')
  }
  $('confirmGifts').addEventListener('change',render)
  if(standalone)preview()
  return {render,receive(e){
    if(e.type==='thanksStatus'){status=e;render()}
    if(e.type==='thanksPreview')text('thanksLine',e.text)
  }}
}
