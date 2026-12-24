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
        if(document.getElementById('q')){
          const search=document.getElementById('q'),reset=document.getElementById('clear')
          const setQuery=v=>{search.value=v;search.dispatchEvent(new Event('input'))}
          const shown=()=>Array.from(document.querySelectorAll('section:not([hidden]) article:not([hidden])'))
          const buttons=Array.from(document.querySelectorAll('nav button'))
          const totals=[65,3,12,7,4,9,10,20]
          insist(buttons.length===totals.length,'category count')
          for(let [i,n] of totals.entries()){
            buttons[i].click()
            insist(shown().length===n,'filter '+i+' at '+shown().length)
            insist(noOverflow(),'overflow '+window.innerWidth)
          }
          for(const term of ['礼物互动','弹幕互动']){
            setQuery(term)
            insist(shown().some(card=>['12 种礼物','高亮','23 种玩法','6 页','每 6 秒'].every(word=>card.textContent.includes(word))),'stage tips '+term)
          }
          for(const [term,words] of [['虚拟小熊',opening],['倒计时',countdown],['开新班',['结束演练 · 开新班','清空本场']],['观众席',['按顺序排到下一班']]]){
            setQuery(term)
            insist(shown().some(card=>words.every(word=>card.textContent.includes(word))),'opening lookup '+term)
          }
          setQuery('飞纸飞机')
          insist(shown().some(c=>c.textContent.includes('纸飞机')),'alias match')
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
        insist([...opening,...countdown,'结束演练 · 开新班','清空本场','不再显示小心心邀请卡','礼物表照常显示'].every(word=>start.includes(word)),'opening bears and countdown')
        insist(document.querySelector('#seatMap').textContent.includes('按顺序排到下一班'),'viewer queue')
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
        insist(['礼物互动','12 种礼物的名称和效果','高亮','真人镜头留位','礼物特写'].every(word=>giftHelp.includes(word)),'visible gift reference')
        insist(['弹幕互动','6 页','每 6 秒','23 种玩法','圣诞快乐','红花数','淘气次数','巡查','颁奖','合影'].every(word=>chatHelp.includes(word)),'chat tips and personal scores')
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
