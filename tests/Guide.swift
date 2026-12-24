import Cocoa
import WebKit

// Load the assembled local manual together with its poster and movie.
@main final class Guide:NSObject,NSApplicationDelegate,WKNavigationDelegate {
    private var page:WKWebView!
    private var surface:NSWindow!
    private var launched=false
    private var url:URL!
    static func note(_ text:String){FileHandle.standardOutput.write(Data((text+"\n").utf8))}
    static func fail(_ text:String)->Never{note("FAIL "+text);exit(1)}
    static func main() {
        let app=NSApplication.shared,delegate=Guide()
        app.setActivationPolicy(.accessory)
        app.delegate=delegate
        DispatchQueue.main.asyncAfter(deadline:.now()+64){fail("Local page timed out")}
        withExtendedLifetime(delegate){app.run()}
    }
    func applicationDidFinishLaunching(_ notification:Notification) {
        let arg=CommandLine.arguments.dropFirst().first ?? "dist/开播说明.html"
        url=URL(fileURLWithPath:arg).standardizedFileURL
        let width=CGFloat(Int(CommandLine.arguments.dropFirst(2).first ?? "1280") ?? 1280)
        let config=WKWebViewConfiguration()
        config.mediaTypesRequiringUserActionForPlayback=[]
        config.preferences.isElementFullscreenEnabled=false
        if #available(macOS 14.0,*){config.preferences.inactiveSchedulingPolicy = .none}
        config.websiteDataStore = .nonPersistent()
        page=WKWebView(frame:NSRect(x:0,y:0,width:width,height:880),configuration:config)
        // WebKit defers media metadata until the page belongs to a window.
        surface=NSWindow(contentRect:page.frame,styleMask:.borderless,backing:.buffered,defer:false)
        surface.alphaValue=0;surface.ignoresMouseEvents=true
        surface.contentView=page;surface.orderBack(nil)
        page.navigationDelegate=self
        page.loadFileURL(url,allowingReadAccessTo:url.deletingLastPathComponent())
    }
    func webView(_ webView:WKWebView,decidePolicyFor action:WKNavigationAction,decisionHandler:@escaping (WKNavigationActionPolicy)->Void){
        decisionHandler(action.request.url?.standardizedFileURL==url ? .allow:.cancel)
    }
    func webView(_ webView:WKWebView,didFailProvisionalNavigation nav:WKNavigation!,withError err:Error){Self.fail(err.localizedDescription)}
    func webViewWebContentProcessDidTerminate(_ webView:WKWebView){Self.fail("Unexpected termination")}
    func webView(_ view:WKWebView,didFinish navigation:WKNavigation!) {
        guard !launched else{return}
        launched=true
        Self.note("Loaded local guide")
        let code="""
        const insist=(b,label)=>{if(!b)throw Error(label)}
        const sleep=ms=>new Promise(r=>setTimeout(r,ms))
        const noOverflow=()=>document.documentElement.scrollWidth<=window.innerWidth+1
        insist(!/钻|参考价|价格|抖币/.test(document.documentElement.outerHTML),'no gift prices in handbook or lookup')
        const opening=['4 只虚拟小熊','每班都会换','随机分配昵称和自绘头像','答题','同桌互动','计分','评奖','合影','不会产生礼物记录','56 席','占 4 席','52 席','舞台和控制台','在座总数','虚拟同学的数量']
        const countdown=['虚拟小熊一入座','20 秒准备倒计时','无需等观众送出小心心']
        const panels=['黑板下沿始终显示「礼物互动」','黑板中间空闲时显示「发弹幕」提示']
        const giftBoard=['12 种礼物','每页 6 种','共 2 页','每 6 秒换页','12 秒一轮','轮到对应礼物时','高亮','真人镜头留位','礼物特写','舞台下方']
        const chatBoard=['任选一个黄框','只打框里的口令','不用打引号','下方的效果文字','每页 4 项','下方是对应效果','每 5 秒换页','共 4 页','20 秒一轮','15 种玩法','16 条口令','圣诞快乐、鼓掌、点赞、我在哪','薯片、午睡、火锅、坐好','换颜色、换装、换座、香蕉（抢答示例）','我在哪、邀请同桌 小满、换位 56号、同意或拒绝','邀请回复占一项','「同意」和「拒绝」分两个黄框','抢答、巡查、邀请、礼物剧情和颁奖','优先显示','礼物栏始终可见']
        const removed=['换','举手','到','加油','跳','纸飞机','飞纸飞机','扔纸飞机','捣蛋','打小报告','告状','一二','布布','离座','离开','下课']
        const thanksSetup=['互动识别 → 公屏自动致谢','仅 Mac 版可发送','默认关闭','输入昵称、选择礼物','本地模拟文案','点「换一句」','不影响正式发送的抽取顺序','网页版不能发送','平台允许自动发言','当前窗口的账号','无法验证房间号','辅助功能权限','直播中','互动区无遮挡','伴侣主窗','手动框选','关闭「礼物先核对」','开启触发','检查公屏','只检查，不发送','30 秒内','确认自动发送','关闭自动发送']
        const thanksRules=['启用后','当前班级正式受理的新增礼物','核对补发、手动补录、仅记录、等候下一班、演练和评论都不发','12 种礼物各有 5 句致谢','共 60 句','按礼物随机抽取','同一种礼物的 5 句用完再洗牌','新一轮首句与上一轮末句不同','谢谢小满的小心心，小熊来报到啦！','匿名或昵称不合适时改称「你」','全局每 10 秒最多一条','同一观众按昵称每 30 秒最多一条','连送不排队','无法核验窗口来源、直播状态或公屏控件时拒绝发送','暂停课堂或触发、断开、定格、异常或重启都会关闭自动发送','不会覆盖草稿','失败不重试','提交不代表已显示']
        if(document.getElementById('q')){
          const search=document.getElementById('q'),reset=document.getElementById('clear')
          const setQuery=v=>{search.value=v;search.dispatchEvent(new Event('input'))}
          const shown=()=>Array.from(document.querySelectorAll('section:not([hidden]) article:not([hidden])'))
          const buttons=Array.from(document.querySelectorAll('nav button'))
          const totals=[59,3,12,4,3,5,12,20]
          insist(buttons.length===totals.length,'category count')
          for(let [i,n] of totals.entries()){
            buttons[i].click()
            insist(shown().length===n,'filter '+i+' at '+shown().length)
            insist(noOverflow(),'overflow '+window.innerWidth)
          }
          for(const term of ['礼物互动','弹幕互动','黑板下沿','黑板中间','发弹幕','黄框']){
            setQuery(term)
            insist(shown().some(card=>[...panels,...giftBoard,...chatBoard].every(word=>card.textContent.includes(word))),'stage tips '+term)
          }
          for(const [term,words] of [['虚拟小熊',opening],['倒计时',countdown],['开新班',['结束演练 · 开新班','清空本场']],['观众席',['按顺序排到下一班']]]){
            setQuery(term)
            insist(shown().some(card=>words.every(word=>card.textContent.includes(word))),'opening lookup '+term)
          }
          for(const term of ['公屏致谢','公屏自动致谢']){
            setQuery(term)
            insist(shown().length===2&&[thanksSetup,thanksRules].every(words=>shown().some(card=>words.every(word=>card.textContent.includes(word)))),'public thanks lookup '+term)
          }
          for(const [term,words] of [['换一句',thanksSetup],['洗牌',thanksRules],['20 秒一轮',chatBoard]]){
            setQuery(term)
            insist(shown().some(card=>words.every(word=>card.textContent.includes(word))),'lookup '+term)
          }
          const groups=Array.from(document.querySelectorAll('main section'))
          const commands=[0,2,3,4].flatMap(i=>Array.from(groups[i].querySelectorAll('article')))
          const topic=card=>card.querySelector('.title strong').textContent
          insist(commands.length===15&&commands.every(c=>[topic(c),...Array.from(c.querySelectorAll('code'),x=>x.textContent)].every(w=>!removed.includes(w))),'current chat commands and aliases')
          for(const [term,name] of [['偷吃薯片','薯片'],['换颜色','换颜色'],['变身','换颜色'],['换角色','换颜色'],['拍手','鼓掌'],['同意','邀请回复'],['拒绝','邀请回复'],['接受','邀请回复'],['不同意','邀请回复']]){
            setQuery(term)
            insist(shown().some(c=>topic(c)===name),'command match '+term)
          }
          const color=commands.find(c=>topic(c)==='换颜色')
          insist(color.textContent.includes('白熊一二和棕熊布布')&&['变身','换角色'].every(word=>[...color.querySelectorAll('code')].some(c=>c.textContent===word)),'bear color aliases')
          setQuery('纸飞机')
          insist(shown().length===1&&topic(shown()[0])==='棒棒糖','paper plane is a gift effect')
          setQuery('离座')
          insist(shown().some(c=>topic(c)==='查找座位'&&c.textContent.includes('主播可点「离座」')),'host seat removal')
          const giftCards=[...document.querySelectorAll('article.giftbox')]
          insist(giftCards.length===12&&giftCards.every(c=>c.querySelector('.gift').textContent&&!c.querySelector('.title small')),'all gift effects without prices')
          for(const name of ['玫瑰','天鹅之梦','墨镜','热气球']){
            setQuery(name)
            insist(shown().some(c=>c.matches('.giftbox')&&c.querySelector('.title strong').textContent===name),'gift lookup '+name)
          }
          setQuery('1 钻')
          insist(shown().length===0,'no price lookup')
          for(const [word,name] of [['嘉豪打篮球','加油鸭'],['纸飞机罚站','棒棒糖'],['同桌情书','爱你呦'],['圣诞雪球大战','送你花花'],['偷袭老师','天鹅之梦'],['校长驾到','热气球']]){
            setQuery(word)
            insist(shown().length===1&&shown()[0].querySelector('.title strong').textContent===name,'match '+word)
          }
          for(const [word,seconds] of [['同桌情书',11],['偷袭老师',15],['校霸驾到',14],['校长驾到',20]]){
            setQuery(word)
            insist(shown().length===1&&shown()[0].querySelector('.gift').textContent.includes(seconds+' 秒'),'effect duration '+word)
          }
          setQuery('Thuglife')
          insist(shown().length===1&&shown()[0].textContent.includes('墨镜'),'gift alias')
          setQuery('香蕉')
          const quiz=shown().find(c=>c.querySelector('details'))
          quiz.querySelector('summary').click()
          insist(quiz.querySelector('details').open,'answer')
          setQuery('没有任何匹配内容')
          insist(shown().length===0&&!document.getElementById('none').hidden,'empty')
          reset.click()
          insist(shown().length===totals[0]&&!quiz.querySelector('details').open,'reset')
          return ['lookup',shown().length,window.innerWidth,document.documentElement.scrollWidth]
        }
        const start=document.querySelector('#start').textContent
        const thanks=document.querySelector('#thanks').textContent
        insist(document.querySelector('nav a[href="#thanks"]')&&[...thanksSetup,...thanksRules].every(word=>thanks.includes(word)),'public thanks conditions and limits')
        insist([...opening,...countdown,'结束演练 · 开新班','清空本场','不显示小心心邀请卡','各自轮播',...panels].every(word=>start.includes(word)),'opening bears and countdown')
        insist(document.querySelector('#seatMap').textContent.includes('按顺序排到下一班'),'viewer queue')
        insist(document.querySelector('#seatMap').textContent.includes('主播可点「离座」'),'manual seat removal')
        insist([...document.querySelectorAll('#chat code,#seatMap code')].every(c=>!removed.includes(c.textContent)),'no retired chat commands in handbook')
        const seats=Array.from(document.querySelectorAll('#room button'))
        insist(seats.length===56&&document.querySelectorAll('.seatbox').length===28,'seats')
        for(let [i,button] of seats.entries()){
          button.click()
          insist(button.getAttribute('aria-pressed')==='true','selected seat')
          insist(document.querySelector('#mate').textContent===String((i^1)+1).padStart(2,'0')+' 号','seat pair')
          insist(seats[i^1].classList.contains('mate'),'pair highlight')
          insist(document.querySelector('#seatCmd').textContent==='换位 '+(i+1)+'号','command')
          insist(noOverflow(),'overflow at seat '+(i+1))
        }
        const player=document.getElementById('tour')
        const buttons=[...document.querySelectorAll('#board button')]
        const table=document.querySelector('#board')
        insist(buttons.length===12,'table size')
        insist(document.querySelector('h1').textContent==='熊熊小学圣诞联欢会','holiday heading')
        const giftHelp=document.querySelector('#gifts').textContent,chatHelp=document.querySelector('#chat').textContent
        insist(['礼物互动','名称和效果','黑板中间显示当前节目','下方不再显示礼物表和口令','教室大小和座位布局保持不变',...giftBoard].every(word=>giftHelp.includes(word)),'visible gift reference')
        insist(['弹幕互动',...chatBoard,'换颜色','白熊一二和棕熊布布','变身','换角色','邀请同桌 小满','换位 56号','把示例昵称或座号换成对方的','抢答时直接发水果名','红花数','淘气次数','巡查','颁奖','合影'].every(word=>chatHelp.includes(word)),'chat tips and personal scores')
        const gifts=Array.from(table.tBodies[0].rows)
        const cues=[0,4,9,14,18,34,39,51,62,77,89,103]
        const effects=['领取昵称小熊','课桌蹦迪','吹泡泡','偷偷送花','纸飞机罚站','班主任表扬','嘉豪打篮球','同桌情书','偷袭老师','圣诞雪球大战','校霸驾到','校长驾到']
        insist(gifts.length===12&&gifts.slice(1).every(r=>r.querySelector('small').textContent.includes(' 秒 · ')),'eleven performances')
        insist(document.querySelector('a[href="熊熊小学圣诞联欢会-校长纪念照.png"]'),'principal photo link')
        insist(gifts.every((r,i)=>r.querySelector('strong').textContent===effects[i]),'gift names')
        insist(gifts[0].textContent.includes('小心心')&&gifts[0].textContent.includes('领取昵称小熊'),'heart')
        insist([...table.tHead.rows[0].cells].map(c=>c.textContent).join('|')==='试看|礼物|效果','gift table columns')
        insist(gifts.every(r=>r.cells.length===3),'three cells per gift')
        insist(gifts[3].querySelector('th').textContent==='玫瑰','rose')
        insist(gifts.every((r,i)=>+buttons[i].dataset.time===cues[i]),'gift cues')
        for(const [i,words] of [
          [7,['11 秒','聚光灯','拆信','脸红','空桌','不起哄']],
          [8,['天鹅之梦','15 秒','鹅毛','喷嚏','淘气 +1','罚站 4 秒']],
          [10,['14 秒','四位迷你保镖','沿过道','回到原座','换装','黑西装','离座','清场']],
          [11,['热气球','20 秒','校长帽','礼服','敬礼','立正','第 16 秒','校长纪念照','换装','离座','清场']]
        ]){
          insist(words.every(word=>gifts[i].textContent.includes(word)),'gift details '+i)
        }
        for(const [file,duration] of [['三种礼物新效果',46],['纸飞机与同桌情书',27],['嘉豪打篮球',12]]){
          const clip=document.querySelector('a[href="熊熊小学圣诞联欢会-'+file+'.mp4"]')
          insist(clip&&clip.textContent.includes(duration+' 秒'),'clip duration '+file)
        }
        insist(document.querySelector('a[href="互动速查.html"]'),'lookup link')
        if(layoutOnly)return ['guide',seats.length,buttons.length,window.innerWidth,document.documentElement.scrollWidth]
        player.muted=true;player.preload='auto';player.load();player.play().catch(()=>{})
        for(let i=0;i<30&&player.readyState<1;i++)await sleep(120)
        insist(document.querySelector('.lead img').naturalWidth>=900,'poster')
        insist(player.readyState>=1&&Math.abs(player.duration-123)<.10,'missing movie '+[player.readyState,player.networkState,player.duration,player.error?.message,document.hidden,player.currentSrc].join(' '))
        insist(window.innerWidth>=360&&document.documentElement.scrollWidth<=window.innerWidth+1,'overflow '+window.innerWidth+'/'+document.documentElement.scrollWidth)
        insist(table.getBoundingClientRect().right<=window.innerWidth,'table width')
        player.muted=true
        for(const i of buttons.keys()){
          buttons[i].click()
          for(let n=0;n<25&&(!buttons[i].closest('tr').classList.contains('now')||player.seeking);n++)await sleep(100)
          insist(buttons[i].closest('tr').classList.contains('now'),'cue '+i+' @ '+player.currentTime)
          insist(document.getElementById('playing').textContent.includes(effects[i]),'effect '+i)
          player.pause()
          insist(Math.abs(player.currentTime-Number(buttons[i].dataset.time))<1.1,'bad time jump')
        }
        return [player.duration,buttons.length,window.innerWidth,document.documentElement.scrollWidth]
        """
        view.callAsyncJavaScript(code,arguments:["layoutOnly":CommandLine.arguments.contains("--layout")],in:nil,in:.page){result in
            do{
                let status=try result.get()
                Self.note("PASS handbook | \(status)")
                exit(0)
            }catch{Self.fail("\((error as NSError).userInfo)")}
        }
    }
}
