import Cocoa
import WebKit

// Offline WebKit test. Load just the delivered HTML, with no server and no added scripts.
// Exercise its embedded WASM OCR via the sample button. Does not request display access.
@main final class Portable:NSObject,NSApplicationDelegate,WKNavigationDelegate {
    private var page:WKWebView!
    private var surface:NSWindow!
    private var launched=false
    private var url:URL!
    static func note(_ text:String){FileHandle.standardOutput.write(Data((text+"\n").utf8))}
    static func fail(_ text:String)->Never{note("FAIL "+text);exit(1)}
    static func main() {
        let app=NSApplication.shared,delegate=Portable()
        app.setActivationPolicy(.accessory)
        app.delegate=delegate
        DispatchQueue.main.asyncAfter(deadline:.now()+64){fail("Local page timed out")}
        withExtendedLifetime(delegate){app.run()}
    }
    func applicationDidFinishLaunching(_ notification:Notification) {
        let arg=CommandLine.arguments.dropFirst().first ?? "dist/portable.html"
        url=URL(fileURLWithPath:arg).standardizedFileURL
        let config=WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        config.mediaTypesRequiringUserActionForPlayback=[]
        if #available(macOS 14.0,*){config.preferences.inactiveSchedulingPolicy = .none}
        page=WKWebView(frame:NSRect(x:0,y:0,width:1320,height:860),configuration:config)
        // A noninteractive test surface lets the shipped RAF clock advance.
        surface=NSWindow(contentRect:page.frame,styleMask:.borderless,backing:.buffered,defer:false)
        surface.alphaValue=0;surface.ignoresMouseEvents=true
        surface.contentView=page;surface.orderBack(nil)
        page.navigationDelegate=self
        page.loadFileURL(url,allowingReadAccessTo:url)
    }
    func webView(_ webView:WKWebView,decidePolicyFor action:WKNavigationAction,decisionHandler:@escaping (WKNavigationActionPolicy)->Void){
        decisionHandler(action.request.url?.standardizedFileURL==url ? .allow:.cancel)
    }
    func webView(_ webView:WKWebView,didFailProvisionalNavigation nav:WKNavigation!,withError err:Error){Self.fail(err.localizedDescription)}
    func webViewWebContentProcessDidTerminate(_ webView:WKWebView){Self.fail("Unexpected termination")}
    func webView(_ view:WKWebView,didFinish navigation:WKNavigation!) {
        guard !launched else{return}
        launched=true
        let code="""
        const byID=id=>document.getElementById(id)
        const button=a=>document.querySelector('[data-a="'+a+'"]')
        const press=a=>button(a).click()
        const tab=a=>document.querySelector('nav button[data-tab="'+a+'"]').click()
        const pause=ms=>new Promise(r=>setTimeout(r,ms))
        const insist=(b,t)=>{if(!b)throw Error(t)}
        insist(location.protocol==='file:'&&document.title==='熊熊小学圣诞联欢会','wrong document')
        insist(byID('players')?.textContent==='4/30',document.body.innerText.slice(0,75))
        insist(byID('timer').textContent!=='待机'&&byID('giftTotal').textContent==='0','automatic guest countdown')
        tab('vision')
        insist(!byID('thanksCheck')&&!byID('thanksConfirm')&&!byID('thanksStop'),'web must have no sender')
        const firstLine=byID('thanksLine').textContent,phrases=new Set()
        insist(firstLine==='谢谢小满的小心心，小熊来报到啦！','initial preview')
        for(let i=0;i<5;i++){
          phrases.add(byID('thanksLine').textContent)
          byID('thanksNext').click()
        }
        insist(phrases.size===5&&byID('thanksLine').textContent===firstLine,'5 independent previews')
        byID('thanksName').value='一只小贝壳';byID('thanksName').dispatchEvent(new Event('input'))
        byID('thanksGift').value='热气球';byID('thanksGift').dispatchEvent(new Event('change'))
        insist(byID('thanksLine').textContent==='谢谢一只小贝壳的热气球，校长驾到！'&&byID('giftTotal').textContent==='0','preview must not create receipts')
        tab('play')
        const board=document.querySelector('#stage canvas.hud').getContext('2d')
        const words=[],write=board.fillText
        board.fillText=function(str,...args){words.push(str);return write.call(this,str,...args)}
        press('pause')
        const countdown=byID('timer').textContent
        const times=()=>new Set(words.filter(x=>x.length===8&&x[2]===':'&&x[5]===':'))
        for(let n=0;n<40&&times().size<2;n++)await pause(100)
        insist(words.includes('北京时间')&&times().size>=2&&byID('timer').textContent===countdown,'paused Beijing clock')
        insist(words.includes('正常直播')&&words.includes('无不良引导')&&words.includes('实时直播非录播'),'notice')
        tab('prefs')
        const sign=document.querySelector('input[data-key="liveNotice"]')
        words.length=0;sign.click()
        insist(!words.includes('正常直播')&&words.includes('北京时间'),'hide sign only')
        sign.click();insist(words.includes('正常直播'),'restore notice')
        board.fillText=write
        // The class is paused. Sample only the five-character title, away
        // from the live clock, and compare the actual painted HUD pixels.
        const style=byID('titleStyle')
        const selectTitle=n=>{style.value=String(n);style.dispatchEvent(new Event('change'))}
        const titlePixels=()=>{
          const k=board.canvas.width/900
          const data=board.getImageData(Math.round(300*k),Math.round(52*k),Math.round(300*k),Math.round(58*k)).data
          return new Uint32Array(data.buffer)
        }
        const changed=(a,b)=>{
          let count=0
          for(let i=0;i<a.length;i++)if(a[i]!==b[i])count++
          return count
        }
        insist(style.value==='9'&&style.selectedOptions[0].text.includes('雪人围巾')&&style.options.length===11,'snowman default and eleven title choices')
        insist(Array.from(style.options).every((o,i)=>o.value===String(i)&&o.text.startsWith(String(i).padStart(2,'0'))),'numbered title choices')
        const initialTitle=titlePixels()
        selectTitle(0)
        const titles=[titlePixels()]
        for(let i=1;i<=10;i++){
          selectTitle(i)
          const pixels=titlePixels()
          insist(style.selectedIndex===i&&titles.every(p=>changed(p,pixels)>200),'distinct title pixels '+i)
          titles.push(pixels)
        }
        insist(changed(initialTitle,titles[9])===0,'initial title matches snowman artwork')
        byID('nextTitleStyle').click()
        insist(style.value==='0'&&changed(titles[0],titlePixels())===0,'next restores original title')
        byID('prevTitleStyle').click()
        insist(style.value==='10'&&changed(titles[10],titlePixels())===0,'previous wraps to tenth title')
        selectTitle(0)
        insist(changed(titles[0],titlePixels())===0&&byID('timer').textContent===countdown,'original title restored without advancing the class')
        selectTitle(9)
        tab('play');press('pause')
        tab('seats')
        const guests=document.querySelectorAll('#seatmap .guest')
        insist(guests.length===4&&byID('vacancies').textContent.includes('26'),'four virtual pupils and 26 viewer seats')
        guests[0].click()
        insist(byID('person').textContent.includes('虚拟小熊'),'virtual pupil detail')
        tab('play')
        insist(byID('hostBody').hidden,'voice must start disabled')
        byID('hostEnable').click()
        insist(byID('hostVolumeRow').hidden&&byID('hostCloudLabel').hidden&&byID('hostMicLabel').hidden,'local caption mode')
        byID('hostPreview').click()
        for(let i=0;i<24&&!byID('hostLine').textContent.includes('圣诞袜');i++)await pause(100)
        insist(byID('hostLine').textContent.includes('圣诞袜'),'caption preview')
        byID('hostTake').click()
        insist(byID('hostStatus').textContent==='真人主持','host takeover')
        byID('hostTake').click()
        byID('cmd').value='怎么入座';press('chat')
        for(let i=0;i<36&&!byID('hostLine').textContent.includes('小心心');i++)await pause(100)
        insist(byID('hostLine').textContent.includes('小心心')&&byID('players').textContent==='4/30','local Q&A without a seat')
        byID('hostEnable').click()
        // Keep the check inaudible while exercising real WAV/MP3 decoding.
        const connected=AudioNode.prototype.connect,launched=AudioBufferSourceNode.prototype.start
        const decoded=[]
        AudioNode.prototype.connect=function(node,...args){
          if(node===this.context.destination)return node
          return connected.call(this,node,...args)
        }
        AudioBufferSourceNode.prototype.start=function(...args){
          decoded.push({duration:this.buffer?.duration,loop:this.loop})
          return launched.call(this,...args)
        }
        const opt=k=>document.querySelector('input[data-key="'+k+'"]')
        tab('prefs')
        insist(opt('caps').checked&&opt('captions').checked&&!opt('music').checked&&!opt('fx').checked,'holiday defaults')
        opt('music').click();opt('fx').click();opt('caps').click();opt('captions').click()
        for(let n=0;decoded.length<2&&n<75;n++)await pause(90)
        insist(decoded.some(x=>x.loop&&Math.abs(x.duration-60)<.12)&&decoded.some(x=>!x.loop&&Math.abs(x.duration-20)<.1),'offline audio '+JSON.stringify(decoded))
        insist(!opt('caps').checked&&!opt('captions').checked,'dress controls')
        opt('caps').click();opt('captions').click();opt('fx').click();opt('music').click()
        tab('play');byID('holiday').click()
        await pause(90)
        insist(byID('holiday').disabled&&byID('players').textContent==='4/30','greeting')
        const menu=[...byID('commands').children].map(b=>b.textContent)
        insist(menu.includes('换颜色')&&!menu.includes('换')&&menu.includes('点赞')&&['举手','纸飞机','离座','打小报告','加油','一二','布布'].every(x=>!menu.includes(x)),'filtered chat controls')
        for(const cmd of ['入座','1','上课','加入','小心心','一二加油','预约','拍拍同桌','说悄悄话','取消邀请','举手','我在哪']){
          byID('cmd').value=cmd;press('chat')
        }
        insist(byID('players').textContent==='4/30'&&byID('queued').textContent==='0','guest startup and blocked chat')
        const all=Array.from(byID('gifts').children)
        insist(all.length===12&&all[11].textContent.includes('热气球')&&all[0].textContent.includes('小心心')&&all[3].textContent.includes('玫瑰'),'gift list')
        insist(!byID('giftPage').textContent.includes('钻')&&all.every(b=>!b.title.includes('钻')&&b.title.includes(b.querySelector('small').textContent)),'gift labels and tooltips')
        press('mode')
        insist(byID('players').textContent==='26/30','rehearsal count')
        press('tour')
        await pause(200)
        insist(byID('giftStatus').textContent.includes('小心心')&&byID('players').textContent==='27/30','first gift')
        insist(byID('giftLink').classList.contains('active'),'gift navigation')
        const swan=byID('gifts').querySelector('[data-gift="swan"]')
        insist(swan.textContent.includes('天鹅之梦')&&swan.textContent.includes('偷袭老师'),'swan')
        swan.click()
        await pause(180)
        insist(byID('giftStatus').textContent.includes('天鹅之梦')&&swan.classList.contains('on'),'jump to selected gift')
        press('tour')
        await pause(150)
        insist(byID('giftStatus').textContent.includes('送你花花'),'next receipt')
        const byGift=id=>byID('gifts').querySelector('[data-gift="'+id+'"]')
        byID('giftPause').click()
        for(const [key,description] of Object.entries({douyin:'课桌蹦迪',rose:'偷偷送花',beer:'吹泡泡',flowers:'班主任表扬',
          duck:'嘉豪打篮球',love:'同桌情书',candy:'纸飞机罚站',bouquet:'圣诞雪球大战',glasses:'校霸驾到',swan:'偷袭老师',principal:'校长驾到'})){
          byGift(key).click()
          insist(byID('giftStatus').textContent.includes(description)&&byGift(key).classList.contains('on'),'wrong effect '+key)
        }
        const speed=n=>{byID('speed').value=String(n);byID('speed').dispatchEvent(new Event('change'))}
        insist(byID('last').disabled,'photo available before shutter')
        speed(4);byID('giftPause').click();tab('prefs')
        for(let j=0;j<110&&byID('last').disabled;j++)await pause(100)
        insist(!byID('last').disabled,'principal photograph not saved to album')
        speed(1)
        opt('liveSlot').click();opt('anonymous').click()
        insist(opt('liveSlot').checked&&opt('anonymous').checked,'camera and privacy controls')
        opt('liveSlot').click();opt('anonymous').click()
        tab('play');press('reel')
        await pause(180)
        insist(byID('intro').textContent==='一分钟演练','classic tour')
        tab('vision')
        byID('layout').value='manual';byID('layout').dispatchEvent(new Event('change'))
        insist(!byID('layoutHelp').hidden&&byID('arm').disabled,'capture active before selection')
        press('fixture')
        for(let i=0;i<80;i++){
          await pause(400)
          if(byID('sourceState').textContent==='样本结束'||byID('sourceState').textContent==='未选择')break
        }
        const summary=byID('sampleRate').textContent
        insist(summary.includes('6 条新增事件'),[summary,byID('toast').textContent,byID('readings').textContent].join(' '))
        tab('log')
        const rows=byID('readerLog').innerText
        insist(byID('players').textContent==='2/30'&&rows.includes('小心心 ×2')&&rows.includes('小心心 ×1'),rows)
        insist(byID('giftTotal').textContent==='4'&&byID('avatarState').textContent.includes('2 个'),'combo / avatar detection '+byID('avatarState').textContent)
        tab('seats')
        const seated=()=>Array.from(byID('seatmap').querySelectorAll('button:not([disabled])'))
        for(const b of seated()){b.click();insist(byID('person').innerText.includes('有头像'),byID('person').innerText)}
        const picture=()=>{
          const canvas=document.querySelector('#stage canvas.hud'),c=canvas.getContext('2d')
          const k=canvas.width/900
          // For the synthetic input the sender badges are pink and teal.
          return [395,505].map(x=>{
            const px=c.getImageData(Math.round((x-37)*k)-11,Math.round(968.5*k)-11,22,22).data
            let a=0
            for(let i=0;i<px.length;i+=4){
              if(px[i+1]-px[i]>90)a--
              if(px[i]-px[i+1]>90&&px[i+2]>95)a++
            }
            return a
          })
        }
        for(let n=0;n<60;n++){if(seated().every(b=>!b.title.includes('移动中')))break;await pause(100)}
        const color=picture()
        insist(color[0]>22&&color[1]<-22,'wrong profile colors '+color)
        tab('play')
        const chat=(name,word)=>{byID('nickname').value=name;byID('cmd').value=word;press('chat')}
        chat('小鹿','换位 28号');chat('小满','同意')
        let moved=picture()
        for(let n=0;n<50;n++){
          await pause(100);moved=picture()
          if(moved[0]<-22&&moved[1]>22)break
        }
        insist(moved[0]<-22&&moved[1]>22,'wrong profiles after swap '+moved)
        tab('vision');byID('withAvatars').click()
        tab('seats');seated()[0].click()
        insist(byID('person').innerText.includes('小熊徽章'),'clear avatar')
        tab('play');press('mode')
        insist(byID('players').textContent==='4/30'&&byID('timer').textContent!=='待机'&&byID('guestCount').textContent.includes('虚拟 4'),'reset')
        press('gifts')
        const gift=(name,id,count=1)=>{
          byID('giftName').value=name;byID('giftName').dispatchEvent(new Event('input'));byID('amount').value=count
          document.querySelector('[data-gift="'+id+'"]').click()
        }
        for(const b of all.slice(1))gift('小鹿',b.dataset.gift,2)
        insist(byID('players').textContent==='5/30'&&byID('giftTotal').textContent==='22','other gifts admit exactly one pupil per viewer')
        gift('小鹿','heart',2);gift('小鹿','heart');gift('小满','heart')
        insist(byID('players').textContent==='6/30'&&byID('giftTotal').textContent==='26','unique hearts')
        for(let i=0;i<25;i++)gift('学生'+i,'heart')
        insist(byID('players').textContent==='30/30'&&byID('queued').textContent==='1','overflow')
        tab('seats');insist(byID('waiting').textContent.includes('学生24'),'queue name')
        insist(seated().length===30&&document.querySelectorAll('#seatmap .deskPair').length===15,'30 occupied seats')
        insist(Array.from(byID('seatGroups').querySelectorAll('b')).map(e=>e.textContent).join(',')==='10/10,10/10,10/10','bank totals')
        byID('seatQuery').value='30号';byID('seekSeat').click()
        insist(byID('person').innerText.includes('30 号'),'last seat lookup')
        tab('prefs');selectTitle(7)
        tab('play');byID('speed').value='4';byID('speed').dispatchEvent(new Event('change'))
        for(let i=0;i<5;i++)press('next')
        insist(byID('players').textContent==='5/30'&&byID('queued').textContent==='0','automatic admission')
        style.value='0';tab('prefs')
        insist(style.value==='7','title state survives class transition')
        selectTitle(0)
        tab('play')
        for(const word of ['举手','加油','纸飞机','打小报告','一二','布布','离座','离开','下课'])chat('学生24',word)
        insist(byID('players').textContent==='5/30','removed comments must not release a seat')
        tab('seats')
        seated().find(b=>b.title.includes('学生24')).click()
        const controls=Array.from(document.querySelectorAll('#person .studentActions button'))
        insist(controls.map(b=>b.textContent).join(',')==='换座,换颜色,换装,坐好,离座','host controls')
        controls.at(-1).click()
        insist(!byID('confirm').hidden&&byID('players').textContent==='5/30','dismiss confirmation')
        byID('ok').click()
        insist(byID('players').textContent==='4/30','desk can still release the selected seat')
        return summary+' · 11 title styles, nickname gate, 12 gifts, both avatars, queue and next class verified'
        """
        view.callAsyncJavaScript(code,arguments:[:],in:nil,in:.page){result in
            do{
                let status=try result.get()
                Self.note("PASS file:// standalone, Beijing clock and sign, host preview and questions, hats, captions, audio decoding, holiday chat, tours, camera controls, real local OCR, combo, reset | \(status)")
                exit(0)
            }catch{Self.fail("\((error as NSError).userInfo)")}
        }
    }
}
