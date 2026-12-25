import test from 'node:test'
import assert from 'node:assert/strict'
import {GIFTS,GIFT_ALIASES,GIFT_SECONDS,ACTIONS,QUIZZES,giftInfo} from '../src/rules.mjs'
import {giftLines,idleLines,localReply} from '../src/host-lines.mjs'

const roles=['主持人','一二','布布']
const check=lines=>{
  assert.ok(lines.length>=1&&lines.length<=3)
  for(const [role,text] of lines){
    assert.ok(roles.includes(role))
    assert.match(text,/^[\u3400-\u9fff，。！？]{2,48}$/u)
    assert.doesNotMatch(text,/undefined|null|钻|价格|×|\n/)
  }
}
const spoken=lines=>lines.map(([,text])=>text).join('')
test('十二个礼物均由主持先致谢，短节目只有一句，空昵称不冒认观众',()=>{
  for(const [title,kind] of GIFTS){
    for(const variant of [0,1,-1,12]){
      const lines=giftLines(kind,'小满','小桔',variant)
      check(lines)
      const [role,text]=lines[0]
      assert.equal(role,'主持人')
      assert.ok(text.includes('小满')&&text.includes(title)&&text.includes('谢谢'),text)
      if(!GIFT_SECONDS[kind]||GIFT_SECONDS[kind]<=5)assert.equal(lines.length,1)
      check(giftLines(kind))
      assert.notEqual(text,giftLines(kind,'小满','小桔',variant+1)[0][1])
    }
  }
  assert.deepEqual(giftLines('unknown'),[])
  assert.doesNotMatch(spoken(giftLines('heart','小满')),/入座了|坐好|已领|第.*位/)
})

test('送情书、玫瑰尊重开演时的同桌，老师不替空座拆信',()=>{
  for(const kind of ['rose','love']){
    for(const variant of [0,1]){
      const pair=spoken(giftLines(kind,'星星','月亮',variant))
      assert.match(pair,/同桌月亮/)
      assert.doesNotMatch(pair,/空桌/)
      const solo=spoken(giftLines(kind,'星星','',variant))
      assert.match(solo,/空桌/)
      assert.doesNotMatch(solo,/月亮|拆信|起哄|脸红/)
    }
  }
})
test('纸飞机、天鹅、校长和篮球讲解与实际动作一致',()=>{
  for(const variant of [0,1]){
    for(const [kind,words] of [['candy',['纸飞机','罚站八秒']],['swan',['鹅毛','罚站四秒']],['principal',['校长','热气球','立正','纪念照']],['duck',['嘉豪','一整圈','跳投']]]){
      const text=spoken(giftLines(kind,'小鹿','',variant))
      for(const word of words)assert.ok(text.includes(word),text)
    }
  }
})
test('三人闲聊循环，返回独立数组，零真人时不声称有人送礼',()=>{
  const seen=new Set()
  for(let i=0;i<16;i++){
    const context={phase:'lesson',viewers:0,count:4,remaining:19}
    const lines=idleLines(i,context)
    check(lines)
    assert.deepEqual(lines.map(([role])=>role).sort(),roles.slice().sort())
    const text=spoken(lines)
    assert.doesNotMatch(text,/谢谢.*送|收到了|新来的观众|刚刚有人/)
    seen.add(text)
    assert.deepEqual(lines,idleLines(i+16,context))
    lines[0][1]='改写'
    assert.equal(spoken(idleLines(i,context)),text)
  }
  assert.ok(seen.size>=12)
  check(idleLines(-1))
  check(idleLines(13,{count:30}))
  check(idleLines(0,{phase:'board'}))
})
test('问礼物名、别名、效果名都指向同一条短答，不朗读标价',()=>{
  for(const [title,kind,effect] of GIFTS){
    const r=localReply(title+'有什么用呀？')
    assert.equal(r?.key,'gift:'+kind,title)
    assert.ok(r.text.includes(title),title)
    check([[r.role,r.text]])
    assert.equal(localReply(effect+'是哪个礼物')?.key,r.key,effect)
    assert.equal(localReply(title),null)
  }
  for(const alias of Object.keys(GIFT_ALIASES)){
    assert.equal(localReply(alias+'是什么？')?.key,'gift:'+giftInfo(alias)[1],alias)
  }
})

test('真实口令、抢答和普通闲言不触发问答，不把礼物通知当问题',()=>{
  for(const text of [...Object.keys(ACTIONS),...QUIZZES.flatMap(x=>x.slice(1)),'换位 30号','邀请同桌 小满','交换座位 05号','我在哪？','你好\n怎么入座','小满送出了热气球×1','主播今晚吃什么','今天几点睡觉','我只是在说话','1','哈哈哈','？？？','多少钱','热气球多少钻','礼物'.repeat(100),null,{},undefined]){
    assert.equal(localReply(text),null,String(text))
  }
})

test('发弹幕只输一个黄框的口令，换位和同桌替换示例，抢答发水果名',()=>{
  for(const question of ['弹幕发什么','圣诞快乐要加引号吗','右侧效果也要发吗','黄框下面的字也要发吗','四个黄框都要打吗']){
    const r=localReply(question)
    assert.equal(r?.key,'commands',question)
    for(const word of ['发弹幕','任选一个黄框','只打框里的口令','圣诞快乐','不用打引号','下方的效果文字']){
      assert.ok(r.text.includes(word),question+' '+word)
    }
    check([[r.role,r.text]])
  }
  for(const [question,words] of [
    ['怎么邀请同桌',['小满','换成对方昵称']],
    ['一共有多少弹幕玩法呀',['四项','十五种','二十秒']],
    ['换位的座号怎么发',['三十号','换成对方的座号']],
    ['抢答要发什么',['发弹幕','只打水果名']]
  ]){
    const r=localReply(question)
    assert.ok(words.every(word=>r.text.includes(word)),question)
    check([[r.role,r.text]])
  }
})

test('同义问题合并，先处理规则和缺失提示，问答不读观众输入',()=>{
  for(const [terms,expected] of [
    [['老师好','哈喽','你好！','大家好呀'],'欢迎'],
    [['我怎么入座','怎么领小熊','怎样才能拥有自己的小熊','小心心有啥用','加油鸭也能入座吗'],'其他礼物都能入座'],
    [['怎么变身','怎么换角色','怎么切换白熊','怎么换颜色'],'发换颜色'],
    [['怎么给同桌写情书','爱你哟干嘛的'],'空桌'],
    [['怎么打篮球','嘉豪是谁','加油鸭是什么效果'],'运球'],
    [['怎么当校长','热气球什么效果'],'纪念照'],
    [['怎么邀请同桌','邀请同桌怎么发'],'六十秒'],
    [['换位怎么用','怎么指定座位'],'同意'],
    [['为什么我送了小心心没有小熊','没领到熊怎么办','送加油鸭的人没进座位么'],'核对'],
    [['刚给主播送了加油鸭为什么没有效果','为什么热气球不触发'],'只记数量'],
    [['这四个小熊是真人吗','虚拟同学会答题吗'],'虚拟'],
    [['上课要多久','一局多久'],'四分钟'],
    [['能坐几个人','教室多少个座位'],'二十六'],
    [['怎么得红花','怎么加分'],'红花'],
    [['怎么答题','抢答要发什么'],'水果名'],
    [['老师点名了怎么办','怎么通过巡查'],'坐好'],
    [['怎么才能下雪','怎么点灯'],'圣诞快乐'],
    [['不送礼物能玩吗','没入座可以干嘛'],'鼓掌']
  ]){
    const replies=terms.map(localReply)
    for(const r of replies){
      assert.ok(r?.text.includes(expected),terms+' '+JSON.stringify(r))
      assert.equal(r.key,replies[0].key,terms.join(' / '))
      check([[r.role,r.text]])
    }
  }
  assert.equal(localReply('你是谁').role,'主持人')
  assert.equal(localReply('布布老师好').role,'布布')
  assert.equal(localReply('一二是谁').role,'一二')
  assert.doesNotMatch(localReply('怎么邀请同桌小馒头').text,/小馒头/)
})
