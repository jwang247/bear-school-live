// An isolated, human-operated test window. No access to the game or network.
export function rehearsalPage(doc){
  doc.documentElement.lang='zh-CN'
  doc.title='熊熊小学圣诞联欢会 · 互动消息联调（模拟窗口）'
  doc.body.replaceChildren()
  let style=doc.createElement('style')
  style.textContent='*{box-sizing:border-box}html,body{height:100%;margin:0;background:#131d20;color:#fff;font-family:system-ui,"PingFang SC","Microsoft YaHei",sans-serif}body{display:grid;place-items:center;overflow:hidden}main{aspect-ratio:7/12;width:min(100vw,58.3333vh);position:relative;container-type:inline-size;background:#191919}canvas{width:100%;height:100%;display:block}.switcher{position:absolute;right:5%;top:1%;height:3.6%;min-width:23%;font-size:2.95cqw;background:#365154!important;color:#cce8d4!important}.switcher[disabled]{opacity:.65}footer{position:absolute;left:5%;right:5%;bottom:1.7%;display:flex;gap:1.9cqw;align-items:center;height:5.3%}button{color:#d2e1dd;background:#384f51;font-weight:600;border:0;border-radius:1.6cqw;flex:1;height:100%;font-size:3.6cqw;cursor:pointer}button:first-of-type{background:#99e4c2;color:#173b2d;flex:1.9}button:disabled{opacity:.55}button:focus-visible{outline:solid #ffe09a 3px}'
  doc.head.append(style)
  doc.body.innerHTML='<main><canvas width="840" height="1440" aria-label="虚拟互动列表"></canvas><button id="group" class="switcher" title="清空后可切换测试组">领熊组 ⇄</button><footer><button id="start">播放 6 条事件</button><button id="step">下一步</button><button id="clear">清空</button></footer></main>'
  let win=doc.defaultView,canvas=doc.querySelector('canvas'),ctx=canvas.getContext('2d'),index=0,timer=0
  let campus=true
  const group=doc.querySelector('#group'),start=doc.querySelector('#start'),step=doc.querySelector('#step'),clear=doc.querySelector('#clear')
  function draw(){
    ctx.fillStyle='#191919';ctx.fillRect(0,0,840,1440)
    ctx.fillStyle='#2c2c2c';ctx.fillRect(15,78,810,1234)
    ctx.fillStyle='#525252';ctx.fillRect(28,470,772,2)
    function line(t,y,col='#fafafa',size=34){
      ctx.fillStyle=col;ctx.font='500 '+size+'px "PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans CJK SC",system-ui';ctx.fillText(t,58,y,733)
    }
    line('互动消息    联调样本    '+index+' / 5',52,'#a1e7c2',29)
    line('礼物消息',128,'#b8b9bd',26);line('评论互动',529,'#b8b9bd',26)
    function receipt(y,name,gift,n,co){
      const dot=(x,y,r,f)=>{ctx.fillStyle=f;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()}
      dot(67,y-14,26,co);dot(67,y-12,15,'#fffcea')
      for(let s of [-1,1]){dot(67+s*10,y-23,5,'#fffcea');dot(67+s*6,y-14,2,'#492b21')}
      dot(67,y-8,3,'#ed8426')
      ctx.fillStyle='#ffdea0';ctx.font='500 34px "PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans CJK SC",system-ui'
      ctx.fillText(name+'  送出了  '+gift+'  × '+n,125,y)
    }
    if(index>=2)receipt(206,'小鹿',campus?'小心心':'抖音',index>=3?3:1,'#eb6c85')
    if(index>=4)receipt(316,'小满',campus?'小心心':'玫瑰',1,'#28bda4')
    if(index>=1){line('小鹿：圣诞快乐',640,'#95f2d3');line('小满：点赞',732)}
    if(index===5)line('小满：鼓掌',824)
    if(index===0){
      line('请先选中这个窗口并开启触发',1000,'#e0e6e4',31)
      line('随后按下方绿色按钮。只在彩排时使用。',1062,'#bccdc8',28)
      line('上方为礼物区，下方为评论区。',1118,'#bccdc8',28)
    }
    if(index===5){
      line('播放完成，请检查控制台的记录。',1102,'#aecac3',28)
      line(campus?'预期两只小熊、四个小心心、一次鼓掌。':'预期没有小熊、四份礼物、一次鼓掌。',1160,'#aecac3',28)
    }
    group.textContent=campus?'领熊组 ⇄':'记录组 ⇄'
    group.disabled=index!==0
    start.textContent=timer?'播放中…':index===5?'已完成':index?'继续播放':'播放 6 条事件'
    start.disabled=!!timer||index===5;step.disabled=!!timer||index===5
  }
  function next(){
    index=Math.min(5,index+1)
    if(index===5){win.clearInterval(timer);timer=0}
    draw()
  }
  group.onclick=()=>{if(index===0&&!timer){campus=!campus;draw()}}
  start.onclick=()=>{if(!timer&&index<5){timer=win.setInterval(next,2400);next()}}
  step.onclick=()=>{if(!timer)next()}
  clear.onclick=()=>{win.clearInterval(timer);timer=0;index=0;draw()}
  win.addEventListener('pagehide',()=>win.clearInterval(timer),{once:true})
  draw()
}
