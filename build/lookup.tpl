<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline';script-src 'unsafe-inline'">
<title>熊熊小学圣诞联欢会 · 互动速查</title>
<style>
*{box-sizing:border-box}
html{color-scheme:light}
body{margin:0;color:#183f36;background:#faf7ee;font:16px/1.65 system-ui,"PingFang SC","Microsoft YaHei",sans-serif}
header{position:relative;padding:30px 0 23px;background:linear-gradient(118deg,#0a4239,#19644d);color:#fffaec}
header:before{content:"";position:absolute;top:0;left:0;right:0;height:6px;background:repeating-linear-gradient(115deg,#fff5c7 0 11px,#c92839 11px 23px,#fff1c9 23px 27px,#c92839 27px 31px)}
.inner,main{width:min(1040px,92vw);margin:auto}
h1,h2,p{margin:0}
.eyebrow{font-size:.91rem;letter-spacing:.08em;color:#ffdd93;font-weight:700}
h1{font-size:clamp(26px,4vw,39px);letter-spacing:.02em;line-height:1.4;margin:.17em 0}
header p{font-size:14px;color:#e2f5e9}
.controls{position:sticky;top:0;z-index:2;background:#faf7eefc;border-bottom:1px solid #dcded0;padding:17px 0 12px}
.bar,nav,.title,.keys{display:flex;align-items:center;gap:8px}
.bar{gap:14px}
input,button{font:inherit;color:inherit}
input{font-size:16px;padding:10px 16px;flex:1;min-width:0;border-radius:12px;background:white;border:1.5px solid #b6cbbc;outline-offset:3px}
button{cursor:pointer;white-space:nowrap;font-size:14px;font-weight:600;background:#fffef8;border:1px solid #ccd8ce;border-radius:22px;padding:6px 14px}
button[aria-pressed="true"]{background:#176555;color:white;border-color:#176555}
button:hover{border-color:#a63334}
button:focus-visible,input:focus-visible{outline:3px solid #eab253}
nav{margin-top:12px;flex-wrap:wrap;gap:7px}
#clear{color:#982539;background:none;border:0;padding:6px}
#count{font-size:13px;font-weight:600;color:#526d62;white-space:nowrap}
main{padding-bottom:3rem}
section{margin-top:24px}
h2{font-size:22px;color:#184e41}
.hint{color:#4a635b;margin:4px 0 13px;font-size:14px}
.cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
article{background:#fffefa;border:1px solid #e2dfd0;border-radius:14px;padding:14px 18px;box-shadow:0 2px 2px #54452505;break-inside:avoid}
.title{justify-content:space-between;gap:4px;align-items:baseline}
.title strong{font-size:18px}
.title small{color:#805131;flex:none;font-weight:600;font-size:13px}
article p{font-size:15px;color:#314e44;margin-top:6px}
.keys{flex-wrap:wrap;gap:5px;margin-top:7px}
code{display:inline-block;color:#155643;font-weight:650;border-radius:6px;background:#e6f3e9;padding:1px 8px;font-family:inherit;font-size:14px}
.gift{color:#a12439;font-size:14px;font-weight:700;margin-top:3px}
.giftbox{border-top:3px solid #d4a255}
.giftbox code{background:#fff0d3;color:#7f3c15}
section[data-quiz] article{background:#fffdf6}
.title strong{overflow-wrap:anywhere}article[hidden],section[hidden]{display:none!important} .giftbox:first-child{border-top-color:#c72f3b;background:#fff1e9}.giftbox .title small{font-size:16px}summary{cursor:pointer;font-weight:650;font-size:14px;color:#176555;padding:6px 0}
details{margin-top:5px}
#none{color:#7f3c15;padding:27px 0}
@media(max-width:740px){
 header{padding:20px 0 16px}.inner,main{width:92%}.bar{gap:6px}nav{gap:5px;margin-top:9px}
 .cards{grid-template-columns:1fr;gap:9px}button{font-size:13px;padding:5px 9px}
 article{padding:12px 14px}.controls{padding:10px 0}section{margin-top:16px}.title strong{font-size:17px}
 input{padding:8px 10px}#count{font-size:12px}h2{font-size:20px}
}
@media print{.controls{display:none}header{background:white;color:black;padding:12px 0}header p,.eyebrow{color:#183f36}.inner,main{width:100%}article{padding:7px 11px}.cards{gap:6px}article p{font-size:12px}code{font-size:12px}section{margin-top:12px}h2{break-after:avoid}details .keys{display:flex}}
</style>
</head>
<body>
<header><div class="inner">
<div class="eyebrow">❄　熊熊小学圣诞联欢会　 /　主播手册 1.9.2</div>
<h1>弹幕和礼物速查</h1>
<p>每班 30 席，4 只虚拟小熊入座就开始 20 秒倒计时。所有礼物都能入座，共有 26 个观众席。黑板下沿始终显示 6 种礼物，每 6 秒换页。看到黑板中间的「发弹幕」提示，任选一个黄框，只发框里的口令。比如发「圣诞快乐」，不用打引号或下方的效果文字。</p>
</div></header>
<div class="controls"><div class="inner">
<div class="bar"><input type="search" id="q" autocomplete="off" aria-label="搜索口令、礼物、效果或主播操作" placeholder="搜口令、礼物、效果或公屏致谢"><button id="clear" type="button">重置</button><span id="count" aria-live="polite"></span></div>
<nav aria-label="内容分类"></nav>
</div></div>
<main><p id="none" hidden>没有找到匹配项。可试「火锅」「小心心」或「午睡」。</p></main>
<script>
const data=__ROWS__,main=document.querySelector('main'),nav=document.querySelector('nav'),q=document.querySelector('#q')
let tab=-1
function el(parent,name,txt,cls){
 const t=document.createElement(name);if(txt)t.textContent=txt;if(cls)t.className=cls
 parent.append(t);return t
}
const normalize=t=>t.normalize('NFKC').replace(/\s+/g,'').toLowerCase()
const groups=data.map(({label,rule,lines},i)=>{
 const sec=el(main,'section');el(sec,'h2',label);el(sec,'p',rule,'hint')
 const grid=el(sec,'div','','cards'),quiz=i===data.length-1
 if(quiz)sec.dataset.quiz='true'
 const cards=lines.map(({topic,words,detail,extra,gift})=>{
   const card=el(grid,'article','',gift?'giftbox':'')
   const title=el(card,'div','','title')
   el(title,'strong',topic);if(extra)el(title,'small',extra)
   if(gift)el(card,'div',gift,'gift')
   if(detail)el(card,'p',detail)
   const remaining=words.filter(w=>w!==topic)
   if(remaining.length){
    let parent=card
    if(quiz){parent=el(card,'details');el(parent,'summary','查看答案')}
    const keys=el(parent,'div','','keys')
    if(!quiz)el(keys,'span',gift?'识别别名':words[0]===topic?'也可发':'示例','hint').style.margin='0'
    for(const w of remaining)el(keys,'code',w)
   }
   return {card,content:normalize([topic,...words,detail,extra,gift].join(' '))}
 })
 return {sec,cards,context:normalize(label),note:normalize(rule)}
})
const buttons=['全部',...data.map(s=>s.label)].map((label,i)=>{
 const b=el(nav,'button',label)
 b.onclick=()=>{tab=i-1;q.value='';show();window.scrollTo(0,0)}
 return b
})
function show(){
 const v=normalize(q.value)
 let total=0
 groups.forEach(({sec,cards,context,note},i)=>{
   let visible=0
   const match=tab===-1||tab===i,any=cards.some(({content})=>content.includes(v))
   cards.forEach(({card,content})=>{
     const hit=context.includes(v)||content.includes(v)||(!any&&note.includes(v))
     card.hidden=!(match&&hit)
     if(!card.hidden)visible++
   })
   sec.hidden=visible===0
   total+=visible
 })
 buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===tab+1)))
 document.querySelector('#none').hidden=!!total
 document.querySelector('#count').textContent=total+' 条'
}
q.oninput=()=>{tab=-1;show();window.scrollTo(0,0)}
document.querySelector('#clear').onclick=()=>{q.value='';tab=-1;for(const d of document.querySelectorAll('details'))d.open=false;show();window.scrollTo(0,0)}
show()
</script>
</body></html>
