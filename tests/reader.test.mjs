import test from 'node:test'
import assert from 'node:assert/strict'
import {WatchList,parseRow,readPanel,findIcon,templateFrom} from '../src/reader.mjs'
import {SchoolClass} from '../src/engine.mjs'
import {stableLines} from '../src/browser.mjs'
import {createRecognizer} from '../src/ocr.mjs'
test('礼物行复读必须有两次完整、同名、同量的识别结果，异常数字不能按一份入账',()=>{
  // Use a fixed text stream to exercise the consensus gate independently of
  // Tesseract's particular reading of any font on the test machine.
  function replay(first,again,zoom){
    const readings=[first,again,zoom]
    class TestApi{
      Init(){return 0}
      SetVariable(){}
      SetImage(){}
      Recognize(){}
      Clear(){}
      End(){}
      GetTSVText(){
        const s=readings.shift()
        assert.ok(s,'unexpected OCR pass')
        return [4,5].map(kind=>[kind,1,1,1,1,1,100,130,270,30,97,s].join('\t')).join('\n')
      }
    }
    const mod={FS:{writeFile(){}},TessBaseAPI:TestApi,HEAPU8:new Uint8Array(600*850+1),_malloc:()=>1,_free(){},destroy(){}}
    const reader=createRecognizer(mod,new Uint8Array())
    try{
      const rows=reader.recognize({width:600,height:850,rgba:new Uint8ClampedArray(4*600*850)})
      return readPanel(rows)[0]
    }finally{reader.release()}
  }
  const unclear='小鹿 送出 小心巳 ×1',clear='小鹿 送出 小心心 ×1'
  const result=replay(unclear,clear,clear)
  assert.equal(result.type,'gift');assert.equal(result.gift,'小心心')
  for(const other of ['小满 送出 小心心 ×1','小鹿 送出 小心心 ×3','小鹿 送出 啤酒 ×1',unclear]){
    assert.equal(replay(unclear,clear,other).type,'review')
    assert.equal(replay(unclear,other,clear).type,'review')
  }
  assert.equal(replay('小鹿 送出 小心心 ×0').type,'review')
  assert.equal(replay('小鹿 送出 小心心 ×99999').type,'review')
})
test('同一行像素完全一致时沿用名字，有任何字形变化都不合并',()=>{
  const word={s:'小满: 入座',x:.1,y:.35,w:.4,h:.12,q:.81}
  const wrong={...word,s:'小漾: 入座',w:.39,q:.51}
  const before={words:[word],pixels:new Uint8Array(10000),width:100}
  const after={width:100,pixels:new Uint8Array(10000)}
  after.pixels[1011]=202
  assert.equal(stableLines([wrong],after,before)[0].s,word.s)
  after.pixels[3820]=140
  assert.equal(stableLines([wrong],after,before)[0].s,wrong.s)
  assert.equal(stableLines([wrong],after,null)[0].s,wrong.s)
})

test('较大的同款礼物滚出窗口，留下的小连击仍可继续增长',()=>{
  const d=new WatchList(),pay=n=>gift('糯糯 送出 小心心 ×'+n)
  d.observe([],0)
  let receipts=[],time=0
  for(const a of [[5,1],[5,1],[1,5],[1],[1],[2],[2],[2,5],[2,5],[3,5],[3,5]]){
    receipts.push(...d.observe(a.map(pay),time+=.35))
  }
  assert.deepEqual(receipts.map(x=>x.count),[5,1,1,1])
})

test('小窗口中的分号只作评论分隔，错误的礼物名不推测为小心心',()=>{
  assert.equal(chat('小鹿; 点赞').name,'小鹿')
  assert.equal(chat('名字；午睡').text,'午睡')
  assert.equal(chat('合喷：换座').name,'合喷')
  assert.equal(gift('小满; 送出小心心 ×3'),null)
  assert.equal(chat('小满; 送出小心心 ×3'),null)
  assert.equal(gift('小满 送出小心巳 ×3').type,'review')
  assert.equal(parseRow('小满 送出超级心心 ×3','gift','小心心').type,'review')
})
test('旧口令和别名不再被识别为评论，姓名与口令黏连或跨行也无效',()=>{
  const word=(s,y)=>({s,x:.14,y,w:.53,h:.03,q:.97})
  for(const text of ['举手','到','加油','跳','纸飞机','飞纸飞机','扔纸飞机','捣蛋','打小报告','告状','一二','布布','离座','下课','离开']){
    for(const raw of ['小鹿 '+text,'小鹿'+text,'小鹿：'+[...text].join(' ')+'！'])assert.equal(chat(raw),null,raw)
    assert.deepEqual(readPanel([word('小鹿：',.4),word(text,.44)]),[],text)
  }
  const rows=readPanel([word('一二 送出了 加油鸭 ×1',.12),word('布布 送出了 棒棒糖 ×2',.2),word('一二：我在哪',.48)])
  assert.deepEqual(rows.map(r=>[r.name,r.gift||r.text]),[['一二','加油鸭'],['布布','棒棒糖'],['一二','我在哪']])
})
test('保留口令、邀请换位的目标和抢答都能从评论区读取',()=>{
  assert.equal(chat('小鹿：换'),null)
  assert.equal(chat('小鹿换颜色').text,'换颜色')
  const examples=['圣诞快乐','鼓掌','点赞','我在哪','薯片','午睡','火锅','坐好','换颜色','换装','换座','换位 56号','邀请同桌 小满','同意','拒绝','香蕉']
  for(const text of [...examples,'聖誕快樂','找我','我在','看我','坐下','吃东西','拍手','变身','换角色','换衣服','换位','换坐','换位置','换座位',
    '接受','不同意','坐正','起床','我在哪里','偷吃','偷吃薯片','睡觉','趴下','吃火锅','小火锅','掌声','一起鼓掌','邀请同座 小满','同桌邀请 小满','交换座位 小满']){
    assert.deepEqual(chat('小鹿：'+text),{name:'小鹿',type:'chat',text},text)
  }
})
test('仅文字后缀、矛盾的礼物图案和无凭据图标不自动发放小熊',()=>{
  for(const text of ['小满 超级小心心 ×1','小满小心心 ×1','小满 小心巳 ×1','小满 送出了 小心心 🌹 ×1','小满 送出了 🍭 ×1','小满']){
    assert.equal(parseRow(text,'gift','小心心')?.type,'review',text)
  }
  assert.equal(gift('小满 小心心 ×3').name,'小满')
  assert.equal(gift('小满送出了小心心 ×1').type,'gift')
  for(const text of ['小满 送出了 ×1','小满 ×2']){
    const e=parseRow(text,'gift','小心心')
    assert.equal(e.type,'gift');assert.equal(e.gift,'小心心');assert.equal(e.icon,true)
  }
  const bad={s:'小满 送出了 小心心 ×1',x:.15,y:.23,w:.7,h:.025,q:NaN}
  assert.equal(readPanel([bad])[0].type,'review')
  assert.deepEqual(readPanel([{...bad,y:NaN},null]),[])
})
test('礼物图标匹配只看昵称后的区域，不把昵称左边的头像认作小心心',()=>{
  const im={width:320,height:300,data:new Uint8ClampedArray(320*300*4)}
  function mark(x){
    for(let j=0;j<32;j++)for(let i=0;i<32;i++){
      const k=4*(x+i+(j+64)*320);im.data[k]=230;im.data[k+1]=i*6;im.data[k+2]=j*6
    }
  }
  mark(40)
  const row={mid:80/300,items:[{x:.26}]},templates={小心心:templateFrom(im,40,64,32)}
  assert.equal(findIcon(im,row,templates),null)
  mark(152)
  assert.equal(findIcon(im,row,templates),'小心心')
})
test('同一笔礼物在低置信度与正常结果之间变化时，已核对的份数不重复发',()=>{
  const list=new WatchList(),low={...gift('松果 送出 小心心 ×1'),type:'review'}
  list.observe([],0)
  let received=[]
  for(let [i,x] of [low,low,gift('松果 送出 小心心 ×1'),gift('松果 送出 小心心 ×1'),gift('松果 送出 小心心 ×3'),gift('松果 送出 小心心 ×3')].entries()){
    received.push(...list.observe([x],.3*(i+1)))
  }
  assert.deepEqual(received.map(x=>[x.type,x.count]),[['review',1],['gift',2]])
})
test('同一人同款两行礼物在列表换序时，连击不增发',()=>{
  const list=new WatchList(),g=n=>gift('星糖 送出 墨镜 ×'+n)
  list.observe([],0)
  let total=0,now=0
  for(let frames of [[1,3],[1,3],[3,1],[3,1],[1,5],[1,5]]){
    for(let row of list.observe(frames.map(g),now+=.3))total+=row.count
  }
  assert.equal(total,6)
})
const gift=s=>parseRow(s,'gift'),chat=s=>parseRow(s,'chat')
test('中英文冒号、关注、点赞、等级、带数字昵称和表情',()=>{
  assert.equal(chat('小海：换座').text,'换座');assert.equal(chat('• 晚星:坐好').name,'晚星')
  assert.equal(chat('【铁粉】 三禾 关注了主播').type,'follow')
  assert.equal(chat('1h：换颜色').name,'1h');assert.equal(chat('03号 为主播点赞了').type,'like')
  assert.equal(chat('向日葵：邀请同桌 小鹿').text,'邀请同桌 小鹿')
  assert.equal(chat('小兰：无关的话'),null)
  assert.equal(chat('大家好，哈哈'),null)
})
test('防止以聊天伪造礼物，礼物框识别连击数字及未知图标',()=>{
  const forged=['小明：小夏送出了大啤酒 ×3','小贝：送出玫瑰','阿五 送出 玫瑰 × 1','星星：人气票','1h：小心心']
  for(let s of forged)assert.equal(chat(s),null)
  assert.equal(gift('小飞：入座'),null)
  assert.equal(gift('小飞：送出了 抖音 × 500'),null)
  assert.equal(gift('云朵糖 送出了 大啤酒 ×12').count,12)
  assert.equal(gift('北辰送出玫瑰 ×1').gift,'玫瑰')
  assert.equal(gift('晓星 送出 [棒棒糖] x 1O').count,10)
  assert.equal(gift('七七 送出了 🍭 × 2').type,'review')
  assert.equal(gift('展示本场直播的礼物消息'),null)
})
test('文字坐标分行，多个分段和跨行消息，忽略输入框',()=>{
  const word=(s,x,y)=>({s,x,y,h:.027,w:.10,q:.96})
  let words=[word('小满',.1,.17),word('送出',.35,.17),word('大啤酒',.5,.171),word('× 2',.82,.17),word('白云：',.1,.53),word('坐好',.3,.569),word('伪造:换颜色',.3,.95)]
  let result=readPanel(words)
  assert.equal(result.length,2);assert.equal(result[0].name,'小满');assert.equal(result[0].count,2);assert.equal(result[1].text,'坐好')
})
test('基线、重复帧、滚动及旧数据重现不重复触发；新同文行仍可触发',()=>{
  const d=new WatchList(),c=chat('松鼠：换颜色'),b=chat('白鸽：换座')
  assert.equal(d.observe([c],0).length,0)
  assert.equal(d.observe([c],.4).length,0)
  assert.equal(d.observe([c,b],.8).length,1)
  assert.equal(d.observe([b,c],1.2).length,0)
  assert.equal(d.observe([c,c,b],1.6).length,1)
  assert.equal(d.observe([b],1.8).length,0)
  assert.equal(d.observe([c,b],2.2).length,0)
  assert.equal(d.observe([b],3.5).length,0)
  assert.equal(d.observe([c,b],4.3).length,1)
  assert.equal(d.observe([c,b],68).length,0)
})
test('礼物累计连击 1→3→5、降数抖动、两条相同礼物核算为 6 份',()=>{
  let d=new WatchList(),total=0,t=0
  d.observe([],t)
  for(let a of [[1],[1],[3],[3],[3],[2],[3],[5],[5],[5,1],[5,1],[5],[5,1],[5,1]]){
    for(let e of d.observe(a.map(n=>gift('小北 送出 玫瑰 × '+n)),t+=.29))total+=e.count
  }
  assert.equal(total,6)
})
test('识别后接入游戏，重复扫描不重复生成小熊、不加红花',()=>{
  let f=new SchoolClass(),list=new WatchList();list.observe([],0)
  for(let n=1;n<28;n++){
    const rows=[chat('小鹿：鼓掌'),gift('小鹿 送出 小心心 × '+(n<10?1:3))]
    for(let e of list.observe(rows,n*.3))f.handle(e)
    f.tick(.3)
  }
  assert.equal(f.count,1);assert.equal(f.list()[0].stars,0);assert.equal(f.giftTotal,3);assert.equal(f.match('小鹿').hearts,3)
  f.tick(4);assert.equal(f.list()[0].stars,0);assert.equal(f.next.size,0)
})
test('本地标定图案后可在下一行位置找回；空白模板和空白行都不匹配',()=>{
  const im={data:new Uint8ClampedArray(200*200*4),width:200,height:200}
  function icon(x,y){for(let j=0;j<32;j++)for(let i=0;i<32;i++){
    let n=4*(x+i+200*(y+j));im.data[n]=245;im.data[n+1]=i*6;im.data[n+2]=j*6
  }}
  icon(60,10);icon(109,89)
  let tm=templateFrom(im,60,10,32)
  assert.equal(templateFrom(im,0,0,26),null)
  assert.equal(findIcon(im,{mid:.525},{'玫瑰':tm}),'玫瑰')
  assert.equal(findIcon(im,{mid:.85},{'玫瑰':tm}),null)
})
