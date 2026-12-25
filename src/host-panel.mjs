import {cast} from './host.mjs'

export const hostPanel=(standalone)=>'<div class="card" id="hostCard">'+
  '<div class="row hostHeader"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="8.5" y="2" width="7" height="13" rx="3.5"/><path d="M5 10v1a7 7 0 0 0 14 0v-1M12 18v4M8 22h8"/></svg>'+
  '<strong>三人主持</strong><small class="grow" id="hostStatus"></small>'+
  '<button id="hostTake" hidden>真人接管</button><button id="hostEnable" class="primary" aria-pressed="false">开启</button></div>'+
  '<div id="hostBody" hidden>'+
  '<div id="hostCast">'+cast.map((name,i)=>'<div id="hostRole'+i+'"><span><b>'+name+'</b><small id="hostShare'+i+'"></small></span><small id="hostTone'+i+'"></small></div>').join('')+'</div>'+
  '<div class="hostSpeech"><span id="hostLine"></span><button id="hostPreview">'+(standalone?'字幕预演':'三人试听')+'</button></div>'+
  '<div class="row" id="hostVolumeRow"><label for="hostVolume">主持音量</label><input class="grow" type="range" min="0" max="100" id="hostVolume" value="80"><output id="hostValue" for="hostVolume">80%</output></div>'+
  '<div class="hostOptions"><label><input id="hostIdle" type="checkbox">空场闲聊</label>'+
  '<label id="hostMicLabel" title="在本机检测麦克风音量，讲话时暂停主持。建议戴耳机，避免外放引起误判。"><input id="hostMic" type="checkbox">开麦避让</label>'+
  '<label id="hostCloudLabel"><input id="hostCloud" type="checkbox">DeepSeek 问答</label></div>'+
  '<small id="hostHelp"></small><small id="hostError" hidden></small>'+
  '</div></div>'

export function bindHost({$,text,send,ask,standalone,state}){
  const cmd=(key,value)=>send({type:'host',key,value})
  $('hostEnable').onclick=()=>cmd('enabled',!state()?.enabled)
  $('hostTake').onclick=()=>cmd('manual',!state()?.manual)
  $('hostPreview').onclick=()=>cmd('preview')
  $('hostIdle').onchange=e=>cmd('idle',e.target.checked)
  $('hostMic').onchange=e=>cmd('mic',e.target.checked)
  $('hostVolume').oninput=e=>{text('hostValue',e.target.value+'%');cmd('volume',+e.target.value)}
  $('hostCloud').onchange=e=>{
    if(!e.target.checked){cmd('cloud',false);return}
    e.target.checked=false
    ask('开启 DeepSeek 问答？','本地答不上来时，才把从直播窗口识别并筛选过的单条问题发送给 DeepSeek。不会附带昵称、截图或聊天记录。请先确认可以处理这些消息。接口可能计费，每 12 秒最多提问一次。','确认开启',()=>cmd('cloud',true))
  }
  const windows=!!globalThis.SchoolWindows
  $('hostVolumeRow').hidden=standalone
  for(const key of ['hostMicLabel','hostCloudLabel'])$(key).hidden=standalone||windows
  return function render(h,paused){
    if(!h)return
    const on=h.enabled,allOff=standalone||cast.every(k=>h.mode[k]==='off')
    const status=!on?(standalone?'网页仅预演字幕':'本机配音 · 已关闭'):paused?'课堂暂停':h.manual?'真人主持':h.speaking?'开麦中':allOff?'字幕模式':
      !h.mode[cast[0]]?'连接中':h.line?'播报中':h.preparing?'配音中':'已开启'
    text('hostStatus',status)
    text('hostEnable',on?'关闭':'开启')
    $('hostEnable').setAttribute('aria-pressed',String(on))
    $('hostEnable').classList.toggle('primary',!on)
    $('hostTake').hidden=$('hostBody').hidden=!on
    if(!on)return
    text('hostTake',h.manual?'恢复主持':'真人接管')
    $('hostTake').classList.toggle('taking',h.manual)
    $('hostPreview').disabled=paused||h.manual||h.speaking
    $('hostMic').checked=h.mic;$('hostIdle').checked=h.idle
    $('hostCloud').checked=h.cloud;$('hostCloud').disabled=!h.cloudReady
    if($('hostVolume')!==document.activeElement){$('hostVolume').value=h.volume;text('hostValue',h.volume+'%')}
    const actual=h.shares.some(Boolean)
    for(const [i,k] of cast.entries()){
      const kind=h.mode[k]
      const tone=standalone?'字幕预演':!kind?'检查中':kind==='personal'?'个人声线':kind==='demo'?'通用示范音':kind==='off'?'仅字幕':i===1?'温柔班主任':'巡查主任'
      text('hostTone'+i,tone)
      text('hostShare'+i,(actual?h.shares[i]:[40,30,30][i])+'%')
      $('hostRole'+i).classList.toggle('talking',h.line?.role===k)
    }
    text('hostLine',h.line?h.line.role+'　'+h.line.text:h.manual?'已停播，恢复后从新事件开始。':h.speaking?'听到你在讲话，主持已让麦。':
      paused?'继续课堂后恢复主持。':h.preparing?h.preparing+'正在准备台词…':h.pending?'有 '+h.pending+' 条互动待回应':'可以在手动互动里试问「怎么玩」。')
    const hint=windows?'本地问答已开启。需要自己讲话时可点「真人接管」。':standalone?'网页仅显示字幕。桌面版可调用跑操团的本机语音。':
      (h.cloud?'已允许把筛选后的单条问题发给 DeepSeek。':h.cloudReady?'本地问答已开启，联网问答可选。':'本地问答已开启。配置 DeepSeek 密钥后可选联网问答。')+(h.mic?' 开麦避让仅检测音量，建议戴耳机。':'')
    text('hostHelp',(actual?'近十分钟时长占比，目标为 40 / 30 / 30。':'上方为目标时长占比。')+hint)
    $('hostError').hidden=!h.msg;text('hostError',h.msg||'')
  }
}
