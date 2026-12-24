import { GIFTS, GIFT_ALIASES, parseCommand, tidy } from './rules.mjs'

const host='主持人',soft='一二',strict='布布'
const wrap=(n,size)=>Number.isFinite(n)?((Math.trunc(n)%size)+size)%size:0

// Except for hearts, call this when a show starts, not when a receipt is logged.
// The scheduler supplies speech-safe names and the neighbour at show time.
export function giftLines(kind,name='',mate='',variant=0){
  const gift=GIFTS.find(row=>row[1]===kind)
  if(!gift)return []
  const alt=wrap(variant,2)
  const thanks=alt?'谢谢'+(name||'你')+'送的'+gift[0]:'谢谢'+(name||'你')+'的'+gift[0]
  const lines=(intro,...answers)=>[[host,thanks+'，'+intro],...answers]
  switch(kind){
    case 'heart':
      return lines(alt?'这是领昵称小熊的礼物。':'入座后发我在哪，就能找到小熊。')
    case 'douyin':
      return lines(alt?'小熊在课桌上蹦迪啦！':'课桌变舞台，开跳！')
    case 'beer':
      return lines(alt?'小熊跟着泡泡飞啦！':'泡泡把小熊托起来啦！')
    case 'rose':
      return lines(mate?'这朵花给同桌'+mate+'。':'花先放在旁边的空桌上。')
    case 'flowers':
      return lines(alt?'班主任奖你一朵小红花！':'老师表扬，红花加一！')
    case 'candy':
      return alt
        ?lines('纸飞机直奔讲台！',[strict,'谁给我寄的作业？到前排罚站八秒！'],[soft,'别着急，八秒到了就能回座。'])
        :lines('纸飞机起飞了！',[strict,'停！这里是讲台，飞机没收，机长罚站八秒！'],[soft,'机长，回座记得系好书包带。'])
    case 'duck':
      return lines('嘉豪运球绕教室一整圈！',
        [strict,alt?'拐弯慢点，别晃到老师！':'球可以过，作业得留下！'],
        [soft,'回到讲台前，跳投，进啦！'])
    case 'love':
      if(!mate)return lines('情书先放在旁边的空桌上。',
        [strict,'这封信，谁也不许偷看。'],[soft,'嗯，给小熊留个小秘密。'])
      return alt
        ?lines('这是给同桌'+mate+'的情书！',[soft,'信刚拆开，脸就红了。'],[strict,'安静！谁起的哄？哦，是全班。'])
        :lines('同桌'+mate+'，请收情书！',[strict,'拆信的脸红了，围观的倒挺忙。'],[soft,'嘘，给他们留点悄悄话。'])
    case 'swan':
      return lines('小熊拿鹅毛去挠老师啦！',
        [soft,alt?'小心，老师要打喷嚏啦！':'这根鹅毛，好像有点痒哦。'],
        [strict,'阿嚏！别装了，讲台前罚站四秒！'])
    case 'bouquet':
      return lines('圣诞雪球大战开始！',
        [strict,'不许往讲台扔！哎哟，真凉！'],
        [soft,alt?'布布老师，你的雪人造型真可爱。':'快看，老师变成雪人啦！'])
    case 'glasses':
      return lines('戴上墨镜，校霸登场！',
        [soft,'还有四位小保镖护送你回座。'],
        [strict,alt?'保镖请留步，作业得自己写。':'这排场，值日还得自己做！'])
    case 'principal':
      return alt
        ?lines('校长乘热气球到啦！',[strict,'原地立正，校长好！我也得敬个礼！'],[soft,'校长帽戴正啦，大家一起拍张纪念照。'])
        :lines('校长坐着热气球来检阅啦！',[strict,'全班立正，校长好！老师也得站直了。'],[soft,'校长看镜头，大家笑一笑，拍纪念照啦！'])
    default:return []
  }
}

// Each beat is a short exchange. The second speaker sets up the other teacher.
const chatter=[
  ['布布，圣诞袜挂哪儿了？',strict,'讲台边。专收没交的作业。','那我多挂一只，给大家装糖。'],
  ['猜水果能写一份果盘吗？',soft,'挑一种，把水果名发出来就好。','整盘端来，老师可要验收了。'],
  ['一二老师，雪怎么下到教室里了？',soft,'发圣诞快乐，就能请雪花来做客。','做客可以，进门记得擦鞋。'],
  ['布布老师，怎么一听就知道是薯片？',strict,'书翻一页响一次，薯片一口响三次。','难怪你备课时，书翻得那么快。'],
  ['圣诞老人能来听课吗？',strict,'当然。先把鹿停在走廊外面。','给鹿也留扇窗吧，它们也想猜水果。'],
  ['同桌之间，什么最考验默契？',soft,'两只小熊一起吃火锅。','我一转身，你俩同时把锅藏哪儿？'],
  ['教室里谁的耳朵最灵？',strict,'巡查的时候，连打哈欠我都听得到。','那我小声说，布布老师辛苦啦。'],
  ['布布，你的圣诞愿望是什么？',strict,'一人一本作业，字迹各不相同。','连愿望都要防着同桌互相借鉴呀。'],
  ['一二老师，鼓掌之前要做什么？',soft,'先把小爪子从袖子里伸出来呀。','还得把爪子里的薯片放下。'],
  ['黑板擦和粉笔，谁跑得更快？',soft,'粉笔吧，写几个字就到黑板那头了。','黑板擦更快，一下子全追上了。'],
  ['听说布布给纸飞机定了规矩？',strict,'没错，讲台上空禁止飞行。','那就把心愿写在纸上，折颗星星吧。'],
  ['小熊换了衣服，老师还认得吗？',soft,'当然呀，发我在哪还能看到座号。','换五套衣服，也只用交一份作业。'],
  ['八次掌声凑齐，会发生什么？',soft,'大家一起拍拍手，给同学加油！','拍手可以，别顺手把同桌拍醒了。'],
  ['咱们班的课桌怎么都是双人的？',strict,'一边上课，一边监督。','还可以一人分一半阳光呀。'],
  ['要是上课犯困了怎么办？',soft,'发坐好，让小熊先坐直。','很好，别把书本睡成了枕头。'],
  ['布布，合影喊茄子还是奶酪？',strict,'喊下课，保证个个笑得灿烂。','那我可要等拍完再说啦。']
]

export function idleLines(index,context={}){
  const i=wrap(index,chatter.length)
  let [lead,second,line,punch]=chatter[i]
  if(i===0&&context.phase==='board'){
    lead='上课前，先来猜猜布布的圣诞袜挂哪儿了？'
  }else if(i===13&&context.count===56){
    lead='全班坐满了，五十六个座，怎么都是双人桌？'
  }else if(i===15&&context.phase==='lesson'&&context.remaining>0&&context.remaining<=30){
    lead='快下课了，合影喊茄子还是奶酪？'
  }
  return [[host,lead],[second,line],[second===soft?strict:soft,punch]]
}

// Answers explain the rules. They never confirm that a particular receipt,
// invitation or seat exists. Different phrasings of one topic share a key.
const giftTips={
  heart:'观众用小心心领昵称小熊。打字发礼物名不能入座，满座要排队。',
  douyin:'抖音对应课桌蹦迪，小熊跳上桌，老师一来就坐好。',
  beer:'啤酒会让小熊吹出一个大泡泡，跟着飘起来再落回座位。',
  rose:'玫瑰送给开演时的同桌，旁边没人就放在空桌上。',
  candy:'棒棒糖让小熊飞纸飞机，被抓后罚站八秒，发坐好也躲不过。',
  flowers:'鲜花对应班主任表扬，小熊能得到一朵红花。',
  duck:'加油鸭让小熊化身嘉豪，绕教室运球一整圈，再跳投进球。',
  love:'爱你呦对应同桌情书。同桌拆信会脸红，旁边没人就把信留在空桌上。',
  swan:'天鹅之梦让小熊用鹅毛挠老师，被抓后淘气加一，罚站四秒。',
  bouquet:'送你花花会开一场圣诞雪球大战，老师都变成雪人啦。',
  glasses:'墨镜让小熊变校霸，四位保镖护送回座。墨镜戴到离座或下课清场。',
  principal:'热气球对应校长驾到，校长到讲台检阅全班，还会拍一张校长纪念照。'
}
const labels=GIFTS.flatMap(([title,kind,effect])=>{
  const aliases=Object.keys(GIFT_ALIASES).filter(key=>GIFT_ALIASES[key]===title)
  return [title,effect,...aliases].map(key=>[key.toLowerCase(),kind])
}).sort((a,b)=>b[0].length-a[0].length)
const themes=[
  [/校长|检阅/,'principal'],[/篮球|嘉豪|运球|跳投|投篮/,'duck'],[/校霸|黑西装|保镖/,'glasses'],
  [/情书|表白|写信/,'love'],[/雪球|雪仗|雪人/,'bouquet'],[/鹅毛|挠痒|偷袭老师/,'swan'],
  [/蹦迪|课桌上跳舞/,'douyin'],[/泡泡/,'beer'],[/偷偷送花|送花给同桌|给同桌送花/,'rose'],
  [/老师表扬|班主任表扬/,'flowers']
]
const reply=(key,text,role=host)=>({key,text,role})
const giftReply=kind=>reply('gift:'+kind,giftTips[kind])

// Earlier rules answer more specific questions before the general topic.
const receiptTopics=[
  [/没(?:有)?(?:领到|拿到|分到|找到|看到|出现)(?:我的)?(?:小熊|熊|座位)|送.*小心心.*(?:没|不|找不到)|(?:为啥|为什么|怎么)没(?:有)?(?:小熊|熊)/,'missing','小心心在满座时会排队。先发我在哪查座号，还找不到就请主播核对记录。'],
  [/没(?:有)?(?:触发|反应|特效|效果|表演|播放|动静)|不(?:触发|播放|生效)|礼物.*(?:排队|没动|没播)|播不出来/,'giftTiming','坐好后才能表演。礼物依次播放，没领熊，课时已到或演出排满就只记数量。'],
  [/礼物.*收到|收到.*礼物|收到了吗|收到没|漏记|没收到/,'receipt','我没法核实单笔礼物，可以请主播对照直播伴侣的记录。'],
  [/不送|不刷|没送礼|不花|免费|没领熊|没入座|没有小熊也|没小熊能/,'open','不入座也能发圣诞快乐看雪，发鼓掌攒掌声，或者点赞。',soft],
  [/连送|连击|重复送|多送|多只熊|几个小熊|两只小熊|续班/,'combo','小心心连送只加份数，不多占座，也不自动续班。同一种表演连送会合并。'],
  [/满座|排队|等候|满了|没位置|没座位|下一班|坐满/,'queue','观众有五十二个座位，满座按顺序等候，有空位就补位，没排上顺延下一班。'],
  [/怎么.*(?:领|弄|拿|获取|获得|有|要).*熊|想要.*熊|我要.*熊|领熊|怎么入座|如何入座|入座.*(?:要|怎么|咋|如何|送)|送什么.*熊|送啥.*熊/,'gift:heart',giftTips.heart],
  [/^(?!.*(?:换位|邀请同桌)).*(?:座号|几号)|我.*在哪|小?熊在哪|我的小?熊呢|找不到.*熊|找自己|找到.*熊|坐哪|同桌是谁/,'find','入座后发我在哪，自己的小熊会亮出座号，旁边同一张桌的就是同桌。',soft]
]
const commandHelp='看到发弹幕提示，任选一个黄框，只打框里的口令。比如圣诞快乐，不用打引号或下方的效果文字。'
const topics=[
  [/引号|(?:右边|右侧|下方|下面).*(?:字|效果)|效果.*(?:打|输入|发吗)/,'commands',commandHelp],
  [/(?:弹幕|口令).*(?:没了|看不到|不见|不显示)|(?:看不到|不显示).*口令/,'chatStatus','抢答，巡查，邀请，礼物剧情和颁奖优先用黑板中间。礼物栏一直在下沿。'],
  [/礼物.*(?:几页|多久一轮|怎么轮播|几秒|多久换|翻页|切换|多久看完)/,'giftPages','黑板下沿一直显示礼物。每页六种，共两页，每六秒换页，十二秒一轮。'],
  [/(?:弹幕|口令).*(?:几组|几条|多久|几秒|轮播|翻页|切换|几种|多少)|(?:几种|多少).*(?:弹幕玩法|弹幕口令)/,'chatPages','共十五种弹幕玩法。同意和拒绝算一项。黑板每页四项，五秒换页，二十秒一轮。'],
  [/互动栏|轮播|几秒换页|多久换页|多久翻页/,'rotation','黑板下沿的礼物每六秒换页。中间空闲时，弹幕口令每五秒换一组。'],
  [/虚拟|人机|假人|四只|4只|四个小?熊|4个小?熊|开场.*熊|开局.*熊/,'guests','四只虚拟小熊会答题和计分，也能评奖合影，不产生礼物记录。'],
  [/多少人|几个人|多少位|几个位|多少座|几个座|几排|几组|多少席|几张桌|多少个座|几只熊/,'capacity','教室共五十六席，四只虚拟小熊占四席，还有五十二席给观众。'],
  [/多久.*课|几分.*课|课.*多久|课.*多长|课.*几分|一局|一场多久|倒计时|什么时候.*课|几时.*课|几点.*课/,'clock','每班准备二十秒，正式上课四分钟。排好的表演播完，再颁奖和合影。'],
  [/你们是谁|你俩是谁|一二和布布|布布和一二|一二还是布布|两位老师|^老师是谁|谁是老师/,'cast','我负责主持联欢会。一二老师带大家猜水果，布布老师负责巡查。'],
  [/谁是布布|布布.*谁|布布.*老师吗|布布.*干嘛|布布.*(?:什么颜色|啥颜色|什么熊|啥熊|哪只)/,'bubu','我是棕熊布布老师。上课我会巡查，薯片可别藏课本里。',strict],
  [/谁是一二|一二.*谁|一二.*老师吗|一二.*干嘛|一二.*(?:什么颜色|啥颜色|什么熊|啥熊|哪只)/,'yier','我是白熊一二老师。来猜水果吧，答对还有小红花哦。',soft],
  [/你是谁|你叫什么|你是.*人|主持人.*(?:谁|哪位)|谁.*主持|你是.*老师|主播.*(?:谁|哪位|真人|机器人|ai)|你是.*ai|你是?干嘛|你在干嘛/,'host','我是熊熊小学圣诞联欢会的虚拟主持人，负责串场和讲玩法。'],
  [/邀请.*同桌|同桌.*邀请|(?:怎么|如何|咋)(?:找|换|当|做|成为|坐|有|跟.+做|和.+做|和.+当|跟.+当).*同桌|同桌.*怎么(?:找|换|当|做|成为|坐)|坐一起|坐到一起|坐在一起|坐旁边|坐在.*旁边|找同桌|想.*同桌/,'invite','发邀请同桌时，把示例里的小满换成对方昵称。至少一边有空位，对方六十秒内回同意。',soft],
  [/如何.*换位|换位|交换座|指定.*座|指定.*位|换到.*号/,'swap','发换位时，把示例里的五十六号换成对方的座号，再等对方同意。'],
  [/换座|换位置|换个位置|换坐|换个座/,'move','发换座随机换到空位。想和某人交换，发换位加对方的昵称。'],
  [/同意|拒绝|接受邀请|回复邀请/,'respond','收到邀请后，六十秒内回同意或拒绝就好。',soft],
  [/默契/,'bond','和同桌一起午睡或吃火锅，能攒默契。得两只小熊都能参与才行。',soft],
  [/换装|衣服|换衣|校服|服装|穿搭/,'dress','入座后发换装，五套衣服轮流换。',soft],
  [/换颜色|换个颜色|换毛色|换角色|换个角色|变身|切换|变成|白熊|棕熊|变白|变棕|选角色/,'shape','入座后发换颜色，就能在白熊一二和棕熊布布之间切换。'],
  [/离座|退.*班|我.*下课|自己下课|离开|退出/,'leave','下课合影后小熊会离开教室。想提前离开可以请主播帮忙。'],
  [/迟到|怎么进(?:来|班|教室|去|学校|游戏|$)|怎么来上课|上座|怎么坐|上车|领.*熊|领养|获取.*熊|获得.*熊|拥有.*熊|有.*小熊|小熊.*来|拿.*熊|生成.*熊|认领|报名|入学|上学|加入|怎么上课|怎么上去|进班|入场/,'gift:heart',giftTips.heart],
  [/下雪|飘雪|圣诞快乐|圣诞树|点灯|彩灯/,'snow','发弹幕只打圣诞快乐四个字，就能点灯看雪。全班每八秒可以触发一次。',soft],
  [/鼓掌|拍手|掌声/,'clap','发鼓掌就能攒掌声，集满八次，全班一起拍手。',soft],
  [/点赞/,'likes','点赞会冒爱心，入座后每三次有效点赞还能加一次掌声。',soft],
  [/罚站.*(?:几秒|多久|多长)|(?:多久|几秒).*罚站/,'stand','巡查超时和棒棒糖的纸飞机都罚站八秒。天鹅之梦挠老师，罚站四秒。',strict],
  [/抓到|被抓|罚站|巡查|点名|坐好/,'patrol','普通巡查点名后，七秒内发坐好能得红花。已经罚站就要等结束。',strict],
  [/纸飞机|扔飞机|飞飞机/,'plane','纸飞机是棒棒糖的礼物表演。小熊被抓后会罚站八秒。',strict],
  [/薯片|偷吃|零食/,'chips','入座后发薯片就能偷偷吃零食。记得听老师点名！',strict],
  [/火锅/,'hotpot','入座后发火锅，同桌有空就会一起吃，还能攒默契。',soft],
  [/午睡|(?:如何|怎么|能不能|让熊|可以|小熊|咋)睡觉|^睡觉.*用/,'nap','入座后发午睡，同桌有空也能一起趴下休息。',soft],
  [/捣蛋|淘气/,'mischief','入座后发薯片、午睡或火锅。被抓才记一次淘气。',strict],
  [/抢答|答题|水果|猜题|谜底|答案/,'quiz','入座后看黑板猜水果，抢答时发弹幕，只打水果名。二十五秒内，首位答对得红花。',soft],
  [/红花|加分|得分|积分/,'score','水果题第一个答对，或者普通巡查时及时坐好，都能得一朵红花。',soft],
  [/颁奖|评奖|获奖|拿奖|排名|奖项|得第一/,'awards','下课会评红花之星，淘气之星和默契同桌，然后拍班级合影。'],
  [/拍照|合影|照片|拍张照/,'photo','下课颁奖后会拍全班合影。主播可以在设置里保存最近一张。',soft],
  [/礼物|特效|送什么|刷什么|送啥|刷啥/,'gifts','黑板下沿轮播十二种礼物和效果，每页六种，六秒换页，十二秒一轮。小心心可以领熊。'],
  [/口令|指令|弹幕|发什么|发啥|互动|黄框|黄色框|打什么|打啥/,'commands',commandHelp],
  [/怎么玩|如何玩|咋玩|玩法|规则|教程|想玩|刚来|玩什么|玩啥|怎么参与|如何参与|什么游戏|啥游戏|什么直播|这里是|这是哪|这是什么|干嘛的/,'intro','欢迎来熊熊小学！任选一个黄框，发弹幕只打框里的口令。试试发圣诞快乐看雪！']
]

export function localReply(text){
  if(typeof text!=='string'||text.length>160||/[\r\n]/.test(text))return null
  const raw=tidy(text).toLowerCase()
  if(!raw||/https?:|www\.|送出(?:了)?[^，。]*[×x*]\s*\d|多少钱|多少钻|价格|价钱|几钻|几块钱/.test(raw))return null
  const s=raw.replace(/[\s\p{P}\p{S}]/gu,'').replace(/怎样|咋样/g,'怎么')
  if(!s||s.length>80)return null
  // A real action, quiz answer or addressed invitation belongs to the engine.
  // The command parser also accepts arbitrary names after 换位 and 邀请同桌.
  const action=parseCommand(raw)
  if(action&&(!['invite','swap'].includes(action.type)||!/(怎么|如何|咋|什么意思|有啥用|有什么用|什么用|多久)/.test(s)))return null
  const greet=s.match(/^(?:大家|主播|主持人|老师|同学们|一二(?:老师)?|布布(?:老师)?)?(?:你好+|你们好|哈喽|哈啰|嗨+|早上好|下午好|晚上好|早安|中午好|你?在吗|我来[了啦]|好|hello|hi+)(?:呀|啊|哇|哦|啦|老师|主播|主持人|一二|布布|大家|同学们)*$/)
  if(greet&&s!=='好'){
    if(s.includes('一二'))return reply('hello:yier','你好呀，我是一二老师。一起看雪吧！',soft)
    if(s.includes('布布'))return reply('hello:bubu','布布老师在，欢迎来上课！薯片记得收好。',strict)
    return reply('hello','你好，欢迎来熊熊小学圣诞联欢会！')
  }
  if(!raw.includes('?')&&!/(怎么|如何|咋|什么|啥|为啥|为什么|哪里|哪儿|在哪|哪个|哪种|哪位|哪只|谁|多少|几|多久|多长|吗|么|嘛|能不能|可不可以|有没有|求教|求问|请问|想要|我要.*熊|想当|想变|想领|想玩|没反应|没效果|没触发|找不到|有用没|收到没|熊呢|是干嘛|干什么|干啥|干嘛|玩法|规则|教程)/.test(s))return null
  for(const [test,key,answer,role] of receiptTopics)if(test.test(s))return reply(key,answer,role)
  // 抖音 can also be a reference to the platform.
  const match=labels.find(([word])=>s.includes(word)&&(word!=='抖音'||/礼物抖音|送抖音|抖音有|抖音是|抖音能|抖音怎么|抖音干|^抖音$/.test(s)))
  if(match)return giftReply(match[1])
  for(const [test,kind] of themes)if(test.test(s))return giftReply(kind)
  for(const [test,key,answer,role] of topics)if(test.test(s))return reply(key,answer,role)
  return null
}
