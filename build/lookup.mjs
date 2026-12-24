import {writeFileSync,readFileSync} from 'node:fs'
import {ACTIONS,parseCommand,GIFTS,GIFT_ALIASES,GIFT_SECONDS,QUIZZES,OUTFITS} from '../src/rules.mjs'
import assert from 'node:assert/strict'

// Shared copy for the searchable guide and the clickable movie chapters.
export const giftNotes={
  heart:'小熊带着送礼人的昵称入场。头像不清晰时显示小熊徽章。已在座或等候时，连送只累计份数。',
  douyin:'小熊跳上课桌扭屁股，邻座转头看。老师赶来时，小熊赶紧坐回去。',
  beer:'小熊吹出一个大泡泡，自己也跟着飘起来。泡泡破了，小熊落回座位。',
  rose:'小熊把玫瑰递给同桌，同桌害羞地接过花。旁边没人时，花留在空桌上。',
  candy:'小熊朝讲台飞纸飞机，被老师抓到，记 1 次淘气。到前排罚站 8 秒，发「坐好」无法躲过。',
  flowers:'班主任走到身边表扬，邻座鼓掌。送礼的小熊获得 1 朵红花。',
  duck:'送礼的小熊化身嘉豪，换上 15 号球衣，从讲台前出发，沿课桌外围运球一整圈，回到讲台前跳投命中。表演结束后回到原座，换回原装。昵称不变，不计分。',
  love:'聚光灯照亮两只小熊。小熊递出情书，同桌拆信后害羞脸红，全班在原座起哄。没有同桌时，情书放在空桌上，大家不起哄。',
  swan:'小熊拿着鹅毛绕到老师身边挠痒痒，老师打了个喷嚏。小熊装无辜还是被抓，淘气 +1，到讲台前罚站 4 秒。',
  bouquet:'小熊捏起雪球，带动全班打雪仗。大家一起朝老师扔雪球，老师变成雪人。',
  glasses:'小熊穿黑西装、戴墨镜在讲台前亮相，四位迷你保镖沿过道护送它回到原座。回座后保留两件装扮。发「换装」可换下黑西装，墨镜保留至本轮离座或下课清场。',
  principal:'小熊戴校长帽、穿礼服，乘热气球降落在讲台前。老师敬礼，同学们在原座欢迎校长，检阅时立正。第 16 秒拍摄校长纪念照并存入游戏相册。回座后保留校长装扮，直到换装、再次触发校霸造型、离座或清场。'
}

function entries(){
  const rows=[],keywords=new Set()
  const section=(label,rule)=>rows.push({label,rule,lines:[]})
  function item(topic,words,detail,extra='',gift=''){
    rows.at(-1).lines.push({topic,words,detail,extra,gift})
  }
  function chat(word,desc,extra=''){
    const type=parseCommand(word).type
    const list=Object.keys(ACTIONS).filter(k=>ACTIONS[k]===type&&k!==word)
    const words=[word,...list]
    for(const w of words)keywords.add(w)
    item(word,words,desc,extra)
  }
  section('全场互动','课前准备和上课时，未入座的观众也能用这三个口令。弹幕、点赞和关注都不会生成小熊。')
  chat('圣诞快乐','点亮教室彩灯和树顶星星，雪景持续约 4.6 秒。不占座、不计分。','全班间隔 8 秒')
  chat('鼓掌','掌声进度加 1，集满 8 次全班一起鼓掌。','在座时每人间隔 4 秒')
  chat('点赞','显示爱心。已入座时每 3 次有效点赞再加 1 次掌声。也能识别带昵称的点赞通知。','在座时每人间隔 3 秒')

  section('礼物','小心心领熊。课前和课堂上，已领熊的同一昵称可触发 11 种表演。表演都在原教室进行，桌椅和其他同学的位置、大小保持不变。各场依次播放，排队或表演中连送同一种礼物合并为一场，只计一次分。')
  for(const [name,kind,effect] of GIFTS){
    const aliases=Object.keys(GIFT_ALIASES).filter(key=>GIFT_ALIASES[key]===name)
    const seconds=GIFT_SECONDS[kind]
    const note=giftNotes[kind]
    assert.ok(note,'missing gift notes for '+kind)
    item(name,aliases,note,'',effect+(seconds?' · '+seconds+' 秒':''))
  }

  section('座位和换装','每班 56 席，4 组各 14 人。每组 7 张双人桌。以下口令需要已入座，名字与送礼时一致。')
  chat('我在哪','显示座号并突出自己的小熊。系统的关注消息也能为已入座的人提示位置。')
  chat('换座','随机换到空位。满座时可发「换位 56号」申请交换。','间隔 1.8 秒')
  chat('一二','变成白色小熊。','间隔 1.2 秒')
  chat('布布','变成棕色小熊。','间隔 1.2 秒')
  chat('换','在一二和布布之间切换。','间隔 1.2 秒')
  chat('换装','轮换五套衣服，依次是'+OUTFITS.join('、')+'。回座后发「换装」可换下校长帽和礼服。校霸换下黑西装后仍保留墨镜。','间隔 1.2 秒')
  chat('离座','本人离开这一班，重新入座需要新的小心心。个人发「下课」也只影响自己。')

  section('同桌和换位','座号从后往前逐排编号，每排从左到右。01 和 02 是同桌，55 和 56 也是。可用昵称或座号，邀请 60 秒有效。')
  item('邀请同桌',['邀请同桌 小满','邀请同座 55号','同桌邀请 小满'],'至少有一人旁边有空位，另一人接受后坐到一起。')
  item('指定换位',['换位 56号','换座 小满','交换座位 5号'],'对方同意后互换座位。巡查或罚站时可能要等结束再换。','间隔 2 秒')
  chat('同意','接受当前邀请，符合条件时完成换位或成为同桌。')
  chat('拒绝','拒绝换位或同桌邀请。')

  section('课堂和巡查','小熊坐好后就能使用这些口令。被抓到才记 1 次淘气。普通巡查点名后有 7 秒时间回应，超时到讲台前站 8 秒。')
  chat('举手','自己的小熊举起手，显示「我来！」。','间隔 1.4 秒')
  chat('加油','自己的小熊欢呼并冒出爱心。')
  item('水果抢答',['香蕉','苹果','西瓜'],'看黑板上的谜面，直接发水果名。每堂通常有 4 题，首位答对的同学获 1 朵红花，并为全班增加 1 次掌声。','每题 25 秒')
  chat('薯片','偷偷吃薯片，可能被巡查。','通常 15 秒')
  chat('午睡','趴桌打盹。空闲的同桌也会一起睡，两人默契加 1。','通常 18 秒')
  chat('火锅','在课桌上吃火锅。空闲的同桌会一起吃，两人默契加 1。','通常 22 秒')
  chat('纸飞机','向老师扔纸飞机，上课时约 2 秒后就可能被直接抓住。弹幕触发的纸飞机可以提前发「坐好」。')
  chat('坐好','结束普通淘气动作。普通巡查中被点到的本人及时回复，可得 1 朵红花。礼物触发的罚站不能取消。棒棒糖罚站 8 秒，天鹅之梦罚站 4 秒。')
  chat('打小报告','同桌正在淘气时，尝试请布布老师巡查。','间隔 6 秒')

  section('主播操作','这些是主播控制台中的选项。查看或搜索本页不会给游戏发送任何指令。')
  item('查找座位',[],'在「座位」中输入同学昵称、完整座号或带井号的座位数字，再点「查找」。多个匹配项会高亮，点选后可核对完整昵称和头像状态，也可替对方做动作。')
  item('一班的时间',[],'虚拟小熊一入座就开始 20 秒准备倒计时，无需等观众送出小心心。上课 4 分钟。已排队的表演可延后下课，随后颁奖 9 秒、合影 4 秒、离场 4 秒。')
  item('虚拟小熊和满座等候',[],'每班开场，4 只虚拟小熊直接入座。每班都会换一批，随机分配昵称和自绘头像。它们会和大家一起上课、答题、与同桌互动，参与计分、评奖和合影，不会产生礼物记录。全班 56 席，虚拟小熊占 4 席，观众可坐 52 席。舞台和控制台的在座总数都包含虚拟同学，并单独标出虚拟同学的数量。观众席坐满后，新送出小心心的观众按顺序排到下一班。课堂剩余不足 6 秒及收尾阶段的新入场也等下一班。已在座的同学不会自动续班。')
  item('识别头像',[],'在「互动识别」打开「随小心心显示头像」。自动找不到时，点「框选头像」，框住礼物区中已识别的一行昵称左侧的头像。核对绿圈，点「继续」再「开启触发」。')
  item('礼物核对',[],'在「互动识别」开启「礼物先核对」。从「记录」对照原列表确认昵称、礼物和本次新增份数，选择「补发」或「忽略」。连击从 1 到 3 只新增 2 份。')
  item('手动补录',[],'确认原礼物没有触发后，在「礼物」填昵称与份数，再点对应卡片。补录只影响本机游戏，注意避免和待核对记录重复。')
  item('礼物演练',[],'从「控场」进入演练，点「礼物演练」。点任意礼物卡片可跳到对应片段，点当前卡片可重播。演练会清空真实班级和记录。')
  item('表演排队',[],'未领熊、课时已到，或新表演预计会让本班加时超过 30 秒时，只记数量。主动离座会取消自己的表演和排队。手动下课会结束本班的表演。')
  item('舞台互动与颁奖',[],'开场时画面中央不再显示小心心邀请卡。「礼物互动」常驻舞台底部，列出 12 种礼物的名称和效果。正在播放的礼物会高亮，礼物特写和真人镜头留位不遮挡礼物表。「弹幕互动」分 6 页轮播 23 种玩法，每 6 秒换一页。个人红花数和淘气次数可在「座位」查看。下课评选红花之星、淘气之星和默契同桌。点「设置 → 保存最近合影」可导出最近一张照片。')
  item('切换和清空',[],'点「结束演练 · 开新班」或「设置 → 清空本场」会重新开班。进入演练、清空本场、刷新或退出会丢失座位和等候记录。暂停课堂不会停止读取窗口。要暂停消息，请点「暂停触发」。')

  section('水果题库','点击谜面下方的「查看答案」展开所有可接受的答案。观众只需发送其中一个。')
  QUIZZES.forEach(([clue,...answers])=>item(clue,answers,''))
  assert.deepEqual([...keywords].sort(),Object.keys(ACTIONS).sort(),'check action coverage')
  assert.equal(GIFTS.length,12)
  for(const row of rows.find(r=>r.label==='同桌和换位').lines){
    for(const word of row.words)assert.ok(parseCommand(word),'invalid example '+word)
  }
  return rows
}
export function writeLookup(path){
  const data=entries()
  const template=readFileSync(new URL('./lookup.tpl',import.meta.url),'utf8')
  writeFileSync(path,template.replace('__ROWS__',JSON.stringify(data).replace(/</g,'\\u003c')))
  console.log('Lookup · '+data.reduce((n,group)=>n+group.lines.length,0)+' entries · '+path)
}
