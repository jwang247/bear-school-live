// Shared by the stage, the desk, and the local recognition pipeline.
// The catalogue maps known gifts to effects. Other verified gifts also
// admit viewers. The last column is reference data, never used for admission.
export const HEART='小心心'
// One clock for the live stage and rehearsal. Gifts without a duration
// are handled separately (admission or receipts only).
export const GIFT_SECONDS=Object.freeze({
  douyin:5, beer:5, rose:4, candy:16, flowers:5, duck:12, love:11, swan:15, bouquet:12, glasses:14, principal:20
})
export const GIFTS=[
  [HEART,       'heart',  '领取昵称小熊','heart',  1],
  ['抖音',      'douyin', '课桌蹦迪','douyin',  1],
  ['啤酒',      'beer',   '吹泡泡','beer',    2],
  ['玫瑰',      'rose',   '偷偷送花','rose',    1],
  ['棒棒糖',    'candy',  '纸飞机罚站','candy',   9],
  ['鲜花',      'flowers','班主任表扬','flowers',10],
  ['加油鸭',    'duck',   '嘉豪打篮球','duck',   15],
  ['爱你呦',    'love',   '同桌情书','love',   52],
  ['天鹅之梦',  'swan',   '偷袭老师','swan',   50],
  ['送你花花',  'bouquet','圣诞雪球大战','bouquet',49],
  ['墨镜',      'glasses','校霸驾到','glasses',99],
  ['热气球',    'principal','校长驾到','principal',520]
]
export const GIFT_ALIASES={
  '爱你哟':'爱你呦','抖音音符':'抖音','抖音符号':'抖音','天鹅之夢':'天鹅之梦',
  '墨鏡':'墨镜','Thuglife':'墨镜','玫瑰花':'玫瑰',
  '大啤酒':'啤酒','大啤洒':'啤酒','棒棒榶':'棒棒糖','鮮花':'鲜花'
}
export const CHARACTERS=['一二','布布']
export const JOBS=['小班长','体育委员','课代表','瞌睡虫','小书迷','小画家']
export const CLASS_NAMES=['一班','二班','三班','四班','五班','六班']
export const OUTFITS=['小学校服','橘子运动服','草莓美术服','蓝莓班长服','向日葵校服']
export const QUIZZES = [
  ['弯弯小黄船，剥开是软软的甜','香蕉'],
  ['脑袋顶皇冠，外套一格一格','菠萝','凤梨'],
  ['穿着红衣裳，芝麻长外面','草莓'],
  ['小紫灯笼串成串，酿成汁有点酸','葡萄'],
  ['粉扑扑的脸蛋，藏着一颗硬心','桃子','桃','水蜜桃'],
  ['绿衣服黑条纹，红沙滩上撒黑籽','西瓜'],
  ['黑夜里的小蓝星，头顶五角小花冠','蓝莓'],
  ['红衣裳里一屋子红宝石','石榴'],
  ['红灯笼，绿把手，一对一对枝头挂','樱桃','车厘子'],
  ['脱下毛毛大衣，绿圈里有黑点点','猕猴桃','奇异果'],
  ['小刺猬穿盔甲，剥开又香又绵','榴莲'],
  ['软金色的果肉，裹着一把扁扁的扇子','芒果'],
  ['绿灯笼变黄灯笼，切开挤汁酸掉牙','柠檬'],
  ['一瓣瓣挤在一起，围着白线穿橙衣','橘子','桔子','橘','橙子'],
  ['满身红鳞片，肚子里藏着小黑点','火龙果'],
  ['红红圆脸，切开能看到五角星','苹果'],
  ['一颗颗小紫珠，抱在一起住桑树','桑葚','桑椹'],
  ['绿皮粉心，脆甜多籽，名字里有个番','番石榴','芭乐'],
  ['海边树上挂，硬壳里藏一口清泉','椰子','椰'],
  ['绿油油的外套，切面像一颗星','杨桃']
]
export const ACTIONS = {
  '圣诞快乐':'holiday','聖誕快樂':'holiday','找我':'find','我在':'find',
  '看我':'find','坐下':'sit','吃东西':'chips','拍手':'clap',
  '换颜色':'shape','变身':'shape','换角色':'shape','换装':'dress','换衣服':'dress',
  '换位':'move','换座':'move','换坐':'move','换位置':'move','换座位':'move',
  '同意':'yes','接受':'yes','拒绝':'no','不同意':'no',
  '坐好':'sit','坐正':'sit','起床':'sit','我在哪':'find','我在哪里':'find',
  '偷吃':'chips','薯片':'chips','偷吃薯片':'chips','睡觉':'nap','午睡':'nap','趴下':'nap',
  '火锅':'pot','吃火锅':'pot','小火锅':'pot',
  '鼓掌':'clap','掌声':'clap','一起鼓掌':'clap',
  '点赞':'like'
}
export const tidy = str=>String(str??'').normalize('NFKC').replace(/[\p{Cf}\x00-\x1f\x7f]/gu,'').trim()
export const cleanName = str=>Array.from(tidy(str).replace(/^[\s•·●‧◆@★:：|]+/gu,'').replace(/\s+/g,' ')).slice(0,28).join('').trim()
export const keyOf = str=>cleanName(str).replace(/\s+/g,'').toLowerCase()
export const short = (s,n=5)=>Array.from(s||'').slice(0,n).join('')
export const shortTime = t=>[Math.floor(Math.max(0,Math.ceil(t))/60),Math.max(0,Math.ceil(t))%60].map(n=>String(n).padStart(2,'0')).join(':')
export const aliasGift = s=>/^thug[\s_-]*life$/i.test(s)?'墨镜':Object.hasOwn(GIFT_ALIASES,s)?GIFT_ALIASES[s]:s
export const giftInfo = s=>GIFTS.find(g=>g[0]===aliasGift(tidy(s).replace(/\s/g,'')))
// This validates a label, never the source. Only a verified gift row or a
// confirmed operator entry can be a gift. A chat message cannot be one.
export function validGiftName(value){
  if(typeof value!=='string'||/[\x00-\x1f\x7f<>]/u.test(value))return false
  const label=tidy(value)
  return Array.from(label).length<=28 && /[\p{L}\p{Extended_Pictographic}]/u.test(label) &&
    !/^(?:未知(?:礼物)?|未识别(?:礼物)?|图标未识别|图片|图标|礼物|礼物图标|礼物图片|送出[了]?|(?:连击)?[xX×✕✖*]\s*\d*)$/iu.test(label) &&
    !/[:：]|(?:[xX×✕✖*])\s*\d+$/u.test(label)
}
export function parseCommand(raw){
  let s=tidy(raw).replace(/^[/!#]+/,'').replace(/[。.!！?？~～,，、]+$/,'').trim()
  if(!s || s.length>65) return null
  let flat=s.replace(/\s/g,'')
  if(Object.hasOwn(ACTIONS,flat))return {type:ACTIONS[flat]}
  let m=s.match(/^(邀请同桌|邀请同座|同桌邀请|换位|换座|交换座位)\s*[:：]?\s*@?\s*(.+)$/u)
  if(m && cleanName(m[2]))return {type:m[1].includes('邀请')?'invite':'swap',target:cleanName(m[2])}
  if(QUIZZES.some(q=>q.slice(1).includes(flat)))return {type:'answer',answer:flat}
  return null
}
export const DEMO_NAMES=['白桃汽水','松果','星星糖','云朵','小北','肉桂','小团子','栗子','向日葵','阿福','西瓜冰','远山','猫薄荷','满月','大橘','小鱼干','叮当','软糖','夏至','山雀','晴天','葡萄籽','糯糯','阿沐','鲤鱼','胖丁儿','小满','灯塔','糖炒栗子','北极星','小行星','蘑菇','奶糖','团圆','小年糕','多多','小棉花','糯米','初雪','飞鸟','橘子','木棉','可可','米糕','甜橙','小芋圆','晚星','铃儿','可颂','小月亮','小麦','阿喜','铃铛','奶油','小木马','银杏','小花生','阿楠','晨曦','梅子']
export const DEMO_CASES=['小满 送出了 小心心 × 1','云朵 送出了 小心心 × 1','云朵：换颜色','小满：换座','小满：邀请同桌 云朵','云朵：同意','小满：换装','北辰 送出了 啤酒 × 3','云朵：坐好','北辰：圣诞快乐']
export const ease=x=>x*x*(3-2*x)
export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
export const sum=a=>a.reduce((x,y)=>x+y,0)
export const hash=s=>{let x=2166136261;for(let c of s)x=Math.imul(x^c.codePointAt(0),16777619);return x>>>0}
