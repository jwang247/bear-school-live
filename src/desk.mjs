import {GIFTS,GIFT_SECONDS,HEART,CHARACTERS,keyOf,shortTime,short,parseCommand,cleanName,giftInfo,tidy,validGiftName} from './rules.mjs'
import {SEATS,GROUPS,groupOf} from './engine.mjs'
import {avatarColumn,locateAvatar,encodeAvatar} from './avatar.mjs'
import {classroomIcon} from './paint.mjs'
import {rectangle,validCrop} from './crop.mjs'
import {WatchList,readPanel,templateFrom,findIcon} from './reader.mjs'
import {question} from './host.mjs'
import {hostPanel,bindHost} from './host-panel.mjs'
import {thanksPanel,bindThanks} from './public-thanks.mjs'
import {titleStyles,DEFAULT_TITLE_STYLE} from './title-styles.mjs'
function markup(standalone,windows){
  return `<div class="deskMain">
    <header class="topbar">
      <div class="badge" aria-hidden="true">
        <svg viewBox="0 0 48 48" width="42" height="42">
          <path fill="#ffcf76" d="M24 2l2.5 5 5 .6-4 3.8 1 5-4.5-2.3-4.6 2.3 1-5-4-3.8 5-.6z"/>
          <path fill="#fdf3d3" d="M22 34h4v9h-4zM24 10L13 23l4.5.3-8.7 8.2H15l-8 8h34l-8-8h6.2l-8.9-8.2H35z"/>
          <path fill="#168761" d="M24 11L16 21l5 1-8 7.5h6L11 37h26l-7.6-7.5h5.5L27 22l5-1z"/>
          <g fill="#ffd98a"><circle cx="24" cy="18" r="1.8"/><circle cx="29" cy="28" r="2.3"/><circle cx="17" cy="34" r="2.1"/></g>
          <g fill="#dc3039"><circle cx="21" cy="25" r="2"/><circle cx="26" cy="34" r="2.3"/></g>
        </svg>
      </div>
      <div class="brand" aria-label="熊熊小学圣诞联欢会 主播控制台"><b>熊熊小学<span>圣诞联欢会</span></b><small>主播控制台</small></div>
      <div class="grow"></div><button hidden id="thanksQuickStop">停致谢</button><span id="mode" class="mode">本地演练</span>
      <button data-a="stage" class="plain" id="openStage">显示舞台</button>
    </header>
    <div class="status"><div><i id="activity"></i><strong id="phase">载入中</strong><b class="clock" id="timer">04:00</b></div>
      <div class="metrics"><span>在座 <b id="players">0/${SEATS}</b><span id="guestCount"></span></span><span>等候 <b id="queued">0</b></span><span>礼物 <b id="giftTotal">0</b></span><span id="fps"></span></div>
    </div>
    <nav>
      <button data-tab="play" class="active">控场</button>
      <button data-a="gifts" data-tab="giftPage" id="giftLink" aria-controls="giftCard">礼物</button>
      <button data-tab="vision">互动识别 <i id="readerDot"></i></button>
      <button data-tab="seats">座位</button>
      <button data-tab="log" id="logTab">记录</button>
      <button data-tab="prefs">设置</button>
    </nav>
    <div class="scroll">
    <section id="play" class="panel">
      <div class="card highlight">
        <div class="sub"><strong id="intro">等待开班</strong><small id="demoHint">4 只虚拟小熊入座后倒计时 20 秒</small></div>
        <div class="row">
          <button data-a="mode" id="modeToggle" class="primary grow">进入演练</button><button data-a="pause" id="pause">暂停</button><button data-a="next" id="next">下课</button>
        </div>
        <div class="row" id="secondLine"><button data-a="reel" id="reel" class="grow">一分钟演练</button><button data-a="tour" id="tour" class="grow">礼物演练</button><button data-a="second" class="grow" id="second" hidden>独立舞台窗口</button></div>
        <div class="row compact"><button data-a="quiz">出题</button><button data-a="check">巡查</button><button data-a="celebrate">全班鼓掌</button><select id="speed" title="课堂速度" aria-label="课堂速度"><option value="0.5">0.5 倍</option><option value="1" selected>正常速度</option><option value="2">2 倍</option><option value="4">4 倍</option><option value="8">8 倍</option></select></div>
      </div>
      ${hostPanel(standalone)}
      <div class="card">
        <div class="sub"><strong>手动互动</strong><small>任意礼物入座 · 点座位可选人</small></div>
        <div class="row"><input id="nickname" placeholder="观众昵称" aria-label="观众昵称" maxlength="28" value="小同学" autocomplete="off"><input id="cmd" class="grow" placeholder="弹幕指令" aria-label="弹幕指令" value="圣诞快乐" autocomplete="off"><button data-a="chat" class="primary">触发</button></div>
        <div class="chips" id="commands"></div>
        <div class="row mini admission"><span class="grow" id="admissionMsg">收到任意礼物后，带昵称的小熊会自己走到座位。</span><button data-tab="giftPage" class="link">去礼物页</button></div>
        <div class="row response"><button data-a="answer" id="answer">等待出题</button><button data-a="sit" id="sit">暂无巡查</button></div>
      </div>
      <div class="card"><div class="sub"><strong>最近事件</strong><button class="link" data-tab="log">查看全部</button></div><div id="brief" class="events"></div></div>
    </section>
    <section class="panel" id="giftPage" hidden>
      <div class="card" id="giftCard">
        <div class="sub giftTools"><strong>礼物清单</strong><small id="giftHint">仅本机补录</small><span class="grow"></span>
          <button class="link" id="giftPause" data-a="pause" hidden>暂停</button>
          <button class="link" id="giftTour" data-a="tour" hidden>礼物演练</button>
          <label class="num" id="giftAmount">份数<input id="amount" type="number" min="1" max="9999" value="1" aria-label="礼物份数"></label>
        </div>
        <div class="row mini receiptName" id="giftTarget"><label for="giftName">观众昵称</label><input class="grow" id="giftName" maxlength="28" autocomplete="off" value="小同学"><button id="toSeats" data-tab="seats">选同学</button></div>
        <div id="giftStatus" role="status">任意礼物都能入座，指定礼物还有专属表演</div>
        <div class="gifts" id="gifts"></div>
        <small class="giftHelp" id="giftHelp">点击卡片仅模拟或补录，不会购买礼物。</small>
      </div>
      <div class="card"><div class="sub"><strong>最近礼物</strong><small id="giftCount"></small><button class="link" data-tab="log">核对记录</button></div><div id="giftLog" class="events"></div></div>
    </section>
    <section class="panel" id="vision" hidden>
      <div class="card"><div class="sub"><strong>直播伴侣 · 本地识别</strong><span id="sourceState" class="pill">未选择</span></div>
        <p id="sourceIntro">在直播伴侣的「互动消息」右上角弹出小窗，再通过系统窗口选择器选中它。上半区读礼物，下半区读评论。只选有权处理的窗口。</p>
        <label class="row mini">窗口布局<select class="grow" id="layout"><option value="auto">自动判断 · 按长宽比</option><option value="pop">互动小窗 · 完整列表</option><option value="wide">伴侣主窗 · 右下消息区</option><option value="manual">手动框选 · 自定列表范围</option></select></label>
        <small id="layoutHelp" hidden>选窗后会显示一张本机静帧，框住礼物和评论两区，确认后才会识别文字。</small>
        <div class="row"><button data-a="pick" id="pick" class="primary grow">选择互动消息窗口</button><button data-a="fixture">样本自测</button><button data-a="stop" id="stop" disabled>停止</button></div>
        <div class="row"><button data-a="arm" id="arm" disabled class="primary grow">开启触发</button><button data-a="mock" id="mock" hidden>联调窗口</button><span id="receipt" class="pill">仅预览</span></div>
        ${windows?'<div class="row"><button data-a="winAudio" id="winAudio" disabled class="grow">开启声音</button><small id="winAudioState">音效、轻音乐和三人主持</small></div>':''}
        <label class="pref"><span>礼物先核对<small>礼物进入「记录」，确认后再记入。弹幕照常触发。</small></span><input type="checkbox" id="confirmGifts"></label>
        <label class="pref"><span>随礼物显示头像<small>只取同一行昵称左侧的小图。没有清晰头像时显示小熊徽章，关闭会清除已取头像。</small></span><input type="checkbox" id="withAvatars" checked></label>
        <div class="callout" id="conditions">仅在获得平台及相关授权的场景使用。画面在本机处理，不上传。直播前先核对识别结果。</div>
      </div>
      ${windows?'':thanksPanel(standalone)}
      <div class="card" id="cropPanel" hidden>
        <div class="sub"><strong>框出完整的互动列表</strong><small id="cropSize">拖动鼠标画框</small></div>
        <p>从礼物区的左上角拖到评论区的右下角。可以重复框选，只保留最后一个框。</p>
        <canvas id="cropCanvas" width="1" height="1" aria-label="在所选窗口静帧上拖动以框选列表"></canvas>
        <div class="row"><button data-a="crop" id="useCrop" class="primary grow" disabled>使用框选区域</button><button data-a="stop">取消并停止</button></div>
      </div>
      <div class="card" id="monitor">
        <div class="sub"><strong>识别预览</strong><small id="sampleRate">等待输入</small></div>
        <div class="twocol">
          <div class="previewWrap"><canvas id="ocrCanvas" width="336" height="576" aria-label="识别分区预览"></canvas><span id="empty">选择窗口后<br>显示分区</span></div>
          <div class="column"><div class="tiny"><b class="orange">礼物区</b> <b class="green">评论区</b></div>
          <div class="region"><label>顶部<input type="range" id="rt" min="0" max="95" value="6" step=".5"></label><label>分隔<input type="range" id="rs" min="2" max="98" value="33" step=".5"></label><label>底部<input type="range" id="rb" min="5" max="100" value="91" step=".5"></label></div>
          <div class="row mini"><button data-a="autoZone">还原分区</button><button data-a="freeze" id="freeze">定格</button></div>
          <div class="row mini"><select id="templateGift" aria-label="选择要标定的礼物"></select><button data-a="learn" id="learn">框选图标</button></div>
          <small id="templates">仅显示图片时，可定格后框选图标。</small>
          <button data-a="clearIcons" class="link">清除图标样本</button></div>
        </div>
        <div id="avatarTools">
          <div class="row mini"><button data-a="calibrate" id="calibrate">框选头像</button><button class="link" data-a="clearAvatarColumn" id="clearAvatarColumn" hidden>恢复自动</button><span id="avatarState" class="tiny grow">自动找圆形头像</span></div>
          <small>自动找不到时，框住橙色区一行昵称左边的头像。只记当前窗口的列位置。请确认绿色圆圈没有框住文字。</small>
        </div>
        <div class="separator"></div>
        <p class="tiny" id="armHint">开启后先记住现有列表，只处理新消息。调整分区会暂停触发。人工核对项见「记录」。</p>
        <div class="events" id="readings"></div>
      </div>
    </section>
    <section class="panel" id="seats" hidden>
      <div class="card seating" style="--seat-groups:${GROUPS}">
        <div class="sub">
          <strong>班级座位</strong><span id="vacancies" class="pill"></span>
          <div class="seatSearch"><input type="search" id="seatQuery" placeholder="昵称或座号" aria-label="按昵称或座号查找同学" maxlength="28" autocomplete="off"><button id="seekSeat">查找</button></div>
        </div>
        <div id="seatGroups"></div>
        <div id="seatmap" role="group" aria-label="全班 ${SEATS} 席，从后排到前排，每两人同桌"></div>
        <div class="legend"><span>上方是后排 · 每排 ${GROUPS*2} 人</span><span><i class="flowers">✿</i> 红花</span><span><i class="mischief">●</i> 淘气</span></div>
      </div>
      <div class="card" id="person" aria-label="选中同学"></div>
      <div class="card"><div class="sub"><strong>等候入场</strong><small id="pair"></small></div><p id="waiting"></p><small>已收到礼物的观众在这里等候。满座时按先后补位，收尾阶段自动等下一班。</small></div>
    </section>
    <section class="panel" id="log" hidden>
      <div class="card"><div class="sub"><strong>待核对</strong><button class="link" data-a="clearReview">移除已处理</button></div><p class="tiny">对照伴侣列表确认昵称、礼物和份数。连击只列新增份数，每条只能处理一次。这里只改变游戏内效果。</p><div id="reviews"></div></div>
      <div class="card"><div class="sub"><strong>识别触发</strong><small id="ocrCounts">本次运行</small></div><div id="readerLog" class="events"></div></div>
      <div class="card"><div class="sub"><strong>课堂记录</strong><small>本局最近 32 条</small></div><div id="fullLog" class="events"></div></div>
    </section>
    <section class="panel" id="prefs" hidden>
      <div class="card"><div class="sub"><strong>舞台与声音</strong><small>9 ∶ 16 竖屏</small></div>
        <div class="stageDisplay">
          <label for="quality">舞台画质<select id="quality" aria-label="舞台画质"><option value="1.2">1080 × 1920</option><option value="0.8">720 × 1280</option></select></label>
          <div class="titlePicker">
            <label for="titleStyle">标题样式</label>
            <div class="titleSteps">
              <button id="prevTitleStyle" type="button" title="上一个标题样式" aria-label="上一个标题样式"></button>
              <select id="titleStyle"></select>
              <button id="nextTitleStyle" type="button" title="下一个标题样式" aria-label="下一个标题样式"></button>
            </div>
          </div>
        </div>
        <label class="pref"><span>老师面向学生<small>平时面向教室，讲话和颁奖时转向观众</small></span><input type="checkbox" data-key="teach"></label>
        <label class="pref"><span>全员圣诞帽<small>老师和学生一起戴上圣诞帽</small></span><input type="checkbox" data-key="caps"></label>
        <label class="pref"><span>直播角标<small>正式课堂显示直播提示，录制素材时可关闭</small></span><input type="checkbox" data-key="liveNotice"></label>
        <label class="pref"><span>为真人镜头留位<small>镜头放在右下角，黑板下沿始终展示礼物</small></span><input type="checkbox" data-key="liveSlot"></label>
        <label class="pref"><span>隐藏小熊名牌<small>隐藏头像和座位昵称，颁奖及事件仍可能显示昵称</small></span><input type="checkbox" data-key="anonymous"></label>
        <label class="pref"><span>圣诞音效<small>铃铛、掌声和合影快门</small></span><input data-key="fx" type="checkbox"></label>
        <label class="pref"><span>圣诞轻音乐<small>钢琴和雪橇铃，循环播放</small></span><input data-key="music" type="checkbox"></label>
        <label class="pref"><span>老师对话字幕<small>显示一二和布布的课堂台词，方便主播接话</small></span><input data-key="captions" type="checkbox"></label>
        <div class="row"><button data-a="save" class="grow">保存舞台截图</button><button data-a="last" class="grow" id="last" disabled>保存最近合影</button></div>
      </div>
      <div class="card"><div class="sub"><strong>开播准备</strong></div>
        <ol><li>每班 4 只虚拟小熊入座即开始倒计时。若在演练，先点「结束演练 · 开新班」。</li><li>在直播伴侣用窗口采集选「熊熊小学圣诞联欢会 · 舞台」，不要选控制台。可叠加本人摄像头。</li><li>在「互动识别」选择互动消息窗口，核对上下两区，再按「开启触发」。</li><li>人工控场可直接输入观众昵称和指令。不会替你开播或购买礼物。Mac 版可在「互动识别」中单独开启公屏自动致谢。</li></ol>
        <p class="tiny" id="buildInfo"></p><div class="row"><button data-a="locate">窗口归位</button><button data-a="clean" class="danger">清空本场</button></div>
      </div>
    </section>
    </div>
    <div id="toast" role="status" hidden></div>
    <div id="confirm" class="cover" hidden><div class="modal"><h3 id="confirmTitle"></h3><p id="why"></p><div class="row"><button data-a="cancel">取消</button><button data-a="confirm" class="primary grow" id="ok">确定</button></div></div></div>
  </div>`
}

const $=id=>document.getElementById(id)
const frag=(tag,cl,text)=>{const e=document.createElement(tag);if(cl)e.className=cl;if(text!=null)e.textContent=text;return e}
const btn=(text,f,cl='')=>{let b=frag('button',cl,text);b.onclick=f;return b}
const options=(el)=>{for(let [g] of GIFTS)el.add(new Option(g,g))}
const countVal=el=>Math.max(1,Math.min(9999,Math.floor(Number(el.value)||1)))
const format=e=>e.name+' · '+(e.type==='chat'?e.text:e.type==='follow'?'关注':e.type==='like'?'点赞':e.gift+' ×'+e.count)
export function createDesk(where,send,native,standalone,reader=null){
  const windows=!standalone&&window.SchoolWindows===true
  where.innerHTML=markup(standalone,windows)
  let arming=false,winRows=[]
  let snap,tab='play',who='',to=null,promise=null,review=[],analytics=[],scanCount=0,armed=false,source='',frozen=false,
    thumb=null,templateMode=false,bx=null,templates={},seen=0,latest=null,hold=0,sampleMode='',column=null,regions={},sourceKind='pop',previewKey=0,picking=false
  let faces=[],lastRows=[],imageFrame=false,manualBeforeDemo='',manualReceipt=''
  const tracker=new WatchList()
  const photo=$('ocrCanvas'),pen=photo.getContext('2d'),off=document.createElement('canvas'),copy=off.getContext('2d',{willReadFrequently:true})
  const text=(id,v)=>{if($(id).textContent!==String(v))$(id).textContent=String(v)}
  const val=(id,v)=>{if($(id)!==document.activeElement&&$(id).value!==String(v))$(id).value=String(v)}
  const say=(msg,ms=3200)=>{clearTimeout(to);text('toast',msg);$('toast').hidden=false;to=setTimeout(()=>$('toast').hidden=true,ms)}
  function ask(title,why,action,ok){
    text('confirmTitle',title);text('why',why);text('ok',action);promise=ok;$('confirm').hidden=false
  }
  function events(id,rows){
    const a=$(id),key=JSON.stringify(rows);if(a.dataset.last===key)return
    a.dataset.last=key;a.replaceChildren()
    if(!rows.length){a.append(frag('small','muted','暂无记录'));return}
    for(let row of rows){
      let el=frag('div','event '+row.kind)
      el.append(frag('span','etime',row.clock||shortTime(row.t||0)),frag('span','',row.text));a.append(el)
    }
  }
  function select(tabId){
    tab=tabId;$('giftLink').classList.remove('active');where.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab))
    where.querySelectorAll('.panel').forEach(s=>s.hidden=s.id!==tab)
    where.querySelector('.scroll').scrollTop=0
    if(snap)render(snap)
  }
  function giftPanel(){select('giftPage')}
  function event(e,quiet=false){send({type:'event',data:e,quiet})}
  function target(){let a=cleanName($('nickname').value);if(!a)say('请先填观众昵称');return a}
  function chat(t,name=target()){
    if(!name)return
    if(snap?.host?.enabled&&question(t)){
      if(snap.host.manual||snap.host.speaking||snap.paused){say('主持暂停中，请先恢复主持和课堂');return}
      event({name,type:'chat',text:t});return
    }
    if(!parseCommand(t)){say('请用「圣诞快乐」「鼓掌」，有小熊后还可发「换座」');return}
    if(!snap.people.some(p=>!p[9]&&keyOf(p[0])===keyOf(name))&&!['clap','holiday','like'].includes(parseCommand(t).type)){
      say('这个昵称还没有小熊。收到任意礼物后即可入座。');return
    }
    event({name,type:'chat',text:t})
  }
  function switchMode(demo,sample=false){
    if(demo)disarm()
    who='';send({type:'reset',demo,sample});tracker.reset()
    review=[];analytics=[];scanCount=0;seen=0;refreshReview()
  }
  for(let t of ['圣诞快乐','鼓掌','点赞','我在哪','薯片','午睡','火锅','坐好','换颜色','换装','换座','同意','拒绝']){
    const chip=btn(t,()=>chat(t),t==='圣诞快乐'?'chip holiday':'chip')
    if(t==='圣诞快乐'){
      chip.id='holiday'
      chip.title='彩灯与飘雪，全班每 8 秒可以触发一次。不占座。'
    }
    $('commands').append(chip)
  }
  function giftStatus(s){
    if(!s)return
    if(s.tour!=null){
      const [name,kind,effect]=GIFTS[s.tour]
      const duration=GIFT_SECONDS[kind]
      text('giftStatus',(s.paused?'已暂停 ':'演练 ')+(s.tour+1)+'/'+GIFTS.length+' · '+name+' · '+effect+(duration?' · '+duration+' 秒':''))
      return
    }
    const key=keyOf($('giftName').value)
    const seat=s.people.find(p=>!p[9]&&keyOf(p[0])===key)
    const mate=seat&&s.people.find(p=>p[1]===(seat[1]^1))
    const active=s.phase==='board'||s.phase==='lesson'&&s.seconds>1e-6
    const status=!active?'本班正在收尾，暂停接收新表演':
      seat?(seat[1]+1)+' 号 · '+short(seat[0],8)+'　'+(mate?'同桌 · '+short(mate[0],8):'同桌空位'):
      s.queue.some(name=>keyOf(name)===key)?'正在等候入座，其他礼物只记数量':
      '任意礼物都能入座，指定礼物还有专属表演'
    const playing=s.playingGift?(s.paused?'已暂停':'正在播放')+' · '+s.playingGift:''
    text('giftStatus',(playing||status)+(s.pendingGifts?' · 排队 '+s.pendingGifts+' 场':''))
  }
  $('giftName').oninput=()=>{$('nickname').value=$('giftName').value;giftStatus(snap)}
  $('nickname').oninput=()=>$('giftName').value=$('nickname').value
  for(const [gift,action,desc,icon] of GIFTS){
    const b=btn('',()=>{
      if(snap.tour!=null){send({type:'jump',key:action});return}
      const name=target()
      if(!name)return
      const count=countVal($('amount'))
      manualReceipt=name+' · '+gift+' ×'+count+' · '
      event({type:'gift',gift,name,count})
    },'gift '+icon)
    b.dataset.gift=action
    b.title=gift+' · '+desc+(GIFT_SECONDS[action]?' · '+GIFT_SECONDS[action]+' 秒':'')
    const stamp=frag('canvas','stamp')
    stamp.setAttribute('aria-hidden','true');classroomIcon(stamp,icon)
    b.append(stamp,frag('b','',gift),frag('small','',desc),frag('span','received'))
    $('gifts').append(b)
  }
  options($('templateGift'))
  if(standalone){
    text('openStage','纯净舞台');$('second').hidden=false
    if(reader?.embedded){
      $('mock').hidden=false
      text('sourceIntro','先在直播伴侣弹出「互动消息」，再在浏览器里选「窗口」和这个小窗。只选有权处理的内容，上区礼物、下区评论。')
      if(!reader.available){text('pick','需桌面浏览器支持选窗');$('pick').disabled=true}
    }else{
      text('pick','请使用 Mac 版或完整网页');$('pick').disabled=true
      text('sourceIntro','此预览可回放演练消息。真实窗口识别请使用 Mac 版或内置中文模型的离线网页。')
    }
    where.querySelector('[data-a="locate"]').hidden=true
  }
  text('buildInfo','熊熊小学圣诞联欢会 1.9.2  ·  '+(windows?'Windows 本地版':standalone?(reader?.embedded?'离线网页  ·  本地中文识别':'离线浏览器预览'):'Mac 本地版  ·  图像不上传')+'  ·  运行记录仅保留在内存中。')
  $('cmd').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)chat(e.target.value)}
  $('speed').onchange=()=>send({type:'speed',value:+$('speed').value})
  $('quality').onchange=()=>send({type:'quality',value:+$('quality').value})
  const titleStyle=$('titleStyle')
  titleStyles.forEach((name,i)=>titleStyle.add(new Option(String(i).padStart(2,'0')+' · '+name,String(i))))
  titleStyle.value=String(DEFAULT_TITLE_STYLE)
  function chooseTitle(index){
    const value=(index+titleStyles.length)%titleStyles.length
    titleStyle.value=String(value)
    send({type:'titleStyle',value})
  }
  titleStyle.onchange=()=>chooseTitle(titleStyle.selectedIndex)
  $('prevTitleStyle').onclick=()=>chooseTitle(titleStyle.selectedIndex-1)
  $('nextTitleStyle').onclick=()=>chooseTitle(titleStyle.selectedIndex+1)
  where.querySelectorAll('input[data-key]').forEach(el=>el.onchange=()=>{
    let k=el.dataset.key
    send({type:['fx','music'].includes(k)?'sound':'appearance',key:k,value:el.checked})
  })
  const thanks=windows?{render(){},receive(){}}:bindThanks({$,text,native,standalone,get:()=>({
    snap,armed,manual:$('confirmGifts').checked,
    source:!!source&&!sampleMode&&source!=='样本结束'&&!picking&&!frozen
  })})
  const renderHost=bindHost({$,text,send,ask,standalone,state:()=>snap?.host})
  if(windows){
    $('layout').closest('label').hidden=true
    $('withAvatars').closest('label').hidden=true
    where.querySelector('[data-a="fixture"]').hidden=true
    $('monitor').querySelector('.twocol').hidden=true
    $('avatarTools').hidden=$('hostMicLabel').hidden=$('hostCloudLabel').hidden=true
    text('pick','连接直播伴侣')
    text('sourceIntro','保持直播伴侣主窗口的「互动消息」展开，连接后先预览。')
    text('conditions','任意礼物均可入座。识别不清的礼物，请在「记录」页核对原名和份数。只读取互动消息，不发送公屏消息。')
    text('armHint','开启后只处理新消息。若连接中断，恢复后请重新开启触发。')
    select('vision')
  }
  function render(s){
    renderHost(s.host,s.paused)
    // Preselect a seated pair for manual rehearsal. Never copy a demo
    // nickname or quantity back into live controls.
    if(s.demo&&!snap?.demo){
      manualBeforeDemo=$('nickname').value
      setManualName((s.people.find(p=>p[1]===26)||s.people[0])?.[0]||'小同学')
      $('amount').value=1
    }else if(!s.demo&&snap?.demo){
      setManualName(manualBeforeDemo)
      $('amount').value=1
    }
    if(s.runNumber!==snap?.runNumber)manualReceipt=''
    if(manualReceipt&&s.giftTotal!==snap?.giftTotal){
      const receipt=s.giftLog[0]?.text
      if(receipt?.startsWith(manualReceipt)){
        if(receipt.slice(manualReceipt.length).startsWith('仅记录'))say(receipt,2400)
        manualReceipt=''
      }
    }
    if(s.runNumber!==snap?.runNumber||s.route!==snap?.route){
      who='';$('seatQuery').value=''
    }else if(who&&!s.people.some(p=>p[0]===who))who=''
    snap=s
    if(windows)refreshButtons()
    thanks.render()
    text('mode',s.demo?'演练':s.sample?'识别自测':armed?'窗口联动':'手动控场')
    $('mode').className='mode'+(s.demo||s.sample?' amber':'')
    text('phase',s.title+' · '+s.label);text('timer',s.standby?'待机':shortTime(s.seconds))
    $('activity').className=s.paused?'off':'on'
    text('players',s.people.length+'/'+SEATS);text('queued',s.queue.length);text('giftTotal',s.giftTotal)
    text('guestCount',s.guests?'（虚拟 '+s.guests+'）':'')
    text('fps',s.paused?'暂停':s.fps>0?s.fps+' FPS':'')
    if(tab==='play'||tab==='giftPage'){
      $('holiday').disabled=s.snowSeconds>0
      text('holiday',s.snowSeconds?'等 '+s.snowSeconds+' 秒':'圣诞快乐')
      $('tour').hidden=!s.demo
      text('tour',s.tour==null?'礼物演练':'下一项 '+(s.tour+1)+'/12')
      text('admissionMsg',s.demo?'演练中的同学和礼物都是模拟数据。':'收到任意礼物后，小熊会走到座位。弹幕可以互动。')
      const touring=s.tour!=null
      $('giftTarget').hidden=$('giftAmount').hidden=touring
      $('giftPause').hidden=!touring
      $('giftTour').hidden=!s.demo
      text('giftPause',s.paused?'继续':'暂停')
      text('giftTour',touring?s.tour===GIFTS.length-1?'从头演练':'下一项':'礼物演练')
      text('giftHint',touring?'点卡片切换演练':s.demo||s.sample?'本地模拟':'手动补录')
      text('giftHelp',touring?'点卡片可切换或重播。演练仅用虚拟同学。':
        '任意礼物均可入座。卡片用于模拟或补录，不会购买礼物。')
      giftStatus(s)
      for(let [i,b] of Array.from($('gifts').children).entries()){
        const current=touring?s.tour===i:s.playingGift===GIFTS[i][2]
        b.classList.toggle('on',current)
        if(current)b.setAttribute('aria-current','true')
        else b.removeAttribute('aria-current')
        const total=s.receipts[GIFTS[i][0]]||0
        let count=b.lastElementChild,txt=total?'×'+total:''
        if(count.textContent!==txt)count.textContent=txt
      }
      $('reel').hidden=!s.demo;$('secondLine').hidden=!standalone&&!s.demo;text('reel',s.showcase?'从头重播演练':'一分钟演练')
      text('intro',s.tour!=null?'礼物演练':s.showcase?'一分钟演练':s.demo?'正在演练':s.sample?'识别自测':s.paused?'课堂已暂停':armed?'正在接收消息':'手动控场')
      text('demoHint',s.sample?'选择窗口前会移除样本同学':s.demo?'虚拟同学仅用于彩排':s.guests&&s.phase==='board'&&!s.paused?'虚拟小熊已入座，倒计时结束自动上课':s.paused?'识别队列继续接收':s.check?s.check+' 需要坐好':s.answer?'本题答案 · '+s.answer:'识别状态见「互动识别」')
      text('modeToggle',s.demo||s.sample?'结束演练 · 开新班':'进入演练')
      text('pause',s.paused?'继续':'暂停')
      $('next').disabled=s.standby;text('next',({board:'上课',lesson:'下课',award:'合影',photo:'离场',exit:'开班'})[s.phase])
      val('speed',s.speed)
      text('answer',s.answer?'抢答 · '+s.answer:'等待出题')
      $('answer').disabled=!s.answer;text('sit',s.check?'让 '+short(s.check,5)+' 坐好':'暂无巡查');$('sit').disabled=!s.check
      events('brief',s.log.slice(0,4))
      events('giftLog',s.giftLog)
      text('giftCount','本场 '+s.giftTotal+' 份 · 小心心 '+(s.receipts[HEART]||0)+' 个')
    }else if(tab==='seats')renderSeats(s)
    else if(tab==='log'){events('fullLog',s.log);events('readerLog',analytics.slice(0,28));text('ocrCounts','有效 '+scanCount+' 条')}
    else if(tab==='prefs'){
      val('quality',s.quality)
      val('titleStyle',s.titleStyle??DEFAULT_TITLE_STYLE)
      where.querySelectorAll('[data-key]').forEach(e=>e.checked=!!s[e.dataset.key])
      $('last').disabled=!s.hasPic
    }
  }
  // Keep buttons at their physical desk positions as people move. This also
  // preserves keyboard focus when the stage pushes a fresh snapshot.
  const groupCounts=Array.from({length:GROUPS},(_,i)=>{
    const label=frag('div','groupLabel'),count=frag('b')
    label.append(frag('span','',i+1+' 组'),count);$('seatGroups').append(label)
    return count
  })
  const seatButtons=Array.from({length:SEATS},(_,i)=>{
    if(i%2===0)$('seatmap').append(frag('div','deskPair'))
    const b=btn('',()=>chooseStudent(snap.people.find(p=>p[1]===i)),'seat')
    b.dataset.seat=i+1;b.disabled=true
    const top=frag('span','seatTop')
    top.append(frag('span','seatnum',String(i+1).padStart(2,'0')),frag('span','points'))
    b.append(top,frag('b'));$('seatmap').lastElementChild.append(b)
    return b
  })
  function setManualName(name){$('giftName').value=$('nickname').value=name}
  function chooseStudent(p){
    if(!p)return
    who=p[0];if(!p[9])setManualName(who)
    $('seatQuery').value=''
    renderSeats(snap)
    $('person').scrollIntoView({block:'nearest'})
  }
  function matches(s){
    const raw=$('seatQuery').value.normalize('NFKC').trim()
    const query=keyOf(raw)
    if(!query)return []
    const literal=s.people.find(p=>keyOf(p[0])===query)
    if(literal)return [literal]
    const num=raw.match(/^#?(\d{1,2})号?$/)
    if(num)return s.people.filter(p=>p[1]+1===+num[1])
    return s.people.filter(p=>keyOf(p[0]).includes(query))
  }
  $('seatQuery').oninput=()=>{if(snap)renderSeats(snap)}
  $('seatQuery').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();$('seekSeat').click()}}
  $('seekSeat').onclick=()=>{
    if(!snap)return
    if(!$('seatQuery').value.trim()){$('seatQuery').focus();return}
    const found=matches(snap)
    if(found.length===1)chooseStudent(found[0])
    else say(found.length?'找到 '+found.length+' 位同学，请点选高亮座位':'没有找到同学，请核对昵称或座号')
  }
  let lastMap,lastDetail
  function renderSeats(s){
    const box=$('person')
    const key=JSON.stringify([s.runNumber,s.route,s.phase,who,s.people,$('seatQuery').value])
    if(key!==lastMap){
      lastMap=key
      const places=Array(SEATS).fill(null),counts=Array(GROUPS).fill(0)
      const found=matches(s)
      for(const p of s.people){places[p[1]]=p;counts[groupOf(p[1])]++}
      text('vacancies',s.people.length===SEATS?'满座':'空 '+(SEATS-s.people.length)+' 席')
      groupCounts.forEach((b,i)=>b.textContent=counts[i]+'/'+(SEATS/GROUPS))
      const chosen=s.people.find(p=>p[0]===who)
      seatButtons.forEach((b,i)=>{
        const p=places[i],selected=!!p&&p===chosen
        const matched=!!p&&found.includes(p)
        b.classList.toggle('selected',selected)
        b.classList.toggle('guest',!!p?.[9])
        b.classList.toggle('matched',matched)
        b.setAttribute('aria-pressed',String(selected))
        const label=i+1+' 号 · '+(p?.[9]?'虚拟小熊 · ':'')+(p?p[0]+' · '+p[6]+' · 红花 '+p[2]+' · 淘气 '+p[3]:'空位')
        if(label===b.title)return
        b.title=label;b.setAttribute('aria-label',label);b.disabled=!p
        b.lastElementChild.textContent=p?p[0]:'空位'
        const score=b.querySelector('.points');score.replaceChildren()
        if(p){
          for(const [mark,count,kind] of [['✿',p[2],'flowers'],['●',p[3],'mischief']]){
            if(count)score.append(frag('i',kind,mark),frag('span','',count))
          }
        }
      })
      const detail=JSON.stringify([chosen,s.runNumber,s.route,s.phase])
      if(lastDetail!==detail){
        lastDetail=detail;box.replaceChildren()
        if(chosen){
          const [name,index,stars,mischief,look,,state,hearts,picture,guest]=chosen
          const more=frag('div','sub personTitle')
          more.append(frag('b','pill',index+1+' 号'),frag('strong','grow',name))
          if(guest){
            more.append(frag('span','pill','虚拟小熊'))
            box.append(more,frag('small','personState',CHARACTERS[look]+' · '+state+' · 红花 '+stars+' · 淘气 '+mischief+' · 自动参与课堂'))
          }else{
            for(const [label,page] of [['去控场','play'],['去礼物页','giftPage']]){
              more.append(btn(label,()=>{setManualName(name);select(page)},'link'))
            }
            const desc=frag('small','personState',CHARACTERS[look]+' · '+state+' · 小心心 ×'+hearts+' · '+(picture?'有头像':'小熊徽章')+' · 红花 '+stars+' · 淘气 '+mischief)
            const row=frag('div','row studentActions')
            const act=m=>{
              if(snap.route!==s.route||snap.runNumber!==s.runNumber||who!==name||!snap.people.some(p=>p[0]===name)){
                say('这位同学已离开本班');return
              }
              // Bind to the selected student even if the host has since edited
              // either manual input. Seat controls do not read those values.
              if(m==='离座')send({type:'dismiss',name,route:s.route,runNumber:s.runNumber})
              else chat(m,name)
            }
            for(const m of ['换座','换颜色','换装','坐好','离座']){
              const button=btn(m,()=>{
                if(m==='离座')ask('让这位同学离座？',name+' 将离开本轮，收到任意新礼物后可再次入座。','确认离座',()=>act(m))
                else act(m)
              },m==='离座'?'danger':'')
              button.disabled=s.phase!=='board'&&s.phase!=='lesson'
              row.append(button)
            }
            box.append(more,desc,row)
          }
        }else box.append(frag('small','muted','点击座位，查看完整昵称并替这位同学互动。'))
      }
    }
    text('waiting',s.queue.length?'已收礼物 · '+s.queue.join('、'):'目前无人等候')
    text('pair',s.pair?'最佳搭档 '+s.pair.a+' × '+s.pair.b+'  '+s.pair.n+'次':'')
  }
  const editors=new WeakMap()
  function refreshReview(){
    // Keep an active correction (nickname, quantity, selection and caret)
    // intact while other receipts arrive.
    const list=$('reviews'),visible=new Set(review.map(rec=>editors.get(rec)))
    for(let old of [...list.children])if(!visible.has(old))old.remove()
    if(!review.length)list.append(frag('small','muted','没有需要人工核对的礼物'))
    let open=review.filter(v=>!v.done).length
    text('logTab',open?'记录 '+open:'记录')
    for(let [index,rec] of review.entries()){
      let row=editors.get(rec)
      if(row&&!!row.dataset.closed===!!rec.done)continue
      if(!row){
        row=frag('div','review');editors.set(rec,row)
        list.insertBefore(row,list.children[index]||null)
      }else row.replaceChildren()
      row.append(frag('span','',(rec.raw||format(rec))+(rec.total>rec.count?'   ·   本次新增 ×'+rec.count:'')))
      if(rec.done){row.dataset.closed='1';row.append(frag('small','',rec.done));continue}
      let controls=frag('div','row mini'),s=frag('select'),input=frag('input'),n=frag('input')
      input.value=rec.name;input.maxLength=28;input.setAttribute('aria-label','待补发昵称')
      n.type='number';n.value=rec.count;n.min=1;n.max=9999;n.style.width='59px'
      options(s);s.add(new Option('其他礼物…',''));s.selectedIndex=-1
      const other=frag('input')
      other.placeholder='填写直播伴侣显示的礼物原名'
      other.setAttribute('aria-label','其他礼物原名')
      other.hidden=true
      s.setAttribute('aria-label','核对礼物')
      s.onchange=()=>{other.hidden=s.selectedIndex<0||!!s.value}
      const known=giftInfo(rec.gift)
      if(!known){
        s.value='';other.hidden=false
        if(validGiftName(rec.gift))other.value=rec.gift
      }else if(rec.type==='gift')s.value=known[0]
      controls.append(input,s,n,btn('补发',()=>{
        const name=cleanName(input.value)
        const gift=s.value||(!other.hidden?tidy(other.value):'')
        if(!name||!validGiftName(gift)){say('先核对昵称和礼物原名');return}
        if(!Number.isInteger(+n.value)||+n.value<1||+n.value>9999){say('请核对礼物份数');return}
        if(rec.done)return
        rec.done='已补发 '+gift+' ×'+countVal(n)
        event({type:'gift',name,gift,count:countVal(n),avatar:rec.avatar||''});rec.avatar=''
        refreshReview()
      },'primary'),btn('忽略',()=>{rec.done='已忽略';rec.avatar='';refreshReview()}))
      if(rec.avatar){
        const img=frag('img','reviewAvatar');img.src=rec.avatar;img.alt='本条礼物头像'
        row.append(img)
      }
      row.append(other,controls)
    }
  }
  refreshReview()

  function disarm(){
    if(windows&&(armed||arming))send({type:'arm',value:false})
    if(!windows&&armed&&snap?.host?.enabled)send({type:'host',key:'clear'})
    armed=arming=false;tracker.reset();refreshButtons()
  }
  function winSoundOn(){return !!(snap?.fx||snap?.music||snap?.host?.enabled)}
  function refreshButtons(){
    if(windows){
      const demo=snap?.demo||snap?.sample
      const live=snap&&!demo&&!snap.paused&&snap.speed===1
      const sound=winSoundOn()
      text('winAudio',sound?'全部静音':'开启声音')
      text('winAudioState',sound?[snap.fx&&'音效',snap.music&&'轻音乐',snap.host?.enabled&&'三人主持'].filter(Boolean).join(' · ')+' 已开启':'音效、轻音乐和三人主持')
      $('winAudio').disabled=!snap
      $('winAudio').setAttribute('aria-pressed',String(sound))
      text('sourceState',picking?'连接中':source?'已连接':'未连接')
      text('receipt',armed?'已联动':arming?'开启中':'仅预览')
      text('arm',armed?'暂停触发':arming?'取消开启':demo?'请先结束演练':snap?.paused?'请先继续课堂':snap&&snap.speed!==1?'请先恢复正常速度':'开启触发')
      $('readerDot').className=armed?'on':source||picking?'warm':''
      $('arm').disabled=!source||(!live&&!armed&&!arming)
      $('stop').disabled=!source&&!picking
      $('pick').disabled=!snap||!!demo||picking||!!source
      $('confirmGifts').disabled=armed||arming
      return
    }
    thanks.render()
    text('arm',armed?'暂停触发':snap?.demo?'清空演练并开启触发':'开启触发')
    text('receipt',armed?'已联动':'仅预览')
    $('readerDot').className=armed?'on':source?'warm':''
    $('arm').disabled=(!source||frozen||!latest||!!sampleMode||source==='样本结束')
    $('stop').disabled=!source&&!sampleMode&&!picking
    $('confirmGifts').disabled=!!sampleMode||armed
    $('layout').disabled=picking||!!sampleMode||!!source&&source!=='样本结束'
    $('pick').disabled=picking||!!sampleMode||(standalone&&(!reader?.embedded||!reader?.available))
    text('freeze',frozen?'继续':'定格');$('freeze').disabled=!thumb||!!sampleMode
    $('learn').disabled=$('calibrate').disabled=!thumb||!!sampleMode
    $('avatarTools').hidden=!$('withAvatars').checked
    $('clearAvatarColumn').hidden=!column
    text('learn',templateMode==='gift'?'取消框选':'框选图标')
    text('calibrate',templateMode==='avatar'?'取消框选':'框选头像')
    text('avatarState',(column?'已标定头像列':'自动找圆形头像')+(faces.length?' · '+faces.length+' 个':''))
    text('sourceState',picking?'等待选择':sampleMode?'样本自测':source||'未选择')
    let nt=Object.keys(templates)
    text('templates',nt.length?'已标定 '+nt.join('、'):'仅显示图片时，可定格后框选图标。')
  }
  const cropCanvas=$('cropCanvas'),cropPen=cropCanvas.getContext('2d')
  let cropImage=null,origin=null,cropBox=null
  function clearCrop(){
    cropImage=null;origin=null;cropBox=null
    cropCanvas.width=cropCanvas.height=1
    $('cropPanel').hidden=true;$('monitor').hidden=false;$('useCrop').disabled=true
  }
  function openCrop(jpeg){
    const img=new Image(),key=++previewKey
    img.onload=()=>{
      if(key!==previewKey||!source||sourceKind!=='manual')return
      cropImage=img;cropCanvas.width=img.naturalWidth;cropCanvas.height=img.naturalHeight
      $('monitor').hidden=true;$('cropPanel').hidden=false;$('useCrop').disabled=true
      paintCrop()
      if(tab==='vision')$('cropPanel').scrollIntoView({block:'nearest'})
    }
    img.onerror=()=>{if(key===previewKey){clearSource();say('窗口静帧读取失败，请重新选窗')}}
    img.src='data:image/jpeg;base64,'+jpeg
  }
  function paintCrop(){
    if(!cropImage)return
    const w=cropCanvas.width,h=cropCanvas.height
    cropPen.drawImage(cropImage,0,0)
    const good=validCrop(cropBox)
    $('useCrop').disabled=!good
    if(!cropBox){text('cropSize','拖动鼠标画框');return}
    const l=cropBox.x*w,t=cropBox.y*h,b=cropBox.w*w,d=cropBox.h*h
    cropPen.fillStyle='#092527a6'
    cropPen.fillRect(0,0,w,t);cropPen.fillRect(0,t+d,w,h)
    cropPen.fillRect(0,t,l,d);cropPen.fillRect(l+b,t,w,d)
    cropPen.strokeStyle=good?'#5cf9cc':'#ffab72';cropPen.lineWidth=Math.max(2,w*.005)
    cropPen.strokeRect(l,t,b,d)
    text('cropSize',good?'宽 '+Math.round(cropBox.w*100)+'% · 高 '+Math.round(cropBox.h*100)+'%':'区域太小，请重试')
  }
  function cropPoint(e){
    let r=cropCanvas.getBoundingClientRect()
    return {x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height}
  }
  cropCanvas.onpointerdown=e=>{
    if(!cropImage)return
    origin=cropPoint(e);cropBox=null;cropCanvas.setPointerCapture(e.pointerId);paintCrop()
  }
  cropCanvas.onpointermove=e=>{if(origin){cropBox=rectangle(origin,cropPoint(e));paintCrop()}}
  cropCanvas.onpointerup=e=>{if(origin){cropBox=rectangle(origin,cropPoint(e));origin=null;paintCrop()}}
  cropCanvas.onpointercancel=()=>{origin=null;cropBox=null;paintCrop()}
  $('layout').onchange=()=>$('layoutHelp').hidden=$('layout').value!=='manual'
  function setRegion(defaults=false){
    if(defaults){
      const nums=sourceKind==='wide'?[10,47.5,86]:[5.8,32.9,91.4]
      ;['rt','rs','rb'].forEach((id,i)=>$(id).value=nums[i])
    }
    const divide=+$('rs').value
    $('rt').value=Math.min(+$('rt').value,divide-2)
    $('rb').value=Math.max(+$('rb').value,divide+2)
    regions={top:+$('rt').value/100,split:divide/100,bottom:+$('rb').value/100,left:.009,right:.993}
    if(armed){disarm();say('分区已调整，核对后请重新开启触发')}
    tracker.reset();paintPreview()
    if(latest)showRows(latest)
  }
  for(let id of ['rt','rs','rb'])$(id).oninput=()=>setRegion(false)
  function paintPreview(selection){
    const w=photo.width,h=photo.height
    pen.clearRect(0,0,w,h)
    if(!thumb)return
    pen.drawImage(thumb,0,0,w,h)
    pen.fillStyle='#04121abe';pen.fillRect(0,0,w,h*regions.top);pen.fillRect(0,regions.bottom*h,w,h)
    for(let [a,b,col] of [[regions.top,regions.split,'#ffaf5c'],[regions.split,regions.bottom,'#48e0b7']]){
      pen.lineWidth=w/120;pen.strokeStyle=col;pen.strokeRect(3,h*a,w-6,h*(b-a))
    }
    if(!selection&&$('withAvatars').checked){
      pen.lineWidth=Math.max(1,w/265)
      for(const {x,y,d} of faces){
        pen.beginPath();pen.arc(x+d/2,y+d/2,d/2+1,0,Math.PI*2)
        pen.strokeStyle='#58ffc5';pen.stroke()
      }
    }
    if(selection){pen.strokeStyle='#fff';pen.lineWidth=w/150;pen.strokeRect(selection.x,selection.y,selection.d,selection.d)}
  }
  function showRows(packet){
    let img=null
    faces=[]
    const out=readPanel(packet.words,regions,row=>{
      if(!imageFrame||!thumb||!Object.keys(templates).length)return null
      img=img||copy.getImageData(0,0,off.width,off.height)
      return findIcon(img,row,templates)
    },snap?.host?.enabled?question:null)
    lastRows=out
    // The preview and the crop come from one captured frame, never a later live image.
    if(thumb&&imageFrame&&$('withAvatars').checked){
      for(const r of out){
        if(r.source!=='gift')continue
        img=img||copy.getImageData(0,0,off.width,off.height)
        const box=locateAvatar(img,r,regions,column)
        if(box){r.avatarBox=box;faces.push(box)}
      }
    }
    paintPreview()
    events('readings',out.slice(-8).reverse().map(e=>({text:format(e),clock:e.type==='review'?'待定':e.source==='gift'?'礼物':'评论',kind:e.type==='review'?'warn':'info'})))
    return out
  }
  function accept(packet){
    if(frozen)return
    if(packet.jpeg){
      let img=new Image(),key=++previewKey
      img.onload=()=>{
        if(key!==previewKey||frozen||!source)return
        thumb=img;off.width=photo.width=img.naturalWidth;off.height=photo.height=img.naturalHeight
        copy.drawImage(img,0,0);$('empty').hidden=true;imageFrame=true
        recognize(packet)
      }
      img.onerror=()=>{if(key===previewKey&&source&&!frozen){thumb=null;imageFrame=false;paintPreview();recognize(packet)}}
      img.src='data:image/jpeg;base64,'+packet.jpeg
      return
    }
    imageFrame=!!(packet.sameFrame&&thumb)
    recognize(packet)
  }
  function recognize(packet){
    latest=packet
    text('sampleRate','第 '+(++seen)+' 帧 · '+packet.ms+' ms')
    let current=showRows(packet)
    let added=tracker.observe(current,packet.t,armed&&!sampleMode&&!standalone?packet.thanksFrame:null)
    if(!armed&&!sampleMode){refreshButtons();return}
    deliver(added)
  }
  function deliver(added){
    let data=[]
    for(let r of added){
      if(r.avatarBox&&imageFrame&&$('withAvatars').checked&&(r.type==='gift'||r.type==='review')){
        r.avatar=encodeAvatar(off,r.avatarBox)
      }
      if(r.type==='review'||r.type==='gift'&&!sampleMode&&$('confirmGifts').checked){
        if(review.length<300){review.unshift(r);refreshReview();say('收到待核对礼物，请看「记录」')}
        else{disarm();say('待核对记录已满，已暂停联动，请先处理记录');break}
      }else{
        data.push({type:r.type,source:r.source,thanksFrame:r.thanksFrame,liveQuestion:armed&&!sampleMode&&!!snap?.host?.cloud&&r.source==='chat'&&r.q>=.65,name:r.name,gift:r.gift,text:r.text,count:r.count,avatar:r.avatar})
        analytics.unshift({text:format(r),kind:'ok',clock:sampleMode?'样本':r.source==='gift'?'礼物':'评论'});analytics.length=Math.min(100,analytics.length)
        scanCount++
      }
    }
    if(data.length)send({type:'batch',events:data})
    refreshButtons()
  }
  function clearSource(sendStop=true){
    if(sendStop)native({type:'stop'})
    if(windows)winRows=[]
    picking=false;clearCrop()
    if(hold){clearInterval(hold);hold=0}
    previewKey++;sampleMode='';source='';frozen=false;templateMode=false;bx=null;thumb=null;latest=null;seen=0
    column=null;faces=[];lastRows=[];imageFrame=false
    copy.clearRect(0,0,off.width,off.height);off.width=off.height=1
    $('empty').hidden=false;photo.classList.remove('learn');paintPreview()
    text('sampleRate','等待输入');events('readings',[]);disarm()
  }
  function fallbackDemo(){
    let n=0
    const mk=(s,y)=>({s,x:.15,w:.72,h:.026,y,q:1})
    const sample=()=>{
      let words=[]
      if(n>=1)words.push(mk('小鹿：圣诞快乐',.42),mk('小满：点赞',.49))
      if(n>=3)words.push(mk('小鹿 送出 小心心 × '+(n<6?1:3),.13))
      if(n>=8)words.push(mk('小满 送出 小心心 × 1',.22))
      if(n>=10)words.push(mk('小满：鼓掌',.56))
      const cv=document.createElement('canvas');cv.width=504;cv.height=864
      const ctx=cv.getContext('2d');ctx.fillStyle='#292929';ctx.fillRect(0,0,504,864);ctx.fillStyle='#fffcf9';ctx.font='18px system-ui'
      for(let w of words){
        if(w.y<.3){
          ctx.fillStyle=w.y<.2?'#eb6c85':'#28bda4'
          ctx.beginPath();ctx.arc(40,w.y*864+11,16,0,Math.PI*2);ctx.fill()
          ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(40,w.y*864+11,8,0,Math.PI*2);ctx.fill()
        }
        ctx.fillStyle='#fffcf9';ctx.fillText(w.s,76,w.y*864+18)
      }
      accept({words,ms:0,t:n*.44,jpeg:cv.toDataURL('image/jpeg').split(',')[1]})
      if(n++>=12){clearInterval(hold);hold=setTimeout(()=>{hold=0;finishSample()},180)}
    }
    hold=setInterval(sample,445);sample()
  }
  function finishSample(){
    let report='样本结束 · '+scanCount+' 条新增事件'+(scanCount===6?'':'，预期 6 条，请核对记录')
    text('sampleRate',report);say(report+'，详见「记录」',5000)
    if(window.SchoolProbe)native({type:'result',count:scanCount})
    sampleMode='';source='样本结束';disarm();$('arm').disabled=true
  }
  function startSample(){
    clearSource();switchMode(false,true);sampleMode='fixture';sourceKind='pop';setRegion(true)
    source='样本';refreshButtons()
    if(standalone&&!reader?.embedded)fallbackDemo()
    else native({type:'fixture'})
  }
  function eventPoint(e){
    const r=photo.getBoundingClientRect()
    return {x:(e.clientX-r.left)/r.width*photo.width,y:(e.clientY-r.top)/r.height*photo.height}
  }
  function square(e){
    let m=eventPoint(e),d=Math.max(Math.abs(m.x-bx.x),Math.abs(m.y-bx.y))
    return {x:m.x>bx.x?bx.x:bx.x-d,y:m.y>bx.y?bx.y:bx.y-d,d}
  }
  photo.onpointerdown=e=>{if(templateMode){bx=eventPoint(e);photo.setPointerCapture(e.pointerId)}}
  photo.onpointermove=e=>{if(templateMode&&bx)paintPreview(square(e))}
  photo.onpointercancel=()=>{bx=null;paintPreview()}
  photo.onpointerup=e=>{
    if(!bx||!templateMode)return
    let {x,y,d}=square(e);bx=null
    if(d<8||d>photo.width*.29||y<regions.top*photo.height||y+d>regions.split*photo.height||x<0||x+d>photo.width){
      say('请在橙色礼物区内紧贴图标框选，不包含文字');paintPreview();return
    }
    if(templateMode==='avatar'){
      const area=avatarColumn({x,y,d},lastRows,photo.width,photo.height)
      if(!area){say('请框住已识别礼物行左侧的头像，不要包含昵称或相邻行');paintPreview();return}
      column=area;templateMode=false;photo.classList.remove('learn')
      if(latest)showRows(latest)
      refreshButtons();say('已标定头像列。核对绿圈后点「继续」，再开启触发');return
    }
    if(x<photo.width*.12||lastRows.some(v=>v.source==='gift'&&Math.abs(v.mid*photo.height-y-d/2)<d&&x+d<=v.left*photo.width+2)){
      say('这里是头像列。请框选昵称右侧的礼物图标');paintPreview();return
    }
    let tm=templateFrom(copy.getImageData(0,0,off.width,off.height),x,y,d)
    if(!tm){say('图案对比度太低，请重新框选');return}
    let name=$('templateGift').value;templates[name]=tm;templateMode=false;photo.classList.remove('learn')
    if(!standalone)native({type:'templates',value:templates})
    refreshButtons();say('已标定「'+name+'」，点继续后重新开启联动');paintPreview({x,y,d})
  }
  $('withAvatars').onchange=()=>{
    if(!$('withAvatars').checked){
      faces=[];column=null
      if(templateMode==='avatar'){templateMode=false;photo.classList.remove('learn');bx=null}
      for(const r of review)if(r.avatar){r.avatar='';editors.get(r)?.querySelector('img')?.remove()}
      send({type:'forgetAvatars'})
    }
    if(latest)showRows(latest)
    refreshButtons()
  }
  setRegion(true);refreshButtons()

  where.addEventListener('click',e=>{
    const b=e.target.closest('button')
    if(!b||b.disabled)return
    if(b.dataset.tab){select(b.dataset.tab);return}
    let a=b.dataset.a
    if(!a||!snap)return
    switch(a){
      case 'confirm':{let f=promise;promise=null;$('confirm').hidden=true;if(f)f();break}
      case 'cancel':$('confirm').hidden=true;promise=null;break
      case 'tour':if(snap.demo&&!armed){if(snap.tour!=null)send({type:'jump'});else{clearSource();who='';send({type:'tour'});giftPanel()}}break
      case 'reel':if(snap.demo&&!armed){clearSource();who='';send({type:'reel'})}break
      case 'mode':
        if(snap.demo||snap.sample){if(snap.sample)clearSource();switchMode(false);say('已开新班，4 只虚拟小熊已入座')}
        else if(snap.people.length>snap.guests||snap.queue.length||snap.giftTotal||review.length||armed||source||snap.hasPic)ask('进入演练？','将停止窗口识别并清空小熊、等候名单和本场记录。','清空并演练',()=>{clearSource();switchMode(true)})
        else switchMode(true)
        break
      case 'clean':ask('重新开班？','将停止识别并清空小熊、等候名单与本场记录。','重新开始',()=>{clearSource();switchMode(false)});break
      case 'pause':case 'quiz':case 'next':send({type:a});break
      case 'check':case 'celebrate':send({type:a,name:$('nickname').value});break
      case 'chat':chat($('cmd').value);break
      case 'answer':if(snap.answer)chat(snap.answer);break
      case 'sit':if(snap.check)event({type:'chat',name:snap.check,text:'坐好'});break
      case 'save':send({type:'photo',photo:false});break
      case 'last':send({type:'photo',photo:true});break
      case 'locate':native({type:'locate'});break
      case 'stage':native({type:'showStage'});break
      case 'second':native({type:'second'});break
      case 'mock':native({type:'mock'});break
      case 'fixture':
        if(!snap.demo&&(snap.people.length>snap.guests||snap.queue.length||snap.giftTotal||review.length||snap.hasPic||armed||source))ask('使用离线样本自测？','将结束当前窗口识别、清空本场，改用两位模拟同学进行测试。','开始自测',startSample)
        else startSample()
        break
      case 'winAudio':{
        if(!windows)break
        const value=!winSoundOn()
        send({type:'sound',key:'fx',value})
        send({type:'sound',key:'music',value})
        send({type:'host',key:'enabled',value})
        break
      }
      case 'pick':clearSource(!windows);if(snap.sample)switchMode(false);picking=true;refreshButtons();native({type:'pick',layout:$('layout').value});break
      case 'crop':if(sourceKind==='manual'&&validCrop(cropBox)){const box={...cropBox};clearCrop();native({type:'crop',box})}break
      case 'stop':clearSource();say('已停止读取，舞台继续运行');break
      case 'arm':
        if(windows){
          if(armed||arming){disarm();break}
          arming=true;refreshButtons()
          text('sourceIntro','正在跳过已有消息…')
          send({type:'arm',value:true})
          break
        }
        if(armed){disarm();say('已切换到仅预览');return}
        if(!latest||!source||sampleMode||source==='样本结束'){say('请先选择正在更新的互动窗口');return}
        if(snap.demo||snap.sample)switchMode(false)
        if(snap.speed!==1)send({type:'speed',value:1})
        armed=true;tracker.reset();tracker.observe(showRows(latest),latest.t)
        say('已开启联动，现有消息不会重放');refreshButtons();break
      case 'autoZone':setRegion(true);break
      case 'freeze':
        if(!thumb)return
        frozen=!frozen;disarm();templateMode=false;photo.classList.remove('learn');refreshButtons()
        break
      case 'clearAvatarColumn':
        column=null;disarm();if(latest)showRows(latest);refreshButtons();say('已恢复自动。核对后请重新开启触发');break
      case 'learn':case 'calibrate':{
        if(!thumb)return
        const mode=a==='learn'?'gift':'avatar'
        frozen=true;disarm();templateMode=templateMode===mode?false:mode;bx=null
        photo.classList.toggle('learn',!!templateMode)
        if(templateMode)say(a==='learn'?'在橙色区域内拖动，紧贴礼物图标画正方形':'在橙色区内框住一位送礼者的头像，不含昵称')
        refreshButtons();paintPreview();break
      }
      case 'clearIcons':
        templates={};if(!standalone)native({type:'templates',value:templates});disarm();say('图标样本已清除');break
      case 'clearReview':review=review.filter(r=>!r.done);refreshReview();break
    }
  })
  return function receive(e){
    if(windows&&e.type==='winStatus'){
      picking=!!e.retrying
      source=e.connected?'直播伴侣':''
      armed=!!source&&!!e.armed
      arming=false
      text('sourceIntro',e.message)
      refreshButtons()
    }else if(windows&&e.type==='winEvents'){
      if(!source)return
      const live=armed&&e.armed
      for(const r of e.events)winRows.unshift({text:format(r),clock:live?'联动':'预览',kind:r.type==='review'?'warn':'info'})
      winRows=winRows.slice(0,8)
      events('readings',winRows)
      if(live)deliver(e.events)
      text('sampleRate','已触发 '+scanCount+' 条')
    }
    else if(e.type==='probe'&&window.SchoolProbe)startSample()
    else if(e.type==='thanksStatus'||e.type==='thanksPreview')thanks.receive(e)
    else if(e.type==='state')render(e.state)
    else if(e.type==='toast')say(e.text,4500)
    else if(e.type==='photoReady')say('已生成班级合影，可在「设置」里保存')
    else if(e.type==='templates'){templates=Object.fromEntries(Object.entries(e.value||{}).filter(([k])=>GIFTS.some(g=>g[0]===k)));refreshButtons()}
    else if(e.type==='cropPreview'&&sourceKind==='manual')openCrop(e.jpeg)
    else if(e.type==='capture'){
      picking=false;source=e.label;sourceKind=e.kind;seen=0;frozen=false;setRegion(true);refreshButtons()
    }else if(e.type==='stopped'){clearSource(false);if(e.message)say(e.message,6500)}
    else if(e.type==='panel'&&(sampleMode||source&&source!=='样本结束'))accept(e)
    else if(e.type==='fixtureEnd')finishSample()
  }
}
